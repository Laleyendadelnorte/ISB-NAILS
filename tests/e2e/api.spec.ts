import { test, expect, APIRequestContext } from '@playwright/test';
const base = process.env.TEST_BASE_URL || 'http://localhost:3000';
const origin = { Origin: process.env.APP_URL || base };
const pass = 'Isb-QA-valid-2026-password';
async function account(request: APIRequestContext, market = 'do') {
  const email = `qa-${crypto.randomUUID()}@example.test`;
  const r = await request.post('/api/auth/register', {
    headers: origin,
    data: { name: 'QA Demo', email, password: pass, market },
  });
  expect(r.status()).toBe(200);
  return email;
}
async function product(request: APIRequestContext, market = 'do') {
  const r = await request.get(`/api/products?market=${market}`);
  expect(r.ok()).toBeTruthy();
  const d = await r.json();
  expect(d.items.length).toBeGreaterThan(0);
  return d.items.find((p: any) => p.stock > 10) || d.items[0];
}
const checkout = (key: string, email: string, market = 'do') => ({
  market,
  name: 'QA Demo',
  email,
  address: {
    line1: 'Dirección de pruebas 123',
    city: 'Ciudad de pruebas',
    postalCode: '10101',
    country: market.toUpperCase(),
  },
  idempotencyKey: key,
});
test('three isolated markets have independent currencies and reject invalid market', async ({
  request,
}) => {
  for (const [market, currency] of [
    ['us', 'USD'],
    ['do', 'DOP'],
    ['ve', 'VES'],
  ]) {
    const p = await product(request, market);
    expect(p.currency).toBe(currency);
  }
  expect((await request.get('/api/products?market=xx')).status()).toBe(400);
});
test('server rejects cross-origin writes and anonymous admin access', async ({ request }) => {
  expect(
    (
      await request.post('/api/auth/register', {
        headers: { Origin: 'https://untrusted.invalid' },
        data: {},
      })
    ).status(),
  ).toBe(403);
  expect((await request.get('/api/admin/overview?market=do')).status()).toBe(401);
  expect((await request.get('/api/distributors/catalog?market=do')).status()).toBe(401);
});
test('cart persists, totals calculated by backend, checkout idempotent, order saved', async ({
  request,
}) => {
  const email = await account(request);
  const p = await product(request);
  const v = p.variants[0];
  expect(
    (
      await request.post('/api/cart', {
        headers: origin,
        data: { market: 'do', variantId: v.id, quantity: 2 },
      })
    ).ok(),
  ).toBeTruthy();
  const cart = (await (await request.get('/api/cart?market=do')).json()).cart;
  expect(cart.items.find((i: any) => i.variantId === v.id).quantity).toBe(2);
  const payload = checkout(crypto.randomUUID(), email);
  const r = await request.post('/api/checkout', { headers: origin, data: payload });
  expect(r.status()).toBe(200);
  const first = (await r.json()).order;
  expect(first.number).toContain('DEMO');
  expect(first.totalMinor).toBeGreaterThan(0);
  const again = await request.post('/api/checkout', { headers: origin, data: payload });
  expect(again.status()).toBe(200);
  expect((await again.json()).order.id).toBe(first.id);
  const orders = await (await request.get('/api/orders')).json();
  expect(orders.items.some((o: any) => o.id === first.id)).toBeTruthy();
  expect((await (await request.get('/api/cart?market=do')).json()).cart.items).toHaveLength(0);
  expect((await request.get('/api/admin/orders?market=do')).status()).toBe(403);
});
test('rejects another market product, excessive quantity and wrong shipping country', async ({
  request,
}) => {
  await account(request);
  const p = await product(request, 'us');
  const r = await request.post('/api/cart', {
    headers: origin,
    data: { market: 'do', variantId: p.variants[0].id, quantity: 1 },
  });
  expect(r.status()).toBeGreaterThanOrEqual(400);
  const d = await product(request);
  expect(
    (
      await request.post('/api/cart', {
        headers: origin,
        data: { market: 'do', variantId: d.variants[0].id, quantity: 999999 },
      })
    ).status(),
  ).toBeGreaterThanOrEqual(400);
  await request.post('/api/cart', {
    headers: origin,
    data: { market: 'do', variantId: d.variants[0].id, quantity: 1 },
  });
  const payload = checkout(crypto.randomUUID(), 'qa@example.test');
  payload.address.country = 'US';
  expect((await request.post('/api/checkout', { headers: origin, data: payload })).status()).toBe(
    400,
  );
});
test('academic access requires enrollment, progress and certificate persist', async ({
  request,
}) => {
  expect((await request.get('/api/learn')).status()).toBe(401);
  await account(request);
  const courses = await (await request.get('/api/courses?market=do')).json();
  expect(courses.items.length).toBeGreaterThan(0);
  const r = await request.post('/api/enrollments', {
    headers: origin,
    data: { market: 'do', courseId: courses.items[0].id },
  });
  expect(r.status()).toBe(200);
  let enrollment = (await r.json()).enrollment;
  expect(enrollment.lessons.length).toBeGreaterThan(0);
  for (const lesson of enrollment.lessons) {
    const progress = await request.post('/api/learn/progress', {
      headers: origin,
      data: { enrollmentId: enrollment.id, lessonId: lesson.id },
    });
    expect(progress.status()).toBe(200);
    enrollment = (await progress.json()).enrollment;
  }
  expect(enrollment.progress).toBe(100);
  expect(enrollment.certificateId).toBeTruthy();
  const cert = await request.get(`/api/certificates/${enrollment.certificateId}`);
  expect(cert.status()).toBe(200);
  const mine = await (await request.get('/api/learn')).json();
  expect(mine.items[0].progress).toBe(100);
});
test('distributor application persisted and wholesale denied until approved', async ({
  request,
}) => {
  const email = await account(request);
  const r = await request.post('/api/distributors/apply', {
    headers: origin,
    data: {
      market: 'do',
      businessName: 'Comercio QA de pruebas',
      name: 'QA Demo',
      email,
      phone: '+18095550123',
      message: 'Solicitud de pruebas, sin actividad comercial real.',
    },
  });
  expect(r.status()).toBe(200);
  const d = await (await request.get('/api/distributors/me')).json();
  expect(d.application.status).toBe('pending');
  expect((await request.get('/api/distributors/catalog?market=do')).status()).toBe(403);
});
test('newsletter requires explicit consent and logout revokes session', async ({ request }) => {
  expect(
    (
      await request.post('/api/newsletter', {
        headers: origin,
        data: { email: 'qa@example.test', market: 'do', consent: false },
      })
    ).status(),
  ).toBe(400);
  await account(request);
  expect((await (await request.get('/api/auth/me')).json()).user).toBeTruthy();
  await request.post('/api/auth/logout', { headers: origin, data: {} });
  expect((await (await request.get('/api/auth/me')).json()).user).toBeNull();
});

test('missing resources return HTTP 404 and sitemap includes active regional products', async ({
  request,
}) => {
  for (const path of ['/do/product/does-not-exist', '/do/academy/does-not-exist', '/fr']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  const p = await product(request, 'do');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain(`/do/product/${p.slug}`);
  const page = await request.get('/us');
  const html = await page.text();
  expect(html).toContain('lang="en-US"');
  expect(html).toContain('hrefLang="es-DO"');
});

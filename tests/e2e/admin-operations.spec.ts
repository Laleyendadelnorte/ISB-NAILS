import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { adminTotp } from './support/totp';
const origin = process.env.APP_URL || process.env.TEST_BASE_URL || 'http://localhost:3000';
test('catalog media persists, gallery and variant changes reach public product, instructor content remains protected', async ({
  request,
}) => {
  test.skip(!process.env.SEED_ADMIN_PASSWORD, 'Seed administrator required');
  let r = await request.post('/api/auth/login', {
    headers: { Origin: origin },
    data: { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
  });
  expect(r.status()).toBe(200);
  r = await request.post('/api/auth/mfa/verify', {
    headers: { Origin: origin },
    data: { code: await adminTotp() },
  });
  expect(r.status()).toBe(200);
  const headers = { Origin: origin };
  const uploaded = await request.post('/api/admin/media', {
    headers,
    data: {
      market: 'do',
      contentType: 'image/jpeg',
      base64: (await readFile('public/images/nail-prep.jpg')).toString('base64'),
    },
  });
  expect(uploaded.status()).toBe(201);
  const { file } = await uploaded.json();
  const image = await request.get(file.url);
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toBe('image/jpeg');
  expect(
    (
      await request.post('/api/admin/media', {
        headers,
        data: {
          market: 'do',
          contentType: 'image/svg+xml',
          base64: Buffer.from('<svg onload="alert(1)"/>').toString('base64'),
        },
      })
    ).status(),
  ).toBe(400);
  const sku = 'QA-' + Date.now();
  r = await request.post('/api/admin/products', {
    headers,
    data: {
      market: 'do',
      name: 'Producto QA archivos',
      nameEn: 'QA media product',
      slug: sku.toLowerCase(),
      sku,
      category: 'Geles',
      description: 'Producto demostrativo para comprobar archivos y variantes.',
      image: file.url,
      priceMinor: 1300,
      stock: 5,
    },
  });
  expect(r.status()).toBe(200);
  const p = (await r.json()).product;
  r = await request.post('/api/admin/variants', {
    headers,
    data: {
      market: 'do',
      productId: p.id,
      sku: sku + '-V2',
      name: 'Presentación QA',
      size: 'Demo',
      color: 'Rosa de prueba',
      priceMinor: 1700,
      wholesalePriceMinor: 1500,
      stock: 6,
    },
  });
  expect(r.status()).toBe(200);
  const visible = (await (await request.get(`/api/products/${p.slug}?market=do`)).json()).product;
  expect(visible.image).toBe(file.url);
  expect(visible.variants).toHaveLength(2);
  expect(visible.variants[0]).not.toHaveProperty('wholesalePriceMinor');
  const createdCourse = await request.post('/api/admin/courses', {
    headers,
    data: {
      market: 'do',
      title: 'Curso QA de contenido',
      slug: sku.toLowerCase(),
      description: 'Curso temporal de demostración para pruebas de edición de contenido.',
      priceMinor: 0,
      modality: 'online',
      level: 'Inicial',
      duration: 'Demo',
    },
  });
  expect(createdCourse.status()).toBe(200);
  const course = (await createdCourse.json()).course;
  r = await request.post('/api/admin/course-modules', {
    headers,
    data: { courseId: course.id, title: 'Módulo QA de prueba', position: 9 },
  });
  expect(r.status()).toBe(200);
  const module = (await r.json()).module;
  r = await request.post('/api/admin/lessons', {
    headers,
    data: {
      courseId: course.id,
      moduleId: module.id,
      title: 'Lección QA protegida',
      content: 'Contenido de prueba editado y persistido para auditar autorización.',
      position: 0,
    },
  });
  expect(r.status()).toBe(200);
  const content = await request.get(`/api/admin/course-content?market=do&courseId=${course.id}`);
  expect(content.status()).toBe(200);
  expect(JSON.stringify(await content.json())).toContain('Contenido de prueba editado');
  await request.patch(`/api/admin/products/${p.id}`, {
    headers,
    data: { market: 'do', active: false },
  });
  await request.patch(`/api/admin/courses/${course.id}`, {
    headers,
    data: { market: 'do', active: false },
  });
  await request.post('/api/auth/logout', { headers, data: {} });
  expect(
    (await request.get(`/api/admin/course-content?market=do&courseId=${course.id}`)).status(),
  ).toBe(401);
  const publicCourses = await (await request.get('/api/courses?market=do')).json();
  expect(JSON.stringify(publicCourses)).not.toContain('Contenido de prueba editado');
});

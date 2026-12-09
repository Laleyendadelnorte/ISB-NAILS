import { test, expect, type Page } from '@playwright/test';

// SEC-06. Every HTML page carries a nonce-based policy and renders, hydrates and fetches data
// without a single violation. The rest of the suite also runs under the enforced policy.
declare global {
  interface Window {
    cspViolations: string[];
  }
}
async function watchViolations(page: Page) {
  await page.addInitScript(() => {
    window.cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  const console: string[] = [];
  page.on('console', (m) => {
    if (/Content.Security.Policy/i.test(m.text())) console.push(m.text());
  });
  return console;
}
function nonceOf(policy: string | null) {
  return /'nonce-([A-Za-z0-9+/]{22}==)'/.exec(policy || '')?.[1];
}

test('HTML pages enforce a fresh nonce policy and load without violations', async ({ page }) => {
  const consoleViolations = await watchViolations(page);
  await page.goto('/do/shop');
  const product = await page
    .locator('.product-grid a[href*="/product/"]')
    .first()
    .getAttribute('href');
  await page.goto('/do/academy');
  const course = await page.locator('a[href*="/academy/"]').first().getAttribute('href');
  const routes = ['/do', '/us/shop', product!, '/do/academy', course!, '/do/cart', '/do/checkout'];
  routes.push('/do/account', '/ve/about', '/do/distributors', '/admin', '/do/does-not-exist');
  const nonces = new Set<string>();
  for (const route of routes) {
    const response = await page.goto(route);
    await page.waitForLoadState('networkidle');
    const policy = response!.headers()['content-security-policy'];
    expect(policy, route).toContain("'strict-dynamic'");
    expect(policy, route).toContain("frame-ancestors 'none'");
    expect(policy, route).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    const nonce = nonceOf(policy);
    expect(nonce, route).toBeTruthy();
    nonces.add(nonce!);
    // Every executable inline script carries this response's nonce.
    const unsigned = await page.evaluate(
      (expected) =>
        [...document.querySelectorAll('script:not([src]):not([type="application/ld+json"])')]
          .filter((s) => (s as HTMLScriptElement).nonce !== expected)
          .map((s) => s.textContent?.slice(0, 60)),
      nonce!,
    );
    expect(unsigned, route).toEqual([]);
    expect(await page.evaluate(() => window.cspViolations), route).toEqual([]);
  }
  expect(nonces.size).toBe(routes.length);
  expect(consoleViolations).toEqual([]);
});

test('client-side interaction works under the enforced policy', async ({ page }) => {
  await watchViolations(page);
  await page.goto('/do/shop');
  await page.getByRole('textbox', { name: 'Buscar productos' }).fill('Ultra Bond');
  await expect(page.locator('.product-grid')).toContainText('Ultra Bond');
  expect(await page.evaluate(() => window.cspViolations)).toEqual([]);
});

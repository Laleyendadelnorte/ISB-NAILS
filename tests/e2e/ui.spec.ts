import { test, expect } from '@playwright/test';
import { adminTotp } from './support/totp';
import AxeBuilder from '@axe-core/playwright';
const origin = process.env.APP_URL || process.env.TEST_BASE_URL || 'http://localhost:3000';
test('regional storefront navigation, catalog search and persistent shopping bag', async ({
  page,
}) => {
  await page.goto('/do');
  await expect(page.locator('h1')).toContainText('Tu talento');
  await page.getByRole('link', { name: 'Explorar la colección', exact: true }).first().click();
  await expect(page).toHaveURL(/\/do\/shop/);
  await page.getByRole('textbox', { name: 'Buscar productos' }).fill('Ultra Bond');
  await expect(page.locator('.product-grid')).toContainText('Ultra Bond');
  await page.locator('.product-grid a').filter({ hasText: 'Ultra Bond' }).first().click();
  await expect(page.locator('h1')).toContainText('Ultra Bond');
  await page.getByRole('button', { name: 'Añadir a la bolsa', exact: true }).click();
  await page.goto('/do/cart');
  await expect(page.locator('main')).toContainText('Ultra Bond');
  await page.reload();
  await expect(page.locator('main')).toContainText('Ultra Bond');
  await page.goto('/do/checkout');
  await page.locator('main').getByLabel('Nombre completo').fill('QA Navegador');
  await page
    .locator('main')
    .getByLabel('Correo electrónico')
    .fill(`qa-ui-${Date.now()}@example.test`);
  await page.getByLabel('Dirección', { exact: true }).fill('Dirección de pruebas 123');
  await page.getByLabel('Ciudad', { exact: true }).fill('Santo Domingo');
  await page.getByLabel('Código postal').fill('10101');
  await page.getByRole('button', { name: 'Confirmar pedido de prueba' }).click();
  await expect(page.getByText('Tu pedido de prueba está listo.')).toBeVisible();
});
test('US and Venezuela localized routes; mobile layout avoids horizontal overflow', async ({
  page,
}) => {
  await page.goto('/us');
  await expect(page.locator('h1')).toContainText('Your talent');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/do', '/us/shop', '/ve/academy', '/do/distributors', '/admin']) {
    await page.goto(route);
    await page.waitForTimeout(400);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      route,
    ).toBeTruthy();
  }
});
test('home and shop meet tested automated accessibility checks', async ({ page }) => {
  for (const route of ['/do', '/us/shop']) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    ).toEqual([]);
  }
});
test('student enrolls in demo course and accesses learning area in browser', async ({ page }) => {
  const email = `qa-learn-${Date.now()}@example.test`;
  await page.goto('/do/account');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await page.locator('main').getByLabel('Nombre completo').fill('Estudiante QA');
  await page.locator('main').getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill('Isb-Browser-test-2026');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).first().click();
  await expect(page.locator('h1')).toContainText('Estudiante QA');
  await page.goto('/do/academy');
  await page
    .getByRole('link', { name: /Explorar formación/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Inscribirme en la demo' }).click();
  await page.goto('/do/learn');
  await expect(page.locator('main')).not.toContainText(
    'Tu próximo aprendizaje empieza en la academia.',
  );
  await expect(page.locator('main')).toContainText('Progreso');
});
test('administrator creates product and sees persistent market data', async ({ page }) => {
  test.skip(!process.env.SEED_ADMIN_PASSWORD, 'Seed admin credentials required');
  await page.goto('/admin');
  await page
    .locator('main')
    .getByLabel('Correo electrónico')
    .fill(process.env.SEED_ADMIN_EMAIL || 'admin@example.test');
  await page.getByLabel('Contraseña').fill(process.env.SEED_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Entrar al panel' }).click();
  await expect(page.getByRole('heading', { name: 'Confirma que eres tú' })).toBeVisible();
  await page.getByLabel('Código de verificación').fill(await adminTotp());
  await page.getByRole('button', { name: 'Verificar' }).click();
  await expect(page.getByRole('heading', { name: 'Vista general' })).toBeVisible();
  await page.getByRole('button', { name: 'Productos', exact: true }).click();
  await page.getByRole('button', { name: 'Crear producto' }).click();
  await page.getByLabel('Nombre en español').fill('Producto QA navegador');
  await page.getByLabel('Nombre en inglés').fill('Browser QA product');
  await page.getByLabel('Identificador URL').fill(`qa-browser-${Date.now()}`);
  await page.getByLabel('SKU', { exact: true }).fill(`QA-${Date.now()}`);
  await page
    .getByLabel('Descripción', { exact: true })
    .fill('Registro de pruebas para validación de persistencia.');
  await page.getByLabel('Precio en unidades menores (100 = 1)').fill('1500');
  await page.getByLabel('Existencias iniciales').fill('12');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(page.locator('table')).toContainText('Producto QA navegador');
  await page.reload();
  await page.getByRole('button', { name: 'Productos', exact: true }).click();
  await expect(page.locator('table')).toContainText('Producto QA navegador');
  await page.getByLabel('Mercado de administración').selectOption('us');
  await expect(page.locator('table')).not.toContainText('Producto QA navegador');
});

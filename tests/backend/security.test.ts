import { describe, expect, it, afterEach } from 'vitest';
import {
  authorize,
  checkOrigin,
  hashPassword,
  verifyPassword,
  type User,
} from '../../src/lib/server/security';
import { calculateTotals, canTransition } from '../../src/lib/server/commerce';
import { assertMinimumOrder } from '../../src/lib/server/pricing';
import { imagePath } from '../../src/lib/server/validation';
const user: User = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Test',
  email: 'test@example.invalid',
  role: 'regional_admin',
  market: 'do',
};
const originalOrigin = process.env.APP_URL;
afterEach(() => {
  if (originalOrigin === undefined) delete process.env.APP_URL;
  else process.env.APP_URL = originalOrigin;
});
describe('security boundaries', () => {
  it('limits product image references to packaged assets or canonical persistent media URLs', () => {
    expect(imagePath.parse('/images/acrygel.jpg')).toBe('/images/acrygel.jpg');
    expect(() => imagePath.parse('/api/media/00000000-0000-4000-8000-000000000001')).not.toThrow();
    for (const invalid of [
      'https://outside.example/image.jpg',
      '/api/media/not-a-uuid',
      '/images/../private',
      'javascript:alert(1)',
    ])
      expect(() => imagePath.parse(invalid)).toThrow();
  });
  it('salts passwords and rejects incorrect credentials', async () => {
    const [first, second] = await Promise.all([
      hashPassword('test-long-password'),
      hashPassword('test-long-password'),
    ]);
    expect(first).not.toBe(second);
    expect(await verifyPassword('test-long-password', first)).toBe(true);
    expect(await verifyPassword('wrong-password', first)).toBe(false);
  });
  it('requires an exact origin for JSON mutations', () => {
    process.env.APP_URL = 'https://shop.example.invalid';
    expect(() =>
      checkOrigin(
        new Request('https://shop.example.invalid/api/cart', {
          method: 'POST',
          headers: { origin: 'https://shop.example.invalid', 'content-type': 'application/json' },
        }),
      ),
    ).not.toThrow();
    for (const origin of [
      'https://evil.example.invalid',
      'https://shop.example.invalid.evil.test',
      'null',
    ])
      expect(() =>
        checkOrigin(
          new Request('https://shop.example.invalid/api/cart', {
            method: 'POST',
            headers: { origin, 'content-type': 'application/json' },
          }),
        ),
      ).toThrow();
    expect(() =>
      checkOrigin(
        new Request('https://shop.example.invalid/api/cart', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
        }),
      ),
    ).toThrow();
  });
  it('rejects regional access to another market', () => {
    expect(() => authorize(user, 'catalog', 'do')).not.toThrow();
    expect(() => authorize(user, 'catalog', 'us')).toThrow();
    expect(() => authorize({ ...user, role: 'superadmin' }, 'catalog', 'us')).not.toThrow();
  });
  it('enforces distinct roles instead of treating staff as all-powerful', () => {
    expect(() => authorize({ ...user, role: 'catalog_manager' }, 'catalog', 'do')).not.toThrow();
    expect(() => authorize({ ...user, role: 'catalog_manager' }, 'orders', 'do')).toThrow();
    expect(() => authorize({ ...user, role: 'warehouse' }, 'inventory', 'do')).not.toThrow();
    expect(() => authorize({ ...user, role: 'warehouse' }, 'settings', 'do')).toThrow();
    expect(() => authorize({ ...user, role: 'instructor' }, 'academy', 'do')).toThrow();
    expect(() => authorize({ ...user, role: 'customer' }, 'overview', 'do')).toThrow();
    expect(() => authorize(null, 'overview', 'do')).toThrow();
  });
});
describe('commercial rules', () => {
  it('uses integer minor units, applies discount before tax, and adds shipping once', () => {
    expect(calculateTotals(1999, 10, 250, 1800)).toEqual({
      subtotalMinor: 1999,
      discountMinor: 199,
      shippingMinor: 250,
      taxMinor: 324,
      totalMinor: 2374,
    });
  });
  it('prevents unsafe totals and fractional monetary inputs', () => {
    expect(() => calculateTotals(1.2, 0, 0, 0)).toThrow();
    expect(() => calculateTotals(3_000_000_000, 0, 0, 0)).toThrow();
  });
  it('enforces wholesale minimum quantity server-side', () => {
    expect(() => assertMinimumOrder({ wholesale: true, minOrderQuantity: 6 }, 5)).toThrow();
    expect(() => assertMinimumOrder({ wholesale: true, minOrderQuantity: 6 }, 6)).not.toThrow();
    expect(() => assertMinimumOrder({ wholesale: false, minOrderQuantity: 6 }, 1)).not.toThrow();
  });
  it('permits fulfillment forward progress and prevents repeated cancellation/restocking', () => {
    expect(canTransition('paid', 'processing')).toBe(true);
    expect(canTransition('processing', 'cancelled')).toBe(true);
    expect(canTransition('shipped', 'cancelled')).toBe(false);
    expect(canTransition('cancelled', 'cancelled')).toBe(false);
    expect(canTransition('delivered', 'paid')).toBe(false);
  });
});

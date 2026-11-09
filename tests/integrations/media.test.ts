import { test, expect } from 'vitest';
import { validateImage } from '../../src/lib/media-storage';
test('media accepts only permitted signatures and bounded payloads', () => {
  expect(() => validateImage(Buffer.from('<svg onload="evil()"/>'), 'image/svg+xml')).toThrow();
  expect(() => validateImage(Buffer.alloc(1048577), 'image/png')).toThrow();
  expect(() => validateImage(Buffer.from('not-a-real-image'), 'image/png')).toThrow();
  expect(() =>
    validateImage(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]), 'image/png'),
  ).not.toThrow();
});

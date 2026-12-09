import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import {
  base32Decode,
  base32Encode,
  hotp,
  mfaKey,
  openSecret,
  otpauthUri,
  sealSecret,
  totpStep,
  verifyTotp,
} from '../../src/lib/server/totp';

// RFC 6238 appendix B (SHA-1 key "12345678901234567890"), truncated to 6 digits.
const rfcKey = Buffer.from('12345678901234567890');
const rfcVectors: [number, string][] = [
  [59, '287082'],
  [1111111109, '081804'],
  [1111111111, '050471'],
  [1234567890, '005924'],
  [2000000000, '279037'],
  [20000000000, '353130'],
];

describe('TOTP (SEC-05a)', () => {
  it('matches the RFC 6238 test vectors', () => {
    for (const [seconds, code] of rfcVectors)
      expect(hotp(rfcKey, Math.floor(seconds / 30))).toBe(code);
  });
  it('round-trips base32 for every secret length', () => {
    expect(base32Encode(rfcKey)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    for (let n = 1; n <= 40; n++) {
      const bytes = randomBytes(n);
      expect(base32Decode(base32Encode(bytes))).toEqual(bytes);
    }
    expect(base32Decode('gezd gnbv-gy3t qojq')).toEqual(Buffer.from('1234567890'));
    expect(() => base32Decode('GEZ1')).toThrow();
  });
  it('accepts one step of clock drift and nothing beyond', () => {
    const now = 1_700_000_000_000;
    const step = totpStep(now);
    for (const drift of [-1, 0, 1])
      expect(verifyTotp(rfcKey, hotp(rfcKey, step + drift), { now })).toBe(step + drift);
    for (const drift of [-3, -2, 2, 3])
      expect(verifyTotp(rfcKey, hotp(rfcKey, step + drift), { now })).toBeNull();
  });
  it('accepts each code once', () => {
    const now = 1_700_000_000_000;
    const step = totpStep(now);
    const code = hotp(rfcKey, step);
    expect(verifyTotp(rfcKey, code, { now, lastStep: step - 1 })).toBe(step);
    expect(verifyTotp(rfcKey, code, { now, lastStep: step })).toBeNull();
    expect(verifyTotp(rfcKey, hotp(rfcKey, step - 1), { now, lastStep: step })).toBeNull();
    expect(verifyTotp(rfcKey, hotp(rfcKey, step + 1), { now, lastStep: step })).toBe(step + 1);
  });
  it('rejects malformed codes', () => {
    for (const code of ['', '12345', '1234567', 'abcdef', ' 12345', '12345\n'])
      expect(verifyTotp(rfcKey, code)).toBeNull();
  });
  it('encrypts secrets with authenticated encryption under a 32-byte key', () => {
    const key = mfaKey(randomBytes(32).toString('hex'))!;
    const secret = randomBytes(20);
    const sealed = sealSecret(secret, key);
    expect(sealed).not.toContain(base32Encode(secret));
    expect(sealSecret(secret, key)).not.toBe(sealed);
    expect(openSecret(sealed, key)).toEqual(secret);
    const parts = sealed.split('.');
    const flipped = Buffer.from(parts[3], 'base64url');
    flipped[0] ^= 1;
    parts[3] = flipped.toString('base64url');
    expect(() => openSecret(parts.join('.'), key)).toThrow();
    expect(() => openSecret(sealed, mfaKey(randomBytes(32).toString('base64'))!)).toThrow();
    expect(mfaKey('')).toBeNull();
    expect(() => mfaKey('short')).toThrow();
  });
  it('builds a standard otpauth URI', () => {
    const uri = new URL(otpauthUri(rfcKey, 'staff@example.test'));
    expect(uri.protocol).toBe('otpauth:');
    // Key URI format otpauth://totp/<issuer>:<account>; the URL parser reads "totp" as the host.
    expect(uri.host).toBe('totp');
    expect(decodeURIComponent(uri.pathname)).toBe('/ISB Nails:staff@example.test');
    expect(uri.searchParams.get('issuer')).toBe('ISB Nails');
    expect(uri.searchParams.get('secret')).toBe(base32Encode(rfcKey));
    expect(uri.searchParams.get('digits')).toBe('6');
    expect(uri.searchParams.get('period')).toBe('30');
  });
});

import { describe, it, expect } from 'vitest';
import { pool, rows } from '../../src/lib/server/db';
import { purgeExpiredRateLimits } from '../../src/lib/server/security';
import { addressBucket, clientAddress } from '../../src/lib/server/client-address';
import { databaseSuite, useTestSchema } from './support/database';

const withForwarded = (value?: string) =>
  new Request('https://test.example.invalid/', {
    headers: value === undefined ? {} : { 'x-forwarded-for': value },
  });

describe('client address', () => {
  it('ignores X-Forwarded-For unless a trusted proxy is configured', () => {
    expect(clientAddress(withForwarded('203.0.113.7'), 0)).toBeNull();
  });
  it('takes the entry written by the outermost trusted proxy', () => {
    expect(clientAddress(withForwarded('10.0.0.1, 203.0.113.7'), 1)).toBe('203.0.113.7');
    expect(clientAddress(withForwarded('10.0.0.1, 203.0.113.7, 172.16.0.2'), 2)).toBe(
      '203.0.113.7',
    );
  });
  it('returns null for missing, short or malformed chains', () => {
    expect(clientAddress(withForwarded(), 1)).toBeNull();
    expect(clientAddress(withForwarded('203.0.113.7'), 2)).toBeNull();
    expect(clientAddress(withForwarded('not-an-address'), 1)).toBeNull();
  });
  it('groups IPv6 addresses by /64 and unwraps IPv4-mapped addresses', () => {
    expect(addressBucket('2001:db8:1:2:aaaa::1')).toBe(addressBucket('2001:db8:1:2:bbbb::2'));
    expect(addressBucket('2001:db8:1:2::1')).not.toBe(addressBucket('2001:db8:1:3::1'));
    expect(addressBucket('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(addressBucket('203.0.113.7')).toBe('203.0.113.7');
  });
});

databaseSuite('rate-limit housekeeping', () => {
  useTestSchema();
  it('purges expired windows and keeps open ones', async () => {
    await pool().query(
      "INSERT INTO rate_limits(key,count,reset_at) VALUES('test:expired',3,now()-interval '1 minute'),('test:open',3,now()+interval '1 hour')",
    );
    expect(await purgeExpiredRateLimits(pool())).toBeGreaterThanOrEqual(1);
    const left = await rows<{ key: string }>(
      pool(),
      "SELECT key FROM rate_limits WHERE key LIKE 'test:%'",
    );
    expect(left.map((r) => r.key)).toEqual(['test:open']);
  });
});

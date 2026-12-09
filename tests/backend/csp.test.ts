import { describe, expect, it, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { contentSecurityPolicy, cspHeaderName, cspMode, cspNonce } from '../../src/lib/server/csp';
import { proxy } from '../../src/proxy';

const directives = (policy: string) =>
  Object.fromEntries(
    policy.split('; ').map((d) => {
      const [name, ...values] = d.split(' ');
      return [name, values];
    }),
  );
const originalMode = process.env.CSP_MODE;
afterEach(() => {
  if (originalMode === undefined) delete process.env.CSP_MODE;
  else process.env.CSP_MODE = originalMode;
});

describe('content security policy (SEC-06)', () => {
  it('allows scripts only through the request nonce', () => {
    const nonce = cspNonce();
    const policy = directives(contentSecurityPolicy(nonce));
    expect(policy['script-src']).toEqual(["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"]);
    expect(policy['object-src']).toEqual(["'none'"]);
    expect(policy['base-uri']).toEqual(["'self'"]);
    expect(policy['frame-ancestors']).toEqual(["'none'"]);
    expect(policy['form-action']).toEqual(["'self'"]);
    expect(policy['default-src']).toEqual(["'self'"]);
    expect(policy['upgrade-insecure-requests']).toBeUndefined();
    expect(JSON.stringify(policy)).not.toMatch(/https?:|\*/);
  });
  it('relaxes nothing for production and adds HTTPS upgrades when served over HTTPS', () => {
    const nonce = cspNonce();
    const production = contentSecurityPolicy(nonce, { https: true });
    expect(production).not.toContain('unsafe-eval');
    expect(production).not.toContain('ws:');
    expect(production).toContain('upgrade-insecure-requests');
    expect(contentSecurityPolicy(nonce, { development: true })).toContain("'unsafe-eval'");
  });
  it('generates a fresh 128-bit nonce and rejects malformed ones', () => {
    const nonces = new Set(Array.from({ length: 50 }, cspNonce));
    expect(nonces.size).toBe(50);
    for (const nonce of nonces) expect(Buffer.from(nonce, 'base64')).toHaveLength(16);
    expect(() => contentSecurityPolicy("abc'; script-src *")).toThrow();
  });
  it('enforces unless report-only is requested explicitly', () => {
    expect(cspMode(undefined)).toBe('enforce');
    expect(cspMode('off')).toBe('enforce');
    expect(cspMode('report-only')).toBe('report-only');
    expect(cspHeaderName('enforce')).toBe('Content-Security-Policy');
    expect(cspHeaderName('report-only')).toBe('Content-Security-Policy-Report-Only');
  });
  it('sends the same policy to the browser and to Next.js, replacing any client value', () => {
    const request = new NextRequest('http://localhost:3000/do/shop', {
      headers: { 'content-security-policy': "script-src * 'unsafe-inline'" },
    });
    const response = proxy(request);
    const sent = response.headers.get('content-security-policy');
    expect(sent).toMatch(/'nonce-[A-Za-z0-9+/]{22}=='/);
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(sent);
    expect(response.headers.get('x-middleware-request-x-isb-market')).toBe('do');
    const next = proxy(new NextRequest('http://localhost:3000/do'));
    expect(next.headers.get('content-security-policy')).not.toBe(sent);
  });
  it('reports without enforcing when CSP_MODE=report-only', () => {
    process.env.CSP_MODE = 'report-only';
    const response = proxy(new NextRequest('http://localhost:3000/us'));
    expect(response.headers.get('content-security-policy')).toBeNull();
    expect(response.headers.get('content-security-policy-report-only')).toContain("'nonce-");
    expect(response.headers.get('x-middleware-request-content-security-policy')).toContain(
      "'nonce-",
    );
  });
});

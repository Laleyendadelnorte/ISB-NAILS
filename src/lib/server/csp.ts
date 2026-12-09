/**
 * Content-Security-Policy for HTML responses (SEC-06).
 *
 * Scripts run only with the per-request nonce; Next.js reads it from the request header set in
 * src/proxy.ts and adds it to its own scripts, and 'strict-dynamic' extends trust to the chunks
 * they load. JSON-LD blocks are data, not scripts, and need no nonce. Styles keep 'unsafe-inline'
 * because React renders style attributes, which a nonce cannot cover; style injection cannot run
 * code. Every resource is served from this origin, so nothing else is allowed.
 */
export type CspMode = 'enforce' | 'report-only';

/** CSP_MODE=report-only only reports violations; any other value (or none) enforces the policy. */
export function cspMode(value = process.env.CSP_MODE): CspMode {
  return value === 'report-only' ? 'report-only' : 'enforce';
}

export function cspHeaderName(mode: CspMode) {
  return mode === 'report-only' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
}

export function cspNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

export function contentSecurityPolicy(
  nonce: string,
  { development = false, https = false }: { development?: boolean; https?: boolean } = {},
) {
  if (!/^[A-Za-z0-9+/]{22}==$/.test(nonce)) throw new Error('Invalid CSP nonce');
  return [
    "default-src 'self'",
    // Development builds evaluate modules and use a WebSocket for hot reloading.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${development ? ' ws:' : ''}`,
    "media-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

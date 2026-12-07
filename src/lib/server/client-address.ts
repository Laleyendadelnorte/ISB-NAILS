import { isIP } from 'node:net';

/**
 * Number of reverse proxies in front of the application that append the address of their peer to
 * X-Forwarded-For. Production publishes the loopback-bound server through one HTTPS endpoint, so
 * it should set TRUSTED_PROXY_HOPS=1. The default, 0, means the header is never trusted.
 */
export function trustedProxyHops(): number {
  const raw = process.env.TRUSTED_PROXY_HOPS;
  if (raw === undefined || raw.trim() === '') return 0;
  const hops = Number(raw);
  return Number.isInteger(hops) && hops >= 0 && hops <= 5 ? hops : 0;
}

/**
 * Address of the client as recorded by the outermost trusted proxy, or null when it cannot be
 * established. A client can send any X-Forwarded-For value; only the right-most `hops` entries
 * were written by trusted infrastructure, so every entry to their left is ignored.
 *
 * Next.js fills X-Forwarded-For with the socket address only when the request does not already
 * carry the header, so without a trusted proxy the value may come from the client and is unusable.
 */
export function clientAddress(request: Request, hops = trustedProxyHops()): string | null {
  if (hops < 1) return null;
  const chain = (request.headers.get('x-forwarded-for') || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (chain.length < hops) return null;
  const candidate = chain[chain.length - hops].replace(/%.*$/, '');
  return isIP(candidate) ? candidate : null;
}

/**
 * Bucket used for per-address limits. One IPv6 subscriber usually controls a whole /64, so
 * rotating addresses inside it must not reset the limit.
 */
export function addressBucket(address: string): string {
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(address);
  if (mapped) return mapped[1];
  if (isIP(address) !== 6) return address;
  const [head, tail] = address.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];
  return (
    groups
      .slice(0, 4)
      .map((group) => group.padStart(4, '0'))
      .join(':') + '::/64'
  );
}

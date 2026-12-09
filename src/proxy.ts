import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy, cspHeaderName, cspMode, cspNonce } from './lib/server/csp';
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  const market = request.nextUrl.pathname.split('/')[1];
  headers.set('x-isb-market', ['us', 'do', 've'].includes(market) ? market : 'do');
  const policy = contentSecurityPolicy(cspNonce(), {
    development: process.env.NODE_ENV === 'development',
    https: (process.env.APP_URL || '').startsWith('https://'),
  });
  // Next.js takes the nonce for its own scripts from this request header in both modes.
  headers.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(cspHeaderName(cspMode()), policy);
  return response;
}
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|images|fonts|favicon.ico).*)'],
};

import { NextResponse, type NextRequest } from 'next/server';
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  const market = request.nextUrl.pathname.split('/')[1];
  headers.set('x-isb-market', ['us', 'do', 've'].includes(market) ? market : 'do');
  return NextResponse.next({ request: { headers } });
}
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|images|fonts|favicon.ico).*)'],
};

import { ZodError } from 'zod';
import { ApiError, assert } from './errors';
import { context, type Context } from './context';
import { checkOrigin, rateLimit, hash } from './security';
import { limitByAddress } from './abuse-limits';
import { marketFrom } from './validation';
import { pool } from './db';
import { products, product, markets } from './catalog';
import { register, login, logout } from './auth';
import { cart, updateCart, favorites, updateFavorite } from './cart';
import { checkout, myOrders } from './commerce';
import { courses, enrollSelf, myLearning, completeLesson, certificate } from './academy';
import { apply, myDistributor, wholesale } from './distributors';
import { newsletter, contact } from './engagement';
import { adminRoute } from './admin';
async function bodyOf(request: Request) {
  if (['GET', 'HEAD'].includes(request.method)) return {};
  assert(
    Number(request.headers.get('content-length') || 0) <= 65536,
    413,
    'Solicitud demasiado grande.',
  );
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.length;
    if (length > 65536) {
      await reader.cancel();
      throw new ApiError(413, 'Solicitud demasiado grande.');
    }
    chunks.push(part.value);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    throw new ApiError(400, 'El contenido JSON no es válido.');
  }
}
async function dispatch(ctx: Context, body: unknown) {
  const path = ctx.url.pathname
    .replace(/^\/api\/?/, '')
    .split('/')
    .filter(Boolean);
  const route = path.join('/');
  const method = ctx.request.method;
  const market = marketFrom(ctx.url);
  if (path[0] === 'admin') return adminRoute(ctx, path, body);
  if (method === 'GET') {
    if (route === 'health') {
      await pool().query('SELECT 1');
      return { ok: true, paymentMode: process.env.PAYMENT_MODE || 'test' };
    }
    if (route === 'markets') return { items: await markets() };
    if (route === 'products')
      return {
        items: await products(market, {
          query: ctx.url.searchParams.get('q') || undefined,
          category: ctx.url.searchParams.get('category') || undefined,
          sort: ctx.url.searchParams.get('sort') || undefined,
        }),
      };
    if (path[0] === 'products' && path.length === 2) return product(market, path[1]);
    if (route === 'courses') return { items: await courses(market) };
    if (path[0] === 'courses' && path.length === 2) {
      const [course] = await courses(market, path[1]);
      assert(course, 404, 'Curso no encontrado.');
      return { course };
    }
    if (route === 'auth/me') return { user: ctx.user };
    if (route === 'cart') return cart(ctx, market);
    if (route === 'favorites') return favorites(ctx, market);
    if (route === 'orders') return myOrders(ctx);
    if (route === 'learn') return myLearning(ctx);
    if (path[0] === 'certificates' && path.length === 2) return certificate(path[1]);
    if (route === 'distributors/me') return myDistributor(ctx);
    if (route === 'distributors/catalog') return wholesale(ctx, market);
  }
  if (method === 'POST') {
    if (route === 'auth/register') return register(ctx, body);
    if (route === 'auth/login') return login(ctx, body);
    if (route === 'auth/logout') return logout(ctx);
    if (route === 'cart') return updateCart(ctx, body, true);
    if (route === 'checkout') return checkout(ctx, body);
    if (route === 'favorites') return updateFavorite(ctx, body, false);
    if (route === 'enrollments') return enrollSelf(ctx, body);
    if (route === 'learn/progress') return completeLesson(ctx, body);
    if (route === 'distributors/apply') return apply(ctx, body);
    if (route === 'newsletter') return newsletter(ctx, body);
    if (route === 'contact') return contact(ctx, body);
  }
  if (method === 'PATCH' && route === 'cart') return updateCart(ctx, body, false);
  if (method === 'DELETE' && route === 'favorites') return updateFavorite(ctx, body, true);
  throw new ApiError(404, 'Ruta no encontrada.');
}
export async function handle(request: Request): Promise<Response> {
  let ctx: Context | undefined;
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Cookie',
  });
  try {
    checkOrigin(request);
    ctx = await context(request);
    if (!['GET', 'HEAD'].includes(request.method)) {
      await limitByAddress(ctx, 'mutation', 600, 3600);
      // A cart cookie issued by this very request identifies nobody yet: counting it would add
      // one row per request without limiting anything.
      if (ctx.user || !ctx.cookies.some((c) => c.startsWith('isb_cart=')))
        await rateLimit(pool(), 'mutation:' + hash(ctx.ownerKey), 180, 3600);
    }
    const result = await dispatch(ctx, await bodyOf(request));
    for (const value of ctx.cookies) headers.append('Set-Cookie', value);
    return new Response(JSON.stringify(result), { status: 200, headers });
  } catch (error) {
    let status = 500,
      message = 'No pudimos completar la solicitud. Inténtalo de nuevo.';
    if (error instanceof ApiError) {
      status = error.status;
      message = error.message;
    } else if (error instanceof ZodError) {
      status = 400;
      message =
        'Revisa los campos: ' + error.issues.map((i) => i.path.join('.') || 'solicitud').join(', ');
    } else if ((error as { code?: string })?.code === '23505') {
      status = 409;
      message = 'Ya existe un registro con estos datos.';
    } else if (['23503', '23514', '22P02'].includes((error as { code?: string })?.code || '')) {
      status = 400;
      message = 'Los datos no cumplen las condiciones del registro.';
    } else {
      console.error('API failure', {
        name: error instanceof Error ? error.name : 'unknown',
        code: (error as { code?: string })?.code,
      });
    }
    // A failed login never emits a session cookie; only the anonymous cookie may be set.
    for (const value of ctx?.cookies || [])
      if (value.startsWith('isb_cart=')) headers.append('Set-Cookie', value);
    return new Response(JSON.stringify({ error: message }), { status, headers });
  }
}

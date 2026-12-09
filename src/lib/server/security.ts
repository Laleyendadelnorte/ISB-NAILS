import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ApiError, assert } from './errors';
import { rows, type Db } from './db';
const scrypt = promisify(scryptCallback);
export type Role =
  | 'customer'
  | 'distributor'
  | 'regional_admin'
  | 'superadmin'
  | 'academy_manager'
  | 'warehouse'
  | 'catalog_manager'
  | 'order_manager'
  | 'instructor'
  | 'sales_support';
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  market: string;
  /** Set by context() for staff sessions not yet confirmed with the second factor (SEC-05a). */
  mfaPending?: boolean;
  mfaEnrolled?: boolean;
};
/** Accounts with access to the administration panel. They must confirm each session with TOTP. */
export const isStaff = (role: Role) => role !== 'customer' && role !== 'distributor';
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export const token = () => randomBytes(32).toString('base64url');
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${derived.toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [method, salt, key] = stored.split(':');
  if (method !== 'scrypt' || !salt || !key || key.length !== 128) return false;
  const actual = (await scrypt(password, salt, 64)) as Buffer;
  return timingSafeEqual(actual, Buffer.from(key, 'hex'));
}
export function checkOrigin(request: Request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  const configured = process.env.APP_URL;
  assert(configured, 503, 'El origen de la aplicación no está configurado.');
  assert(
    request.headers.get('origin') === new URL(configured).origin,
    403,
    'Origen de solicitud no permitido.',
  );
  assert(
    request.headers.get('content-type')?.toLowerCase().startsWith('application/json'),
    415,
    'Envía contenido JSON.',
  );
}
export function requireUser(user: User | null): User {
  assert(user, 401, 'Inicia sesión para continuar.');
  // Every privileged path (authorize, superadmin and instructor checks) starts here.
  assert(!user.mfaPending, 403, 'Confirma tu acceso con el código de verificación en dos pasos.');
  return user;
}
export type Permission =
  | 'overview'
  | 'catalog'
  | 'inventory'
  | 'orders'
  | 'distributors'
  | 'academy'
  | 'events'
  | 'audit'
  | 'settings';
const permissions: Record<Role, Permission[]> = {
  customer: [],
  distributor: [],
  superadmin: [
    'overview',
    'catalog',
    'inventory',
    'orders',
    'distributors',
    'academy',
    'events',
    'audit',
    'settings',
  ],
  regional_admin: [
    'overview',
    'catalog',
    'inventory',
    'orders',
    'distributors',
    'academy',
    'events',
    'audit',
    'settings',
  ],
  academy_manager: ['academy'],
  warehouse: ['inventory', 'orders'],
  catalog_manager: ['catalog'],
  order_manager: ['orders'],
  instructor: [],
  sales_support: ['distributors'],
};
export function authorize(user: User | null, permission: Permission, market: string): User {
  const actor = requireUser(user);
  assert(permissions[actor.role]?.includes(permission), 403, 'Tu rol no permite esta acción.');
  assert(
    actor.role === 'superadmin' || actor.market === market,
    403,
    'No tienes acceso a este mercado.',
  );
  return actor;
}
export async function rateLimit(db: Db, key: string, limit: number, seconds: number) {
  const [rate] = await rows(
    db,
    `INSERT INTO rate_limits(key,count,reset_at) VALUES($1,1,now()+$2*interval '1 second')
 ON CONFLICT(key) DO UPDATE SET count=CASE WHEN rate_limits.reset_at < now() THEN 1 ELSE rate_limits.count+1 END,
 reset_at=CASE WHEN rate_limits.reset_at < now() THEN now()+$2*interval '1 second' ELSE rate_limits.reset_at END RETURNING count`,
    [key, seconds],
  );
  if (rate.count > limit)
    throw new ApiError(429, 'Demasiados intentos. Inténtalo de nuevo más tarde.');
}

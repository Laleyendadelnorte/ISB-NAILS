'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  GraduationCap,
  Users,
  SlidersHorizontal,
  Activity,
  ArrowUpRight,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  Boxes,
  ChevronDown,
} from 'lucide-react';
import { adminApi, Row } from './api';
import Overview from './Overview';
import ResourcePanel from './ResourcePanel';
const sections = [
  ['overview', 'Vista general', LayoutDashboard],
  ['products', 'Productos', Package],
  ['inventory', 'Inventario', Boxes],
  ['orders', 'Pedidos', ShoppingBag],
  ['courses', 'Academia ESPROU', GraduationCap],
  ['enrollments', 'Inscripciones', Users],
  ['distributors', 'Distribuidores', Users],
  ['users', 'Equipo y accesos', ShieldCheck],
  ['events', 'Automatizaciones', Activity],
  ['audit', 'Registro de actividad', ShieldCheck],
  ['settings', 'Configuración regional', SlidersHorizontal],
] as const;
const allowed: Record<string, string[]> = {
  superadmin: sections.map((s) => s[0]),
  regional_admin: sections.map((s) => s[0]).filter((s) => s !== 'users'),
  catalog_manager: ['products'],
  order_manager: ['orders'],
  warehouse: ['inventory', 'orders'],
  academy_manager: ['courses', 'enrollments'],
  instructor: ['courses'],
  sales_support: ['distributors'],
};
export default function AdminApp() {
  const [user, setUser] = useState<Row | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [section, setSection] = useState('overview'),
    [market, setMarket] = useState('do'),
    [revision, setRevision] = useState(0),
    [open, setOpen] = useState(false);
  const load = useCallback(
    () =>
      adminApi<{ user: Row | null }>('auth/me')
        .then((d) => {
          setUser(d.user);
          if (d.user) setSection(allowed[d.user.role]?.[0] || 'overview');
          if (d.user?.market) setMarket(d.user.market);
        })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const f = new FormData(e.currentTarget);
    try {
      await adminApi<{ user: Row }>('auth/login', {
        email: f.get('email'),
        password: f.get('password'),
      });
      // auth/me also reports whether the session still needs the second factor.
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  if (loading && !user)
    return (
      <main className="admin-login">
        <div className="admin-loader" aria-label="Cargando" />
      </main>
    );
  if (!user)
    return (
      <main className="admin-login">
        <div className="admin-login-art">
          <Link href="/do" className="admin-wordmark">
            isb<span>NAILS GLOBAL</span>
          </Link>
          <div>
            <p className="admin-eyebrow">OPERACIONES · COMERCIO · EDUCACIÓN</p>
            <h1>
              Una visión global.
              <br />
              <em>Cada detalle, en tus manos.</em>
            </h1>
            <p>El espacio de gestión de ISB Nails y ESPROU.</p>
          </div>
          <p>Plataforma de pruebas · Sin cobros reales</p>
        </div>
        <form className="admin-login-form" onSubmit={login}>
          <ShieldCheck size={32} />
          <p className="admin-eyebrow">ACCESO PROFESIONAL</p>
          <h2>Bienvenido de nuevo</h2>
          <p>Accede con tu cuenta administrativa.</p>
          <label>
            Correo electrónico
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Contraseña
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && (
            <p role="alert" className="admin-error">
              {error}
            </p>
          )}
          <button className="admin-primary" disabled={loading}>
            Entrar al panel <ArrowUpRight size={17} />
          </button>
          <Link href="/do">← Volver a la tienda</Link>
        </form>
      </main>
    );
  if (user.mfaPending)
    return (
      <MfaStep
        user={user}
        onVerified={load}
        onCancel={async () => {
          await adminApi('auth/logout', {});
          setUser(null);
        }}
      />
    );
  if (['customer', 'student', 'distributor'].includes(user.role))
    return (
      <main className="admin-login">
        <div>
          <h1>Acceso administrativo requerido</h1>
          <p>Tu cuenta tiene acceso al área de clientes.</p>
          <Link href={`/${market}/account`}>Ir a mi cuenta</Link>
          <button
            className="admin-secondary"
            onClick={async () => {
              await adminApi('auth/logout', {});
              setUser(null);
            }}
          >
            Cambiar de cuenta
          </button>
        </div>
      </main>
    );
  const title = sections.find((s) => s[0] === section)?.[1];
  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${open ? 'is-open' : ''}`}>
        <Link className="admin-wordmark" href="/do">
          isb<span>NAILS GLOBAL</span>
        </Link>
        <p className="admin-nav-caption">ESPACIO DE GESTIÓN</p>
        <nav aria-label="Administración">
          {sections
            .filter((s) => allowed[user.role]?.includes(s[0]))
            .map(([id, label, Icon]) => (
              <button
                key={id}
                className={section === id ? 'is-active' : ''}
                onClick={() => {
                  setSection(id);
                  setOpen(false);
                  setError('');
                }}
              >
                <Icon size={18} />
                {label}
                {section === id && <span className="admin-nav-dot" />}
              </button>
            ))}
        </nav>
        <div className="admin-sidebar-foot">
          <span className="admin-status-dot" /> Entorno de pruebas
          <p>
            Operaciones persistentes.
            <br />
            Pagos y datos demostrativos.
          </p>
          <Link href={`/${market}`}>
            Ver tienda <ArrowUpRight size={15} />
          </Link>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <button
            className="admin-icon admin-menu"
            aria-label="Abrir menú"
            onClick={() => setOpen(!open)}
          >
            <Menu />
          </button>
          <span className="admin-breadcrumb">
            ISB Workspace <span>/</span> {title}
          </span>
          <div className="admin-top-actions">
            <label className="admin-market">
              <span className="admin-status-dot" />
              <select
                aria-label="Mercado de administración"
                value={market}
                disabled={!!user.market && user.role !== 'superadmin'}
                onChange={(e) => setMarket(e.target.value)}
              >
                <option value="do">Rep. Dominicana · DOP</option>
                <option value="us">United States · USD</option>
                <option value="ve">Venezuela · VES</option>
              </select>
              <ChevronDown size={14} />
            </label>
            <span className="admin-avatar" title={user.name}>
              {user.name?.slice(0, 2).toUpperCase()}
            </span>
            <button
              className="admin-icon"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              onClick={async () => {
                await adminApi('auth/logout', {});
                setUser(null);
              }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main className="admin-content">
          <div className="admin-page-head">
            <div>
              <p className="admin-eyebrow">
                {market === 'us'
                  ? 'ESTADOS UNIDOS'
                  : market === 've'
                    ? 'VENEZUELA'
                    : 'REPÚBLICA DOMINICANA'}{' '}
                / OPERACIONES
              </p>
              <h1>{title}</h1>
              <p>
                {section === 'overview'
                  ? `Bienvenido, ${user.name?.split(' ')[0]}. Así se mueve tu mercado.`
                  : 'Gestiona la información y las operaciones de este mercado.'}
              </p>
            </div>
            <button className="admin-secondary" onClick={() => setRevision((r) => r + 1)}>
              <RefreshCw size={15} /> Actualizar
            </button>
          </div>
          <div className="admin-demo-note">
            <span className="admin-status-dot" /> Demostración operativa · Las cifras se calculan
            desde la base de datos de pruebas.
          </div>
          {section === 'overview' ? (
            <Overview market={market} revision={revision} navigate={setSection} />
          ) : (
            <ResourcePanel section={section} market={market} revision={revision} role={user.role} />
          )}
        </main>
        <footer className="admin-footer">
          ISB Nails Global <span>{user.role} · Acceso sujeto a permisos del servidor</span>
        </footer>
      </div>
    </div>
  );
}

/** Second factor for staff sessions: enrolment on first use, then a 6-digit code per session. */
function MfaStep({
  user,
  onVerified,
  onCancel,
}: {
  user: Row;
  onVerified: () => Promise<unknown>;
  onCancel: () => Promise<void>;
}) {
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const enrolling = !user.mfaEnrolled;
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get('code') || '');
    await run(async () => {
      await adminApi(enrolling ? 'auth/mfa/enable' : 'auth/mfa/verify', { code });
      await onVerified();
    });
  }
  return (
    <main className="admin-login">
      <form className="admin-login-form" onSubmit={submit}>
        <ShieldCheck size={32} />
        <p className="admin-eyebrow">VERIFICACIÓN EN DOS PASOS</p>
        <h2>{enrolling ? 'Protege tu cuenta' : 'Confirma que eres tú'}</h2>
        {enrolling ? (
          setup ? (
            <>
              <p>
                Añade esta clave en tu aplicación de autenticación (TOTP) y escribe el código de 6
                dígitos que muestra.
              </p>
              <p>
                <code aria-label="Clave de configuración">
                  {setup.secret.match(/.{1,4}/g)?.join(' ')}
                </code>
              </p>
              <a href={setup.uri}>Abrir en la aplicación de autenticación</a>
            </>
          ) : (
            <>
              <p>Las cuentas de personal necesitan un segundo factor para entrar al panel.</p>
              <button
                type="button"
                className="admin-primary"
                disabled={busy}
                onClick={() =>
                  run(async () =>
                    setSetup(await adminApi<{ secret: string; uri: string }>('auth/mfa/setup', {})),
                  )
                }
              >
                Configurar verificación
              </button>
            </>
          )
        ) : (
          <p>Escribe el código de 6 dígitos de tu aplicación de autenticación.</p>
        )}
        {(!enrolling || setup) && (
          <>
            <label>
              Código de verificación
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </label>
            <button className="admin-primary" disabled={busy}>
              Verificar <ArrowUpRight size={17} />
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="admin-error">
            {error}
          </p>
        )}
        <button type="button" className="admin-secondary" onClick={onCancel}>
          Cerrar sesión
        </button>
      </form>
    </main>
  );
}

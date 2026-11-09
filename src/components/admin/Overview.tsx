'use client';
import { useState, useEffect } from 'react';
import {
  ArrowUpRight,
  ShoppingBag,
  Package,
  Users,
  GraduationCap,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { adminApi, Row, money } from './api';
export default function Overview({
  market,
  revision,
  navigate,
}: {
  market: string;
  revision: number;
  navigate: (s: string) => void;
}) {
  const [data, setData] = useState<Row | null>(null),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    adminApi<Row>(`admin/overview?market=${market}`)
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [market, revision]);
  if (error)
    return (
      <div role="alert" className="admin-error">
        {error}
      </div>
    );
  if (!data)
    return (
      <div className="admin-stats">
        {[1, 2, 3, 4].map((n) => (
          <div className="admin-skeleton" key={n} />
        ))}
      </div>
    );
  const m = data.metrics || {},
    currency = market === 'us' ? 'USD' : market === 've' ? 'VES' : 'DOP';
  const stats = [
    ['Ventas de prueba', money(m.revenueMinor, currency), ShoppingBag, 'orders'],
    ['Pedidos', m.orders || 0, Package, 'orders'],
    ['Clientes', m.customers || 0, Users, 'orders'],
    ['Inscripciones', m.enrollments || 0, GraduationCap, 'enrollments'],
  ] as const;
  return (
    <>
      <div className="admin-stats">
        {stats.map(([label, value, Icon, target], i) => (
          <button
            className={`admin-stat ${i === 0 ? 'admin-stat-featured' : ''}`}
            key={label}
            onClick={() => navigate(target)}
          >
            <div>
              <span>{label}</span>
              <Icon size={19} />
            </div>
            <strong>{value}</strong>
            <p>
              {i === 0
                ? 'Pedidos confirmados en este mercado'
                : 'Registros del mercado seleccionado'}{' '}
              <ArrowUpRight size={14} />
            </p>
          </button>
        ))}
      </div>
      <div className="admin-dashboard-grid">
        <section className="admin-panel">
          <div className="admin-panel-title">
            <div>
              <p className="admin-eyebrow">COMERCIO</p>
              <h2>Pedidos recientes</h2>
            </div>
            <button onClick={() => navigate('orders')} className="admin-text-button">
              Ver todos <ArrowRight size={16} />
            </button>
          </div>
          <div className="admin-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Estado</th>
                  <th>Mercado</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {(data.recentOrders || []).slice(0, 6).map((o: Row) => (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.number || o.id?.slice(0, 8)}</strong>
                      <small>{o.customerName || o.name || o.email || ''}</small>
                    </td>
                    <td>
                      <span className="admin-badge">{o.status}</span>
                    </td>
                    <td>{o.market?.toUpperCase()}</td>
                    <td>{money(o.totalMinor, o.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.recentOrders?.length && (
              <div className="admin-empty">
                <ShoppingBag size={30} />
                <h3>Aún no hay pedidos</h3>
                <p>Los pedidos del checkout de pruebas aparecerán aquí.</p>
              </div>
            )}
          </div>
        </section>
        <section className="admin-panel admin-market-summary">
          <p className="admin-eyebrow">TU OPERACIÓN</p>
          <h2>Todo conectado.</h2>
          <p>Comercio, formación y comunidad en un mismo espacio.</p>
          <button onClick={() => navigate('products')}>
            <Package size={20} />
            <span>
              Productos activos<strong>{m.products || 0}</strong>
            </span>
            <ArrowUpRight size={16} />
          </button>
          <button onClick={() => navigate('inventory')}>
            <AlertCircle size={20} />
            <span>
              Inventario bajo<strong>{m.lowStock || 0}</strong>
            </span>
            <ArrowUpRight size={16} />
          </button>
          <button onClick={() => navigate('distributors')}>
            <Users size={20} />
            <span>
              Distribuidores activos<strong>{m.distributors || 0}</strong>
            </span>
            <ArrowUpRight size={16} />
          </button>
        </section>
      </div>
      <section className="admin-panel">
        <div className="admin-panel-title">
          <div>
            <p className="admin-eyebrow">TRAZABILIDAD</p>
            <h2>Actividad reciente</h2>
          </div>
          <button onClick={() => navigate('audit')} className="admin-text-button">
            Ver registro <ArrowRight size={16} />
          </button>
        </div>
        <div className="admin-activity">
          {(data.activity || []).slice(0, 5).map((a: Row) => (
            <div key={a.id}>
              <span className="admin-activity-icon">
                <ArrowUpRight size={17} />
              </span>
              <div>
                <strong>{a.action || a.type}</strong>
                <p>{a.resourceType || a.entityType || a.market || ''}</p>
              </div>
              <time>{new Date(a.createdAt).toLocaleString('es-DO')}</time>
            </div>
          ))}
          {!data.activity?.length && (
            <p className="admin-empty">Los cambios administrativos aparecerán aquí.</p>
          )}
        </div>
      </section>
    </>
  );
}

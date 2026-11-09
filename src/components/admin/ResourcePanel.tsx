'use client';
import { useEffect, useState, useRef } from 'react';
import { Search, Plus, Download, ArrowRight, Check, X, Pencil, BookOpen } from 'lucide-react';
import { adminApi, Row, money } from './api';
import CurriculumEditor from './CurriculumEditor';
import ProductEditor from './ProductEditor';
import ImageField from './ImageField';
type Field = {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: string[];
  step?: string;
};
const productFields: Field[] = [
  { key: 'name', label: 'Nombre en español', required: true },
  { key: 'nameEn', label: 'Nombre en inglés' },
  { key: 'slug', label: 'Identificador URL', required: true },
  { key: 'sku', label: 'SKU', required: true },
  {
    key: 'category',
    label: 'Categoría',
    options: ['liquidos', 'polvos', 'geles', 'herramientas', 'consumibles', 'decoraciones'],
  },
  { key: 'description', label: 'Descripción', type: 'textarea', required: true },
  { key: 'image', label: 'Imagen local o URL aprobada' },
  {
    key: 'priceMinor',
    label: 'Precio en unidades menores (100 = 1)',
    type: 'number',
    required: true,
  },
  { key: 'stock', label: 'Existencias iniciales', type: 'number', required: true },
];
const courseFields: Field[] = [
  { key: 'title', label: 'Título', required: true },
  { key: 'slug', label: 'Identificador URL', required: true },
  { key: 'description', label: 'Descripción', type: 'textarea', required: true },
  { key: 'priceMinor', label: 'Precio en unidades menores', type: 'number', required: true },
  { key: 'modality', label: 'Modalidad', options: ['online', 'presencial', 'mixta'] },
  { key: 'level', label: 'Nivel', options: ['Inicial', 'Intermedio', 'Avanzado'] },
  { key: 'duration', label: 'Duración publicada', required: true },
];
export default function ResourcePanel({
  section,
  market,
  revision,
  role,
}: {
  section: string;
  market: string;
  revision: number;
  role: string;
}) {
  const modalRef = useRef<HTMLElement>(null);
  const [curriculum, setCurriculum] = useState<Row | null>(null);
  const [productEditor, setProductEditor] = useState<Row | null>(null);
  const [data, setData] = useState<Row[]>([]),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [loading, setLoading] = useState(true),
    [search, setSearch] = useState(''),
    [editor, setEditor] = useState<Row | null>(null),
    [busy, setBusy] = useState(false),
    [tick, setTick] = useState(0),
    [settings, setSettings] = useState<Row>({}),
    [products, setProducts] = useState<Row[]>([]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setNotice('');
    setEditor(null);
    setSearch('');
    adminApi<Row>(`admin/${section}?market=${market}`)
      .then((d) => {
        if (active) {
          setData(d.items || []);
          setSettings(d.market || {});
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    if (section === 'inventory')
      adminApi<Row>(`admin/inventory-products?market=${market}`)
        .then((d) => {
          if (active) setProducts(d.items || []);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [section, market, revision, tick]);
  useEffect(() => {
    if (!editor) return;
    const previous = document.activeElement as HTMLElement;
    const modal = modalRef.current;
    modal?.querySelector<HTMLElement>('button,input,select,textarea')?.focus();
    const listener = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditor(null);
      if (e.key === 'Tab' && modal) {
        const nodes = Array.from(
          modal.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,[href]'),
        );
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', listener);
    return () => {
      document.removeEventListener('keydown', listener);
      previous?.focus();
    };
  }, [editor]);
  const currency = market === 'us' ? 'USD' : market === 've' ? 'VES' : 'DOP';
  async function mutate(path: string, body: Row, method = 'POST') {
    setBusy(true);
    setError('');
    try {
      await adminApi(path, body, method);
      setEditor(null);
      setTick((t) => t + 1);
      setTimeout(() => setNotice('Cambios guardados correctamente.'), 150);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values: Row = Object.fromEntries(new FormData(e.currentTarget));
    for (const key of [
      'priceMinor',
      'stock',
      'delta',
      'shippingMinor',
      'taxBps',
      'minOrderQuantity',
    ])
      if (key in values) values[key] = Number(values[key]);
    values.market = market;
    if (section === 'distributors' && editor?.id)
      return mutate(
        `admin/distributors/${editor.id}`,
        { status: values.status, tier: values.tier, minOrderQuantity: values.minOrderQuantity },
        'PATCH',
      );
    if (values.nameEn === '') delete values.nameEn;
    if ('image' in values && !values.image) values.image = '/images/product-placeholder.svg';
    if (section === 'settings') return mutate('admin/settings', values, 'PATCH');
    if (section === 'products' && editor?.id)
      return mutate(
        `admin/products/${editor.id}`,
        {
          market,
          name: values.name,
          description: values.description,
          priceMinor: values.priceMinor,
        },
        'PATCH',
      );
    return mutate(`admin/${section}`, values);
  }
  function exportRows() {
    const rows = data.filter((r) => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()));
    const keys = Array.from(new Set(rows.flatMap(Object.keys))).filter(
      (k) =>
        !['password', 'passwordHash', 'token', 'session'].some((s) =>
          k.toLowerCase().includes(s.toLowerCase()),
        ),
    );
    const cell = (v: unknown) => {
      let s = typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
      if (/^[=+@-]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    const csv = [
      keys.map(cell).join(','),
      ...rows.map((r) => keys.map((k) => cell(r[k])).join(',')),
    ].join('\n');
    const url = URL.createObjectURL(
      new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `isb-${section}-${market}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  const rows = data.filter((r) => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()));
  let fields: Field[] =
    section === 'products'
      ? productFields
      : section === 'courses'
        ? courseFields
        : section === 'enrollments'
          ? [
              { key: 'email', label: 'Correo del estudiante', type: 'email', required: true },
              { key: 'courseId', label: 'ID del curso', required: true },
            ]
          : section === 'distributors'
            ? [
                { key: 'status', label: 'Estado comercial', options: ['approved', 'rejected'] },
                { key: 'tier', label: 'Nivel', options: ['standard', 'premium', 'professional'] },
                {
                  key: 'minOrderQuantity',
                  label: 'Mínimo de unidades por pedido',
                  type: 'number',
                  required: true,
                },
              ]
            : section === 'inventory'
              ? [
                  { key: 'variantId', label: 'ID de variante', required: true },
                  {
                    key: 'delta',
                    label: 'Variación (+ entrada / − salida)',
                    type: 'number',
                    required: true,
                  },
                  { key: 'reason', label: 'Motivo del ajuste', required: true },
                ]
              : [];
  if (section === 'products' && editor?.id)
    fields = productFields.filter((f) => ['name', 'description', 'priceMinor'].includes(f.key));
  const creatable =
    role !== 'instructor' && ['products', 'courses', 'enrollments', 'inventory'].includes(section);
  const labels: Record<string, string> = {
    products: 'Producto',
    courses: 'Curso',
    enrollments: 'Inscripción',
    inventory: 'Ajuste',
    distributors: 'Condiciones comerciales',
  };
  const headings: Record<string, string[]> = {
    products: ['Producto / SKU', 'Categoría', 'Precio', 'Stock', 'Acciones'],
    orders: ['Pedido / Cliente', 'Fecha', 'Total', 'Estado', 'Acciones'],
    courses: ['Curso', 'Modalidad', 'Precio', 'ID del curso', ''],
    enrollments: ['Estudiante', 'Curso', 'Progreso', 'Vencimiento', ''],
    distributors: ['Empresa / Contacto', 'Mercado', 'Estado', 'Nivel', 'Acciones'],
    inventory: ['Variante', 'Movimiento', 'Motivo', 'Fecha', ''],
    users: ['Cuenta', 'Rol', 'Mercado', 'Nuevo rol', ''],
    events: ['Evento', 'Estado', 'Intentos', 'Fecha', ''],
    audit: ['Acción', 'Recurso', 'Actor', 'Fecha', ''],
  };
  const date = (s: string) => (s ? new Date(s).toLocaleString('es-DO') : '—');
  return (
    <>
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="admin-success">
          {notice}
        </p>
      )}
      {section === 'settings' ? (
        <section className="admin-panel admin-settings">
          <h2>Condiciones del mercado</h2>
          <p>
            Valores de demostración configurables. Requieren validación comercial antes de operar.
          </p>
          <form onSubmit={save}>
            <label>
              Entrega · unidades menores
              <input
                type="number"
                name="shippingMinor"
                min="0"
                key={settings.shippingMinor}
                defaultValue={settings.shippingMinor || 0}
                required
              />
            </label>
            <label>
              Impuesto · puntos básicos (100 = 1%)
              <input
                type="number"
                name="taxBps"
                min="0"
                max="10000"
                key={settings.taxBps}
                defaultValue={settings.taxBps || 0}
                required
              />
            </label>
            <label>
              Correo regional
              <input
                type="email"
                name="contactEmail"
                key={settings.contactEmail}
                defaultValue={settings.contactEmail || ''}
                required
              />
            </label>
            <button className="admin-primary" disabled={busy || loading}>
              Guardar configuración <Check size={16} />
            </button>
          </form>
        </section>
      ) : (
        <section className="admin-panel">
          <div className="admin-resource-toolbar">
            <label className="admin-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar en los registros…"
                aria-label="Buscar registros"
              />
            </label>
            <div>
              <button className="admin-secondary" onClick={exportRows} disabled={!rows.length}>
                <Download size={15} /> Exportar
              </button>
              {creatable && (
                <button className="admin-primary" onClick={() => setEditor({})}>
                  <Plus size={16} />
                  {section === 'inventory'
                    ? 'Ajustar inventario'
                    : `Crear ${labels[section].toLowerCase()}`}
                </button>
              )}
            </div>
          </div>
          {loading ? (
            <div className="admin-skeleton admin-table-skeleton" />
          ) : (
            <div className="admin-table-scroll">
              <table>
                <thead>
                  <tr>
                    {(headings[section] || []).map((h, i) => (
                      <th key={i}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id || i}>
                      {section === 'products' ? (
                        <>
                          <td>
                            <div className="admin-product-cell">
                              {r.image && <img src={r.image} alt="" />}
                              <span>
                                <strong>{r.name}</strong>
                                <small>{r.variants?.[0]?.sku || r.sku}</small>
                              </span>
                            </div>
                          </td>
                          <td>{r.category}</td>
                          <td>{money(r.priceMinor, r.currency || currency)}</td>
                          <td>
                            <span className={`admin-badge ${r.stock < 5 ? 'warning' : ''}`}>
                              {r.stock ?? '—'}
                            </span>
                          </td>
                          <td>
                            <button
                              className="admin-icon"
                              aria-label={`Editar ${r.name}`}
                              onClick={() => setProductEditor(r)}
                            >
                              <Pencil size={16} />
                            </button>
                          </td>
                        </>
                      ) : section === 'orders' ? (
                        <>
                          <td>
                            <strong>{r.number || r.id?.slice(0, 8)}</strong>
                            <small>{r.name || r.email || r.customerName}</small>
                          </td>
                          <td>{date(r.createdAt)}</td>
                          <td>{money(r.totalMinor, r.currency)}</td>
                          <td>
                            <span className="admin-badge">{r.status}</span>
                          </td>
                          <td>
                            <select
                              aria-label={`Estado ${r.number}`}
                              value={r.status}
                              disabled={busy}
                              onChange={(e) =>
                                mutate(`admin/orders/${r.id}`, { status: e.target.value }, 'PATCH')
                              }
                            >
                              <option value={r.status}>{r.status}</option>
                              {['processing', 'shipped', 'delivered', 'cancelled']
                                .filter((s) => s !== r.status)
                                .map((s) => (
                                  <option key={s}>{s}</option>
                                ))}
                            </select>
                          </td>
                        </>
                      ) : section === 'courses' ? (
                        <>
                          <td>
                            <strong>{r.title}</strong>
                            <small>{r.level}</small>
                          </td>
                          <td>{r.modality}</td>
                          <td>{money(r.priceMinor, r.currency || currency)}</td>
                          <td>
                            <code>{r.id}</code>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                className="admin-icon"
                                aria-label={`Contenido de ${r.title}`}
                                onClick={() => setCurriculum(r)}
                              >
                                <BookOpen size={17} />
                              </button>
                              <a
                                className="admin-icon"
                                href={`/${market}/academy/${r.slug}`}
                                aria-label={`Ver ${r.title}`}
                              >
                                <ArrowRight size={16} />
                              </a>
                            </div>
                          </td>
                        </>
                      ) : section === 'enrollments' ? (
                        <>
                          <td>
                            {r.email || r.studentEmail || r.userId}
                            <small>{r.name || r.studentName}</small>
                          </td>
                          <td>{r.courseTitle || r.courseId}</td>
                          <td>{r.progress ?? 0}%</td>
                          <td>{date(r.expiresAt)}</td>
                          <td />
                        </>
                      ) : section === 'distributors' ? (
                        <>
                          <td>
                            <strong>{r.businessName}</strong>
                            <small>{r.email}</small>
                          </td>
                          <td>{r.market?.toUpperCase()}</td>
                          <td>
                            <span className="admin-badge">{r.status}</span>
                          </td>
                          <td>{r.tier || '—'}</td>
                          <td>
                            {role !== 'sales_support' && (
                              <button
                                className="admin-icon"
                                aria-label={`Gestionar ${r.businessName}`}
                                onClick={() =>
                                  setEditor({
                                    ...r,
                                    status: r.status === 'pending' ? 'approved' : r.status,
                                    minOrderQuantity: r.minOrderQuantity || 6,
                                  })
                                }
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                            {r.status === 'pending' && role !== 'sales_support' && (
                              <div className="admin-row-actions">
                                <button
                                  title="Aprobar"
                                  aria-label={`Aprobar ${r.businessName}`}
                                  className="admin-icon"
                                  disabled={busy}
                                  onClick={() =>
                                    mutate(
                                      `admin/distributors/${r.id}`,
                                      { status: 'approved', tier: 'professional' },
                                      'PATCH',
                                    )
                                  }
                                >
                                  <Check size={17} />
                                </button>
                                <button
                                  title="Rechazar"
                                  aria-label={`Rechazar ${r.businessName}`}
                                  className="admin-icon"
                                  disabled={busy}
                                  onClick={() =>
                                    mutate(
                                      `admin/distributors/${r.id}`,
                                      { status: 'rejected' },
                                      'PATCH',
                                    )
                                  }
                                >
                                  <X size={17} />
                                </button>
                              </div>
                            )}
                          </td>
                        </>
                      ) : section === 'inventory' ? (
                        <>
                          <td>
                            <strong>{r.sku || r.variantName || r.variantId}</strong>
                          </td>
                          <td>
                            <span className="admin-badge">
                              {r.delta > 0 ? '+' : ''}
                              {r.delta ?? r.quantity}
                            </span>
                          </td>
                          <td>{r.reason}</td>
                          <td>{date(r.createdAt)}</td>
                          <td />
                        </>
                      ) : section === 'users' ? (
                        <>
                          <td>
                            <strong>{r.name}</strong>
                            <small>{r.email}</small>
                          </td>
                          <td>{r.role}</td>
                          <td>{r.market?.toUpperCase()}</td>
                          <td>
                            <select
                              aria-label={`Rol de ${r.email}`}
                              value={r.role}
                              disabled={busy}
                              onChange={(e) =>
                                mutate(
                                  `admin/users/${r.id}`,
                                  { role: e.target.value, market: r.market },
                                  'PATCH',
                                )
                              }
                            >
                              {[
                                'customer',
                                'distributor',
                                'regional_admin',
                                'catalog_manager',
                                'order_manager',
                                'warehouse',
                                'academy_manager',
                                'instructor',
                                'sales_support',
                                'superadmin',
                              ].map((role) => (
                                <option key={role}>{role}</option>
                              ))}
                            </select>
                          </td>
                          <td />
                        </>
                      ) : section === 'events' ? (
                        <>
                          <td>
                            <strong>{r.type || r.eventType}</strong>
                            <small>{r.id}</small>
                          </td>
                          <td>
                            <span className="admin-badge">{r.status}</span>
                          </td>
                          <td>{r.attempts || 0}</td>
                          <td>{date(r.createdAt)}</td>
                          <td />
                        </>
                      ) : (
                        <>
                          <td>
                            <strong>{r.action}</strong>
                          </td>
                          <td>
                            {r.resourceType || r.entityType}
                            <small>{r.resourceId || r.entityId}</small>
                          </td>
                          <td>{r.actorEmail || r.actorId || r.userId || 'Sistema'}</td>
                          <td>{date(r.createdAt)}</td>
                          <td />
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && (
                <div className="admin-empty">
                  <Search size={28} />
                  <h3>{search ? 'Sin coincidencias' : 'Todavía no hay registros'}</h3>
                  <p>
                    {search
                      ? 'Prueba otra búsqueda.'
                      : 'Las operaciones de este mercado aparecerán aquí.'}
                  </p>
                </div>
              )}
            </div>
          )}
          <div className="admin-table-footer">
            {rows.length} registros · {market.toUpperCase()}
            <span>Datos persistentes del entorno de pruebas</span>
          </div>
        </section>
      )}
      {productEditor && (
        <ProductEditor
          initial={productEditor}
          market={market}
          onClose={() => setProductEditor(null)}
          onSaved={() => setTick((t) => t + 1)}
        />
      )}{' '}
      {curriculum && (
        <CurriculumEditor
          course={curriculum}
          market={market}
          canManage={role !== 'instructor'}
          onClose={() => setCurriculum(null)}
        />
      )}{' '}
      {editor && (
        <div className="admin-modal-backdrop" onClick={() => setEditor(null)}>
          <section
            ref={modalRef}
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-title"
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              <div>
                <p className="admin-eyebrow">{market.toUpperCase()} · GESTIÓN</p>
                <h2 id="editor-title">
                  {editor.id ? 'Editar' : section === 'inventory' ? 'Nuevo' : 'Crear'}{' '}
                  {labels[section]?.toLowerCase()}
                </h2>
              </div>
              <button
                className="admin-icon"
                aria-label="Cerrar formulario"
                onClick={() => setEditor(null)}
              >
                <X />
              </button>
            </header>
            <form onSubmit={save}>
              {fields
                .filter((f) => f.key !== 'image')
                .map((f) => (
                  <label key={f.key}>
                    {f.label}
                    {f.key === 'variantId' && products.length ? (
                      <select name={f.key} required>
                        <option value="">Seleccionar producto y variante</option>
                        {products.flatMap((p) =>
                          (p.variants || []).map((v: Row) => (
                            <option key={v.id} value={v.id}>
                              {p.name} · {v.name} · {v.sku}
                            </option>
                          )),
                        )}
                      </select>
                    ) : f.type === 'textarea' ? (
                      <textarea
                        name={f.key}
                        required={f.required}
                        defaultValue={editor[f.key] || ''}
                        rows={3}
                      />
                    ) : f.options ? (
                      <select name={f.key} defaultValue={editor[f.key] || f.options[0]}>
                        {f.options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        name={f.key}
                        type={f.type || 'text'}
                        required={f.required}
                        defaultValue={
                          editor[f.key] ??
                          (f.key === 'image' ? '/images/product-placeholder.svg' : '')
                        }
                        min={f.key === 'delta' ? undefined : f.type === 'number' ? 0 : undefined}
                      />
                    )}
                  </label>
                ))}
              {section === 'products' && <ImageField market={market} />}{' '}
              {error && (
                <p className="admin-error" role="alert">
                  {error}
                </p>
              )}
              <button className="admin-primary" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar'} <Check size={16} />
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

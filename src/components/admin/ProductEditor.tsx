'use client';
import { useEffect, useRef, useState } from 'react';
import { X, Plus, Check, Pencil } from 'lucide-react';
import { adminApi, Row, money } from './api';
import ImageField from './ImageField';
export default function ProductEditor({
  initial,
  market,
  onClose,
  onSaved,
}: {
  initial: Row;
  market: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [product, setProduct] = useState(initial),
    [variant, setVariant] = useState<Row | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('');
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const nodes = Array.from(
            ref.current?.querySelectorAll<HTMLElement>(
              'button:not(:disabled),input,select,textarea',
            ) || [],
          ),
          first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      previous?.focus();
    };
  }, [onClose]);
  async function save(path: string, body: Row, method = 'PATCH') {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminApi(path, body, method);
      const d = await adminApi<Row>(`admin/products?market=${market}`);
      setProduct(d.items.find((p: Row) => p.id === product.id));
      setVariant(null);
      setNotice('Producto actualizado.');
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin-modal-backdrop">
      <section
        className="admin-modal admin-curriculum"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-editor-title"
      >
        <header>
          <div>
            <p className="admin-eyebrow">{market.toUpperCase()} · CATÁLOGO</p>
            <h2 id="product-editor-title">{product.name}</h2>
          </div>
          <button className="admin-icon" aria-label="Cerrar producto" onClick={onClose}>
            <X />
          </button>
        </header>
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="admin-success" role="status">
            {notice}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void save(`admin/products/${product.id}`, {
              market,
              name: f.get('name'),
              nameEn: f.get('nameEn') || undefined,
              description: f.get('description'),
              category: f.get('category'),
              image: f.get('image'),
              images: String(f.get('images'))
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean),
              active: f.get('active') === 'on',
            });
          }}
        >
          <label>
            Nombre en español
            <input name="name" defaultValue={product.name} required />
          </label>
          <label>
            Nombre en inglés
            <input name="nameEn" defaultValue={product.nameEn || ''} />
          </label>
          <label>
            Descripción
            <textarea
              name="description"
              defaultValue={product.description}
              minLength={10}
              required
            />
          </label>
          <label>
            Categoría
            <input name="category" defaultValue={product.category} required />
          </label>
          <label>
            Disponible
            <input name="active" type="checkbox" defaultChecked={product.active !== false} />
          </label>
          <ImageField market={market} initial={product.image} />
          <label>
            Galería: una ruta por línea
            <textarea name="images" rows={3} defaultValue={(product.images || []).join('\n')} />
          </label>
          <button disabled={busy} className="admin-primary">
            Guardar producto <Check size={15} />
          </button>
        </form>
        <div className="admin-curriculum-list">
          <h3>Variantes y precios</h3>
          {product.variants?.map((v: Row) => (
            <button key={v.id} className="admin-lesson-row" onClick={() => setVariant(v)}>
              <span>
                {v.name} · {v.sku}
                <small>
                  {' '}
                  · {money(v.priceMinor, product.currency)} · Stock {v.stock}
                  {v.active === false ? ' · Desactivada' : ''}
                </small>
              </span>
              <Pencil size={14} />
            </button>
          ))}
          <button className="admin-text-button" onClick={() => setVariant({})}>
            <Plus size={15} /> Crear variante
          </button>
        </div>
        {variant && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const body: Row = {
                market,
                name: f.get('name'),
                size: f.get('size') || null,
                color: f.get('color') || null,
                priceMinor: Number(f.get('priceMinor')),
                wholesalePriceMinor: f.get('wholesalePriceMinor')
                  ? Number(f.get('wholesalePriceMinor'))
                  : null,
              };
              if (!variant.id) {
                body.productId = product.id;
                body.sku = f.get('sku');
                body.stock = Number(f.get('stock'));
                if (body.size === null) delete body.size;
                if (body.color === null) delete body.color;
              } else body.active = f.get('active') === 'on';
              void save(
                variant.id ? `admin/variants/${variant.id}` : 'admin/variants',
                body,
                variant.id ? 'PATCH' : 'POST',
              );
            }}
          >
            <label>
              Nombre de variante
              <input name="name" defaultValue={variant.name || ''} required />
            </label>
            {!variant.id && (
              <label>
                SKU
                <input name="sku" required />
              </label>
            )}
            <label>
              Presentación
              <input name="size" defaultValue={variant.size || ''} />
            </label>
            <label>
              Color
              <input name="color" defaultValue={variant.color || ''} />
            </label>
            <label>
              Precio minorista (unidades menores)
              <input
                name="priceMinor"
                type="number"
                min="0"
                defaultValue={variant.priceMinor || 0}
                required
              />
            </label>
            <label>
              Precio mayorista (unidades menores)
              <input
                name="wholesalePriceMinor"
                type="number"
                min="0"
                defaultValue={variant.wholesalePriceMinor ?? ''}
              />
            </label>
            {!variant.id ? (
              <label>
                Stock inicial
                <input name="stock" type="number" min="0" defaultValue={0} required />
              </label>
            ) : (
              <label>
                Variante disponible
                <input name="active" type="checkbox" defaultChecked={variant.active !== false} />
              </label>
            )}
            <button className="admin-primary" disabled={busy}>
              Guardar variante <Check size={15} />
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

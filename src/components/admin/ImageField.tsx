'use client';
import { useState } from 'react';
import { Upload } from 'lucide-react';
import { adminApi, Row } from './api';
export default function ImageField({
  market,
  initial = '/images/product-placeholder.svg',
  name = 'image',
}: {
  market: string;
  initial?: string;
  name?: string;
}) {
  const [value, setValue] = useState(initial),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function upload(file: File) {
    setError('');
    if (file.size > 1048576) {
      setError('Máximo 1 MB por imagen.');
      return;
    }
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      let binary = '';
      for (const b of new Uint8Array(bytes)) binary += String.fromCharCode(b);
      const d = await adminApi<Row>('admin/media', {
        market,
        contentType: file.type,
        base64: btoa(binary),
      });
      setValue(d.file.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin-image-field">
      <span>Imagen de producto</span>
      <img src={value} alt="Vista previa del producto" />
      <label className="admin-secondary">
        <Upload size={15} />
        {busy ? 'Subiendo…' : 'Subir imagen'}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </label>
      <label>
        Ruta de imagen
        <input name={name} value={value} onChange={(e) => setValue(e.target.value)} required />
      </label>
      <small>PNG, JPEG o WebP · máximo 1 MB</small>
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
    </div>
  );
}

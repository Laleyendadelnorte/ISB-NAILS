import Link from 'next/link';
export default function NotFound() {
  return (
    <main style={{ maxWidth: 700, margin: '15vh auto', padding: 24 }}>
      <p>ISB NAILS GLOBAL</p>
      <h1>Página no encontrada / Page not found</h1>
      <p>Explora la tienda y la academia desde el inicio.</p>
      <Link href="/do">Volver al inicio / Back home →</Link>
    </main>
  );
}

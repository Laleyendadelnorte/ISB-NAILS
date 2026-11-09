Esta entrega unifica tienda regional, academia ESPROU, distribuidores y administración en una aplicación Next.js con PostgreSQL. Permite navegar US/DO/VE con catálogos y monedas independientes, crear un carrito persistente y confirmar un pedido de prueba con precios calculados en servidor, bloqueo de inventario e idempotencia. Incluye inscripción académica, lecciones protegidas, progreso/certificado demo y aprobación B2B con autorización real.

El panel administra productos/variantes/imágenes, stock, pedidos, cursos/currículo/instructores, distribuidores y permisos regionales, con auditoría y outbox. El diseño responsive usa fuentes locales e identifica los datos demostrativos. Se conserva el historial inicial y main permanece sin modificar.

Validación: consultar docs/TEST_REPORT.md y docs/PERFORMANCE.md para comandos, resultados y límites medidos. Incluye migraciones, seed idempotente, pruebas PostgreSQL y Playwright, lockfile y CI preparado.

No habilita cobros/envíos reales. Siguen pendientes proveedores externos, políticas comerciales y legales aprobadas, recuperación de cuenta/MFA y capacidades avanzadas de LMS/ERP descritas en docs/IMPLEMENTATION_STATUS.md. La entrega sirve para validación funcional y auditoría; no declara producción comercial completa.

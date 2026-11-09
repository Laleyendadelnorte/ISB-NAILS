# Arquitectura / decisión inicial — 2026-11-09
Aplicación modular Next.js App Router, TypeScript y PostgreSQL. Un despliegue; módulos independientes por dominio. React para interacción; renderizado del servidor para páginas regionales. SQL parametrizado con `pg`, migraciones SQL versionadas y transacciones explícitas; sin ORM para evitar complejidad de generación. Dinero entero en unidades menores. No cambio de moneda implícito.

Rutas `/us`, `/do`, `/ve` + `/shop`, `/product/[slug]`, `/academy`, `/academy/[slug]`, `/learn`, `/distributors`, `/about`, `/contact`, `/account`, `/cart`, `/checkout`, `/favorites`. Administración `/admin`. APIs `/api/*` comparten sesión HttpOnly y comprobación de origen. Mercados: us/en-US/USD, do/es-DO/DOP, ve/es-VE/VES. Precios independientes de demostración, nunca tipos de cambio.

Autorización servidor por rol, recurso y mercado. Cookies opacas hasheadas en DB, contraseñas scrypt, expiración de sesión, límites de intentos. Escrituras administrativas auditadas. Inventario y checkout atómicos; idempotencia. Pagos exclusivamente adaptador de pruebas sin tarjetas. Proveedores reales requieren credenciales y validación empresarial. Eventos outbox persistidos dentro de transacciones, entregas externas deshabilitadas por defecto.

Separación: `src/lib/server` servicios backend; `database` migración/seed; `src/components/store` UX pública; `src/components/admin` consola; `src/lib/contracts.ts` contrato compartido. Datos privados y credenciales fuera del repositorio.

Los proyectos Octofo y Adoco no están presentes en el workspace. No se atribuyen convenciones a esos proyectos.

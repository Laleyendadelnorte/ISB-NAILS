# Arquitectura / decisión inicial — 2026-11-09
Aplicación modular Next.js App Router, TypeScript y PostgreSQL. Un despliegue; módulos independientes por dominio. React para interacción; renderizado del servidor para páginas regionales. SQL parametrizado con `pg`, migraciones SQL versionadas y transacciones explícitas; sin ORM para evitar complejidad de generación. Dinero entero en unidades menores. No cambio de moneda implícito.

Rutas `/us`, `/do`, `/ve` + `/shop`, `/product/[slug]`, `/academy`, `/academy/[slug]`, `/learn`, `/distributors`, `/about`, `/contact`, `/account`, `/cart`, `/checkout`, `/favorites`. Administración `/admin`. APIs `/api/*` comparten sesión HttpOnly y comprobación de origen. Mercados: us/en-US/USD, do/es-DO/DOP, ve/es-VE/VES. Precios independientes de demostración, nunca tipos de cambio.

Autorización servidor por rol, recurso y mercado. Cookies opacas hasheadas en DB, contraseñas scrypt, expiración de sesión, límites de intentos. Escrituras administrativas auditadas. Inventario y checkout atómicos; idempotencia. Pagos exclusivamente adaptador de pruebas sin tarjetas. Proveedores reales requieren credenciales y validación empresarial. Eventos outbox persistidos dentro de transacciones, entregas externas deshabilitadas por defecto.

Separación: `src/lib/server` servicios backend; `database` migración/seed; `src/components/store` UX pública; `src/components/admin` consola; `src/lib/store-types.ts` tipos de la interfaz; `docs/API_CONTRACT.md` contrato de integración. Datos privados y credenciales fuera del repositorio.

Los proyectos Octofo y Adoco no están presentes en el workspace. No se atribuyen convenciones a esos proyectos.

## Decisiones de implementación

Los productos son registros regionales con variantes propias. No se asume un maestro común entre los sistemas históricos. Idioma, moneda y mercado se guardan por separado; los textos de interfaz viven en i18n.ts. Las fichas y el catálogo público combinan HTML de servidor y consultas del cliente; las acciones transaccionales siempre llegan al servidor. No hay caché compartida de respuestas privadas.

Los medios pequeños se almacenan persistentemente en PostgreSQL mediante una interfaz de almacenamiento reemplazable. El adaptador S3 queda pendiente de proveedor autorizado. Los cursos físicos/productos no comparten una línea de compra: la inscripción tiene su propia transacción y control de acceso.

Se eligió CSS para animaciones y microinteracciones: no se añade Motion, GSAP ni WebGL sin un beneficio medible. Las fuentes WOFF2 son variables locales; se comparte un archivo por familia y se precargan los dos recursos críticos. La aplicación funciona como servicio systemd en una máquina separada del workspace de edición.

Las fichas inexistentes se resuelven antes de emitir cabeceras. Se desactiva el streaming de metadatos (`htmlLimitedBots: /.*/`) y se usan skeletons dentro de cada consulta real, sin un `loading.tsx` ancestral que envíe un 200 prematuro. La elección sigue la [documentación oficial de Next.js](https://nextjs.org/docs/app/api-reference/config/next-config-js/htmlLimitedBots); el estado HTTP se verificó por petición real. El sitemap consulta productos/cursos activos en PostgreSQL.

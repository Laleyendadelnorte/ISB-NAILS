# Estado de backend

La implementación usa PostgreSQL real y servicios separados en `src/lib/server`. La ruta Next.js `src/app/api/[...path]/route.ts` adapta el contrato HTTP y ejecuta solo en Node. No importa secretos ni código de base de datos en componentes de navegador.

Implementado: catálogo regional, registro/inicio/cierre de sesión, carritos/favoritos persistentes, checkout atómico de prueba e idempotencia, historial de pedidos, inventario y transiciones administrativas, aprobación de distribuidores y precios mayoristas con mínimo de pedido, cursos/módulos/lecciones con editor de currículo e instructor asignado, inscripciones/progreso/certificados, newsletter/contacto con consentimiento, auditoría y outbox.

## Autorización

| Rol | Capacidades administrativas |
| --- | --- |
| superadmin | Todas, en cualquier mercado |
| regional_admin | Todas, solo en su mercado |
| catalog_manager | Productos de su mercado |
| order_manager | Pedidos de su mercado |
| warehouse | Inventario y preparación/envío/entrega de su mercado; no cancelación |
| academy_manager | Cursos e inscripciones de su mercado |
| sales_support | Lectura de solicitudes de distribuidores de su mercado; no aprobación |
| instructor | Lectura y edición de currículo exclusivamente de cursos asignados en su mercado; sin asignar roles o instructores |
| distributor | Cuenta de cliente; precios mayoristas solo con aprobación activa por mercado |
| customer | Recursos propios y compra/aprendizaje |

Las decisiones se comprueban en el servidor por acción y mercado. El parámetro de un mercado distinto no amplía permisos. Las actualizaciones por UUID comprueban el mercado del recurso. La contraseña usa scrypt con sal aleatoria. La sesión es HttpOnly/SameSite=Lax y solo guarda el hash de su token en la base de datos. `SESSION_SECURE=true` fuerza Secure; sin override se activa cuando `APP_URL` es HTTPS. `SESSION_SECURE=false` se reserva para desarrollo HTTP.

Las mutaciones exigen `Origin` exacto de `APP_URL`, JSON y cuerpo máximo de 64 KiB. Los límites de intentos se persisten por cuenta/correo y propietario. Los errores muestran mensajes legibles sin SQL ni secretos. La gestión de usuarios/roles está limitada a superadministración y prohíbe quitarse a sí mismo ese rol. Cambiar el mercado o rol de un instructor revoca las asignaciones incompatibles. Los endpoints son `no-store` y no se habilita CORS genérico. El límite por cookie no sustituye a un control de abuso de red en el proxy público.

## Entorno

`DATABASE_URL` y `APP_URL` son necesarios para operar. `PAYMENT_MODE` debe ser `test` (también es el valor por defecto). `SESSION_SECURE` es opcional. `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD` se usan solo al crear el administrador. Los scripts de migración y seed cargan `.env.local`/`.env` y preservan variables del proceso.

Dependencias: `pg`, `zod`, runtime Node 22+; desarrollo `@types/pg`, `@types/node`, `tsx`, `vitest`. Scripts previstos en package.json del coordinador: `db:migrate`, `db:seed`, `test`, `typecheck`.

## Validación y límites

Pruebas de unidad y PostgreSQL en `tests/backend/`. La integración crea su propio esquema efímero cuando se suministra `TEST_DATABASE_URL`; no debe informarse como ejecutada si fue omitida. La validación final ejecutó 24 pruebas backend (15 de PostgreSQL y 9 de seguridad), más 2 de integraciones de medios/outbox: 26 aprobadas. Las tres migraciones se aplicaron y la compilación de producción pasó. Resultados y alcance detallados en TEST_REPORT.md.

Las limitaciones comerciales y de academia están descritas en `COMMERCE.md` y `ACADEMY.md`. También quedan pendientes recuperación/verificación de correo, MFA, paginación extensa y retención operativa. El contrato de overview trabaja por mercado y no suma monedas diferentes; no implementa el selector opcional `market=all`. Las condiciones demo se conservan en base de datos y API. No se ha conectado un pago real ni se ha importado contenido ajeno arbitrario.

# Base de datos

PostgreSQL 15+ almacena el estado real de la aplicación. Las transacciones usan `pg`; no hay almacenamiento en memoria para pedidos, sesiones, carritos, favoritos o aprendizaje. El dinero se guarda como enteros en unidades menores y cada pedido conserva su moneda. Los precios DOP, USD y VES son independientes.

## Instalación y migraciones

Requiere Node.js 22+, dependencias del proyecto y `DATABASE_URL`. Los scripts cargan `.env.local` y `.env`; las variables suministradas por el proceso prevalecen. Desde la raíz:

```sh
npm run db:migrate
npm run db:seed
```

`database/migrate.ts` aplica en orden los archivos de `database/migrations/`, registra su checksum en `schema_migrations`, serializa ejecuciones con advisory lock y aplica cada archivo en una transacción. Una migración aplicada es inmutable: cualquier cambio exige una migración nueva. No hay comando automático de borrado o rollback destructivo.

El seed usa una transacción y un lock propio. Inserta registros faltantes sin sobrescribir precios, stock, contenido o configuración existentes. Crea 3 mercados, 15 productos, 6 cursos y un cupón `DEMO10` por mercado. Precios, tamaños, stock, envío, impuestos y lecciones son ejemplos expresamente identificados. El seed inicial configura impuestos en cero; eso no representa una evaluación tributaria.

El administrador se crea únicamente si existe `SEED_ADMIN_PASSWORD` de al menos 12 caracteres. `SEED_ADMIN_EMAIL` identifica la cuenta; el valor de reserva es `admin@example.invalid`. No hay contraseña predeterminada. Si el correo ya existe, no se restablece su contraseña ni se eleva su rol. Retirar la variable de contraseña después de provisionar la cuenta reduce su exposición operativa.

## Modelo

| Dominio | Tablas |
| --- | --- |
| Región e identidad | markets, users, sessions, rate_limits |
| Catálogo e inventario | products, variants, inventory_movements |
| Compra | carts, cart_items, favorites, coupons, orders, order_items |
| Academia | courses (con instructor_id), course_modules, lessons, enrollments, lesson_progress, certificates |
| Distribución | distributor_applications, distributor_accounts |
| Comunicación | newsletter_subscriptions, contact_messages, outbox_events |
| Trazabilidad | audit_logs, schema_migrations |

La migración 003 del coordinador añade la persistencia de imágenes en PostgreSQL `bytea`. Las rutas específicas de medios y su adaptador pertenecen al módulo `src/lib/media-storage.ts`; no usan un directorio temporal de uploads. S3 queda pendiente de configurar un proveedor autorizado.

Las claves UUID se generan en PostgreSQL. Los productos y cursos pertenecen a un mercado; existen claves compuestas para impedir favoritos e inscripciones de mercados incompatibles. Un SKU es único globalmente. Una inscripción es única por persona y curso. Una sesión guarda solamente el hash SHA-256 de un token aleatorio de 256 bits y vence a los siete días.

Los `CHECK` impiden inventario negativo, pedidos sin mercado, cantidades inválidas y totales inconsistentes. La aplicación además valida la pertenencia regional de cada variante y acción. El precio histórico queda copiado en `order_items`; cambios posteriores del catálogo no modifican pedidos existentes.

## Pruebas

```sh
npx vitest run tests/backend/security.test.ts
TEST_DATABASE_URL="$DATABASE_URL" npx vitest run tests/backend/integration.test.ts
```

Las pruebas de integración requieren PostgreSQL y permisos para crear un esquema. Crean un esquema aleatorio `isb_test_<uuid>`, aplican la migración allí y lo eliminan al terminar. No reinician ni truncan las tablas de la aplicación. Sin `TEST_DATABASE_URL` se omiten explícitamente. Incluyen checkout concurrente, reintentos idempotentes, rollback ante stock insuficiente, aislamiento regional, cancelación única, autorización mayorista y certificados concurrentes.

## Operación pendiente de producción

Definir retención de sesiones/rate limits/eventos, backups y recuperación, rotación de secretos, monitoreo y límites en el proxy de entrada. Los índices iniciales cubren sesiones, inventario relacionado, pedidos por mercado/usuario y eventos pendientes. La paginación de administración está limitada a los 200 registros recientes y debe ampliarse para grandes volúmenes.

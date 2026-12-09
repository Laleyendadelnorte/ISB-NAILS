# Instalación y despliegue

## Requisitos
Node.js 22, npm y PostgreSQL 17. Lockfile versionado. Versiones exactas verificadas en package.json. Arquitectura Next.js 16 con React 19; consultar notas de compatibilidad al actualizar. No copiar `.env` ni secretos a GitHub.

```bash
npm ci
cp .env.example .env
# Configurar DATABASE_URL, APP_URL y contraseña administrativa antes de continuar.
npm run db:migrate
npm run db:seed
npm run dev
```

Para PostgreSQL local opcional: `POSTGRES_PASSWORD='<valor privado>' docker compose up -d database`; configurar la misma contraseña en DATABASE_URL. Compose solo abre 127.0.0.1. La alternativa sin Docker es PostgreSQL instalado como servicio.

`db:migrate` aplica SQL en orden con checksum y bloqueo; nunca editar una migración aplicada. `db:seed` carga tres mercados y datos demo conservando precios, inventario, contraseñas y permisos existentes. SEED_ADMIN_PASSWORD se exige para crear el administrador inicial y no se imprime. Si el correo existe no se eleva su rol ni se restablece su clave.

## Producción técnica / demostración
```bash
npm run typecheck
npm test
npm run build
npm start
```

Ejecutar como servicio persistente con WorkingDirectory del proyecto y EnvironmentFile privado. APP_URL debe ser el origen HTTPS exacto del navegador, porque las mutaciones comprueban Origin. SESSION_SECURE=true en HTTPS, false únicamente en desarrollo HTTP. PAYMENT_MODE=test; modo live falla cerrado. INDEXABLE=false hasta aprobación de contenidos y dominio productivo. El proxy debe preservar el host y soportar Next.js.

El workspace usa máquina A5F6RU (4 GB), PostgreSQL local y servicio `isb-global.service`. La aplicación se vincula a loopback y el endpoint HTTPS de Solid la publica. El código editable se conserva en `/workspace/isb-nails-global` en el workspace principal y se sincroniza a la máquina de ejecución. Los archivos privados se mantienen fuera del control de versiones. No se tocaron los servidores originales.

## Verificación
```bash
npm run typecheck
TEST_DATABASE_URL="$DATABASE_URL" npm test
TEST_BASE_URL=http://localhost:3000 npm run test:e2e
```

Las pruebas de integración crean un esquema aleatorio y lo eliminan; requieren permiso CREATE SCHEMA. Las pruebas e2e usan registros demostrativos nuevos; usar un entorno de pruebas. Instalar Chromium con `npx playwright install --with-deps chromium` o indicar CHROME_PATH. Para probar un endpoint HTTPS con sesiones seguras, TEST_BASE_URL debe coincidir con APP_URL.

## Roles de base de datos

La aplicación no debe conectarse como superusuario ni como propietaria del esquema. La migración `005` crea el rol de grupo `isb_app` (sin login), le concede solo lectura y escritura de filas, también en las tablas que creen migraciones posteriores, y deja `audit_logs` en modo de solo inserción: `isb_app` no puede hacer `UPDATE`, `DELETE` ni `TRUNCATE`, y un disparador rechaza esas operaciones también para el propietario. Corregir un registro de auditoría exige que el propietario desactive el disparador de forma explícita.

1. `MIGRATION_DATABASE_URL`: rol propietario del esquema, usado por `npm run db:migrate` y `npm run db:provision-app-role`. Si el propietario no tiene `CREATEROLE`, un administrador crea antes `isb_app` con `CREATE ROLE isb_app NOLOGIN`.
2. `DATABASE_URL`: rol de login de la aplicación (por ejemplo `isb_web`), con una contraseña propia de al menos 16 caracteres.

```bash
MIGRATION_DATABASE_URL='<propietario>' npm run db:migrate
MIGRATION_DATABASE_URL='<propietario>' DATABASE_URL='<isb_web>' npm run db:provision-app-role
```

El script crea o actualiza el rol de `DATABASE_URL` como miembro de `isb_app`, sin atributos administrativos, y no imprime credenciales. El servicio de la aplicación solo recibe `DATABASE_URL`. Sin `MIGRATION_DATABASE_URL`, `db:migrate` usa `DATABASE_URL` como antes (desarrollo local). `db:seed` solo modifica filas y funciona con el rol de la aplicación. RLS queda fuera de este cambio.

## Operación y respaldos
Crear respaldos mediante `pg_dump` con permisos restringidos; almacenar cifrados fuera del repositorio y probar restauración en una base aparte. El despliegue de revisión no incorpora un proveedor externo de backup ni alta disponibilidad. La migración de datos anteriores exige exportaciones autorizadas, validación y un plan de reversión.

Outbox: configurar OUTBOX_WEBHOOK_URL y OUTBOX_SIGNING_SECRET; ejecutar `npm run events:dispatch` desde un timer/worker externo. Sin variables el envío está desactivado. Receptores deben comprobar la firma HMAC y deduplicar X-ISB-Event-Id. Los eventos entregados no sustituyen la transacción de pedido.

Antes de venta real: incorporar proveedor oficial de pago y webhooks verificados, política fiscal/logística aprobada, correo, recuperación de cuenta, contenidos educativos y almacenamiento protegido, política de privacidad, monitoreo y respaldos. No activar redirecciones antiguas sin aprobar SITEMAP.md.

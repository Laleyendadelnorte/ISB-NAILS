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

## Verificación en dos pasos del personal
Las cuentas con acceso al panel (todos los roles salvo `customer` y `distributor`) confirman cada sesión con un código TOTP de 6 dígitos (RFC 6238, compatible con las aplicaciones de autenticación habituales). Hasta confirmarla, la sesión no puede usar ninguna función privilegiada.

- `MFA_ENCRYPTION_KEY` es obligatoria en cualquier entorno con personal: 32 bytes aleatorios en hexadecimal (64 caracteres) o base64, por ejemplo `openssl rand -hex 32`. Cifra las claves TOTP guardadas en la base. Se guarda en el EnvironmentFile privado, nunca en la base ni en el repositorio, y se respalda aparte: si se pierde, todo el personal tiene que volver a configurar el segundo factor. Sin la variable, el acceso del personal falla cerrado (503).
- Al desplegar, las sesiones de personal abiertas pasan a pedir el código. Cada cuenta sin segundo factor lo configura en su siguiente acceso al panel.
- Riesgo residual: mientras una cuenta de personal no haya configurado el segundo factor, quien conozca su contraseña puede configurarlo en su lugar. Conviene que todo el personal lo active justo después del despliegue y revisar en `audit_logs` las acciones `mfa.enabled`.
- Si alguien pierde su autenticador, un operador con acceso a la base ejecuta `npm run mfa:reset -- persona@dominio`. El comando borra el segundo factor, cierra todas las sesiones de esa cuenta y registra `mfa.reset` en la auditoría. Antes de ejecutarlo, hay que confirmar la identidad de la persona por un canal independiente.
- `SEED_ADMIN_TOTP_SECRET` (clave base32) solo existe para entornos de prueba automatizados. Registra con esa clave el administrador que crea `db:seed`. No se usa en producción.
- Una cuenta de personal que también use la tienda tiene que confirmar la sesión en el panel antes de usar las funciones de su cuenta.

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

## Operación y respaldos
Crear respaldos mediante `pg_dump` con permisos restringidos; almacenar cifrados fuera del repositorio y probar restauración en una base aparte. El despliegue de revisión no incorpora un proveedor externo de backup ni alta disponibilidad. La migración de datos anteriores exige exportaciones autorizadas, validación y un plan de reversión.

Outbox: configurar OUTBOX_WEBHOOK_URL y OUTBOX_SIGNING_SECRET; ejecutar `npm run events:dispatch` desde un timer/worker externo. Sin variables el envío está desactivado. Receptores deben comprobar la firma HMAC y deduplicar X-ISB-Event-Id. Los eventos entregados no sustituyen la transacción de pedido.

Antes de venta real: incorporar proveedor oficial de pago y webhooks verificados, política fiscal/logística aprobada, correo, recuperación de cuenta, contenidos educativos y almacenamiento protegido, política de privacidad, monitoreo y respaldos. No activar redirecciones antiguas sin aprobar SITEMAP.md.

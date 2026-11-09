# ISB-NAILS

ISB Nails Global: plataforma modular de cosmética profesional, ESPROU, distribuidores y administración para Estados Unidos, República Dominicana y Venezuela.

**Entrega de validación con PostgreSQL real y operaciones de prueba.** No realiza cobros ni envíos. Tarifas, inventario y lecciones se identifican como demostrativos. El estado comprobado y los límites están en [IMPLEMENTATION_STATUS](docs/IMPLEMENTATION_STATUS.md).

## Ejecutar

Requisitos: Node.js 22 y PostgreSQL 17.

```bash
npm ci
cp .env.example .env
# Editar DATABASE_URL, APP_URL y SEED_ADMIN_PASSWORD (mínimo 12 caracteres).
npm run db:migrate
npm run db:seed
npm run dev
```

Visitar `/do`, `/us`, `/ve` y `/admin`. Los clientes pueden registrarse; la cuenta administrativa se crea desde las variables SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD. No existen credenciales universales en el repositorio. En desarrollo HTTP: SESSION_SECURE=false. En HTTPS: true y APP_URL con el origen exacto.

## Compilar y verificar

```bash
npm run typecheck
npm run format:check
npm test
# Pruebas de transacciones PostgreSQL en un esquema temporal aislado:
TEST_DATABASE_URL="$DATABASE_URL" npm test
npm run build
npm start
# En otra terminal:
npx playwright install chromium
TEST_BASE_URL=http://localhost:3000 npm run test:e2e
```

Exportar variables desde el entorno para las pruebas, que no cargan automáticamente contraseñas de `.env`. TEST_BASE_URL y APP_URL deben coincidir. E2E administrativo requiere SEED_ADMIN_EMAIL/PASSWORD. El workflow de CI usa únicamente credenciales efímeras de su contenedor de pruebas.

## Organización

```text
src/app/              Rutas públicas regionales, administración y API
src/components/store/ Interfaz pública y experiencia académica/comercial
src/components/admin/ Consola de operaciones
src/lib/server/       Servicios, autorización y transacciones
src/lib/i18n.ts       Textos ES/EN centralizados
src/styles/           Sistema visual público
public/               Imágenes y fuentes locales con procedencia/licencias
database/             Migraciones SQL y seed idempotente
scripts/              Despacho opcional de eventos
tests/                Pruebas de invariantes y flujos e2e
docs/                 Arquitectura, estado, evidencia y despliegue
```

La arquitectura mantiene módulos dentro de una aplicación; evita monorepositorio y microservicios prematuros. SQL parametrizado con `pg`, sin ORM; todas las operaciones monetarias se validan en servidor, con enteros en unidades menores, bloqueo de stock e idempotencia.

## Documentación

[Inventario](docs/DISCOVERY.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Mapa](docs/SITEMAP.md) · [Diseño](docs/DESIGN_SYSTEM.md) · [Datos](docs/DATABASE.md) · [Internacionalización](docs/INTERNATIONALIZATION.md) · [Comercio](docs/COMMERCE.md) · [Academia](docs/ACADEMY.md) · [Administración](docs/ADMIN_DASHBOARD.md) · [Automatizaciones](docs/AUTOMATIONS.md) · [Pruebas](docs/TEST_REPORT.md) · [Rendimiento](docs/PERFORMANCE.md) · [Despliegue](docs/DEPLOYMENT.md).

Repositorio oficial: https://github.com/Laleyendadelnorte/ISB-NAILS. Desarrollo en `develop`, derivado del `main` original, conservando su historial. La recepción remota y el PR solo se consideran completados tras confirmación de GitHub; consultar el informe de entrega.

## Estado de entrega

Despliegue de revisión: https://isb-global-28c8x2b.solid.site/do. El panel está en `/admin` y requiere credenciales privadas; no se publican claves en este repositorio. El servicio persiste fuera de la sesión del agente.

La base técnica funciona con datos demostrativos. La operación comercial real y las funciones avanzadas pendientes se detallan en IMPLEMENTATION_STATUS.md. Rendimiento final de laboratorio: escritorio100/móvil74; LCP móvil2,62s y CLS0 en ambas ejecuciones. INP/p75 no medidos.

El código está sincronizado en [develop](https://github.com/Laleyendadelnorte/ISB-NAILS/tree/develop). El [Pull Request #1](https://github.com/Laleyendadelnorte/ISB-NAILS/pull/1) hacia `main` permanece abierto para revisión, sin merge. El commit de referencia `4f8703c` y su historial se conservan; ver [GITHUB_STATUS](docs/GITHUB_STATUS.md).

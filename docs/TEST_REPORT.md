# Informe de pruebas — 9 de noviembre de 2026

## Entorno y alcance

Máquina de ejecución independiente A5F6RU, Debian 13, Node 22.23.4, PostgreSQL 17, build de producción Next.js 16.4.5. Chromium 156.0.8078.79 y Playwright 1.65.0. Las pruebas de navegador accedieron al endpoint HTTPS real mediante el relay de Solid. Los datos usados son de demostración; no se efectuó ningún cobro ni envío real.

CloakBrowser no estuvo disponible por licencia; se utilizó Chromium con Playwright. La prueba PostgreSQL crea/elimina un esquema aislado. Las pruebas HTTP y de navegador guardan nuevos registros QA en la base de revisión; estos registros explican métricas/pedidos del panel y no representan ventas del negocio.

## Resultados ejecutados

| Comprobación | Resultado |
| --- | --- |
| Migraciones SQL 001/002/003 | Aplicadas correctamente; checksums de migraciones conservados |
| Seed idempotente | Ejecutado, conserva contraseñas/stock/configuración existentes |
| TypeScript `npm run typecheck` | Aprobado |
| Producción `npm run build` | Aprobado |
| Vitest backend PostgreSQL | 15/15 aprobadas |
| Vitest seguridad | 9/9 aprobadas |
| Vitest medios y outbox | 2/2 aprobadas |
| Playwright HTTP y UI | 14/14 aprobadas en 39,4 s |
| axe: inicio DO y tienda US | Cero infracciones en reglas WCAG A/AA 2.0/2.1/2.2 comprobadas |
| Responsive 390×844 | Sin overflow horizontal en inicio, tienda US, academia VE, distribuidores y acceso admin |
| Dependencias de producción `npm audit --omit=dev` | 0 vulnerabilidades reportadas en la ejecución |
| Inspección visual | Inicio escritorio/móvil y panel con capturas; sin errores JavaScript en captura |
| Rendimiento | Lighthouse de laboratorio; ver PERFORMANCE.md. No hay datos RUM/p75 |

## Invariantes y recorridos

Las 15 pruebas PostgreSQL cubren competencia por stock, idempotencia y rechazo de cambio de payload, rollback de un pedido completo, edición fuera de mercado, inventario negativo, persistencia de favoritos, cancelación con reposición única, precio mayorista y MOQ en servidor, acceso académico y certificado único, origen/RBAC, instructor asignado, gestión de roles, caducidad, combinación de carrito invitado y sesión, variantes/galerías/permisos de almacén y rechazo de pago live sin proveedor.

Las pruebas de seguridad cubren scrypt con sal, contraseña incorrecta, origen exacto, separación de roles/mercados, dinero entero, límites de totales/MOQ, transiciones de pedido y referencias de imagen. Las de integración adicional comprueban firma/entrega/reintento del outbox con receptor controlado y límites/tipos de medios.

Playwright verifica:

1. Tres mercados y monedas independientes; rechazo de mercado inválido.
2. Mutaciones de origen ajeno y acceso administrativo anónimo rechazados.
3. Carrito persistente, total calculado por servidor, checkout idempotente e historial.
4. Rechazo de variante de otra región, stock insuficiente y país de envío incorrecto.
5. Inscripción, protección de lecciones, progreso y certificado persistentes.
6. Solicitud B2B guardada; precio mayorista bloqueado antes de aprobación.
7. Consentimiento obligatorio y cierre de sesión efectivo.
8. Medios persistidos, rechazo de SVG, producto/galería/variantes y currículo protegido.
9. Compra completa con interacción real en navegador.
10. Navegación regional y responsive.
11. Análisis axe de inicio y catálogo.
12. Registro de estudiante, inscripción y acceso a su aprendizaje.
13. Creación de producto administrativa, persistencia tras recarga y separación de mercado.
14. Estados HTTP404 reales, sitemap de productos activos y metadatos regionales.

## Reproducir

```bash
npm ci
npm run db:migrate
npm run db:seed
npm run typecheck
TEST_DATABASE_URL="$DATABASE_URL" npm test
npm run build
npm start
# Otra terminal, con APP_URL y TEST_BASE_URL idénticos:
TEST_BASE_URL=http://localhost:3000 npm run test:e2e
```

Exportar SEED_ADMIN_EMAIL/PASSWORD para los casos administrativos. Usar un entorno de pruebas, no una base comercial. La suite necesita un navegador instalado y acceso a la aplicación. CI está preparado en `.github/workflows/verify.yml`, pero no se declara ejecutado en GitHub sin push confirmado.

## Límites de la evidencia

No se ejecutaron pruebas de cobro real, proveedor logístico, correo/WhatsApp, S3, Safari/Firefox, lectores de pantalla, cargas masivas ni recuperación de desastre. Las reglas axe y la comprobación de overflow no equivalen a una auditoría WCAG 2.2 AA completa. Los escenarios de concurrencia son pruebas de invariantes, no un benchmark de capacidad. La revisión externa y las pruebas de producción siguen pendientes.

# Estado de implementación — 9 de noviembre de 2026

## Naturaleza de la entrega

Entrega funcional de validación, editable y persistente. La aplicación ejecuta procesos reales sobre PostgreSQL; los precios, inventario, cursos, certificados y transacciones de la instalación de revisión son demostrativos. No se declara terminada la operación comercial de producción ni el conjunto completo de funciones avanzadas del prompt maestro.

| Área | Implementación comprobable | Pendiente |
| --- | --- | --- |
| Descubrimiento | Inventario público, arquitectura, navegación, fuentes y restricciones documentadas; sitios originales sin cambios | Exportaciones autorizadas y correspondencias con sistemas privados |
| Identidad y experiencia | Diseño editorial marfil/ciruela/rosa/champán, fuentes locales, escritorio y móvil, estados de carga/error/vacío, carrito, menús, galería, movimiento reducido | Aprobación de identidad, fotografía adicional, carruseles/editorial avanzado y revisión humana integral WCAG |
| Mercados | Rutas US/DO/VE; idioma, moneda, catálogo, precio, stock, contacto y reglas independientes; preferencia explícita | Políticas fiscales/logísticas/comerciales aprobadas, USD opcional en VE, idiomas adicionales y aprobación lingüística empresarial |
| Catálogo | Búsqueda, categoría y orden combinables, productos, variantes, SKU, tamaño/color, favoritos, galería y ficha | Jerarquías/colecciones/marcas editoriales, comparador, reseñas verificadas y atributos técnicos oficiales |
| Compra | Carrito persistente, invitado/cuenta, cantidades, cupón demo, dirección/país, totales servidor, stock transaccional, pedido idempotente, historial, cancelación con reposición | Pasarela oficial, cálculo fiscal/logístico real, devoluciones, facturación fiscal y validación postal de proveedor |
| Academia | Catálogo, ficha, inscripción separada de productos, lecciones protegidas, progreso, vencimiento configurable, certificado demo verificable; edición de currículo e instructor asignado | Vídeo protegido, cuestionarios, tareas/calificaciones, calendario, tutoría, contenido autorizado, renovación/versionado y certificaciones empresariales |
| B2B | Solicitud persistida, aprobación autorizada, cuenta por mercado, catálogo protegido, precio mayorista, mínimo configurable y pedidos | Tarifas distintas por cada nivel, documentos fiscales, recompra dedicada, promociones individuales y mensajería comercial |
| Administración | Dashboard con registros reales de prueba, selector regional, productos/variantes/galerías, subida de imagen persistida, inventario/movimientos, pedidos, cursos, matrículas, currículo, instructores, distribuidores, roles, ajustes, auditoría y CSV | Importación/bulk edit, CMS completo, campañas, retención, paginación a gran escala y analítica empresarial avanzada |
| Seguridad | Sesiones opacas HttpOnly, scrypt, origen estricto, límites de intentos, RBAC por acción/recurso/mercado, SQL parametrizado, auditoría; no almacenamiento de tarjetas | Recuperación/verificación de correo, MFA, protección de abuso a nivel proxy, revisión de seguridad externa y operación de secretos |
| Automatización | Outbox transaccional y despachador opcional con firma HMAC, reintentos, arrendamiento y deduplicación por ID | Proveedores de correo/WhatsApp/n8n; campañas de recuperación consentidas y programación de reportes |
| Archivos | Adaptador persistente PostgreSQL bytea para imágenes pequeñas, validación de tipo/tamaño y autorización | S3 autorizado, análisis de medios y almacenamiento educativo privado a escala |
| SEO | Metadatos regionales, canonical/hreflang, JSON-LD prudente, sitemap de páginas/productos/cursos activos, robots y 404 | Dominio final, indexación tras aprobación, redirecciones aprobadas y seguimiento |
| Rendimiento | Build de producción, fuentes WOFF2 variables sin duplicados, recursos locales, carga diferida y mediciones Lighthouse (escritorio100/móvil74; LCP móvil2,62s, CLS0 en ambas ejecuciones) | Alcanzar y comprobar todos los objetivos en condiciones representativas; INP y percentil75 necesitan usuarios reales |
| GitHub | Historia conservada, develop publicada y archivos verificados en GitHub; PR #1 abierto hacia main | Revisión y aprobación del PR; no se ha hecho merge |

## Dependencias empresariales

Se requieren responsables por mercado, contactos aprobados, listas de precios/stock, reglas de impuestos/envío/devolución, pasarelas, contenidos legales, fichas técnicas, fotografías autorizadas, instructores y materiales académicos. Los valores demo se editan mediante configuración y panel; no constituyen políticas de ISB.

El formulario de contacto guarda consultas. La suscripción guarda consentimiento. La ausencia de un proveedor de entrega significa que no se envían mensajes externos. Los eventos quedan pendientes de integración; no se marcan falsamente como entregados.

## Fases

0: inventario y decisiones documentados. 1: sistema visual implementado con validación automatizada parcial. 2–3: flujos esenciales construidos y conectados a PostgreSQL. 4: pruebas reales y mediciones registradas en TEST_REPORT.md/PERFORMANCE.md. 5: fuente, migraciones, lockfile, documentación e historial publicados en develop; PR #1 abierto y pendiente de revisión. main permanece sin cambios.

Cada condición de aceptación debe leerse junto a sus límites. Una prueba automatizada aprobada no certifica WCAG completo, conformidad fiscal, seguridad absoluta ni aptitud para cobros de producción.

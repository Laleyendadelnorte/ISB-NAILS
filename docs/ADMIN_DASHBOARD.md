# Administración
Consola propia `/admin`, separada visualmente de la tienda y conectada a los mismos servicios. El dashboard calcula indicadores de registros persistentes. No suma monedas distintas. Selector regional; usuario regional queda limitado por el backend incluso si altera solicitudes manualmente.

Módulos: vista general, productos, ajustes de inventario con motivo, pedidos y transición de estados, cursos, matrículas, solicitudes de distribuidores, eventos, auditoría y ajustes comerciales por país. Tablas con búsqueda y exportación CSV; protección contra fórmulas al exportar. Altas de productos y cursos, edición de precio/nombre/descripción y matrícula administrativa.

Sesión administrativa mediante contraseña scrypt y cookie opaca. La cuenta semilla solo se crea cuando se configura SEED_ADMIN_PASSWORD; no existe contraseña universal en el código. Roles y permisos efectivos se documentan en DATABASE.md y pruebas.

La interfaz no sustituye la autorización: cualquier mutación exige el permiso correspondiente. Operaciones no implementadas se enumeran en IMPLEMENTATION_STATUS.md: no inferir un ERP, facturación fiscal ni LMS completo a partir de las tablas.

Las variantes admiten SKU, presentación/color, precio minorista/mayorista y estado activo. Los cambios de stock pasan por movimientos con motivo. El editor permite añadir imágenes locales o subir PNG/JPEG/WebP al adaptador persistente, con máximo de 1 MB por imagen. El currículo permite módulos, lecciones y asignación de instructor; el servidor limita a cada instructor a sus cursos asignados. Superadministración gestiona roles/mercados y bloquea su propia degradación.

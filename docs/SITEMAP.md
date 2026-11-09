# Navegación
Prefijos regionales: `/us` inglés USD; `/do` español DOP; `/ve` español VES. Sin geocambio silencioso. `/` entra en `/do` como valor inicial explícito de la demostración.

| Ruta bajo cada mercado | Propósito |
|---|---|
| `/` | Inicio editorial, categorías, selección de productos, academia y distribuidores |
| `/shop` | Catálogo, búsqueda, filtros y ordenamiento |
| `/product/[slug]` | Producto, galería, variantes, precio y disponibilidad |
| `/cart` | Carrito persistente separado por mercado |
| `/checkout` | Dirección, cupón y pedido de prueba |
| `/academy` | Catálogo ESPROU |
| `/academy/[slug]` | Información y estructura del curso, inscripción |
| `/learn` | Aula autenticada, lecciones y avance |
| `/distributors` | Solicitud, estado y catálogo comercial autorizado |
| `/about` | Identidad institucional |
| `/contact` | Consulta con consentimiento |
| `/account` | Registro, sesión e historial |
| `/favorites` | Productos guardados |

`/admin`: consola protegida por rol y mercado, con módulos internos. `/api/certificates/[id]`: verificación pública de constancia demostrativa. No hay redirecciones activadas en sitios originales.

## Equivalencias propuestas (pendientes de aprobación)
| Origen | Destino propuesto | Estado |
|---|---|---|
| isbnails.com/tienda-2/ | /do/shop | Validar mercado por negocio |
| isbnails.com/store/.../[slug]/ | /do/product/[slug] | Requiere inventario completo de slugs |
| isbnails.com/about/ | /do/about | Propuesta |
| esprou.isbnails.com/all-courses/ | /do/academy | Propuesta |
| esprou.isbnails.com/courses/[slug]/ | /do/academy/[slug] | Confirmar mapeo de cursos |
| aliados.isbnails.com/mi-cuenta/ | /do/distributors | Requiere migración autorizada de cuentas |
| isabellanails.com.ve/ | /ve | Portal inaccesible; validar antes de producción |

# Fase 0 · Inventario público
Fecha: 2026-11-09. Solo lectura. No se autenticó en plataformas anteriores, no se enviaron formularios ni se modificaron sus datos. No hay evidencia de bases de datos, usuarios o inventarios compartidos; los enlaces entre portales solo demuestran navegación.

| Portal / evidencia | Funciones observables | Limitaciones / decisión |
|---|---|---|
| [ISB](https://isbnails.com/) y [tienda](https://isbnails.com/tienda-2/) | Catálogo, categorías, productos, variaciones, cuenta, carrito y checkout; enlaces a escuela y Venezuela | Excluir contenido ajeno a cosmética. No investigar incidente. Precios publicados no equivalen a tarifas aprobadas para tres mercados |
| [Producto Ultra Bond](https://isbnails.com/store/liquidos/preparadores/ultra-bond/) | SKU, presentación, descripción, relacionados, opiniones solo de compradores | No importar afirmaciones sanitarias ni reseñas. Fotos identificadas; atributos técnicos requieren validación |
| [Institucional](https://isbnails.com/about/) | Empresa y relación entre cosmética y educación | Preparar contenidos nuevos pendientes de aprobación editorial |
| [Aliados](https://aliados.isbnails.com/) y [cuenta](https://aliados.isbnails.com/mi-cuenta/) | Productos, opciones, carrito e inicio de sesión; no se ven precios en portada | Tarifas y acuerdos privados no accesibles. Nuevo portal B2B con aprobación y autorización en servidor |
| [ESPROU](https://esprou.isbnails.com/) y [catálogo](https://esprou.isbnails.com/all-courses/) | Formación online; cursos 3D por niveles y One Stroke; cuenta y contacto | Aula privada no inspeccionada. Ficha de 3D básico devolvió timeout. No copiar lecciones, vídeos ni matrículas |
| [Venezuela](https://isabellanails.com.ve/) | Enlace público desde ISB | Consulta devolvió 502; ningún catálogo, stock, regla fiscal o política logística verificable |
| [Repositorio oficial](https://github.com/Laleyendadelnorte/ISB-NAILS) | main con README y un commit a361212 | Clonado y leído antes de cambios; creada develop local; sin autenticación GitHub inicial |

## Inventario funcional consolidado
- Público: inicio, tienda, producto, colecciones/categorías, academia, curso, institucional y contacto.
- Identidad: registro, inicio/cierre de sesión, perfil, historial de pedidos, favoritos.
- Comercio: carrito por mercado, cantidades, cupón, dirección, pedido y estado. Pago exclusivamente de prueba hasta contar con proveedor.
- Educación: inscripción diferenciada, acceso a aula, módulos/lecciones, progreso, certificado demostrativo verificable.
- Comercial: solicitud, evaluación, cuenta aprobada y catálogo protegido.
- Operaciones: catálogo, precios e inventario regionales, pedidos, matrículas, distribuidores, auditoría y eventos.

## Relaciones propuestas
Identidad común con membresía/rol. Producto global + traducciones + variante + oferta de mercado + inventario. Curso separado de producto físico. Pedido conserva precios y moneda históricos. Distribuidor vinculado a usuario autenticado y aprobación explícita. Eventos de integración proceden de transacciones, sin ser responsables de la consistencia del pedido.

## Datos y decisiones pendientes
Tarifas, impuestos, envíos, devoluciones, disponibilidad USD en Venezuela, contactos regionales, avisos legales, programas y docentes aprobados, medios originales, políticas de acceso académico, reglas mayoristas, dominio productivo, pagos, correo y almacenamiento S3. No se trasladó ninguno como política definitiva. No se encontraron proyectos Octofo/Adoco en el workspace.

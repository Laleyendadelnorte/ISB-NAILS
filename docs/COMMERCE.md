# Comercio y distribución

## Recorrido implementado

El catálogo expone precios e inventario de un solo mercado. Carrito y favoritos anónimos se asocian a una cookie HttpOnly opaca; el token se hashea antes de usarlo como clave de propietario. Al registrarse o iniciar sesión, los artículos y favoritos anónimos se fusionan con la cuenta mediante una transacción. Los artículos se limitan a 99 unidades por variante.

El checkout acepta dirección dentro del país del mercado, cupón opcional y una clave de idempotencia. Requiere JSON y un `Origin` que coincida exactamente con `APP_URL`. Calcula el precio en el servidor, aplica descuento, calcula impuesto sobre el subtotal descontado y suma el envío una sola vez. Los valores iniciales son demostrativos; no se aplican conversiones de moneda ni se representan como una integración fiscal.

Por cada checkout se toma un advisory lock por propietario y clave de idempotencia, se bloquea el carrito y se bloquean las variantes en orden estable. Un pedido exitoso guarda su snapshot, reduce inventario, registra movimientos, consume el cupón y añade el evento outbox en la misma transacción. Un fallo revierte todo. Repetir la misma clave y datos devuelve el mismo pedido; reutilizarla con datos diferentes produce 409. Un carrito no reserva stock antes del checkout.

`PAYMENT_MODE=test` es el único modo habilitado. Los pedidos quedan `paid` con `paymentStatus=test_paid` y un número prefijado `DEMO`. No se recogen tarjetas ni se ejecutan cobros. Cualquier valor distinto de `test` bloquea el checkout con 503. Los totales, stock y pedidos sí se persisten en la base de datos.

Estados: `paid → processing → shipped → delivered`; se permite cancelar desde `paid` o `processing`. Cancelar restaura inventario una sola vez y deja `test_refunded`. No se cancela un envío ya despachado por esta ruta. Los cambios se auditan. Almacén puede gestionar preparación/envío/entrega, pero no cancelar.

## Distribuidores

Una solicitud pública puede registrarse sin sesión, pero no concede acceso mayorista. Para autorizar una cuenta, la solicitud debe haberse enviado con sesión iniciada y ser aprobada expresamente por un administrador del mercado o superadministrador. No se vinculan cuentas usando solamente un correo declarado en un formulario público.

La aprobación crea una cuenta por usuario y mercado. El catálogo mayorista está protegido. Carrito y checkout vuelven a comprobar el estado y usan `wholesale_price_minor` cuando está definido. La columna no se expone en el catálogo público. El mínimo mayorista es de 6 unidades totales de forma predeterminada; la revisión administrativa admite `minOrderQuantity` entre 1 y 1000. El checkout rechaza cantidades inferiores. Rechazar/revocar una solicitud desactiva el acceso, aunque el nombre de rol del usuario permanezca `distributor`.

Las cuentas de otros mercados no habilitan precios mayoristas locales. Los niveles `standard`, `premium` y `professional` se guardan como configuración comercial; esta versión aplica un precio mayorista por variante, sin una tabla diferenciada por nivel.

## Extensiones del contrato

- `Cart` añade `pricingMode: retail|wholesale`, `minOrderQuantity` y `items[].available`.
- La respuesta del catálogo mayorista y la cuenta añaden `minOrderQuantity`.
- Revisión administrativa de distribuidor admite `minOrderQuantity` opcional.
- `Order` añade subtotal, descuento, impuestos, envío, datos de entrega, `paymentMode` y `paymentStatus`.

## Pendiente de integración comercial

Proveedores de pago reales y webhooks de confirmación, cálculo fiscal validado, transportistas y etiquetas, devoluciones parciales, facturas fiscales, tarifas por nivel B2B, administración de cupones y pedidos fuera de las 200 entradas recientes. El cupón demostrativo `DEMO10` se configura en el seed y tiene un límite global por mercado. Los pedidos invitados se muestran al completarse; el historial privado requiere una cuenta y no reclama pedidos mediante coincidencias de correo.

## Variantes e imágenes

`POST /api/admin/variants` recibe `{market,productId,sku,name,size?,color?,priceMinor,wholesalePriceMinor?,stock}` y devuelve `{variant}`. Requiere permiso de catálogo y un producto del mismo mercado. Si el stock inicial es mayor que cero, registra un movimiento `variant.created` en la misma transacción. El SKU es único globalmente.

`PATCH /api/admin/variants/[id]` recibe `{market,name?,size?,color?,priceMinor?,wholesalePriceMinor?,active?}`. `null` elimina tamaño, color o precio mayorista; el precio público permanece entero y no negativo. No permite editar stock: los ajustes pasan por el endpoint de inventario y requieren ese permiso. Las variantes inactivas desaparecen del catálogo público y se rechazan en checkout; administración conserva su consulta y puede reactivarlas.

La creación y edición de producto aceptan `images:string[]` con rutas locales `/images/*` o referencias persistentes `/api/media/<uuid>`. La imagen principal siempre se conserva como primer elemento; se eliminan duplicados y el total no puede superar 10 imágenes. `GET /api/admin/products` incluye variantes inactivas, su estado y precio mayorista. El catálogo público nunca expone el campo interno `wholesalePriceMinor`.

`GET /api/admin/inventory-products?market=do` ofrece productos y variantes al personal con permiso de inventario, incluido almacén, para seleccionar el SKU de un movimiento. No concede edición del catálogo ni expone precios mayoristas internos.

El almacenamiento de imágenes cargadas usa el adaptador persistente local de PostgreSQL (`bytea`), separado de los archivos empaquetados. El endpoint administrativo valida firmas PNG/JPEG/WebP y un máximo de 1 MiB por archivo; no acepta SVG cargado. Las URLs de medios son públicas e inmutables. La integración de un adaptador S3 queda pendiente de un proveedor autorizado y su configuración.

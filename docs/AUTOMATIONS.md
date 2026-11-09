# Eventos y automatizaciones

Los eventos se escriben en `outbox_events` dentro de la misma transacción que el cambio de negocio. Esto conserva la intención de envío incluso si un proveedor externo está caído. Los correos de contacto y newsletter se guardan con consentimiento explícito y fecha; ninguna interfaz debe afirmar que se envió un correo cuando solo se persistió el registro.

Eventos implementados:

| Evento | Origen |
| --- | --- |
| customer.registered | Registro de cuenta |
| order.test_paid | Checkout de prueba completado |
| order.processing / shipped / delivered / cancelled | Cambio administrativo de pedido |
| inventory.low | Ajuste administrativo que deja 5 unidades o menos |
| distributor.applied / approved / rejected | Solicitud y revisión de distribución |
| academy.demo_enrolled / completed | Inscripción y finalización |
| newsletter.subscribed | Primer consentimiento para correo/mercado |
| contact.received | Formulario de contacto guardado |

Los payloads contienen identificadores y el mínimo de información necesaria para el evento. La administración muestra estado, intentos y errores por mercado. Las escrituras administrativas registran actor, entidad, mercado y cambios en `audit_logs` dentro de su transacción.

El coordinador incorpora `scripts/dispatch-events.ts`: un worker opcional con webhook HTTPS firmado, lease de procesamiento, reintentos y estado de fallo. Está deshabilitado sin configuración explícita. No hay un proveedor externo configurado ni entregas reales realizadas como parte del backend. `OUTBOX_WEBHOOK_URL` y `OUTBOX_SIGNING_SECRET` (mínimo 32 caracteres) habilitan el envío. La firma HMAC-SHA256 usa `timestamp + "." + body`; las cabeceras son `X-ISB-Event-Id`, `X-ISB-Timestamp` y `X-ISB-Signature`. El receptor debe validar firma y antigüedad, y deduplicar el ID. El worker procesa hasta 50 eventos por ejecución, recupera leases vencidos y falla tras 5 intentos. `OUTBOX_ALLOW_LOCAL_TEST=true` permite HTTP únicamente para pruebas controladas. Consultar la configuración de despliegue para programación y secretos; no confundir eventos `pending` con mensajes enviados.

Antes de activar integraciones deben definirse el destino y secreto del webhook, destinatarios y plantillas aprobadas, preferencias de consentimiento y baja, tratamiento de reintentos y la deduplicación por ID de evento en el receptor. Los cobros de prueba no disparan cargos reales ni equivalen a un webhook de pago validado.

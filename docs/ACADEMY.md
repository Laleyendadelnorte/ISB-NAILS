# Academia

Cada curso pertenece a un mercado y publica módulos y títulos de lecciones. El contenido completo se devuelve únicamente a una persona inscrita y con acceso vigente. Las inscripciones de demostración son gratuitas en el flujo técnico aunque el catálogo muestre un precio de ejemplo; no se representa que se haya cobrado un curso.

`POST /api/enrollments` asigna la inscripción a la sesión actual. El administrador de academia puede asignar un curso mediante el correo de una cuenta existente. La relación persona/curso es única: los reintentos conservan el progreso y no reinician el vencimiento.

Los cursos tienen `accessDurationDays`, entre 1 y 3650, con valor inicial 365. Al crear la inscripción, el servidor calcula `expiresAt`. Editar la duración de un curso afecta a nuevas inscripciones; no extiende automáticamente las existentes. Al vencer el acceso, las respuestas omiten el contenido de las lecciones y se rechazan nuevas marcas de progreso.

Cada avance verifica propietario de la inscripción, vigencia y pertenencia de la lección al curso. El servidor calcula el porcentaje a partir de lecciones completadas. Al completar todas se guarda `completedAt` y se emite una sola fila de certificado mediante una transacción y restricción única. Solicitudes concurrentes no duplican el certificado ni el evento de finalización.

El certificado se verifica públicamente por UUID y contiene nombre del alumno, título del curso, fecha y marca de demostración. No expone correo o identificadores de cuenta. No acredita competencias profesionales. El contenido del seed solo explica la navegación y el progreso de la plataforma; no inventa formación profesional, testimonios o acreditaciones.

## Administración y contrato

- Crear curso admite `accessDurationDays` e `image` opcionales; se agrega un módulo y lección de demostración.
- `PATCH /api/admin/courses/[id]` permite `market`, `title`, `description`, `priceMinor`, `accessDurationDays` y `active` e `instructorId` (UUID o null para revocar); devuelve `{ok:true,courseId}`.
- Los cursos públicos incluyen `accessDurationDays`.
- Las inscripciones incluyen `expired` y `demo` además de los campos del contrato.

`academy_manager` administra cursos e inscripciones de su mercado. Los administradores con permiso de academia pueden asignar a un instructor activo del mismo mercado. El instructor solo lista y modifica el currículo de cursos asignados; carece de acceso a otros cursos, alumnos o asignaciones. Las comprobaciones ocurren dentro de la transacción y el bloqueo del curso impide modificar el currículo al mismo tiempo que se revoca la asignación.

No hay todavía video privado, evaluaciones, calificaciones, mentorías, clases en vivo o acreditación real. La renovación de una inscripción vencida y el versionado de currículo requieren un flujo explícito. Los certificados guardan el nombre y título vigentes al completarse; editar un currículo posteriormente no revoca certificados emitidos.

## API de currículo e instructores

- `GET /api/admin/courses?market=do`: instructores ven únicamente sus cursos asignados; administradores de academia ven todos los del mercado, incluso inactivos.
- `GET /api/admin/course-content?market=do&courseId=<uuid>` → `{course:{id,title,slug,market,instructorId,accessDurationDays,description,priceMinor,active},modules:[{id,title,position,lessons:[{id,moduleId,title,content,position}]}]}`. Solo administración de academia o el instructor asignado.
- `POST /api/admin/course-modules` con `{courseId,title,position}` → `{module:{id,title,position,lessons:[]}}`.
- `POST /api/admin/lessons` con `{courseId,moduleId,title,content,position}` → `{lesson:{id,moduleId,title,content,position}}`.
- `PATCH /api/admin/lessons/[id]` con `{title?,content?}` → `{lesson}`. El módulo y curso se obtienen del servidor.
- `GET /api/admin/instructors?market=do` → `{items:[{id,name,email}]}`. Solo administradores de academia del mercado; no expone contraseñas.
- `GET /api/admin/users?market=do` y `PATCH /api/admin/users/[id]` con `{role,market}` son exclusivos de superadministración. Una persona se registra primero y el superadministrador le asigna el rol. La lista contiene id, nombre, correo, rol, mercado, estado y fecha, sin hashes. El cambio se audita y no permite quitarse a sí mismo el rol de superadministración.

Las posiciones de módulos son únicas dentro del curso; las de lecciones son únicas dentro del módulo. Un duplicado devuelve 409. El contenido se guarda como texto, con límite de 40 000 caracteres y un máximo HTTP de 64 KiB por solicitud.

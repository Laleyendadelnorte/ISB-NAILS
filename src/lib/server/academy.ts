import { z } from 'zod';
import { pool, rows, transaction, event, type Db } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { requireUser } from './security';
import { marketSchema, uuid } from './validation';
export async function courses(
  market: string,
  slug?: string,
  db: Db = pool(),
  options: { includeInactive?: boolean; instructorId?: string } = {},
) {
  const values: unknown[] = [market];
  const where = ['c.market=$1'];
  if (!options.includeInactive) where.push('c.active');
  if (slug) {
    values.push(slug);
    where.push(`c.slug=$${values.length}`);
  }
  if (options.instructorId) {
    values.push(options.instructorId);
    where.push(`c.instructor_id=$${values.length}`);
  }
  const found = await rows(
    db,
    `SELECT c.*,m.currency FROM courses c JOIN markets m ON m.code=c.market WHERE ${where.join(' AND ')} ORDER BY c.created_at,c.title`,
    values,
  );
  return Promise.all(
    found.map(async (c) => {
      const modules = await rows(
        db,
        `SELECT m.id,m.title,COALESCE(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title) ORDER BY l.position,l.id) FILTER(WHERE l.id IS NOT NULL),'[]') lessons
   FROM course_modules m LEFT JOIN lessons l ON l.module_id=m.id WHERE m.course_id=$1 GROUP BY m.id ORDER BY m.position,m.id`,
        [c.id],
      );
      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description,
        image: c.image,
        level: c.level,
        modality: c.modality,
        duration: c.duration,
        priceMinor: c.price_minor,
        currency: c.currency,
        market: c.market,
        accessDurationDays: c.access_duration_days,
        active: c.active,
        ...(options.includeInactive ? { instructorId: c.instructor_id } : {}),
        modules,
      };
    }),
  );
}
export async function enrollment(db: Db, id: string) {
  const [e] = await rows(
    db,
    `SELECT e.*,c.title,c.slug,c.image,u.email,u.name FROM enrollments e JOIN courses c ON c.id=e.course_id JOIN users u ON u.id=e.user_id WHERE e.id=$1`,
    [id],
  );
  assert(e, 404, 'Inscripción no encontrada.');
  const expired = e.expires_at && new Date(e.expires_at) < new Date();
  const lessons = await rows(
    db,
    `SELECT l.id,l.title,CASE WHEN $2::boolean THEN '' ELSE l.content END content,(p.lesson_id IS NOT NULL) completed
 FROM course_modules m JOIN lessons l ON l.module_id=m.id LEFT JOIN lesson_progress p ON p.lesson_id=l.id AND p.enrollment_id=$1
 WHERE m.course_id=$3 ORDER BY m.position,l.position,l.id`,
    [id, Boolean(expired), e.course_id],
  );
  const [cert] = await rows(db, 'SELECT id FROM certificates WHERE enrollment_id=$1', [id]);
  return {
    id: e.id,
    courseId: e.course_id,
    courseTitle: e.title,
    courseSlug: e.slug,
    image: e.image,
    market: e.market,
    userId: e.user_id,
    email: e.email,
    name: e.name,
    progress: lessons.length
      ? Math.round((lessons.filter((l) => l.completed).length / lessons.length) * 100)
      : 0,
    completedAt: e.completed_at,
    expiresAt: e.expires_at,
    lessons,
    certificateId: cert?.id,
    expired: Boolean(expired),
    demo: true,
  };
}
export async function enroll(db: Db, userId: string, courseId: string, market: string) {
  const [course] = await rows(
    db,
    'SELECT id,access_duration_days FROM courses WHERE id=$1 AND market=$2 AND active',
    [courseId, market],
  );
  assert(course, 404, 'Curso no disponible en este mercado.');
  const [created] = await rows(
    db,
    "INSERT INTO enrollments(user_id,course_id,market,expires_at) VALUES($1,$2,$3,now()+$4*interval '1 day') ON CONFLICT(user_id,course_id) DO NOTHING RETURNING id",
    [userId, courseId, market, course.access_duration_days],
  );
  const [found] = created
    ? [created]
    : await rows(db, 'SELECT id FROM enrollments WHERE user_id=$1 AND course_id=$2', [
        userId,
        courseId,
      ]);
  if (created)
    await event(db, market, 'academy.demo_enrolled', { enrollmentId: found.id, userId, courseId });
  return { enrollment: await enrollment(db, found.id) };
}
export async function enrollSelf(ctx: Context, body: unknown) {
  const user = requireUser(ctx.user);
  const input = z.object({ courseId: uuid, market: marketSchema }).parse(body);
  assert(
    (process.env.PAYMENT_MODE || 'test') === 'test',
    503,
    'La inscripción de pago requiere un proveedor configurado.',
  );
  return transaction((db) => enroll(db, user.id, input.courseId, input.market));
}
export async function myLearning(ctx: Context) {
  const user = requireUser(ctx.user);
  const found = await rows(
    pool(),
    'SELECT id FROM enrollments WHERE user_id=$1 ORDER BY created_at DESC',
    [user.id],
  );
  return { items: await Promise.all(found.map((e) => enrollment(pool(), e.id))) };
}
export async function completeLesson(ctx: Context, body: unknown) {
  const user = requireUser(ctx.user);
  const input = z.object({ enrollmentId: uuid, lessonId: uuid }).parse(body);
  return transaction(async (db) => {
    const [e] = await rows(db, 'SELECT * FROM enrollments WHERE id=$1 AND user_id=$2 FOR UPDATE', [
      input.enrollmentId,
      user.id,
    ]);
    assert(e, 404, 'Inscripción no encontrada.');
    assert(
      !e.expires_at || new Date(e.expires_at) > new Date(),
      403,
      'El acceso a este curso ha vencido.',
    );
    const [lesson] = await rows(
      db,
      'SELECT l.id FROM lessons l JOIN course_modules m ON m.id=l.module_id WHERE l.id=$1 AND m.course_id=$2',
      [input.lessonId, e.course_id],
    );
    assert(lesson, 404, 'La lección no pertenece a este curso.');
    await db.query(
      'INSERT INTO lesson_progress(enrollment_id,lesson_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
      [e.id, lesson.id],
    );
    const [remaining] = await rows(
      db,
      `SELECT COUNT(*)::int count FROM lessons l JOIN course_modules m ON m.id=l.module_id WHERE m.course_id=$1
   AND NOT EXISTS(SELECT 1 FROM lesson_progress p WHERE p.enrollment_id=$2 AND p.lesson_id=l.id)`,
      [e.course_id, e.id],
    );
    if (remaining.count === 0 && !e.completed_at) {
      await db.query('UPDATE enrollments SET completed_at=now() WHERE id=$1', [e.id]);
      const [cert] = await rows(
        db,
        'INSERT INTO certificates(enrollment_id,student_name,course_title) SELECT $1,u.name,c.title FROM users u,courses c WHERE u.id=$2 AND c.id=$3 ON CONFLICT(enrollment_id) DO NOTHING RETURNING id',
        [e.id, user.id, e.course_id],
      );
      if (cert)
        await event(db, e.market, 'academy.completed', {
          enrollmentId: e.id,
          certificateId: cert.id,
        });
    }
    return { enrollment: await enrollment(db, e.id) };
  });
}
export async function certificate(id: string) {
  uuid.parse(id);
  const [found] = await rows(
    pool(),
    'SELECT id,student_name AS "studentName",course_title AS "courseTitle",issued_at AS "issuedAt",demo FROM certificates WHERE id=$1',
    [id],
  );
  assert(found, 404, 'Certificado no encontrado.');
  return {
    certificate: { ...found, label: 'Certificado de demostración · sin acreditación profesional' },
  };
}

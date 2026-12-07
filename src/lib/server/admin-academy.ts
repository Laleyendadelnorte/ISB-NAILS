import { z } from 'zod';
import { rows, transaction, audit } from './db';
import { type Context } from './context';
import { authorize } from './security';
import { assert } from './errors';
import { marketSchema, name, money, slug, email, uuid, imagePath } from './validation';
import { courses, enroll } from './academy';
export async function createCourse(ctx: Context, body: unknown) {
  const input = z
    .object({
      market: marketSchema,
      title: name,
      slug,
      description: z.string().trim().min(10).max(5000),
      priceMinor: money,
      modality: z.string().min(2).max(80),
      level: z.string().min(2).max(80),
      duration: z.string().min(1).max(80),
      image: imagePath.optional(),
      accessDurationDays: z.number().int().min(1).max(3650).default(365),
    })
    .parse(body);
  const actor = authorize(ctx.user, 'academy', input.market);
  return transaction(async (db) => {
    const [course] = await rows(
      db,
      'INSERT INTO courses(market,title,slug,description,price_minor,modality,level,duration,image,access_duration_days) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id',
      [
        input.market,
        input.title,
        input.slug,
        input.description,
        input.priceMinor,
        input.modality,
        input.level,
        input.duration,
        input.image || '/images/acrygel.jpg',
        input.accessDurationDays,
      ],
    );
    const [module] = await rows(
      db,
      'INSERT INTO course_modules(course_id,title) VALUES($1,$2) RETURNING id',
      [course.id, input.market === 'us' ? 'Demo introduction' : 'Introducción de demostración'],
    );
    await db.query('INSERT INTO lessons(module_id,title,content) VALUES($1,$2,$3)', [
      module.id,
      input.market === 'us' ? 'Getting started' : 'Primeros pasos',
      input.market === 'us'
        ? 'Demo lesson. Replace this content with an approved curriculum before selling this course.'
        : 'Lección de demostración. Sustituye este contenido por un programa aprobado antes de vender este curso.',
    ]);
    await audit(db, actor.id, input.market, 'course.created', 'course', course.id, {
      title: input.title,
    });
    const [found] = await courses(input.market, input.slug, db);
    return { course: found };
  });
}
export async function assignEnrollment(ctx: Context, body: unknown) {
  const input = z.object({ email, courseId: uuid, market: marketSchema }).parse(body);
  const actor = authorize(ctx.user, 'academy', input.market);
  return transaction(async (db) => {
    // Regional staff can only reach accounts registered in their own market. An account in
    // another market must be indistinguishable from one that does not exist.
    const [user] = await rows(
      db,
      'SELECT id FROM users WHERE email=$1 AND active AND ($2::boolean OR market=$3)',
      [input.email, actor.role === 'superadmin', input.market],
    );
    assert(user, 404, 'No existe una cuenta activa con este correo en este mercado.');
    const result = await enroll(db, user.id, input.courseId, input.market);
    await audit(
      db,
      actor.id,
      input.market,
      'enrollment.assigned',
      'enrollment',
      result.enrollment.id,
      { userId: user.id, courseId: input.courseId },
    );
    return result;
  });
}
export async function patchCourse(ctx: Context, id: string, body: unknown) {
  uuid.parse(id);
  const input = z
    .object({
      market: marketSchema,
      title: name.optional(),
      description: z.string().min(10).max(5000).optional(),
      priceMinor: money.optional(),
      accessDurationDays: z.number().int().min(1).max(3650).optional(),
      active: z.boolean().optional(),
      instructorId: uuid.nullable().optional(),
    })
    .parse(body);
  const actor = authorize(ctx.user, 'academy', input.market);
  return transaction(async (db) => {
    const [existing] = await rows(
      db,
      'SELECT slug FROM courses WHERE id=$1 AND market=$2 FOR UPDATE',
      [id, input.market],
    );
    assert(existing, 404, 'Curso no encontrado.');
    if (input.instructorId) {
      const [instructor] = await rows(
        db,
        "SELECT id FROM users WHERE id=$1 AND market=$2 AND role='instructor' AND active",
        [input.instructorId, input.market],
      );
      assert(
        instructor,
        400,
        'El instructor debe tener una cuenta activa con el rol correspondiente en este mercado.',
      );
    }
    await db.query(
      'UPDATE courses SET title=COALESCE($3,title),description=COALESCE($4,description),price_minor=COALESCE($5,price_minor),access_duration_days=COALESCE($6,access_duration_days),active=COALESCE($7,active),instructor_id=CASE WHEN $8::boolean THEN $9::uuid ELSE instructor_id END WHERE id=$1 AND market=$2',
      [
        id,
        input.market,
        input.title ?? null,
        input.description ?? null,
        input.priceMinor ?? null,
        input.accessDurationDays ?? null,
        input.active ?? null,
        input.instructorId !== undefined,
        input.instructorId ?? null,
      ],
    );
    await audit(db, actor.id, input.market, 'course.updated', 'course', id, input);
    return { ok: true, courseId: id };
  });
}

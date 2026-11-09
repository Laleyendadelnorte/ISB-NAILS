import { z } from 'zod';
import { pool, rows, transaction, audit, type Db } from './db';
import { assert } from './errors';
import { type Context } from './context';
import { authorize, requireUser } from './security';
import { name, uuid, marketSchema } from './validation';
export async function authorizeCourse(
  ctx: Context,
  db: Db,
  courseId: string,
  market?: string,
  lock = false,
) {
  const actor = requireUser(ctx.user);
  const [course] = await rows(
    db,
    `SELECT id,market,instructor_id,title,slug,access_duration_days,description,price_minor,active FROM courses WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`,
    [courseId],
  );
  assert(
    course && (!market || market === course.market),
    404,
    'Curso no encontrado en este mercado.',
  );
  if (actor.role === 'instructor') {
    assert(
      actor.market === course.market && course.instructor_id === actor.id,
      403,
      'Solo puedes gestionar los cursos que tienes asignados en tu mercado.',
    );
  } else authorize(actor, 'academy', course.market);
  return { actor, course };
}
export async function courseContent(ctx: Context, market: string, courseId: string) {
  uuid.parse(courseId);
  return transaction(async (db) => {
    const { course } = await authorizeCourse(ctx, db, courseId, market, true);
    const modules = await rows(
      db,
      `SELECT m.id,m.title,m.position,COALESCE(jsonb_agg(jsonb_build_object('id',l.id,'moduleId',l.module_id,'title',l.title,'content',l.content,'position',l.position) ORDER BY l.position,l.id) FILTER(WHERE l.id IS NOT NULL),'[]') lessons
   FROM course_modules m LEFT JOIN lessons l ON l.module_id=m.id WHERE m.course_id=$1 GROUP BY m.id ORDER BY m.position,m.id`,
      [courseId],
    );
    return {
      course: {
        id: course.id,
        title: course.title,
        slug: course.slug,
        market: course.market,
        instructorId: course.instructor_id,
        accessDurationDays: course.access_duration_days,
        description: course.description,
        priceMinor: course.price_minor,
        active: course.active,
      },
      modules,
    };
  });
}
export async function addModule(ctx: Context, body: unknown) {
  const input = z
    .object({ courseId: uuid, title: name, position: z.number().int().min(0).max(10000) })
    .parse(body);
  return transaction(async (db) => {
    const { actor, course } = await authorizeCourse(ctx, db, input.courseId, undefined, true);
    const [module] = await rows<{ id: string; title: string; position: number }>(
      db,
      'INSERT INTO course_modules(course_id,title,position) VALUES($1,$2,$3) RETURNING id,title,position',
      [input.courseId, input.title, input.position],
    );
    await audit(db, actor.id, course.market, 'course.module_created', 'course_module', module.id, {
      courseId: input.courseId,
      title: input.title,
    });
    return { module: { ...module, lessons: [] } };
  });
}
export async function addLesson(ctx: Context, body: unknown) {
  const input = z
    .object({
      courseId: uuid,
      moduleId: uuid,
      title: name,
      content: z.string().trim().min(10).max(40000),
      position: z.number().int().min(0).max(10000),
    })
    .parse(body);
  return transaction(async (db) => {
    const { actor, course } = await authorizeCourse(ctx, db, input.courseId, undefined, true);
    const [module] = await rows(db, 'SELECT id FROM course_modules WHERE id=$1 AND course_id=$2', [
      input.moduleId,
      input.courseId,
    ]);
    assert(module, 404, 'El módulo no pertenece a este curso.');
    const [lesson] = await rows(
      db,
      'INSERT INTO lessons(module_id,title,content,position) VALUES($1,$2,$3,$4) RETURNING id,module_id AS "moduleId",title,content,position',
      [input.moduleId, input.title, input.content, input.position],
    );
    await audit(db, actor.id, course.market, 'course.lesson_created', 'lesson', lesson.id, {
      courseId: input.courseId,
      moduleId: input.moduleId,
      title: input.title,
    });
    return { lesson };
  });
}
export async function patchLesson(ctx: Context, id: string, body: unknown) {
  uuid.parse(id);
  const input = z
    .object({ title: name.optional(), content: z.string().trim().min(10).max(40000).optional() })
    .refine((v) => v.title !== undefined || v.content !== undefined)
    .parse(body);
  return transaction(async (db) => {
    const [existing] = await rows(
      db,
      'SELECT m.course_id FROM lessons l JOIN course_modules m ON m.id=l.module_id WHERE l.id=$1',
      [id],
    );
    assert(existing, 404, 'Lección no encontrada.');
    const { actor, course } = await authorizeCourse(ctx, db, existing.course_id, undefined, true);
    const [lesson] = await rows(
      db,
      'UPDATE lessons SET title=COALESCE($2,title),content=COALESCE($3,content) WHERE id=$1 RETURNING id,module_id AS "moduleId",title,content,position',
      [id, input.title ?? null, input.content ?? null],
    );
    await audit(db, actor.id, course.market, 'course.lesson_updated', 'lesson', id, {
      courseId: course.id,
      title: input.title,
      contentUpdated: input.content !== undefined,
    });
    return { lesson };
  });
}
export async function instructors(ctx: Context, market: string) {
  marketSchema.parse(market);
  authorize(ctx.user, 'academy', market);
  return {
    items: await rows(
      pool(),
      "SELECT id,name,email FROM users WHERE market=$1 AND role='instructor' AND active ORDER BY name",
      [market],
    ),
  };
}

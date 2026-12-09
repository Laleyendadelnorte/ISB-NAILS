import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { pool, rows, transaction } from '../../src/lib/server/db';
import { type Context } from '../../src/lib/server/context';
import { type User } from '../../src/lib/server/security';
import { checkout, changeOrderStatus } from '../../src/lib/server/commerce';
import { updateCart, cart, updateFavorite, favorites } from '../../src/lib/server/cart';
import { completeLesson, enrollSelf } from '../../src/lib/server/academy';
import { adjustInventory, patchProduct } from '../../src/lib/server/admin-catalog';
import { reviewApplication, wholesale } from '../../src/lib/server/distributors';
import { handle } from '../../src/lib/server/handler';
import {
  courseContent,
  addModule,
  addLesson,
  patchLesson,
  instructors,
} from '../../src/lib/server/curriculum';
import { patchCourse, assignEnrollment } from '../../src/lib/server/admin-academy';
import { adminRoute } from '../../src/lib/server/admin';
import { register, logout } from '../../src/lib/server/auth';
import { enrollment } from '../../src/lib/server/academy';
import { users, patchUser } from '../../src/lib/server/admin-users';
import { createVariant, patchVariant } from '../../src/lib/server/variants';
import { products } from '../../src/lib/server/catalog';

// Opt in with a PostgreSQL URL. A private random schema is created and removed; no shared tables are touched.
const testUrl = process.env.TEST_DATABASE_URL;
const suite = testUrl ? describe : describe.skip;
const schema = 'isb_test_' + randomUUID().replaceAll('-', '');
let setup: Pool;
const previousDb = process.env.DATABASE_URL,
  previousMode = process.env.PAYMENT_MODE,
  previousOrigin = process.env.APP_URL;
function context(user: User | null = null, anon = randomUUID()): Context {
  const request = new Request('https://test.example.invalid/api/checkout', {
    method: 'POST',
    headers: { origin: 'https://test.example.invalid', 'content-type': 'application/json' },
  });
  return {
    request,
    url: new URL(request.url),
    user,
    ownerKey: user ? 'u:' + user.id : 'a:' + anon,
    anonymousKey: 'a:' + anon,
    cookies: [],
  };
}
async function user(role: User['role'] = 'customer', market = 'do') {
  const [record] = await rows<User>(
    pool(),
    'INSERT INTO users(name,email,password_hash,role,market) VALUES($1,$2,$3,$4,$5) RETURNING id,name,email,role,market',
    ['Test account', randomUUID() + '@example.invalid', 'test-not-a-password-hash', role, market],
  );
  return record;
}
async function product(stock = 2, market = 'do', price = 1000) {
  const [p] = await rows(
    pool(),
    'INSERT INTO products(market,slug,name,description,category,image) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
    [
      market,
      'test-' + randomUUID(),
      'Test product',
      'Test fixture description',
      'Test',
      '/images/product-placeholder.svg',
    ],
  );
  const [variant] = await rows(
    pool(),
    'INSERT INTO variants(product_id,sku,price_minor,wholesale_price_minor,stock) VALUES($1,$2,$3,$4,$5) RETURNING id',
    [p.id, 'TEST-' + randomUUID(), price, Math.floor(price * 0.8), stock],
  );
  return { id: p.id, variantId: variant.id };
}
function payload(key = randomUUID(), market: 'do' | 'us' | 've' = 'do') {
  return {
    market,
    name: 'Test customer',
    email: 'customer@example.invalid',
    address: {
      line1: '123 Test Street',
      city: 'Test City',
      postalCode: '10101',
      country: market.toUpperCase(),
    },
    idempotencyKey: key,
  };
}
suite('PostgreSQL transaction and ownership invariants', () => {
  beforeAll(async () => {
    setup = new Pool({ connectionString: testUrl });
    await setup.query(`CREATE SCHEMA ${schema}`);
    const url = new URL(testUrl!);
    url.searchParams.set('options', `-c search_path=${schema},public`);
    process.env.DATABASE_URL = url.toString();
    process.env.PAYMENT_MODE = 'test';
    process.env.APP_URL = 'https://test.example.invalid';
    for (const migration of (await readdir(new URL('../../database/migrations/', import.meta.url)))
      .filter((f) => f.endsWith('.sql'))
      .sort())
      await pool().query(
        await readFile(new URL('../../database/migrations/' + migration, import.meta.url), 'utf8'),
      );
    await pool().query(
      "INSERT INTO markets(code,name,locale,currency,shipping_minor,tax_bps,contact_email) VALUES('do','DO','es-DO','DOP',250,1800,'demo@example.invalid'),('us','US','en-US','USD',700,0,'demo@example.invalid'),('ve','VE','es-VE','VES',100,0,'demo@example.invalid')",
    );
  }, 30000);
  afterAll(async () => {
    const globals = globalThis as unknown as { isbPool?: Pool };
    if (globals.isbPool) await globals.isbPool.end();
    delete globals.isbPool;
    if (setup) {
      await setup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      await setup.end();
    }
    if (previousDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDb;
    if (previousMode === undefined) delete process.env.PAYMENT_MODE;
    else process.env.PAYMENT_MODE = previousMode;
    if (previousOrigin === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousOrigin;
  });
  it('serializes competing checkouts so stock cannot oversell', async () => {
    const item = await product(1);
    const first = context(),
      second = context();
    await updateCart(first, { market: 'do', variantId: item.variantId, quantity: 1 }, true);
    await updateCart(second, { market: 'do', variantId: item.variantId, quantity: 1 }, true);
    const results = await Promise.allSettled([
      checkout(first, payload()),
      checkout(second, payload()),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
    const [v] = await rows(pool(), 'SELECT stock FROM variants WHERE id=$1', [item.variantId]);
    expect(v.stock).toBe(0);
    const [movements] = await rows(
      pool(),
      "SELECT COUNT(*)::int count FROM inventory_movements WHERE variant_id=$1 AND reason='checkout.test'",
      [item.variantId],
    );
    expect(movements.count).toBe(1);
  });
  it('replays checkout exactly once and rejects changed data with the same key', async () => {
    const item = await product(5);
    const ctx = context();
    await updateCart(ctx, { market: 'do', variantId: item.variantId, quantity: 2 }, true);
    const input = payload();
    const [a, b] = await Promise.all([checkout(ctx, input), checkout(ctx, input)]);
    expect(a.order.id).toBe(b.order.id);
    expect(a.order.totalMinor).toBe(2610);
    await expect(checkout(ctx, { ...input, name: 'Changed customer' })).rejects.toMatchObject({
      status: 409,
    });
    const [v] = await rows(pool(), 'SELECT stock FROM variants WHERE id=$1', [item.variantId]);
    expect(v.stock).toBe(3);
    const [outbox] = await rows(
      pool(),
      "SELECT COUNT(*)::int count FROM outbox_events WHERE type='order.test_paid' AND payload->>'orderId'=$1",
      [a.order.id],
    );
    expect(outbox.count).toBe(1);
  });
  it('rolls back every stock and order mutation when one line becomes unavailable', async () => {
    const a = await product(3),
      b = await product(3),
      ctx = context();
    await updateCart(ctx, { market: 'do', variantId: a.variantId, quantity: 1 }, true);
    await updateCart(ctx, { market: 'do', variantId: b.variantId, quantity: 1 }, true);
    await pool().query('UPDATE variants SET stock=0 WHERE id=$1', [b.variantId]);
    await expect(checkout(ctx, payload())).rejects.toMatchObject({ status: 409 });
    const [v] = await rows(pool(), 'SELECT stock FROM variants WHERE id=$1', [a.variantId]);
    expect(v.stock).toBe(3);
    const [o] = await rows(pool(), 'SELECT COUNT(*)::int count FROM orders WHERE owner_key=$1', [
      ctx.ownerKey,
    ]);
    expect(o.count).toBe(0);
    expect((await cart(ctx, 'do')).cart.items).toHaveLength(2);
  });
  it('rejects cross-market product mutation and negative inventory', async () => {
    const item = await product(2, 'us');
    const regional = context(await user('regional_admin', 'do'));
    await expect(
      adjustInventory(regional, {
        market: 'us',
        variantId: item.variantId,
        delta: 1,
        reason: 'Test adjustment',
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      patchProduct(regional, item.id, { market: 'do', name: 'Illegal change' }),
    ).rejects.toMatchObject({ status: 404 });
    const local = await product(2);
    await expect(
      adjustInventory(regional, {
        market: 'do',
        variantId: local.variantId,
        delta: -3,
        reason: 'Test adjustment',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
  it('blocks foreign-market variants in carts and persists favorites per owner', async () => {
    const foreign = await product(2, 'us'),
      item = await product(),
      first = context(),
      second = context();
    await expect(
      updateCart(first, { market: 'do', variantId: foreign.variantId, quantity: 1 }, true),
    ).rejects.toMatchObject({ status: 404 });
    await updateFavorite(first, { market: 'do', productId: item.id }, false);
    expect((await favorites(first, 'do')).items).toHaveLength(1);
    expect((await favorites(second, 'do')).items).toHaveLength(0);
    await updateCart(first, { market: 'do', variantId: item.variantId, quantity: 1 }, true);
    await pool().query('UPDATE products SET active=false WHERE id=$1', [item.id]);
    await updateCart(first, { market: 'do', variantId: item.variantId, quantity: 0 }, false);
    await updateFavorite(first, { market: 'do', productId: item.id }, true);
    expect((await cart(first, 'do')).cart.items).toHaveLength(0);
  });
  it('cancels once, restores inventory, and writes an audit record atomically', async () => {
    const item = await product(5),
      ctx = context();
    await updateCart(ctx, { market: 'do', variantId: item.variantId, quantity: 2 }, true);
    const placed = await checkout(ctx, payload());
    const admin = context(await user('regional_admin'));
    const result = await changeOrderStatus(admin, placed.order.id, 'cancelled');
    expect(result.order.paymentStatus).toBe('test_refunded');
    await expect(changeOrderStatus(admin, placed.order.id, 'cancelled')).rejects.toMatchObject({
      status: 409,
    });
    const [v] = await rows(pool(), 'SELECT stock FROM variants WHERE id=$1', [item.variantId]);
    expect(v.stock).toBe(5);
    const [a] = await rows(
      pool(),
      "SELECT COUNT(*)::int count FROM audit_logs WHERE entity_id=$1 AND action='order.status_changed'",
      [placed.order.id],
    );
    expect(a.count).toBe(1);
  });
  it('authorizes wholesale per market, applies the same prices in cart and checkout, and enforces MOQ', async () => {
    const buyer = await user(),
      buyerCtx = context(buyer),
      admin = context(await user('regional_admin'));
    const [application] = await rows(
      pool(),
      "INSERT INTO distributor_applications(user_id,market,business_name,name,email,phone,message) VALUES($1,'do','Test business','Test account',$2,'12345678','Test application') RETURNING id",
      [buyer.id, buyer.email],
    );
    await expect(wholesale(buyerCtx, 'do')).rejects.toMatchObject({ status: 403 });
    await reviewApplication(admin, application.id, { status: 'approved', minOrderQuantity: 6 });
    const item = await product(20);
    await updateCart(buyerCtx, { market: 'do', variantId: item.variantId, quantity: 2 }, true);
    expect((await cart(buyerCtx, 'do')).cart.items[0].priceMinor).toBe(800);
    await expect(checkout(buyerCtx, payload())).rejects.toMatchObject({ status: 400 });
    await updateCart(buyerCtx, { market: 'do', variantId: item.variantId, quantity: 6 }, false);
    const placed = await checkout(buyerCtx, payload());
    expect(placed.order.items[0].priceMinor).toBe(800);
    expect(placed.order.subtotalMinor).toBe(4800);
    await expect(wholesale(buyerCtx, 'us')).rejects.toMatchObject({ status: 403 });
    await reviewApplication(admin, application.id, { status: 'rejected' });
    await expect(wholesale(buyerCtx, 'do')).rejects.toMatchObject({ status: 403 });
  });
  it('enforces lesson ownership/course membership and issues a single certificate at completion', async () => {
    const learner = context(await user()),
      outsider = context(await user());
    const [course] = await rows(
      pool(),
      "INSERT INTO courses(market,slug,title,description,image,level,modality,duration,price_minor) VALUES('do',$1,'Test course','Demo content','/images/nail-prep.jpg','Initial','Online','2 lessons',0) RETURNING id",
      ['test-' + randomUUID()],
    );
    const [module] = await rows(
      pool(),
      "INSERT INTO course_modules(course_id,title) VALUES($1,'Test module') RETURNING id",
      [course.id],
    );
    const first = (
      await rows(
        pool(),
        "INSERT INTO lessons(module_id,title,content,position) VALUES($1,'First','Demo first lesson',0) RETURNING id",
        [module.id],
      )
    )[0];
    const second = (
      await rows(
        pool(),
        "INSERT INTO lessons(module_id,title,content,position) VALUES($1,'Second','Demo second lesson',1) RETURNING id",
        [module.id],
      )
    )[0];
    const assigned = await enrollSelf(learner, { courseId: course.id, market: 'do' });
    await expect(
      completeLesson(outsider, { enrollmentId: assigned.enrollment.id, lessonId: first.id }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      completeLesson(learner, { enrollmentId: assigned.enrollment.id, lessonId: randomUUID() }),
    ).rejects.toMatchObject({ status: 404 });
    const halfway = await completeLesson(learner, {
      enrollmentId: assigned.enrollment.id,
      lessonId: first.id,
    });
    expect(halfway.enrollment.progress).toBe(50);
    expect(halfway.enrollment.certificateId).toBeUndefined();
    const [a, b] = await Promise.all([
      completeLesson(learner, { enrollmentId: assigned.enrollment.id, lessonId: second.id }),
      completeLesson(learner, { enrollmentId: assigned.enrollment.id, lessonId: second.id }),
    ]);
    expect(a.enrollment.progress).toBe(100);
    expect(a.enrollment.certificateId).toBeTruthy();
    expect(a.enrollment.certificateId).toBe(b.enrollment.certificateId);
  });
  it('rejects missing origin and unapproved administrative API requests', async () => {
    const noOrigin = await handle(
      new Request('https://test.example.invalid/api/cart', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      }),
    );
    expect(noOrigin.status).toBe(403);
    const forbidden = await handle(
      new Request('https://test.example.invalid/api/admin/orders?market=do'),
    );
    expect(forbidden.status).toBe(401);
  });
  it('assigns curriculum management only to the designated instructor in the same market', async () => {
    const teacher = await user('instructor'),
      otherTeacher = await user('instructor'),
      foreignTeacher = await user('instructor', 'us');
    const teacherCtx = context(teacher),
      manager = context(await user('academy_manager'));
    const [course] = await rows(
      pool(),
      "INSERT INTO courses(market,slug,title,description,image,level,modality,duration,price_minor,access_duration_days) VALUES('do',$1,'Assigned course','Demo content','/images/nail-prep.jpg','Initial','Online','2 lessons',0,2) RETURNING id",
      ['test-' + randomUUID()],
    );
    const [unassigned] = await rows(
      pool(),
      "INSERT INTO courses(market,slug,title,description,image,level,modality,duration,price_minor) VALUES('do',$1,'Unassigned course','Demo content','/images/nail-prep.jpg','Initial','Online','2 lessons',0) RETURNING id",
      ['test-' + randomUUID()],
    );
    await patchCourse(manager, course.id, { market: 'do', instructorId: teacher.id });
    await expect(
      patchCourse(manager, course.id, { market: 'do', instructorId: foreignTeacher.id }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(courseContent(context(otherTeacher), 'do', course.id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(courseContent(context(foreignTeacher), 'do', course.id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(courseContent(teacherCtx, 'do', unassigned.id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(courseContent(context(), 'do', course.id)).rejects.toMatchObject({ status: 401 });
    const module = (
      await addModule(teacherCtx, { courseId: course.id, title: 'Private module', position: 0 })
    ).module;
    const lesson = (
      await addLesson(teacherCtx, {
        courseId: course.id,
        moduleId: module.id,
        title: 'Private lesson',
        content: 'PRIVATE CURRICULUM DEMO TEXT',
        position: 0,
      })
    ).lesson;
    await patchLesson(teacherCtx, lesson.id, { content: 'UPDATED PRIVATE CURRICULUM TEXT' });
    const content = await courseContent(teacherCtx, 'do', course.id);
    expect(content.course.instructorId).toBe(teacher.id);
    expect(content.modules[0].lessons[0].content).toBe('UPDATED PRIVATE CURRICULUM TEXT');
    const request = new Request('https://test.example.invalid/api/admin/courses?market=do');
    const listed = await adminRoute(
      { ...teacherCtx, request, url: new URL(request.url) },
      ['admin', 'courses'],
      {},
    );
    expect((listed as { items: { id: string }[] }).items.map((c) => c.id)).toEqual([course.id]);
    await expect(instructors(teacherCtx, 'do')).rejects.toMatchObject({ status: 403 });
    await patchCourse(manager, course.id, { market: 'do', instructorId: null });
    await expect(
      patchLesson(teacherCtx, lesson.id, { title: 'Revoked edit' }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('limits role assignment to superadmin and prevents self-demotion', async () => {
    const global = await user('superadmin'),
      candidate = await user(),
      globalCtx = context(global);
    await expect(users(context(candidate), 'do')).rejects.toMatchObject({ status: 403 });
    await expect(
      patchUser(context(await user('regional_admin')), candidate.id, {
        role: 'instructor',
        market: 'do',
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      patchUser(globalCtx, global.id, { role: 'customer', market: 'do' }),
    ).rejects.toMatchObject({ status: 409 });
    const changed = await patchUser(globalCtx, candidate.id, { role: 'instructor', market: 'do' });
    expect(changed.user.role).toBe('instructor');
    expect(changed.user).not.toHaveProperty('password_hash');
    const list = await users(globalCtx, 'do');
    expect(list.items.some((u) => u.id === candidate.id)).toBe(true);
    expect(list.items[0]).not.toHaveProperty('password_hash');
  });
  it('keeps lesson content private after configured access expires', async () => {
    const learner = context(await user());
    const [course] = await rows(
      pool(),
      "INSERT INTO courses(market,slug,title,description,image,level,modality,duration,price_minor,access_duration_days) VALUES('do',$1,'Expiring course','Demo content','/images/nail-prep.jpg','Initial','Online','1 lesson',0,2) RETURNING id",
      ['test-' + randomUUID()],
    );
    const [module] = await rows(
      pool(),
      "INSERT INTO course_modules(course_id,title) VALUES($1,'Expiry module') RETURNING id",
      [course.id],
    );
    const [lesson] = await rows(
      pool(),
      "INSERT INTO lessons(module_id,title,content) VALUES($1,'Expiry lesson','Private lesson text') RETURNING id",
      [module.id],
    );
    const created = await enrollSelf(learner, { courseId: course.id, market: 'do' });
    const hours = (new Date(created.enrollment.expiresAt).getTime() - Date.now()) / 3600000;
    expect(hours).toBeGreaterThan(47);
    expect(hours).toBeLessThanOrEqual(48.01);
    await pool().query("UPDATE enrollments SET expires_at=now()-interval '1 hour' WHERE id=$1", [
      created.enrollment.id,
    ]);
    const expired = await enrollment(pool(), created.enrollment.id);
    expect(expired.expired).toBe(true);
    expect(expired.lessons[0].content).toBe('');
    await expect(
      completeLesson(learner, { enrollmentId: created.enrollment.id, lessonId: lesson.id }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('merges anonymous data on registration, ignores privilege injection and invalidates logout sessions', async () => {
    const item = await product(5),
      ctx = context();
    await updateCart(ctx, { market: 'do', variantId: item.variantId, quantity: 2 }, true);
    await updateFavorite(ctx, { market: 'do', productId: item.id }, false);
    const created = await register(ctx, {
      market: 'do',
      name: 'Registered customer',
      email: randomUUID() + '@example.invalid',
      password: 'long-test-password-123',
      role: 'superadmin',
    });
    expect(created.user.role).toBe('customer');
    const authenticated = context(created.user);
    expect((await cart(authenticated, 'do')).cart.items[0].quantity).toBe(2);
    expect((await favorites(authenticated, 'do')).items).toHaveLength(1);
    const sessionCookie = ctx.cookies.find((c) => c.startsWith('isb_session='))!.split(';')[0];
    const me = await handle(
      new Request('https://test.example.invalid/api/auth/me', {
        headers: { cookie: sessionCookie },
      }),
    );
    expect((await me.json()).user.id).toBe(created.user.id);
    await logout({
      ...authenticated,
      request: new Request('https://test.example.invalid/api/auth/logout', {
        method: 'POST',
        headers: { cookie: sessionCookie },
      }),
    });
    const after = await handle(
      new Request('https://test.example.invalid/api/auth/me', {
        headers: { cookie: sessionCookie },
      }),
    );
    expect((await after.json()).user).toBeNull();
  });
  it('scopes variant management, records initial inventory and preserves product galleries', async () => {
    const catalogManager = context(await user('catalog_manager')),
      item = await product(4),
      foreign = await product(4, 'us');
    const input = {
      market: 'do',
      productId: item.id,
      sku: 'TEST-VARIANT-' + randomUUID(),
      name: 'New demo variant',
      size: '15 ml',
      color: 'Clear',
      priceMinor: 1500,
      wholesalePriceMinor: 1100,
      stock: 7,
    };
    await expect(
      createVariant(catalogManager, { ...input, productId: foreign.id }),
    ).rejects.toMatchObject({ status: 404 });
    const created = (await createVariant(catalogManager, input)).variant;
    const [movement] = await rows(
      pool(),
      'SELECT delta,reason,actor_id FROM inventory_movements WHERE variant_id=$1',
      [created.id],
    );
    expect(movement.delta).toBe(7);
    expect(movement.reason).toBe('variant.created');
    expect(movement.actor_id).toBe(catalogManager.user!.id);
    await expect(
      patchVariant(catalogManager, foreign.variantId, { market: 'do', priceMinor: 1 }),
    ).rejects.toMatchObject({ status: 404 });
    const updated = (
      await patchVariant(catalogManager, created.id, {
        market: 'do',
        priceMinor: 1600,
        wholesalePriceMinor: null,
        active: false,
      })
    ).variant;
    expect(updated.priceMinor).toBe(1600);
    expect(updated.wholesalePriceMinor).toBeNull();
    expect(updated.stock).toBe(7);
    const publicItem = (await products('do', { id: item.id }))[0];
    expect(publicItem.variants.some((v: { id: string }) => v.id === created.id)).toBe(false);
    expect(publicItem.variants[0]).not.toHaveProperty('wholesalePriceMinor');
    const patched = await patchProduct(catalogManager, item.id, {
      market: 'do',
      image: '/images/acrygel.jpg',
      images: ['/images/nail-prep.jpg', '/images/acrygel.jpg'],
    });
    expect(patched.product.images).toEqual(['/images/acrygel.jpg', '/images/nail-prep.jpg']);
    const warehouse = context(await user('warehouse')),
      request = new Request('https://test.example.invalid/api/admin/inventory-products?market=do');
    const result = await adminRoute(
      { ...warehouse, request, url: new URL(request.url) },
      ['admin', 'inventory-products'],
      {},
    );
    expect((result as { items: { id: string }[] }).items.some((p) => p.id === item.id)).toBe(true);
    await expect(
      createVariant(warehouse, { ...input, sku: 'WAREHOUSE-' + randomUUID() }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('never permits live payment mode without a provider', async () => {
    process.env.PAYMENT_MODE = 'live';
    try {
      await expect(checkout(context(), payload())).rejects.toMatchObject({ status: 503 });
    } finally {
      process.env.PAYMENT_MODE = 'test';
    }
  });
  it('scopes staff enrollment to accounts in the actor market without revealing foreign accounts', async () => {
    const courseIn = async (market: string) =>
      (
        await rows(
          pool(),
          "INSERT INTO courses(market,slug,title,description,image,level,modality,duration,price_minor) VALUES($1,$2,'Scoped course','Demo content','/images/nail-prep.jpg','Initial','Online','1 lesson',0) RETURNING id",
          [market, 'test-' + randomUUID()],
        )
      )[0];
    const doCourse = await courseIn('do'),
      veCourse = await courseIn('ve');
    const doAdmin = context(await user('regional_admin', 'do')),
      veManager = context(await user('academy_manager', 've')),
      global = context(await user('superadmin', 'us'));
    const usLearner = await user('customer', 'us'),
      doLearner = await user('customer', 'do'),
      veLearner = await user('customer', 've');
    const attempt = (ctx: Context, email: string, courseId: string, market: string) =>
      assignEnrollment(ctx, { email, courseId, market }).then(
        (result) => ({ status: 200, message: '', result }),
        (e: { status: number; message: string }) => ({ status: e.status, message: e.message }),
      );
    const missing = await attempt(doAdmin, randomUUID() + '@example.invalid', doCourse.id, 'do');
    expect(missing).toMatchObject({ status: 404 });
    // Accounts from US and VE must look exactly like a missing account to a DO administrator.
    expect(await attempt(doAdmin, usLearner.email, doCourse.id, 'do')).toEqual(missing);
    expect(await attempt(doAdmin, veLearner.email, doCourse.id, 'do')).toEqual(missing);
    expect(await attempt(veManager, doLearner.email, veCourse.id, 've')).toEqual(missing);
    expect(await attempt(veManager, usLearner.email, veCourse.id, 've')).toEqual(missing);
    // Targeting another market directly stays forbidden.
    expect(await attempt(doAdmin, usLearner.email, doCourse.id, 'us')).toMatchObject({
      status: 403,
    });
    const [leaked] = await rows<{ n: number }>(
      pool(),
      'SELECT COUNT(*)::int n FROM enrollments WHERE user_id = ANY($1::uuid[])',
      [[usLearner.id, veLearner.id]],
    );
    expect(leaked.n).toBe(0);
    // Same-market assignment and the global superadmin scope keep working.
    const own = await assignEnrollment(doAdmin, {
      email: doLearner.email,
      courseId: doCourse.id,
      market: 'do',
    });
    expect(own.enrollment.email).toBe(doLearner.email);
    const byGlobal = await assignEnrollment(global, {
      email: usLearner.email,
      courseId: doCourse.id,
      market: 'do',
    });
    expect(byGlobal.enrollment.userId).toBe(usLearner.id);
  });
});

import { z } from 'zod';
import { pool, rows, transaction, event } from './db';
import { email, name, marketSchema } from './validation';
import { rateLimit, hash } from './security';
import { type Context } from './context';
import { limitByAddress } from './abuse-limits';
export async function newsletter(ctx: Context, body: unknown) {
  const input = z.object({ email, market: marketSchema, consent: z.literal(true) }).parse(body);
  await limitByAddress(ctx, 'newsletter', 20, 3600);
  await rateLimit(pool(), 'newsletter:' + hash(input.email), 5, 3600);
  return transaction(async (db) => {
    const [created] = await rows(
      db,
      'INSERT INTO newsletter_subscriptions(email,market) VALUES($1,$2) ON CONFLICT(email,market) DO NOTHING RETURNING id',
      [input.email, input.market],
    );
    if (created)
      await event(db, input.market, 'newsletter.subscribed', { subscriptionId: created.id });
    return {
      ok: true,
      message: 'Suscripción guardada. Los envíos externos están desactivados en esta demostración.',
    };
  });
}
export async function contact(ctx: Context, body: unknown) {
  const input = z
    .object({
      name,
      email,
      market: marketSchema,
      message: z.string().trim().min(10).max(5000),
      consent: z.literal(true),
    })
    .parse(body);
  await limitByAddress(ctx, 'contact', 20, 3600);
  await rateLimit(pool(), 'contact:' + hash(input.email), 5, 3600);
  return transaction(async (db) => {
    const [created] = await rows(
      db,
      'INSERT INTO contact_messages(market,name,email,message) VALUES($1,$2,$3,$4) RETURNING id',
      [input.market, input.name, input.email, input.message],
    );
    await event(db, input.market, 'contact.received', { contactId: created.id });
    return {
      ok: true,
      id: created.id,
      message: 'Mensaje guardado para revisión. No se ha enviado correo externo.',
    };
  });
}

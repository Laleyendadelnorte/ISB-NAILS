/** Opt-in outbox delivery. Receivers must deduplicate X-ISB-Event-Id. */
import { createHmac } from 'node:crypto';
import { loadEnvironment } from '../database/env';
import { pool, transaction, rows } from '../src/lib/server/db';
loadEnvironment();
async function main() {
  const target = process.env.OUTBOX_WEBHOOK_URL,
    secret = process.env.OUTBOX_SIGNING_SECRET;
  if (!target || !secret) {
    console.log('Outbox delivery disabled: configure webhook URL and signing secret.');
    return;
  }
  if (!target.startsWith('https://') && process.env.OUTBOX_ALLOW_LOCAL_TEST !== 'true')
    throw new Error('HTTPS webhook required');
  if (secret.length < 32) throw new Error('Signing secret must contain at least 32 characters');
  // Recover leases after a worker crash; never make an external automation transactional.
  await pool().query(
    "UPDATE outbox_events SET status='pending' WHERE status='processing' AND available_at<now()-interval '5 minutes'",
  );
  for (let n = 0; n < 50; n++) {
    const event = await transaction(async (db) => {
      const [e] = await rows(
        db,
        "SELECT * FROM outbox_events WHERE status='pending' AND available_at<=now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1",
      );
      if (!e) return null;
      await db.query(
        "UPDATE outbox_events SET status='processing',attempts=attempts+1,available_at=now() WHERE id=$1",
        [e.id],
      );
      return e;
    });
    if (!event) break;
    const body = JSON.stringify({
      id: event.id,
      type: event.type,
      market: event.market,
      createdAt: event.created_at,
      data: event.payload,
    });
    const time = String(Math.floor(Date.now() / 1000));
    const signature = createHmac('sha256', secret).update(`${time}.${body}`).digest('hex');
    try {
      const res = await fetch(target, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-ISB-Event-Id': event.id,
          'X-ISB-Timestamp': time,
          'X-ISB-Signature': signature,
        },
        body,
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await pool().query(
        "UPDATE outbox_events SET status='delivered',delivered_at=now(),last_error=NULL WHERE id=$1",
        [event.id],
      );
      console.log('Delivered', event.id);
    } catch (error) {
      const attempts = event.attempts + 1;
      await pool().query(
        "UPDATE outbox_events SET status=$2,last_error=$3,available_at=now()+$4*interval '1 second' WHERE id=$1",
        [
          event.id,
          attempts >= 5 ? 'failed' : 'pending',
          error instanceof Error ? error.message.slice(0, 200) : 'Delivery failed',
          Math.min(3600, 2 ** attempts * 30),
        ],
      );
      console.log('Deferred', event.id);
    }
  }
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => pool().end());

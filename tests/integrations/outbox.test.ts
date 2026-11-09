import { test, expect } from 'vitest';
import { Pool } from 'pg';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID, createHmac } from 'node:crypto';
const run = promisify(execFile);
test.skipIf(!process.env.TEST_DATABASE_URL)(
  'outbox signs deliveries, records success and defers failed delivery',
  async () => {
    const root = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
    const schema = 'isb_outbox_' + randomUUID().replaceAll('-', '');
    await root.query(`CREATE SCHEMA ${schema}`);
    const url = new URL(process.env.TEST_DATABASE_URL!);
    url.searchParams.set('options', `-c search_path=${schema},public`);
    const db = new Pool({ connectionString: url.toString() });
    const secret = randomUUID() + randomUUID();
    let reply = 200;
    const received: { id: string; signature: string; expected: string }[] = [];
    const server = createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      received.push({
        id: String(req.headers['x-isb-event-id']),
        signature: String(req.headers['x-isb-signature']),
        expected: createHmac('sha256', secret)
          .update(`${req.headers['x-isb-timestamp']}.${body}`)
          .digest('hex'),
      });
      res.statusCode = reply;
      res.end('test');
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as { port: number }).port;
    try {
      await db.query(
        "CREATE TABLE outbox_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),market text,type text,payload jsonb,status text DEFAULT 'pending',attempts int DEFAULT 0,available_at timestamptz DEFAULT now(),delivered_at timestamptz,last_error text,created_at timestamptz DEFAULT now())",
      );
      await db.query(
        "INSERT INTO outbox_events(market,type,payload) VALUES('do','test.created','{}')",
      );
      const env = {
        ...process.env,
        DATABASE_URL: url.toString(),
        OUTBOX_WEBHOOK_URL: `http://127.0.0.1:${port}`,
        OUTBOX_SIGNING_SECRET: secret,
        OUTBOX_ALLOW_LOCAL_TEST: 'true',
      };
      await run('./node_modules/.bin/tsx', ['scripts/dispatch-events.ts'], { env, timeout: 15000 });
      const first = (await db.query('SELECT * FROM outbox_events')).rows[0];
      expect(first.status).toBe('delivered');
      expect(first.attempts).toBe(1);
      expect(received[0].signature).toBe(received[0].expected);
      reply = 500;
      await db.query(
        "INSERT INTO outbox_events(market,type,payload) VALUES('ve','test.failed','{}')",
      );
      await run('./node_modules/.bin/tsx', ['scripts/dispatch-events.ts'], { env, timeout: 15000 });
      const failed = (await db.query("SELECT * FROM outbox_events WHERE type='test.failed'"))
        .rows[0];
      expect(failed.status).toBe('pending');
      expect(failed.attempts).toBe(1);
      expect(failed.last_error).toBe('HTTP 500');
      expect(received).toHaveLength(2);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((e) => (e ? reject(e) : resolve())),
      );
      await db.end();
      await root.query(`DROP SCHEMA ${schema} CASCADE`);
      await root.end();
    }
  },
  30000,
);

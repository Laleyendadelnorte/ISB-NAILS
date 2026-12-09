import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { base32Decode, hotp, totpStep } from '../../../src/lib/server/totp';

const lastStepFile = join(tmpdir(), 'isb-e2e-admin-totp-step');

/**
 * A second-factor code for the seeded administrator (SEED_ADMIN_TOTP_SECRET, test environments
 * only). The server accepts each time step once, so consecutive sign-ins use the next step, which
 * it accepts as clock drift, or wait until that step is close enough. The last step handed out is
 * kept on disk because Playwright may restart its worker between tests.
 */
export async function adminTotp(): Promise<string> {
  const secret = process.env.SEED_ADMIN_TOTP_SECRET;
  if (!secret) throw new Error('SEED_ADMIN_TOTP_SECRET is required to sign in as administrator');
  let last = -1;
  try {
    last = Number(readFileSync(lastStepFile, 'utf8')) || -1;
  } catch {
    // First sign-in of this run.
  }
  const step = Math.max(totpStep(), last + 1);
  while (step > totpStep() + 1) await new Promise((resolve) => setTimeout(resolve, 1000));
  writeFileSync(lastStepFile, String(step));
  return hotp(base32Decode(secret), step);
}

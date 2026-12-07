import { createHash } from 'node:crypto';

const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

/**
 * Checksums for a migration file that do not depend on the line endings of the checkout.
 *
 * `canonical` is computed over LF line endings and is the value recorded for new migrations.
 * Because every migration in the repository is stored with LF, it equals the checksum that
 * earlier versions recorded on Linux, CI and Docker. `accepted` also contains the CRLF variant,
 * so databases that were migrated from a Windows checkout with CRLF conversion keep validating.
 */
export function migrationChecksums(sql: string) {
  const lf = sql.replace(/\r\n/g, '\n');
  const canonical = sha256(lf);
  return { canonical, accepted: new Set([canonical, sha256(lf.replace(/\n/g, '\r\n'))]) };
}

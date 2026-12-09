import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { migrationChecksums } from '../../database/checksum';

const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const directory = new URL('../../database/migrations/', import.meta.url);

describe('migration checksums', () => {
  it('ignores the line endings of the checkout', () => {
    const lf = 'CREATE TABLE a (id int);\nCREATE TABLE b (id int);\n';
    const crlf = lf.replace(/\n/g, '\r\n');
    expect(migrationChecksums(crlf).canonical).toBe(migrationChecksums(lf).canonical);
  });

  it('keeps the checksum previously recorded from an LF checkout', () => {
    const lf = 'SELECT 1;\n';
    expect(migrationChecksums(lf).canonical).toBe(sha256(lf));
  });

  it('accepts the checksum recorded from a CRLF checkout and rejects real edits', () => {
    const lf = 'SELECT 1;\nSELECT 2;\n';
    const { accepted } = migrationChecksums(lf);
    expect(accepted.has(sha256(lf.replace(/\n/g, '\r\n')))).toBe(true);
    expect(accepted.has(sha256('SELECT 1;\nSELECT 3;\n'))).toBe(false);
  });

  it('stores every committed migration with LF line endings', async () => {
    const files = (await readdir(directory)).filter((f) => f.endsWith('.sql'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const sql = await readFile(new URL(file, directory), 'utf8');
      expect(sql.includes('\r'), file).toBe(false);
    }
  });
});

import { type Db, rows } from './server/db';
import { assert } from './server/errors';
export type MediaType = 'image/png' | 'image/jpeg' | 'image/webp';
export interface MediaStorage {
  put(
    db: Db,
    input: { market: string; actorId: string; contentType: MediaType; bytes: Buffer },
  ): Promise<{ id: string; url: string }>;
  get(db: Db, id: string): Promise<{ contentType: MediaType; bytes: Buffer } | null>;
}
export function validateImage(
  bytes: Buffer,
  contentType: string,
): asserts contentType is MediaType {
  assert(
    bytes.length >= 12 && bytes.length <= 1048576,
    400,
    'La imagen debe ocupar entre 12 bytes y 1 MB.',
  );
  const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp =
    bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  assert(
    (contentType === 'image/png' && png) ||
      (contentType === 'image/jpeg' && jpeg) ||
      (contentType === 'image/webp' && webp),
    400,
    'Solo se admiten archivos PNG, JPEG o WebP válidos.',
  );
}
/** Small approved catalog images stored transactionally; a future S3 adapter implements this boundary. */
export const databaseMedia: MediaStorage = {
  async put(db, input) {
    const [file] = await rows(
      db,
      'INSERT INTO media_files(market,created_by,content_type,bytes) VALUES($1,$2,$3,$4) RETURNING id',
      [input.market, input.actorId, input.contentType, input.bytes],
    );
    return { id: file.id, url: `/api/media/${file.id}` };
  },
  async get(db, id) {
    const [file] = await rows(
      db,
      'SELECT content_type AS "contentType",bytes FROM media_files WHERE id=$1',
      [id],
    );
    return (file as { contentType: MediaType; bytes: Buffer } | undefined) || null;
  },
};

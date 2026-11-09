import { z } from 'zod';
import { context } from '@/lib/server/context';
import { checkOrigin, authorize } from '@/lib/server/security';
import { transaction, audit } from '@/lib/server/db';
import { ApiError, assert } from '@/lib/server/errors';
import { marketSchema } from '@/lib/server/validation';
import { databaseMedia, validateImage } from '@/lib/media-storage';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const ctx = await context(request);
    // Authenticate before accepting an image payload.
    assert(ctx.user, 401, 'Inicia sesión para continuar.');
    const reader = request.body?.getReader();
    assert(reader, 400, 'Archivo ausente.');
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 1500000) {
        await reader.cancel();
        throw new ApiError(413, 'La imagen supera el máximo de 1 MB.');
      }
      chunks.push(value);
    }
    const input = z
      .object({
        market: marketSchema,
        contentType: z.string(),
        base64: z
          .string()
          .max(1400000)
          .regex(/^[A-Za-z0-9+/]+={0,2}$/),
      })
      .parse(JSON.parse(Buffer.concat(chunks).toString()));
    const actor = authorize(ctx.user, 'catalog', input.market);
    const bytes = Buffer.from(input.base64, 'base64');
    validateImage(bytes, input.contentType);
    const file = await transaction(async (db) => {
      const file = await databaseMedia.put(db, {
        market: input.market,
        actorId: actor.id,
        contentType: input.contentType as 'image/png' | 'image/jpeg' | 'image/webp',
        bytes,
      });
      await audit(db, actor.id, input.market, 'media.uploaded', 'media', file.id, {
        contentType: input.contentType,
        size: bytes.length,
      });
      return file;
    });
    return Response.json({ file }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof ApiError
            ? e.message
            : 'No se pudo guardar la imagen. Revisa el formato y tamaño.',
      },
      {
        status:
          e instanceof ApiError
            ? e.status
            : e instanceof z.ZodError || e instanceof SyntaxError
              ? 400
              : 500,
      },
    );
  }
}

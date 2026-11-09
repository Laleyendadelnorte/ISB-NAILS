import { z } from 'zod';
export const marketSchema = z.enum(['us', 'do', 've']);
export const uuid = z.string().uuid();
export const email = z.string().trim().toLowerCase().email().max(254);
export const name = z.string().trim().min(2).max(120);
export const money = z.number().int().min(0).max(100_000_000);
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(120);
export const imagePath = z
  .string()
  .max(250)
  .regex(
    /^(?:\/images\/[a-zA-Z0-9_./-]+|\/api\/media\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/,
  )
  .refine((value) => !value.split('/').some((part) => part === '.' || part === '..'));
export function marketFrom(url: URL) {
  return marketSchema.parse(url.searchParams.get('market') || 'do');
}
export const checkoutSchema = z.object({
  market: marketSchema,
  name,
  email,
  address: z.object({
    line1: z.string().trim().min(4).max(200),
    city: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().max(20),
    country: z.string().trim().toUpperCase().length(2),
  }),
  coupon: z.string().trim().toUpperCase().max(40).optional(),
  idempotencyKey: z
    .string()
    .min(12)
    .max(100)
    .regex(/^[a-zA-Z0-9_-]+$/),
});

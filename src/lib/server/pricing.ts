import { rows, type Db } from './db';
import { type User } from './security';
import { assert } from './errors';
export type Pricing = { wholesale: boolean; minOrderQuantity: number };
export async function pricing(
  db: Db,
  user: User | null,
  market: string,
  lock = false,
): Promise<Pricing> {
  if (!user) return { wholesale: false, minOrderQuantity: 1 };
  const [account] = await rows(
    db,
    `SELECT a.min_order_quantity FROM distributor_accounts a JOIN distributor_applications d ON d.id=a.application_id
 WHERE a.user_id=$1 AND a.market=$2 AND a.active AND d.status='approved' ${lock ? 'FOR SHARE OF a' : ''}`,
    [user.id, market],
  );
  return { wholesale: Boolean(account), minOrderQuantity: account?.min_order_quantity || 1 };
}
export function assertMinimumOrder(commercial: Pricing, totalQuantity: number) {
  assert(
    !commercial.wholesale || totalQuantity >= commercial.minOrderQuantity,
    400,
    `El pedido mayorista requiere al menos ${commercial.minOrderQuantity} unidades en total.`,
  );
}

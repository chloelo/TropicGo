import { getTaipeiToday } from './departures';
import type { Coupon } from '../entities/Coupon';

/** 優惠券是否可以使用：存在、啟用中，且未過期（到期日當天仍可使用） */
export function isCouponUsable(coupon: Coupon | null): coupon is Coupon {
  return coupon !== null && coupon.is_enabled && coupon.due_date >= getTaipeiToday();
}

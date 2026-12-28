const { getTaipeiToday } = require('./departures');

/** 優惠券是否可以使用：存在、啟用中，且未過期（到期日當天仍可使用） */
function isCouponUsable(coupon) {
  return Boolean(coupon) && coupon.is_enabled && coupon.due_date >= getTaipeiToday();
}

module.exports = { isCouponUsable };

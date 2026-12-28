const { dataSource } = require('../db/data-source');
const { appError } = require('../utils/appError');
const { isCouponUsable } = require('../utils/coupons');

const couponsController = {
  // POST /api/coupons/check  { code }
  async checkCoupon(req, res, next) {
    const { code } = req.body;

    const couponRepo = dataSource.getRepository('Coupon');
    const coupon = await couponRepo.findOneBy({ code });

    if (!isCouponUsable(coupon)) {
      return next(appError(400, '優惠碼無效或已過期'));
    }

    res.json({
      status: 'success',
      data: { id: coupon.id, title: coupon.title, percent: coupon.percent },
    });
  },
};

module.exports = couponsController;

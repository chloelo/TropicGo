import type { NextFunction, Response } from 'express';
import { dataSource } from '../db/data-source';
import { CouponEntity } from '../entities/Coupon';
import { appError } from '../utils/appError';
import { isCouponUsable } from '../utils/coupons';
import type { CouponCheckInput } from '../schemas/coupon';
import type { BodyRequest } from '../types/request';

export const couponsController = {
  // POST /api/coupons/check  { code }
  async checkCoupon(req: BodyRequest<CouponCheckInput>, res: Response, next: NextFunction) {
    const { code } = req.body;

    const couponRepo = dataSource.getRepository(CouponEntity);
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

import { Router } from 'express';
import { couponsController } from '../controllers/coupons';
import { validateBody } from '../middlewares/validateBody';
import { couponCheckSchema } from '../schemas/coupon';
import { publicWriteLimiter } from '../middlewares/rateLimit';

const router = Router();

router.post(
  '/check',
  publicWriteLimiter,
  validateBody(couponCheckSchema),
  couponsController.checkCoupon,
);

export default router;

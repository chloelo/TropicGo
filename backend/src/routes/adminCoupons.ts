import { Router } from 'express';
import { adminCouponsController } from '../controllers/adminCoupons';
import { isAuth } from '../middlewares/isAuth';
import { forbidDemo } from '../middlewares/forbidDemo';
import { validateBody } from '../middlewares/validateBody';
import { couponSchema, couponUpdateSchema } from '../schemas/coupon';
import { checkUuidParam } from '../middlewares/checkUuidParam';

const router = Router();

router.param('id', checkUuidParam);

router.use(isAuth);

router.get('/', adminCouponsController.getCoupons);
router.post('/', forbidDemo, validateBody(couponSchema), adminCouponsController.postCoupon);
router.patch(
  '/:id',
  forbidDemo,
  validateBody(couponUpdateSchema),
  adminCouponsController.patchCoupon,
);
router.delete('/:id', forbidDemo, adminCouponsController.deleteCoupon);

export default router;

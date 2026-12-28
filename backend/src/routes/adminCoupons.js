const router = require('express').Router();
const adminCouponsController = require('../controllers/adminCoupons');
const isAuth = require('../middlewares/isAuth');
const forbidDemo = require('../middlewares/forbidDemo');
const validateBody = require('../middlewares/validateBody');
const { couponSchema, couponUpdateSchema } = require('../schemas/coupon');
const checkUuidParam = require('../middlewares/checkUuidParam');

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

module.exports = router;

import { Router } from 'express';
import { adminOrdersController } from '../controllers/adminOrders';
import { isAuth } from '../middlewares/isAuth';
import { forbidDemo } from '../middlewares/forbidDemo';
import { validateBody } from '../middlewares/validateBody';
import { orderStatusSchema } from '../schemas/order';
import { checkUuidParam } from '../middlewares/checkUuidParam';

const router = Router();

router.param('id', checkUuidParam);

router.use(isAuth);

router.get('/', adminOrdersController.getOrders);
router.patch(
  '/:id/status',
  forbidDemo,
  validateBody(orderStatusSchema),
  adminOrdersController.updateStatus,
);

export default router;

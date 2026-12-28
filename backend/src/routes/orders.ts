import { Router } from 'express';
import { ordersController } from '../controllers/orders';
import { publicWriteLimiter } from '../middlewares/rateLimit';
import { validateBody } from '../middlewares/validateBody';
import { orderSchema } from '../schemas/order';
import { checkUuidParam } from '../middlewares/checkUuidParam';

const router = Router();

router.param('id', checkUuidParam);

router.post('/', publicWriteLimiter, validateBody(orderSchema), ordersController.postOrder);
router.get('/:id', ordersController.getOrder);
router.post('/:id/pay', publicWriteLimiter, ordersController.payOrder);

export default router;

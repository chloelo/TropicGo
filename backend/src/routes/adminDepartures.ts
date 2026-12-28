import { Router } from 'express';
import { adminDeparturesController } from '../controllers/adminDepartures';
import { isAuth } from '../middlewares/isAuth';
import { forbidDemo } from '../middlewares/forbidDemo';
import { validateBody } from '../middlewares/validateBody';
import { departureUpdateSchema } from '../schemas/departure';
import { checkUuidParam } from '../middlewares/checkUuidParam';

const router = Router();

router.param('id', checkUuidParam);

router.use(isAuth);

// 查詢、新增掛在 /api/admin/tours/:id/departures（屬於某個行程），這裡只處理單一梯次
router.patch(
  '/:id',
  forbidDemo,
  validateBody(departureUpdateSchema),
  adminDeparturesController.patchDeparture,
);
router.delete('/:id', forbidDemo, adminDeparturesController.deleteDeparture);

export default router;

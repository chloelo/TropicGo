import { Router } from 'express';
import { toursController } from '../controllers/tours';
import { checkUuidParam } from '../middlewares/checkUuidParam';

const router = Router();

router.param('id', checkUuidParam);

router.get('/', toursController.getTours);
router.get('/:id', toursController.getTour);

export default router;

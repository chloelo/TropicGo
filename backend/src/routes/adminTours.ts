import { Router } from 'express';
import { adminToursController } from '../controllers/adminTours';
import { adminDeparturesController } from '../controllers/adminDepartures';
import { isAuth } from '../middlewares/isAuth';
import { forbidDemo } from '../middlewares/forbidDemo';
import { validateBody } from '../middlewares/validateBody';
import { tourSchema, tourUpdateSchema } from '../schemas/tour';
import { departureSchema } from '../schemas/departure';
import { checkUuidParam } from '../middlewares/checkUuidParam';

const router = Router();

router.param('id', checkUuidParam);

router.use(isAuth);

router.get('/', adminToursController.getTours);
router.get('/:id', adminToursController.getTour);
router.post('/', forbidDemo, validateBody(tourSchema), adminToursController.postTour);
router.patch('/:id', forbidDemo, validateBody(tourUpdateSchema), adminToursController.patchTour);
router.delete('/:id', forbidDemo, adminToursController.deleteTour);
router.get('/:id/departures', adminDeparturesController.getDepartures);
router.post(
  '/:id/departures',
  forbidDemo,
  validateBody(departureSchema),
  adminDeparturesController.postDeparture,
);

export default router;

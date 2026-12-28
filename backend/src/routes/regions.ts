import { Router } from 'express';
import { regionsController } from '../controllers/regions';

const router = Router();

router.get('/', regionsController.getRegions);

export default router;

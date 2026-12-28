import { Router } from 'express';
import { adminAuthController } from '../controllers/adminAuth';
import { isAuth } from '../middlewares/isAuth';
import { validateBody } from '../middlewares/validateBody';
import { loginSchema } from '../schemas/auth';
import { loginLimiter } from '../middlewares/rateLimit';

const router = Router();

router.post('/login', loginLimiter, validateBody(loginSchema), adminAuthController.login);
router.get('/check', isAuth, adminAuthController.check);

export default router;

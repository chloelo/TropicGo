import { Router } from 'express';
import { adminMediaController } from '../controllers/adminMedia';
import { isAuth } from '../middlewares/isAuth';
import { forbidDemo } from '../middlewares/forbidDemo';
import { validateBody } from '../middlewares/validateBody';
import { uploadImage } from '../middlewares/uploadImage';
import { checkUuidParam } from '../middlewares/checkUuidParam';
import { uploadLimiter } from '../middlewares/rateLimit';
import { importMediaSchema } from '../schemas/media';

const router = Router();

router.param('id', checkUuidParam);

router.use(isAuth);

// 示範帳號可以瀏覽圖庫，但不能上傳、匯入或刪除
router.get('/', adminMediaController.getMediaList);
router.post('/', forbidDemo, uploadLimiter, uploadImage, adminMediaController.uploadMedia);
router.post(
  '/import',
  forbidDemo,
  uploadLimiter,
  validateBody(importMediaSchema),
  adminMediaController.importMedia,
);
router.delete('/:id', forbidDemo, adminMediaController.deleteMedia);

export default router;

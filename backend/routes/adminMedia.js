const router = require('express').Router();
const adminMediaController = require('../controllers/adminMedia');
const isAuth = require('../middlewares/isAuth');
const forbidDemo = require('../middlewares/forbidDemo');
const validateBody = require('../middlewares/validateBody');
const uploadImage = require('../middlewares/uploadImage');
const checkUuidParam = require('../middlewares/checkUuidParam');
const { uploadLimiter } = require('../middlewares/rateLimit');
const { importMediaSchema } = require('../schemas/media');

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

module.exports = router;

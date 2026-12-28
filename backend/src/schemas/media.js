const { z } = require('zod');

// POST /api/admin/media/import，只收 https 網址
const importMediaSchema = z.object({
  url: z
    .url({ protocol: /^https$/, error: '請輸入 https 開頭的圖片網址' })
    .max(2048, '圖片網址最多 2048 字'),
});

module.exports = { importMediaSchema };

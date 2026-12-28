import { z } from 'zod';

// POST /api/admin/media/import，只收 https 網址
export const importMediaSchema = z.object({
  url: z
    .url({ protocol: /^https$/, error: '請輸入 https 開頭的圖片網址' })
    .max(2048, '圖片網址最多 2048 字'),
});

// 驗證後的資料型別
export type ImportMediaInput = z.infer<typeof importMediaSchema>;

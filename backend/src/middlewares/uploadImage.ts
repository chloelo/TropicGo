import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { appError, isAppError } from '../utils/appError';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// 檔案先放在記憶體（不寫進硬碟），之後直接轉傳到 Cloudinary。
// 限制只收一個檔案、不收其他欄位、限制大小，避免大量或過大的請求耗盡記憶體
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 0 },
  // 瀏覽器送出的檔名是 UTF-8；multer 預設用 latin1 解讀，中文檔名會變亂碼
  defParamCharset: 'utf8',
  // 要用同步寫法：async 的 fileFilter 會讓檔案大小限制失效（CVE-2026-77063）。
  // mimetype 是前端送來的，可以造假，這裡只是先擋掉明顯不對的檔案，真正的檢查交給 Cloudinary
  fileFilter(req, file, cb) {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(appError(400, '只接受 jpg、png、webp 格式的圖片'));
    }
    cb(null, true);
  },
}).single('image');

const MULTER_MESSAGES: Partial<Record<multer.ErrorCode, string>> = {
  LIMIT_FILE_SIZE: '圖片不能超過 5MB',
  LIMIT_FILE_COUNT: '一次只能上傳一張圖片',
  LIMIT_FIELD_COUNT: '請只上傳圖片檔案',
  LIMIT_UNEXPECTED_FILE: '請用 image 欄位上傳圖片',
};

/** 接收 multipart/form-data 的 image 欄位，檔案放在 req.file。沒有檔案時回 400 */
export function uploadImage(req: Request, res: Response, next: NextFunction) {
  upload(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      return next(appError(400, MULTER_MESSAGES[err.code] ?? '圖片上傳格式錯誤'));
    }
    if (isAppError(err)) return next(err);
    // 其他錯誤來自解析 multipart 內容（例如請求被截斷），是請求本身的問題，不是伺服器錯誤
    if (err) return next(appError(400, '圖片上傳格式錯誤'));
    if (!req.file) return next(appError(400, '請選擇要上傳的圖片'));
    next();
  });
}

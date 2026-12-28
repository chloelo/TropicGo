import type { NextFunction, Request, Response } from 'express';
import { appError } from '../utils/appError';

/** 接在 isAuth 後面：示範帳號只能瀏覽，新增、修改、刪除一律回 403 */
export function forbidDemo(req: Request, res: Response, next: NextFunction) {
  if (req.admin.role === 'demo') {
    return next(appError(403, '示範帳號只能瀏覽，無法新增、修改或刪除資料'));
  }
  next();
}

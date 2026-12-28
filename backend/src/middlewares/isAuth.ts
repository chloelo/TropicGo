import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { dataSource } from '../db/data-source';
import { AdminEntity, type Admin } from '../entities/Admin';
import * as config from '../config';
import { appError } from '../utils/appError';

declare global {
  namespace Express {
    interface Request {
      /** 登入的管理員，經過 isAuth 後才有值 */
      admin: Admin;
    }
  }
}

export async function isAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(appError(401, '請先登入'));
    }
    const token = authHeader.split(' ')[1];

    const decoded = jwt.verify(token, config.get('secret.jwtSecret')) as { id: string };

    const adminRepo = dataSource.getRepository(AdminEntity);
    const findAdmin = await adminRepo.findOneBy({ id: decoded.id });
    if (!findAdmin) {
      return next(appError(401, '無效的 token'));
    }

    req.admin = findAdmin;
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return next(appError(401, 'Token 已過期'));
    }
    return next(appError(401, '無效的 token'));
  }
}

import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { dataSource } from '../db/data-source';
import { AdminEntity } from '../entities/Admin';
import * as config from '../config';
import { appError } from '../utils/appError';
import type { LoginInput } from '../schemas/auth';
import type { BodyRequest } from '../types/request';

export const adminAuthController = {
  // POST /api/admin/auth/login
  async login(req: BodyRequest<LoginInput>, res: Response, next: NextFunction) {
    const { email, password } = req.body;

    const adminRepo = dataSource.getRepository(AdminEntity);
    const admin = await adminRepo.findOneBy({ email });
    if (!admin) {
      return next(appError(400, '帳號或密碼錯誤'));
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return next(appError(400, '帳號或密碼錯誤'));
    }

    const token = jwt.sign({ id: admin.id }, config.get('secret.jwtSecret'), {
      expiresIn: config.get('secret.jwtExpiresDay') as SignOptions['expiresIn'],
    });

    res.json({
      status: 'success',
      data: {
        token,
        admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role },
      },
    });
  },

  // GET /api/admin/auth/check
  async check(req: Request, res: Response) {
    res.json({
      status: 'success',
      data: {
        id: req.admin.id,
        name: req.admin.name,
        email: req.admin.email,
        role: req.admin.role,
      },
    });
  },
};

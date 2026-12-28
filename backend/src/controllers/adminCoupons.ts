import type { NextFunction, Request, Response } from 'express';
import { dataSource } from '../db/data-source';
import { CouponEntity } from '../entities/Coupon';
import { appError } from '../utils/appError';
import { parsePage } from '../utils/pagination';
import type { CouponInput, CouponUpdate } from '../schemas/coupon';
import type { BodyRequest, IdRequest } from '../types/request';

const PAGE_SIZE = 10;

export const adminCouponsController = {
  // GET /api/admin/coupons?page=1
  async getCoupons(req: Request, res: Response) {
    const page = parsePage(req.query.page);
    const couponRepo = dataSource.getRepository(CouponEntity);

    const [coupons, total] = await couponRepo.findAndCount({
      order: { due_date: 'DESC' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });

    res.json({
      status: 'success',
      data: coupons,
      meta: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
    });
  },

  // POST /api/admin/coupons
  async postCoupon(req: BodyRequest<CouponInput>, res: Response, next: NextFunction) {
    const { title, code, percent, due_date, is_enabled } = req.body;

    const couponRepo = dataSource.getRepository(CouponEntity);
    const existing = await couponRepo.findOneBy({ code });
    if (existing) return next(appError(400, '此優惠碼已存在'));

    const coupon = await couponRepo.save({
      title,
      code,
      percent,
      due_date,
      is_enabled: is_enabled === undefined ? true : Boolean(is_enabled),
    });

    res.status(201).json({ status: 'success', data: coupon });
  },

  // PATCH /api/admin/coupons/:id
  async patchCoupon(req: IdRequest<CouponUpdate>, res: Response, next: NextFunction) {
    const { id } = req.params;
    const couponRepo = dataSource.getRepository(CouponEntity);
    const existing = await couponRepo.findOneBy({ id });
    if (!existing) return next(appError(400, '優惠券不存在'));

    // validateBody 已經拿掉 schema 沒定義的欄位，剩下的都是 Coupon 本身的欄位，可以直接拿來更新
    const changes = req.body;

    if (changes.code !== undefined) {
      const codeTaken = await couponRepo.findOneBy({ code: changes.code });
      if (codeTaken && codeTaken.id !== id) return next(appError(400, '此優惠碼已存在'));
    }

    if (Object.keys(changes).length) await couponRepo.update(id, changes);

    const updated = await couponRepo.findOneBy({ id });
    res.json({ status: 'success', data: updated });
  },

  // DELETE /api/admin/coupons/:id
  async deleteCoupon(req: IdRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    const couponRepo = dataSource.getRepository(CouponEntity);
    const existing = await couponRepo.findOneBy({ id });
    if (!existing) return next(appError(400, '優惠券不存在'));

    try {
      await couponRepo.delete(id);
    } catch {
      return next(appError(400, '此優惠券已被訂單使用,無法刪除,可改為停用(is_enabled)'));
    }

    res.json({ status: 'success', data: null });
  },
};

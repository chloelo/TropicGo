import type { NextFunction, Request, Response } from 'express';
import { dataSource } from '../db/data-source';
import { MediaEntity } from '../entities/Media';
import { TourImageEntity } from '../entities/TourImage';
import { appError } from '../utils/appError';
import * as imageStorage from '../utils/imageStorage';
import { parsePage } from '../utils/pagination';
import type { ImportMediaInput } from '../schemas/media';
import type { BodyRequest, IdRequest } from '../types/request';

const PAGE_SIZE = 24;

export const adminMediaController = {
  // GET /api/admin/media?page=1
  async getMediaList(req: Request, res: Response) {
    const page = parsePage(req.query.page);
    const [media, total] = await dataSource.getRepository(MediaEntity).findAndCount({
      order: { created_at: 'DESC' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });

    res.json({
      status: 'success',
      data: media,
      meta: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
    });
  },

  // POST /api/admin/media（multipart/form-data，欄位 image）
  async uploadMedia(req: Request, res: Response) {
    // uploadImage 已經確認有檔案
    const { buffer, originalname } = req.file!;
    const uploaded = await imageStorage.uploadBuffer(buffer, originalname);
    const media = await dataSource.getRepository(MediaEntity).save(uploaded);
    res.status(201).json({ status: 'success', data: media });
  },

  // POST /api/admin/media/import  { url }
  async importMedia(req: BodyRequest<ImportMediaInput>, res: Response) {
    const uploaded = await imageStorage.uploadFromUrl(req.body.url);
    const media = await dataSource.getRepository(MediaEntity).save(uploaded);
    res.status(201).json({ status: 'success', data: media });
  },

  // DELETE /api/admin/media/:id
  async deleteMedia(req: IdRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    const mediaRepo = dataSource.getRepository(MediaEntity);
    const media = await mediaRepo.findOneBy({ id });
    if (!media) return next(appError(400, '圖片不存在'));

    // 有產品使用中的圖片不能刪除，否則產品頁會破圖。錯誤訊息列出使用中的產品名稱
    const usages = await dataSource.getRepository(TourImageEntity).find({
      where: { url: media.url },
      relations: { tour: true },
    });
    if (usages.length) {
      const titles = [...new Set(usages.map((usage) => usage.tour.title))];
      return next(appError(400, `這張圖片還有行程在使用，請先移除：${titles.join('、')}`));
    }

    // 先刪 Cloudinary 再刪資料庫：Cloudinary 刪除失敗時資料庫紀錄還在，可以重試；
    // 順序相反的話，失敗時雲端檔案會失去對應紀錄，無法再從後台刪除
    await imageStorage.destroy(media.public_id);
    await mediaRepo.delete(id);
    res.json({ status: 'success', data: null });
  },
};

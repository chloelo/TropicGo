import type { NextFunction, Request, Response } from 'express';
import { In } from 'typeorm';
import { dataSource } from '../db/data-source';
import { MediaEntity } from '../entities/Media';
import { RegionEntity } from '../entities/Region';
import { TourEntity } from '../entities/Tour';
import { TourDepartureEntity } from '../entities/TourDeparture';
import { TourImageEntity } from '../entities/TourImage';
import { appError } from '../utils/appError';
import { parsePage } from '../utils/pagination';
import type { TourInput, TourUpdate } from '../schemas/tour';
import type { BodyRequest, IdRequest } from '../types/request';

const PAGE_SIZE = 10;

/**
 * 確認產品的每張圖片都在圖庫裡。schema 只檢查網址開頭，
 * 這裡擋掉已經從圖庫刪除、或是手動組出來的網址，避免產品存到雲端上不存在的圖
 */
async function allImagesInLibrary(urls: string[]): Promise<boolean> {
  const uniqueUrls = [...new Set(urls)];
  const count = await dataSource.getRepository(MediaEntity).countBy({ url: In(uniqueUrls) });
  return count === uniqueUrls.length;
}

export const adminToursController = {
  // GET /api/admin/tours?page=1
  async getTours(req: Request, res: Response) {
    const page = parsePage(req.query.page);
    const tourRepo = dataSource.getRepository(TourEntity);

    const [tours, total] = await tourRepo.findAndCount({
      relations: { region: true, images: true },
      // 圖片要依 sort_order 排，第一張是封面；不指定的話資料庫回傳的順序不固定，編輯存檔時會把封面換掉
      order: { created_at: 'DESC', images: { sort_order: 'ASC' } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });

    res.json({
      status: 'success',
      data: tours,
      meta: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
    });
  },

  // GET /api/admin/tours/:id
  async getTour(req: IdRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    const tourRepo = dataSource.getRepository(TourEntity);
    const tour = await tourRepo.findOne({
      where: { id },
      relations: { region: true, images: true },
      order: { images: { sort_order: 'ASC' } },
    });
    if (!tour) return next(appError(400, '行程不存在'));
    res.json({ status: 'success', data: tour });
  },

  // POST /api/admin/tours
  async postTour(req: BodyRequest<TourInput>, res: Response, next: NextFunction) {
    const {
      title,
      region_id,
      summary,
      description,
      content,
      unit,
      departure_city,
      min_group_size,
      origin_price,
      price,
      is_popular,
      is_enabled,
      images,
    } = req.body;

    const regionRepo = dataSource.getRepository(RegionEntity);
    const region = await regionRepo.findOneBy({ id: region_id });
    if (!region) return next(appError(400, '地區不存在'));
    if (!(await allImagesInLibrary(images))) {
      return next(appError(400, '有圖片不在圖庫中，請重新選擇'));
    }

    const tourRepo = dataSource.getRepository(TourEntity);
    const tour = await tourRepo.save({
      title,
      summary,
      description,
      content,
      unit,
      departure_city,
      min_group_size,
      origin_price,
      price,
      is_popular: Boolean(is_popular),
      is_enabled: is_enabled === undefined ? true : Boolean(is_enabled),
      region: { id: region_id },
    });

    const tourImageRepo = dataSource.getRepository(TourImageEntity);
    await tourImageRepo.save(
      images.map((url, index) => ({ url, sort_order: index, tour: { id: tour.id } })),
    );

    const created = await tourRepo.findOne({
      where: { id: tour.id },
      relations: { region: true, images: true },
      order: { images: { sort_order: 'ASC' } },
    });
    res.status(201).json({ status: 'success', data: created });
  },

  // PATCH /api/admin/tours/:id
  async patchTour(req: IdRequest<TourUpdate>, res: Response, next: NextFunction) {
    const { id } = req.params;
    const tourRepo = dataSource.getRepository(TourEntity);
    const existing = await tourRepo.findOneBy({ id });
    if (!existing) return next(appError(400, '行程不存在'));

    // validateBody 已經拿掉 schema 沒定義的欄位，剩下的都是 Tour 本身的欄位，可以直接拿來更新
    const { region_id, images, ...fields } = req.body;
    const changes: typeof fields & { region?: { id: string } } = fields;

    if (region_id !== undefined) {
      const region = await dataSource.getRepository(RegionEntity).findOneBy({ id: region_id });
      if (!region) return next(appError(400, '地區不存在'));
      changes.region = { id: region_id };
    }
    if (images !== undefined && !(await allImagesInLibrary(images))) {
      return next(appError(400, '有圖片不在圖庫中，請重新選擇'));
    }

    // 換圖片是先刪掉舊的再寫入新的，跟產品欄位包在同一個 transaction：
    // 中途失敗時全部 rollback，不會留下改到一半、或圖片被清空的產品
    await dataSource.transaction(async (manager) => {
      if (Object.keys(changes).length) await manager.getRepository(TourEntity).update(id, changes);
      if (images !== undefined) {
        const tourImageRepo = manager.getRepository(TourImageEntity);
        await tourImageRepo.delete({ tour: { id } });
        await tourImageRepo.save(
          images.map((url, index) => ({ url, sort_order: index, tour: { id } })),
        );
      }
    });

    const updated = await tourRepo.findOne({
      where: { id },
      relations: { region: true, images: true },
      order: { images: { sort_order: 'ASC' } },
    });
    res.json({ status: 'success', data: updated });
  },

  // DELETE /api/admin/tours/:id
  async deleteTour(req: IdRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    const tourRepo = dataSource.getRepository(TourEntity);
    const existing = await tourRepo.findOneBy({ id });
    if (!existing) return next(appError(400, '行程不存在'));

    try {
      // 包在 transaction 裡：產品因為有訂單關聯刪不掉時，前面刪掉的圖片、梯次也會一起 rollback，
      // 不會留下「產品還在、圖片被清空」的狀態
      await dataSource.transaction(async (manager) => {
        await manager.getRepository(TourImageEntity).delete({ tour: { id } });
        await manager.getRepository(TourDepartureEntity).delete({ tour: { id } });
        await manager.getRepository(TourEntity).delete(id);
      });
    } catch {
      return next(appError(400, '此行程已有訂單紀錄,無法刪除,可改為下架(is_enabled)'));
    }

    res.json({ status: 'success', data: null });
  },
};

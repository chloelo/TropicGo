import type { NextFunction, Request, Response } from 'express';
import type { EntityManager } from 'typeorm';
import { dataSource } from '../db/data-source';
import { OrderEntity } from '../entities/Order';
import { OrderItemEntity } from '../entities/OrderItem';
import { TourDepartureEntity } from '../entities/TourDeparture';
import { appError, isAppError } from '../utils/appError';
import { lockDepartures } from '../utils/departures';
import { ORDER_RELATIONS, toOrderResponse } from '../utils/orders';
import { parsePage } from '../utils/pagination';
import type { OrderStatusInput } from '../schemas/order';
import type { IdRequest } from '../types/request';

const PAGE_SIZE = 10;

/**
 * 訂單取消後，把明細報名的人數從梯次的已報名人數扣回去。
 * 加入梯次功能前建立的明細沒有梯次，直接略過
 */
async function releaseSeats(manager: EntityManager, orderId: string) {
  const items = await manager.getRepository(OrderItemEntity).find({
    where: { order: { id: orderId } },
    relations: { departure: true },
  });
  const bookedItems = items.flatMap(({ departure, quantity }) =>
    departure ? [{ departureId: departure.id, quantity }] : [],
  );
  const departures = await lockDepartures(
    manager,
    bookedItems.map((item) => item.departureId),
  );

  const departureRepo = manager.getRepository(TourDepartureEntity);
  for (const item of bookedItems) {
    // 明細的梯次有外鍵，一定找得到
    const departure = departures.get(item.departureId)!;
    departure.booked_count -= item.quantity;
    await departureRepo.update(departure.id, { booked_count: departure.booked_count });
  }
}

export const adminOrdersController = {
  // GET /api/admin/orders?page=1
  async getOrders(req: Request, res: Response) {
    const page = parsePage(req.query.page);
    const orderRepo = dataSource.getRepository(OrderEntity);

    const [orders, total] = await orderRepo.findAndCount({
      relations: ORDER_RELATIONS,
      order: { created_at: 'DESC' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });

    res.json({
      status: 'success',
      data: orders.map(toOrderResponse),
      meta: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
    });
  },

  // PATCH /api/admin/orders/:id/status  { status: 'PAID' }
  async updateStatus(req: IdRequest<OrderStatusInput>, res: Response, next: NextFunction) {
    const { id } = req.params;
    const { status } = req.body;

    try {
      await dataSource.transaction(async (manager) => {
        const orderRepo = manager.getRepository(OrderEntity);
        // 鎖住訂單：同時送出兩次取消時，第二次要等第一次完成，才不會把名額釋出兩次
        const existing = await orderRepo.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!existing) throw appError(400, '訂單不存在');
        if (existing.status === status) return;
        // 取消時已經釋出名額，改回其他狀態要重新佔名額，可能已經被別人報走，所以不開放
        if (existing.status === 'CANCELLED') {
          throw appError(400, '已取消的訂單不能改回其他狀態');
        }
        // 已完成代表行程已結束，取消會釋出已使用的名額
        if (existing.status === 'COMPLETED' && status === 'CANCELLED') {
          throw appError(400, '已完成的訂單不能取消');
        }

        await orderRepo.update(id, { status });
        if (status === 'CANCELLED') await releaseSeats(manager, id);
      });
    } catch (err) {
      return next(isAppError(err) ? err : appError(500, '訂單狀態更新失敗'));
    }

    const orderRepo = dataSource.getRepository(OrderEntity);
    const updated = await orderRepo.findOneOrFail({
      where: { id },
      relations: ORDER_RELATIONS,
    });

    res.json({ status: 'success', data: toOrderResponse(updated) });
  },
};

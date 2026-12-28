import type { NextFunction, Response } from 'express';
import { customAlphabet } from 'nanoid';
import { dataSource } from '../db/data-source';
import { CouponEntity, type Coupon } from '../entities/Coupon';
import { OrderEntity } from '../entities/Order';
import { OrderItemEntity } from '../entities/OrderItem';
import { TourDepartureEntity } from '../entities/TourDeparture';
import { appError, isAppError } from '../utils/appError';
import { isCouponUsable } from '../utils/coupons';
import { getTaipeiToday, lockDepartures } from '../utils/departures';
import { ORDER_RELATIONS, toOrderResponse } from '../utils/orders';
import type { OrderInput } from '../schemas/order';
import type { BodyRequest, IdRequest } from '../types/request';

// 訂單編號不含容易看錯的字元（0/O、1/I/L），客服人工對單時比較不會唸錯、抄錯
const generateOrderNumber = customAlphabet('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 10);

export const ordersController = {
  // POST /api/orders
  async postOrder(req: BodyRequest<OrderInput>, res: Response, next: NextFunction) {
    const {
      customer_name,
      customer_email,
      customer_phone,
      customer_address,
      payment_method,
      message,
      coupon_code,
      items,
    } = req.body;

    try {
      // 整個建立訂單的過程包在 transaction 裡：中途任何一步丟錯，前面存的資料都會一起 rollback
      const savedOrder = await dataSource.transaction(async (manager) => {
        const departureRepo = manager.getRepository(TourDepartureEntity);
        const orderRepo = manager.getRepository(OrderEntity);
        const orderItemRepo = manager.getRepository(OrderItemEntity);
        const couponRepo = manager.getRepository(CouponEntity);

        // 1. 鎖住訂單裡的梯次：其他同時下單的人要等這筆訂單完成，才讀得到更新後的已報名人數，不會超賣
        const departures = await lockDepartures(
          manager,
          items.map((item) => item.departure_id),
        );
        const today = getTaipeiToday();

        // 2. 逐一檢查梯次和名額，用產品目前的價格組成訂單明細（價格快照）
        const orderItemsData = [];
        let rawTotal = 0;

        for (const item of items) {
          const departure = departures.get(item.departure_id);
          // 丟出錯誤會讓整個 transaction rollback，前面扣的名額也會還原
          if (!departure || !departure.is_enabled || !departure.tour.is_enabled) {
            throw appError(400, '行程或出發日期已停止報名，請重新選擇');
          }
          const { tour } = departure;
          const label = `「${tour.title}」${departure.departure_date} 出發`;
          if (departure.departure_date <= today) {
            throw appError(400, `${label}已截止報名`);
          }
          const remaining = departure.capacity - departure.booked_count;
          if (item.quantity > remaining) {
            throw appError(400, `${label}名額不足，剩 ${remaining} 位`);
          }

          await departureRepo.update(departure.id, {
            booked_count: departure.booked_count + item.quantity,
          });

          const subtotal = tour.price * item.quantity;
          rawTotal += subtotal;
          orderItemsData.push({
            tour: { id: tour.id },
            departure: { id: departure.id },
            title_snapshot: tour.title,
            unit_price_snapshot: tour.price,
            quantity: item.quantity,
            subtotal,
          });
        }

        // 3. 有帶優惠碼的話，驗證後套用折扣（percent 90 代表打 9 折，付原價的 90%）
        let coupon: Coupon | null = null;
        let totalAmount = rawTotal;
        if (coupon_code) {
          coupon = await couponRepo.findOneBy({ code: coupon_code });
          if (!isCouponUsable(coupon)) {
            throw appError(400, '優惠碼無效或已過期');
          }
          totalAmount = Math.round((rawTotal * coupon.percent) / 100);
        }

        // 4. 建立訂單主檔
        const order = await orderRepo.save({
          order_number: generateOrderNumber(),
          customer_name,
          customer_email,
          customer_phone,
          customer_address,
          payment_method,
          message,
          coupon: coupon ? { id: coupon.id } : null,
          total_amount: totalAmount,
        });

        // 5. 建立訂單明細，關聯回訂單
        await orderItemRepo.save(
          orderItemsData.map((item) => ({ ...item, order: { id: order.id } })),
        );

        return order;
      });

      const orderRepo = dataSource.getRepository(OrderEntity);
      const fullOrder = await orderRepo.findOneOrFail({
        where: { id: savedOrder.id },
        relations: ORDER_RELATIONS,
      });

      res.status(201).json({ status: 'success', data: toOrderResponse(fullOrder) });
    } catch (err) {
      return next(isAppError(err) ? err : appError(500, '訂單建立失敗'));
    }
  },

  // GET /api/orders/:id
  async getOrder(req: IdRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    const orderRepo = dataSource.getRepository(OrderEntity);
    const order = await orderRepo.findOne({
      where: { id },
      relations: ORDER_RELATIONS,
    });
    if (!order) return next(appError(400, '訂單不存在'));
    res.json({ status: 'success', data: toOrderResponse(order) });
  },

  // POST /api/orders/:id/pay
  // 模擬付款（沒有串金流）：結帳時按「確認付款」，待付款的訂單改成已付款
  async payOrder(req: IdRequest, res: Response) {
    const { id } = req.params;

    await dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(OrderEntity);
      // 鎖住訂單再檢查狀態，避免後台同時取消時，已取消的訂單被改成已付款
      const existing = await orderRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!existing) throw appError(400, '訂單不存在');
      if (existing.status !== 'PENDING') throw appError(400, '這筆訂單不是待付款狀態');

      await orderRepo.update(id, { status: 'PAID' });
    });

    const updated = await dataSource.getRepository(OrderEntity).findOneOrFail({
      where: { id },
      relations: ORDER_RELATIONS,
    });
    res.json({ status: 'success', data: toOrderResponse(updated) });
  },
};

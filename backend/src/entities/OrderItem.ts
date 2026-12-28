// 訂單明細：存下單當時的名稱和價格（價格快照），不受之後產品改價影響
import { EntitySchema } from 'typeorm';
import type { Order } from './Order';
import type { Tour } from './Tour';
import type { TourDeparture } from './TourDeparture';

export interface OrderItem {
  id: string;
  title_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  subtotal: number;
  // 關聯資料，查詢時有載入才會有值
  order: Order;
  tour: Tour;
  departure: TourDeparture | null;
}

export const OrderItemEntity = new EntitySchema<OrderItem>({
  name: 'OrderItem',
  tableName: 'order_items',

  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
      nullable: false,
    },
    title_snapshot: {
      type: 'varchar',
      length: 100,
      nullable: false,
    },
    unit_price_snapshot: {
      type: 'integer',
      nullable: false,
    },
    quantity: {
      type: 'integer',
      nullable: false,
    },
    subtotal: {
      type: 'integer',
      nullable: false,
    },
  },

  relations: {
    order: {
      type: 'many-to-one',
      target: 'Order',
      joinColumn: {
        name: 'order_id',
      },
      nullable: false,
    },
    tour: {
      type: 'many-to-one',
      target: 'Tour',
      joinColumn: {
        name: 'tour_id',
      },
      nullable: false,
    },
    // 報名的梯次；加入梯次功能前建立的訂單沒有梯次，所以允許空值
    departure: {
      type: 'many-to-one',
      target: 'TourDeparture',
      joinColumn: {
        name: 'departure_id',
      },
      nullable: true,
    },
  },
});

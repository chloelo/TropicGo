// 訂單
import { EntitySchema } from 'typeorm';
import type { Coupon } from './Coupon';
import type { OrderItem } from './OrderItem';

export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'COMPLETED';

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_address: string;
  message: string | null;
  payment_method: string | null;
  total_amount: number;
  status: OrderStatus;
  created_at: Date;
  // 關聯資料，查詢時有載入才會有值
  coupon: Coupon | null;
  items: OrderItem[];
}

export const OrderEntity = new EntitySchema<Order>({
  name: 'Order',
  tableName: 'orders',

  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
      nullable: false,
    },
    order_number: {
      type: 'varchar',
      length: 30,
      unique: true,
      nullable: false,
    },
    customer_name: {
      type: 'varchar',
      length: 50,
      nullable: false,
    },
    customer_email: {
      type: 'varchar',
      length: 100,
      nullable: false,
    },
    customer_phone: {
      type: 'varchar',
      length: 20,
      nullable: false,
    },
    customer_address: {
      type: 'varchar',
      length: 255,
      nullable: false,
    },
    message: {
      type: 'text',
      nullable: true,
    },
    // 結帳時選的付款方式（沒有串金流，只做記錄）
    payment_method: {
      type: 'varchar',
      length: 30,
      nullable: true,
    },
    total_amount: {
      type: 'integer',
      nullable: false,
    },
    status: {
      type: 'enum',
      enum: ['PENDING', 'PAID', 'CANCELLED', 'COMPLETED'],
      default: 'PENDING',
      nullable: false,
    },
    created_at: {
      type: 'timestamp',
      createDate: true,
      nullable: false,
    },
  },

  relations: {
    coupon: {
      type: 'many-to-one',
      target: 'Coupon',
      joinColumn: {
        name: 'coupon_id',
      },
      nullable: true,
    },
    items: {
      type: 'one-to-many',
      target: 'OrderItem',
      inverseSide: 'order',
    },
  },
});

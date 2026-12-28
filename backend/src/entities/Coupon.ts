// 優惠券
import { EntitySchema } from 'typeorm';

export interface Coupon {
  id: string;
  title: string;
  code: string;
  percent: number;
  /** 格式 YYYY-MM-DD */
  due_date: string;
  is_enabled: boolean;
}

export const CouponEntity = new EntitySchema<Coupon>({
  name: 'Coupon',
  tableName: 'coupons',

  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
      nullable: false,
    },
    title: {
      type: 'varchar',
      length: 100,
      nullable: false,
    },
    code: {
      type: 'varchar',
      length: 50,
      unique: true,
      nullable: false,
    },
    percent: {
      type: 'integer',
      nullable: false,
    },
    due_date: {
      type: 'date',
      nullable: false,
    },
    is_enabled: {
      type: 'boolean',
      default: true,
      nullable: false,
    },
  },
});

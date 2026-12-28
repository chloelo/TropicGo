// 產品圖片（一個產品多張，依 sort_order 排序）
import { EntitySchema } from 'typeorm';
import type { Tour } from './Tour';

export interface TourImage {
  id: string;
  url: string;
  sort_order: number;
  // 關聯資料，查詢時有載入才會有值
  tour: Tour;
}

export const TourImageEntity = new EntitySchema<TourImage>({
  name: 'TourImage',
  tableName: 'tour_images',

  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
      nullable: false,
    },
    url: {
      type: 'varchar',
      length: 2048,
      nullable: false,
    },
    sort_order: {
      type: 'integer',
      default: 0,
      nullable: false,
    },
  },

  relations: {
    tour: {
      type: 'many-to-one',
      target: 'Tour',
      joinColumn: {
        name: 'tour_id',
      },
      nullable: false,
    },
  },
});

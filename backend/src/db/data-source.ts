import path from 'node:path';
import { DataSource } from 'typeorm';
import * as config from '../config';

import { RegionEntity } from '../entities/Region';
import { TourEntity } from '../entities/Tour';
import { TourImageEntity } from '../entities/TourImage';
import { TourDepartureEntity } from '../entities/TourDeparture';
import { CouponEntity } from '../entities/Coupon';
import { AdminEntity } from '../entities/Admin';
import { OrderEntity } from '../entities/Order';
import { OrderItemEntity } from '../entities/OrderItem';
import { MediaEntity } from '../entities/Media';

export const dataSource = new DataSource({
  type: 'postgres',
  host: config.get('db.host'),
  port: Number(config.get('db.port')),
  username: config.get('db.username'),
  password: config.get('db.password'),
  database: config.get('db.database'),
  // 資料表結構由 migration 管理，不讓 TypeORM 依 entity 自動同步（可能刪掉欄位、遺失資料）
  synchronize: config.get('db.synchronize'),
  ssl: config.get('db.ssl'),
  entities: [
    RegionEntity,
    TourEntity,
    TourImageEntity,
    TourDepartureEntity,
    CouponEntity,
    AdminEntity,
    OrderEntity,
    OrderItemEntity,
    MediaEntity,
  ],
  // 開發時直接執行 .ts，編譯後執行 dist 裡的 .js
  migrations: [path.join(__dirname, 'migrations', '*.{js,ts}')],
  // 連線時自動執行還沒跑過的 migration：部署後第一次啟動、npm run seed 前都不用另外下指令
  migrationsRun: true,
});

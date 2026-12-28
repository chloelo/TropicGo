import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import swaggerUi from 'swagger-ui-express';
import * as config from './config';

import { dataSource } from './db/data-source';
import { appError } from './utils/appError';

import regionsRouter from './routes/regions';
import adminAuthRouter from './routes/adminAuth';
import toursRouter from './routes/tours';
import adminToursRouter from './routes/adminTours';
import couponsRouter from './routes/coupons';
import adminCouponsRouter from './routes/adminCoupons';
import ordersRouter from './routes/orders';
import adminOrdersRouter from './routes/adminOrders';
import adminDeparturesRouter from './routes/adminDepartures';
import adminMediaRouter from './routes/adminMedia';

const app = express();

// 部署平台前面有一層代理，要信任它轉送的使用者 IP，登入次數限制才會以每個使用者計算，不會全部算成同一個 IP
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.get('web.corsOrigins') }));
app.use(express.json());

// 健康檢查（不是 JSON、不在 /api 底下），給 Docker healthcheck 和部署平台使用。
// 不查資料庫：監控每 5 分鐘呼叫一次，查資料庫會讓 Neon 一直無法進入休眠，耗盡免費方案的運算額度
app.get('/healthcheck', (req, res) => {
  res.status(200).send('OK');
});

// API 文件（Swagger UI）。servers 改成相對路徑，Try it out 會打到目前這台伺服器，本機和正式環境都不用另外設定
if (config.get('web.apiDocsEnabled')) {
  const openapi = YAML.parse(fs.readFileSync(path.join(__dirname, '../openapi.yaml'), 'utf8'));
  openapi.servers = [{ url: '/api' }];
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));
}

// 路由
app.use('/api/regions', regionsRouter);
app.use('/api/admin/auth', adminAuthRouter);
app.use('/api/tours', toursRouter);
app.use('/api/admin/tours', adminToursRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api/admin/coupons', adminCouponsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/admin/orders', adminOrdersRouter);
app.use('/api/admin/departures', adminDeparturesRouter);
app.use('/api/admin/media', adminMediaRouter);

// 404
app.use((req, res, next) => {
  next(appError(404, '無此路由'));
});

/** 預期內的錯誤有 status，請求內容解析失敗時另外有 type */
type HttpError = Error & { status?: number; type?: string };

// 全域錯誤處理（要有 4 個參數，Express 才會當成錯誤處理 middleware）。
// 有 status 的是預期內的錯誤（appError），訊息可以直接給前端；其他是預期外的錯誤，
// 訊息可能帶有資料庫的細節，只記在 log，前端只收到「伺服器錯誤」
app.use((err: HttpError, req: Request, res: Response, next: NextFunction) => {
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ status: 'failed', message: '請求內容格式錯誤' });
    return;
  }
  if (err.status && err.status < 500) {
    res.status(err.status).json({ status: 'failed', message: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ status: 'error', message: '伺服器錯誤' });
});

dataSource
  .initialize()
  .then(() => {
    app.listen(config.get('web.port'), (err) => {
      if (err) {
        console.error('伺服器啟動失敗', err);
        process.exit(1);
      }
      console.log(`Server running on port ${config.get('web.port')}`);
    });
  })
  .catch((err) => {
    console.error('資料庫連線失敗', err);
    process.exit(1);
  });

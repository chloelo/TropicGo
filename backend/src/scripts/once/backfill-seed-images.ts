// 一次性腳本：加入圖庫功能前就有產品資料的資料庫（本機、正式環境），各執行一次即可；
// 新的資料庫執行 seed 就會直接使用圖庫網址，不需要這個腳本。
// 做的事：上傳範例圖片並加進圖庫，再把產品圖片的舊路徑（/images/products/xxx.jpg）換成圖庫網址。
// 只改舊路徑，不動其他產品資料，重複執行也不會出錯。
//   本機：npx tsx src/scripts/once/backfill-seed-images.ts（在 backend/ 執行）
//   正式環境：npx tsx --env-file=.env.neon.local src/scripts/once/backfill-seed-images.ts
import 'dotenv/config';
import fs from 'node:fs';
import * as config from '../../config';
import { dataSource } from '../../db/data-source';
import { TourImageEntity } from '../../entities/TourImage';
import { OWN_URL_PREFIX } from '../../utils/imageStorage';
import { SEED_IMAGE_DIR, ensureSeedImages } from '../seedImages';

const OLD_PATH_PREFIX = '/images/products/';
const LOCAL_DB_HOSTS = ['localhost', '127.0.0.1', 'postgres'];

async function seedImages() {
  // .env.neon.local 沒設定 CLOUDINARY_FOLDER 時，dotenv 會帶入 .env 的開發資料夾，
  // 導致正式資料庫引用開發資料夾的圖片。連到遠端資料庫時必須指定非開發用的資料夾
  const isRemoteDb = !LOCAL_DB_HOSTS.includes(config.get('db.host'));
  if (isRemoteDb && config.get('cloudinary.folder') === 'tropicgo-dev') {
    console.error(
      '已停止：目前連到正式資料庫，但 CLOUDINARY_FOLDER 是開發用的 tropicgo-dev，請在 .env.neon.local 設定 CLOUDINARY_FOLDER=tropicgo-prod',
    );
    process.exit(1);
  }

  await dataSource.initialize();

  const fileNames = fs
    .readdirSync(SEED_IMAGE_DIR)
    .filter((name) => /\.(jpe?g|png|webp)$/i.test(name));
  const urlByFileName = await ensureSeedImages(dataSource, fileNames);

  const tourImageRepo = dataSource.getRepository(TourImageEntity);
  for (const [fileName, url] of Object.entries(urlByFileName)) {
    const { affected } = await tourImageRepo.update({ url: OLD_PATH_PREFIX + fileName }, { url });
    if (affected) console.log(`= 產品圖片改用圖庫網址: ${fileName}（${affected} 筆）`);
  }

  // 還有不是圖庫網址的圖片（例如資料夾裡找不到同名檔案、以前手動貼的外部網址），提醒到後台重新選擇
  const leftovers = await tourImageRepo
    .createQueryBuilder('image')
    .where('image.url NOT LIKE :prefix', { prefix: `${OWN_URL_PREFIX}%` })
    .getCount();
  if (leftovers) console.log(`! 還有 ${leftovers} 張產品圖片不是圖庫網址，請到後台重新選擇`);

  await dataSource.destroy();
  console.log('Seed images 完成');
}

seedImages().catch((err) => {
  console.error('Seed images 失敗', err);
  process.exit(1);
});

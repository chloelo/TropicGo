// seed 圖片：把 frontend/public/images/products 裡的範例圖片上傳到 Cloudinary 並加進圖庫。
// 給 seed/tours.ts 和 once/backfill-seed-images.ts 共用
import fs from 'node:fs';
import path from 'node:path';
import type { DataSource } from 'typeorm';
import { MediaEntity } from '../entities/Media';
import { SEED_FOLDER, uploadSeedBuffer } from '../utils/imageStorage';

export const SEED_IMAGE_DIR = path.join(__dirname, '../../../frontend/public/images/products');

/**
 * 確認每張 seed 圖片都在圖庫裡，沒有的才上傳，可以重複執行。
 * 回傳「檔名 → 圖庫網址」的對照表，例如 { 'bali-01.jpg': 'https://res.cloudinary.com/...' }
 */
export async function ensureSeedImages(
  dataSource: DataSource,
  fileNames: string[],
): Promise<Record<string, string>> {
  const mediaRepo = dataSource.getRepository(MediaEntity);
  const urlByFileName: Record<string, string> = {};

  for (const fileName of [...new Set(fileNames)]) {
    const name = path.parse(fileName).name;
    const existing = await mediaRepo.findOne({ where: { public_id: seedPublicId(name) } });
    if (existing) {
      urlByFileName[fileName] = existing.url;
      continue;
    }

    const buffer = fs.readFileSync(path.join(SEED_IMAGE_DIR, fileName));
    const media = await mediaRepo.save(await uploadSeedBuffer(buffer, name));
    urlByFileName[fileName] = media.url;
    console.log(`+ 圖庫: ${fileName}`);
  }

  return urlByFileName;
}

/** 跟 uploadSeedBuffer 產生的 public_id 一致：資料夾/seed/檔名 */
const seedPublicId = (name: string) => `${SEED_FOLDER}/${name}`;

// 必須最先載入，其他設定檔才讀得到 .env
import 'dotenv/config';
import { db } from './db';
import { web } from './web';
import { secret } from './secret';
import { cloudinary } from './cloudinary';

const config = { db, web, secret, cloudinary };

// 啟動時就檢查必要的環境變數，缺了直接停止，不要等到有人登入才出錯。
// 正式環境的額外檢查：資料庫連線不能用開發用的預設值、JWT 密鑰至少 32 字元、一定要指定前端網域，
// Cloudinary 的資料夾也要明確指定，不能用預設的開發資料夾
function validate() {
  const errors: string[] = [];
  if (!secret.jwtSecret) errors.push('JWT_SECRET 未設定');

  if (web.isProduction) {
    if (secret.jwtSecret && secret.jwtSecret.length < 32) errors.push('JWT_SECRET 至少要 32 字元');
    [
      'DB_HOST',
      'DB_USERNAME',
      'DB_PASSWORD',
      'DB_DATABASE',
      'CORS_ORIGINS',
      'CLOUDINARY_CLOUD_NAME',
      'CLOUDINARY_API_KEY',
      'CLOUDINARY_API_SECRET',
      'CLOUDINARY_FOLDER',
    ].forEach((key) => {
      if (!process.env[key]) errors.push(`${key} 未設定`);
    });
  }

  if (errors.length) {
    throw new Error(`環境變數設定錯誤：${errors.join('、')}`);
  }
}

validate();

type Config = typeof config;
type Section = keyof Config;

/** 設定的路徑，例如 'db.host'、'web.port' */
type ConfigPath = { [S in Section]: `${S}.${keyof Config[S] & string}` }[Section];

/** 設定值的型別，不含 undefined（沒有值時 get 會丟出錯誤） */
type ConfigValue<P extends ConfigPath> = P extends `${infer S extends Section}.${infer K}`
  ? NonNullable<Config[S][K & keyof Config[S]]>
  : never;

export function get<P extends ConfigPath>(path: P): ConfigValue<P> {
  let result: any = config;
  for (const key of path.split('.')) {
    result = result[key];
    if (result === undefined) throw new Error(`Config path not found: ${path}`);
  }
  return result;
}

// 測試用的環境變數，優先於 .env
const path = require('node:path');

// 每個測試檔使用獨立的資料庫，例如 tropicgo_test_orders。
// 資料庫會被刪除重建，名稱必須保留 tropicgo_test_ 開頭
const testFileName = path.basename(process.argv[1], '.test.js').replace(/[^a-z0-9]/g, '_');

const TEST_ENV = {
  NODE_ENV: 'test',
  // 與正式環境的主機時區一致
  TZ: 'UTC',
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_USERNAME: 'student',
  DB_PASSWORD: 'student666',
  DB_DATABASE: `tropicgo_test_${testFileName}`,
  DB_SYNCHRONIZE: 'false',
  DB_ENABLE_SSL: 'false',
  JWT_SECRET: 'test-secret-for-api-tests-only-0123456789',
  JWT_EXPIRES_DAY: '1d',
  CORS_ORIGINS: 'http://localhost:5173',
  // 假的 Cloudinary 帳號
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
  CLOUDINARY_FOLDER: 'tropicgo-test',
};

module.exports = { TEST_ENV };

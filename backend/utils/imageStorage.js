// 圖片存放服務（Cloudinary）。上傳、刪除、網址格式都集中在這裡，之後要換服務只需要改這個檔案
const { v2: cloudinary } = require('cloudinary');
const config = require('../config');
const appError = require('./appError');

cloudinary.config({
  cloud_name: config.get('cloudinary.cloudName'),
  api_key: config.get('cloudinary.apiKey'),
  api_secret: config.get('cloudinary.apiSecret'),
  secure: true,
});

// 只接受這些格式。不收 SVG：SVG 裡可以藏 script，有 XSS 風險
const ALLOWED_FORMATS = ['jpg', 'png', 'webp'];

const UPLOAD_OPTIONS = {
  folder: config.get('cloudinary.folder'),
  // 指定是圖片：內容不是真的圖片時 Cloudinary 會拒絕，不能只靠檔名或前端送來的 mimetype 判斷
  resource_type: 'image',
  allowed_formats: ALLOWED_FORMATS,
  // 上傳時就縮到最寬 1600px（只縮小、不放大），不保留原圖，節省儲存空間
  transformation: [{ width: 1600, crop: 'limit' }],
  // 檔名沿用原始檔名（匯入時取網址最後一段），後面加隨機字串避免重名，例如 bali-sunset_x8k2pd
  use_filename: true,
  unique_filename: true,
};

/** 自己帳號的圖片網址開頭，產品圖片只接受這個開頭的網址 */
const OWN_URL_PREFIX = `https://res.cloudinary.com/${config.get('cloudinary.cloudName')}/image/upload/`;

/**
 * 只留下要存進資料庫的欄位
 * @param {import('cloudinary').UploadApiResponse} result
 */
const toMedia = (result) => ({
  public_id: result.public_id,
  url: result.secure_url,
  width: result.width,
  height: result.height,
  bytes: result.bytes,
});

/**
 * 上傳檔案內容（multer memoryStorage 收到的 buffer）
 * @param {Buffer} buffer
 * @param {string} fileName 原始檔名。buffer 本身沒有檔名，要另外告訴 Cloudinary
 */
function uploadBuffer(buffer, fileName) {
  return new Promise((resolve, reject) => {
    const options = { ...UPLOAD_OPTIONS, filename_override: fileName };
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(toAppError(error, '無法讀取圖片，請確認檔案是 jpg、png 或 webp'));
      resolve(toMedia(result));
    });
    stream.end(buffer);
  });
}

/** seed 圖片放在 資料夾/seed 底下，跟管理員上傳的圖分開 */
const SEED_FOLDER = `${UPLOAD_OPTIONS.folder}/seed`;

/**
 * 上傳 seed 用的圖片，用固定的 public_id（資料夾/seed/檔名），重複執行 seed 時不會產生重複的檔案
 * @param {Buffer} buffer
 * @param {string} name 不含副檔名的檔名，例如 bali-01
 */
function uploadSeedBuffer(buffer, name) {
  return new Promise((resolve, reject) => {
    const options = { ...UPLOAD_OPTIONS, public_id: `seed/${name}`, overwrite: false };
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      resolve(toMedia(result));
    });
    stream.end(buffer);
  });
}

/**
 * 由 Cloudinary 從網址抓圖存進來（例如 Unsplash 的圖片網址）。
 * 是 Cloudinary 的伺服器去抓，不是我們的伺服器，所以不會被利用來連線內部網址（SSRF）
 * @param {string} url
 */
async function uploadFromUrl(url) {
  try {
    return toMedia(await cloudinary.uploader.upload(url, UPLOAD_OPTIONS));
  } catch (error) {
    throw toAppError(
      error,
      '無法匯入這個網址的圖片：請貼圖片本身的網址（例如 images.unsplash.com/...，不是網頁網址），格式要是 jpg、png 或 webp',
    );
  }
}

/**
 * 刪除 Cloudinary 上的檔案，並清掉 CDN 快取。檔案已經不存在時當成成功
 * @param {string} publicId
 */
async function destroy(publicId) {
  const { result } = await cloudinary.uploader.destroy(publicId, { invalidate: true });
  if (result !== 'ok' && result !== 'not found') {
    throw new Error(`Cloudinary 刪除失敗：${publicId}（${result}）`);
  }
}

/**
 * Cloudinary 回 400 代表是檔案或網址本身的問題（不是圖片、格式不允許、網址抓不到），換成給使用者看的訊息。
 * 其他錯誤（例如金鑰錯誤的 401）是伺服器設定問題，照原樣丟出，由全域錯誤處理記 log
 * @param {{ http_code?: number }} error
 * @param {string} message
 */
function toAppError(error, message) {
  if (error.http_code === 400) return appError(400, message);
  return error;
}

module.exports = {
  OWN_URL_PREFIX,
  SEED_FOLDER,
  uploadBuffer,
  uploadSeedBuffer,
  uploadFromUrl,
  destroy,
};

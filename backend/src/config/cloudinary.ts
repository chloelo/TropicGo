// Cloudinary 圖片服務的帳號設定。本機和正式環境共用同一個帳號，用 folder 分開存放，
// 圖庫刪除檔案時只會影響自己環境的資料夾，不會刪到另一個環境還在用的圖
export const cloudinary = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: process.env.CLOUDINARY_API_KEY,
  apiSecret: process.env.CLOUDINARY_API_SECRET,
  folder: process.env.CLOUDINARY_FOLDER || 'tropicgo-dev',
};

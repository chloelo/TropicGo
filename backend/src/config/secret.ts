// JWT_SECRET 沒有預設值：正式環境忘了設定的話，config/index.ts 會直接讓伺服器啟動失敗
export const secret = {
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresDay: process.env.JWT_EXPIRES_DAY || '1d',
};

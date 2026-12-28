/** 網址的頁碼，不是正整數時回傳 1 */
export function parsePage(value: unknown): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

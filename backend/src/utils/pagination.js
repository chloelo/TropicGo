/** 網址的頁碼，不是正整數時回傳 1 */
function parsePage(value) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

module.exports = { parsePage };

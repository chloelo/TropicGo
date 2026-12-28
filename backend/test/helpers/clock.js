// 將測試和後端的時間固定從台灣凌晨 2 點開始。
// 此時台灣和 UTC 的日期不同，才能測出誤用 UTC 日期的錯誤
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
const START_HOUR = 2;

const RealDate = Date;

function getClockOffset() {
  const taipeiNow = new RealDate(RealDate.now() + TAIPEI_OFFSET_MS);
  return taipeiNow.setUTCHours(START_HOUR, 0, 0, 0) - TAIPEI_OFFSET_MS - RealDate.now();
}

// 透過環境變數傳給後端，讓兩邊的時間一致
process.env.TEST_CLOCK_OFFSET ??= String(getClockOffset());
const offset = Number(process.env.TEST_CLOCK_OFFSET);

const now = () => RealDate.now() + offset;

globalThis.Date = new Proxy(RealDate, {
  construct: (target, args) => (args.length ? new target(...args) : new target(now())),
  get: (target, key) => (key === 'now' ? now : Reflect.get(target, key)),
});

// 建立測試資料，未傳入的欄位使用預設值
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { TEST_ENV } = require('./env');
const { insert, query } = require('./db');

const PASSWORD = 'Test1234';
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);
const IMAGE_URL_PREFIX = `https://res.cloudinary.com/${TEST_ENV.CLOUDINARY_CLOUD_NAME}/image/upload/`;
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

let sequence = 0;
const next = () => (sequence += 1);

/** 台灣日期 YYYY-MM-DD，days 為從今天起算的天數，負數代表過去 */
function taipeiDate(days = 0) {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(date);
}

const createRegion = (values = {}) => {
  const n = next();
  return insert('regions', { name: `地區${n}`, slug: `region-${n}`, ...values });
};

async function createTour({ region_id, ...values } = {}) {
  return insert('tours', {
    title: `行程${next()}`,
    summary: '摘要',
    description: '介紹',
    content: '費用包含',
    unit: '人',
    departure_city: '桃園',
    origin_price: 30000,
    price: 20000,
    min_group_size: 15,
    region_id: region_id ?? (await createRegion()).id,
    ...values,
  });
}

const createDeparture = (tour, values = {}) =>
  insert('tour_departures', {
    tour_id: tour.id,
    departure_date: taipeiDate(30),
    capacity: 20,
    ...values,
  });

const createCoupon = (values = {}) =>
  insert('coupons', {
    title: '九折',
    code: `CODE${next()}`,
    percent: 90,
    due_date: taipeiDate(30),
    ...values,
  });

const createMedia = (values = {}) => {
  const name = `image-${next()}`;
  return insert('media', {
    public_id: `tropicgo-test/${name}`,
    url: `${IMAGE_URL_PREFIX}${name}.jpg`,
    width: 1600,
    height: 900,
    bytes: 1000,
    ...values,
  });
};

const createTourImage = (tour, url, sort_order) =>
  insert('tour_images', { tour_id: tour.id, url, sort_order });

const createOrder = (values = {}) =>
  insert('orders', {
    order_number: `TEST${next()}`,
    customer_name: '王小明',
    customer_email: 'guest@example.com',
    customer_phone: '0912345678',
    customer_address: '台北市',
    payment_method: 'Credit',
    total_amount: 20000,
    ...values,
  });

/** 建立帳號，回傳帳號資料和可直接使用的 token */
async function createAdmin(values = {}) {
  const admin = await insert('admins', {
    email: `admin${next()}@example.com`,
    password: PASSWORD_HASH,
    name: '測試帳號',
    role: 'admin',
    ...values,
  });
  return { admin, token: signToken(admin.id) };
}

const signToken = (id, options = { expiresIn: '1h' }) =>
  jwt.sign({ id }, TEST_ENV.JWT_SECRET, options);

/** 建立訂單的請求內容，items 為 [梯次, 人數] 的陣列 */
const orderInput = (items, values = {}) => ({
  customer_name: '王小明',
  customer_email: 'guest@example.com',
  customer_phone: '0912345678',
  customer_address: '台北市信義區',
  payment_method: 'Credit',
  items: items.map(([departure, quantity]) => ({ departure_id: departure.id, quantity })),
  ...values,
});

async function bookedCount(departure) {
  const [row] = await query('SELECT booked_count FROM tour_departures WHERE id = $1', [
    departure.id,
  ]);
  return row.booked_count;
}

async function countRows(table) {
  const [row] = await query(`SELECT count(*)::int AS count FROM ${table}`);
  return row.count;
}

module.exports = {
  PASSWORD,
  UNKNOWN_ID,
  taipeiDate,
  createRegion,
  createTour,
  createDeparture,
  createCoupon,
  createMedia,
  createTourImage,
  createOrder,
  createAdmin,
  signToken,
  orderInput,
  bookedCount,
  countRows,
};

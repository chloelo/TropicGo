// 登入、權限與次數限制
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { useServer, request, nextIp } = require('./helpers/server');
const { adminEndpoints } = require('./helpers/endpoints');
const {
  PASSWORD,
  UNKNOWN_ID,
  createTour,
  createCoupon,
  createAdmin,
  signToken,
} = require('./helpers/fixtures');

useServer();

const login = (email, password, ip) =>
  request('POST', '/api/admin/auth/login', { body: { email, password }, ip });

describe('登入', () => {
  it('成功時回傳 token 和帳號資料，不包含密碼', async () => {
    const { admin } = await createAdmin();
    const expected = { id: admin.id, name: admin.name, email: admin.email, role: 'admin' };

    const res = await login(admin.email, PASSWORD);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.admin, expected);

    const check = await request('GET', '/api/admin/auth/check', { token: res.body.data.token });
    assert.equal(check.status, 200);
    assert.deepEqual(check.body.data, expected);
  });

  it('密碼錯誤、帳號不存在、帳號格式錯誤時，回應完全相同', async () => {
    const { admin } = await createAdmin();
    for (const [email, password] of [
      [admin.email, 'Wrong1234'],
      ['nobody@example.com', PASSWORD],
      ['not-an-email', PASSWORD],
    ]) {
      const res = await login(email, password);
      assert.equal(res.status, 400);
      assert.deepEqual(res.body, { status: 'failed', message: '帳號或密碼錯誤' });
    }
  });

  it('沒有輸入帳號或密碼時回 400', async () => {
    for (const [email, password] of [
      ['', PASSWORD],
      ['admin@example.com', ''],
    ]) {
      const res = await login(email, password);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, '請輸入帳號密碼');
    }
  });
});

describe('後台 API 的權限', () => {
  const callEndpoint = ({ method, route }, token) =>
    request(method, route.replace('{id}', UNKNOWN_ID), { token });

  it('沒有登入時，所有後台 API 都回 401', async () => {
    assert.ok(adminEndpoints.length > 0);
    for (const endpoint of adminEndpoints) {
      const res = await callEndpoint(endpoint);
      assert.equal(res.status, 401, `${endpoint.method} ${endpoint.route}`);
      assert.equal(res.body.message, '請先登入');
    }
  });

  it('token 錯誤、過期或帳號已刪除時回 401', async () => {
    const { admin } = await createAdmin();
    const cases = [
      ['not-a-token', '無效的 token'],
      [jwt.sign({ id: admin.id }, 'another-secret'), '無效的 token'],
      [signToken(UNKNOWN_ID), '無效的 token'],
      [signToken(admin.id, { expiresIn: -10 }), 'Token 已過期'],
    ];
    for (const [token, message] of cases) {
      const res = await request('GET', '/api/admin/auth/check', { token });
      assert.equal(res.status, 401);
      assert.equal(res.body.message, message);
    }
  });

  it('示範帳號不能新增、修改、刪除', async () => {
    const { token } = await createAdmin({ role: 'demo' });
    const writeEndpoints = adminEndpoints.filter(({ method }) => method !== 'GET');
    assert.ok(writeEndpoints.length > 0);
    for (const endpoint of writeEndpoints) {
      const res = await callEndpoint(endpoint, token);
      assert.equal(res.status, 403, `${endpoint.method} ${endpoint.route}`);
    }
  });

  it('示範帳號可以瀏覽所有後台資料', async () => {
    const { token } = await createAdmin({ role: 'demo' });
    const tour = await createTour();
    for (const { method, route } of adminEndpoints.filter((item) => item.method === 'GET')) {
      const res = await request(method, route.replace('{id}', tour.id), { token });
      assert.equal(res.status, 200, route);
    }
  });
});

describe('次數限制', () => {
  it('同一個 IP 登入失敗 5 次後鎖定，其他 IP 不受影響', async () => {
    const { admin } = await createAdmin();
    const ip = nextIp();

    // 登入成功不計入次數
    assert.equal((await login(admin.email, PASSWORD, ip)).status, 200);
    for (let count = 0; count < 5; count += 1) {
      assert.equal((await login(admin.email, 'Wrong1234', ip)).status, 400);
    }
    assert.equal((await login(admin.email, PASSWORD, ip)).status, 429);
    assert.equal((await login(admin.email, PASSWORD)).status, 200);
  });

  it('建立訂單、付款、檢查優惠碼合計每分鐘最多 20 次', async () => {
    const coupon = await createCoupon();
    const ip = nextIp();
    const checkCoupon = () =>
      request('POST', '/api/coupons/check', { body: { code: coupon.code }, ip });

    for (let count = 0; count < 20; count += 1) {
      assert.equal((await checkCoupon()).status, 200);
    }
    assert.equal((await checkCoupon()).status, 429);
    assert.equal((await request('POST', '/api/orders', { body: {}, ip })).status, 429);
    assert.equal((await request('POST', `/api/orders/${UNKNOWN_ID}/pay`, { ip })).status, 429);
  });

  it('圖片上傳和匯入合計每分鐘最多 20 次', async () => {
    const { token } = await createAdmin();
    const ip = nextIp();
    // 使用無效的請求，避免連線到 Cloudinary；失敗也計入次數
    const upload = () => request('POST', '/api/admin/media', { token, ip, body: new FormData() });
    const importImage = () =>
      request('POST', '/api/admin/media/import', { token, ip, body: { url: '' } });

    for (let count = 0; count < 20; count += 1) {
      assert.equal((await (count % 2 ? upload() : importImage())).status, 400);
    }
    assert.equal((await upload()).status, 429);
    assert.equal((await importImage()).status, 429);
  });
});

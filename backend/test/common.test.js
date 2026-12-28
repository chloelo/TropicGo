// 所有 API 共用的錯誤處理
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { useServer, request } = require('./helpers/server');
const { endpoints } = require('./helpers/endpoints');
const { createAdmin } = require('./helpers/fixtures');

useServer();

describe('共用', () => {
  it('網址中的 id 格式錯誤時回 400', async () => {
    const { token } = await createAdmin();
    const withId = endpoints.filter(({ route }) => route.includes('{id}'));
    assert.ok(withId.length > 0);
    for (const { method, route } of withId) {
      const res = await request(method, route.replace('{id}', 'abc'), { token });
      assert.equal(res.status, 400, `${method} ${route}`);
      assert.equal(res.body.message, '找不到這筆資料');
    }
  });

  it('網址不存在時回 404', async () => {
    const res = await request('GET', '/api/nothing');
    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { status: 'failed', message: '無此路由' });
  });

  it('JSON 格式錯誤時回 400', async () => {
    const res = await request('POST', '/api/orders', { body: '{"items":' });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { status: 'failed', message: '請求內容格式錯誤' });
  });

  it('健康檢查回 200', async () => {
    const res = await request('GET', '/healthcheck');
    assert.equal(res.status, 200);
    assert.equal(res.body, 'OK');
  });
});

// 優惠券到期日。後端固定使用台灣時區，避免結果受執行時間影響
const { it } = require('node:test');
const assert = require('node:assert/strict');
const { useServer, request } = require('./helpers/server');
const {
  taipeiDate,
  createTour,
  createDeparture,
  createCoupon,
  orderInput,
} = require('./helpers/fixtures');

useServer({ TZ: 'Asia/Taipei' });

it('到期日當天仍可使用優惠碼', async () => {
  const { code } = await createCoupon({ due_date: taipeiDate(0) });
  const departure = await createDeparture(await createTour());

  const check = await request('POST', '/api/coupons/check', { body: { code } });
  assert.equal(check.status, 200);
  const order = await request('POST', '/api/orders', {
    body: orderInput([[departure, 1]], { coupon_code: code }),
  });
  assert.equal(order.status, 201);
});

it('到期日隔天不能使用優惠碼', async () => {
  const { code } = await createCoupon({ due_date: taipeiDate(-1) });

  const res = await request('POST', '/api/coupons/check', { body: { code } });
  assert.equal(res.status, 400);
  assert.equal(res.body.message, '優惠碼無效或已過期');
});

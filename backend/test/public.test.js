// 前台查詢與優惠碼檢查
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { useServer, request } = require('./helpers/server');
const {
  UNKNOWN_ID,
  taipeiDate,
  createRegion,
  createTour,
  createDeparture,
  createCoupon,
  createTourImage,
} = require('./helpers/fixtures');

useServer();

describe('地區', () => {
  it('回傳所有地區', async () => {
    const asia = await createRegion({ name: '亞洲', slug: 'asia' });
    const africa = await createRegion({ name: '非洲', slug: 'africa' });

    const res = await request('GET', '/api/regions');
    assert.equal(res.status, 200);
    const byId = (a, b) => a.id.localeCompare(b.id);
    assert.deepEqual(res.body.data.sort(byId), [asia, africa].sort(byId));
  });
});

describe('行程列表', () => {
  it('只列出上架的行程，由新到舊，圖片依順序排列', async () => {
    const older = await createTour({ created_at: '2026-01-01' });
    const newer = await createTour({ created_at: '2026-02-01' });
    await createTour({ is_enabled: false });
    await createTourImage(newer, 'https://example.com/2.jpg', 1);
    await createTourImage(newer, 'https://example.com/1.jpg', 0);

    const res = await request('GET', '/api/tours');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map((tour) => tour.id),
      [newer.id, older.id],
    );
    assert.deepEqual(
      res.body.data[0].images.map((image) => image.url),
      ['https://example.com/1.jpg', 'https://example.com/2.jpg'],
    );
    assert.equal(res.body.data[0].region.id, newer.region_id);
  });

  it('依地區篩選，地區不存在時回 400', async () => {
    const asia = await createRegion({ slug: 'asia' });
    const tour = await createTour({ region_id: asia.id });
    await createTour();

    const res = await request('GET', '/api/tours?region=asia');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map(({ id }) => id),
      [tour.id],
    );

    const unknown = await request('GET', '/api/tours?region=mars');
    assert.equal(unknown.status, 400);
    assert.equal(unknown.body.message, '地區不存在');
  });
});

describe('行程詳情', () => {
  it('只列出可報名的梯次，包含剩餘名額和是否成團', async () => {
    const tour = await createTour({ min_group_size: 10 });
    const later = await createDeparture(tour, {
      departure_date: taipeiDate(20),
      capacity: 20,
      booked_count: 9,
    });
    const confirmed = await createDeparture(tour, {
      departure_date: taipeiDate(1),
      capacity: 20,
      booked_count: 10,
    });
    const full = await createDeparture(tour, {
      departure_date: taipeiDate(30),
      capacity: 12,
      booked_count: 12,
    });
    await createDeparture(tour, { departure_date: taipeiDate(0) });
    await createDeparture(tour, { departure_date: taipeiDate(40), is_enabled: false });

    const res = await request('GET', `/api/tours/${tour.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.id, tour.id);
    // 完整比對欄位，確認沒有回傳名額上限和已報名人數
    assert.deepEqual(res.body.data.departures, [
      {
        id: confirmed.id,
        departure_date: taipeiDate(1),
        remaining_seats: 10,
        is_confirmed: true,
      },
      { id: later.id, departure_date: taipeiDate(20), remaining_seats: 11, is_confirmed: false },
      { id: full.id, departure_date: taipeiDate(30), remaining_seats: 0, is_confirmed: true },
    ]);
  });

  it('圖片依順序排列', async () => {
    const tour = await createTour();
    await createTourImage(tour, 'https://example.com/2.jpg', 1);
    await createTourImage(tour, 'https://example.com/1.jpg', 0);

    const res = await request('GET', `/api/tours/${tour.id}`);
    assert.deepEqual(
      res.body.data.images.map((image) => image.url),
      ['https://example.com/1.jpg', 'https://example.com/2.jpg'],
    );
  });

  it('行程下架或不存在時回 400', async () => {
    const offline = await createTour({ is_enabled: false });
    for (const id of [offline.id, UNKNOWN_ID]) {
      const res = await request('GET', `/api/tours/${id}`);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, '行程不存在');
    }
  });
});

describe('檢查優惠碼', () => {
  const checkCoupon = (code) => request('POST', '/api/coupons/check', { body: { code } });

  it('有效時回傳名稱和折扣，前後空白不影響', async () => {
    const coupon = await createCoupon({ title: '夏季優惠', code: 'SUMMER', percent: 85 });
    const res = await checkCoupon(' SUMMER ');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, { id: coupon.id, title: '夏季優惠', percent: 85 });
  });

  it('不存在、停用、過期或空白時回 400', async () => {
    const disabled = await createCoupon({ is_enabled: false });
    const expired = await createCoupon({ due_date: taipeiDate(-1) });
    for (const code of ['NOPE', disabled.code, expired.code]) {
      const res = await checkCoupon(code);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, '優惠碼無效或已過期');
    }
    const empty = await checkCoupon('  ');
    assert.equal(empty.status, 400);
    assert.equal(empty.body.message, '請輸入優惠碼');
  });
});

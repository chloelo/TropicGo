// 後台管理：行程、梯次、優惠券、訂單列表、圖庫
const { beforeEach, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { useServer, request } = require('./helpers/server');
const { query, runWhileLocked } = require('./helpers/db');
const {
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
  orderInput,
  countRows,
} = require('./helpers/fixtures');

useServer();

let token;
beforeEach(async () => {
  ({ token } = await createAdmin());
});

const send = (method, path, body) => request(method, `/api/admin${path}`, { token, body });

function assertFailed(res, message) {
  assert.equal(res.status, 400);
  if (message instanceof RegExp) assert.match(res.body.message, message);
  else assert.equal(res.body.message, message);
}

/** 用 API 下單，建立行程、梯次、優惠券和訂單之間的關聯 */
async function placeOrder(departure, values) {
  const res = await request('POST', '/api/orders', { body: orderInput([[departure, 1]], values) });
  assert.equal(res.status, 201);
  return res.body.data;
}

/** 用 pageSize + 1 筆資料檢查分頁資訊、每頁筆數和排序 */
async function assertPagination(path, pageSize, expectedIds) {
  const total = pageSize + 1;
  assert.equal(expectedIds.length, total);

  const first = await send('GET', path);
  assert.equal(first.status, 200);
  assert.deepEqual(first.body.meta, { page: 1, pageSize, total, totalPages: 2 });
  const second = await send('GET', `${path}?page=2`);
  assert.equal(second.body.meta.page, 2);

  assert.equal(first.body.data.length, pageSize);
  assert.deepEqual(
    [...first.body.data, ...second.body.data].map(({ id }) => id),
    expectedIds,
  );
}

/** 建立 count 筆不同時間的資料，回傳由新到舊的 id */
async function createNewestFirst(count, create) {
  const ids = [];
  for (let index = 0; index < count; index += 1) {
    const row = await create(new Date(Date.UTC(2026, 0, index + 1)).toISOString());
    ids.unshift(row.id);
  }
  return ids;
}

describe('行程管理', () => {
  async function tourInput(values = {}) {
    return {
      title: '峇里島五日',
      region_id: (await createRegion()).id,
      summary: '摘要',
      description: '<p>介紹</p>',
      content: '費用包含',
      unit: '人',
      departure_city: '桃園',
      min_group_size: 12,
      origin_price: 30000,
      price: 25000,
      images: [(await createMedia()).url],
      ...values,
    };
  }
  const imageUrls = (res) => res.body.data.images.map((image) => image.url);

  it('列表包含下架的行程，由新到舊分頁', async () => {
    const { id: region_id } = await createRegion();
    const ids = await createNewestFirst(11, (created_at) =>
      createTour({ region_id, created_at, is_enabled: false }),
    );
    await assertPagination('/tours', 10, ids);
  });

  it('新增行程，圖片順序和送出的相同', async () => {
    const images = [await createMedia(), await createMedia(), await createMedia()].map(
      (media) => media.url,
    );
    const input = await tourInput({ images: images.reverse() });

    const res = await send('POST', '/tours', input);
    assert.equal(res.status, 201);
    const { images: _, region_id, ...fields } = input;
    assert.partialDeepStrictEqual(res.body.data, {
      ...fields,
      is_popular: false,
      is_enabled: true,
      region: { id: region_id },
    });
    assert.deepEqual(imageUrls(res), images);

    const saved = await send('GET', `/tours/${res.body.data.id}`);
    assert.deepEqual(saved.body, res.body);
  });

  it('修改行程時只更新送出的欄位', async () => {
    const created = (await send('POST', '/tours', await tourInput())).body.data;
    const region = await createRegion();
    const { updated_at: _, ...unchanged } = created;

    const res = await send('PATCH', `/tours/${created.id}`, {
      price: 19000,
      is_enabled: false,
      region_id: region.id,
    });
    assert.equal(res.status, 200);
    assert.partialDeepStrictEqual(res.body.data, {
      ...unchanged,
      price: 19000,
      is_enabled: false,
      region,
    });
  });

  it('修改行程時忽略不允許修改的欄位', async () => {
    const { id, created_at } = (await send('POST', '/tours', await tourInput())).body.data;
    const res = await send('PATCH', `/tours/${id}`, {
      price: 19000,
      id: UNKNOWN_ID,
      created_at: '2000-01-01',
    });
    assert.equal(res.status, 200);
    assert.partialDeepStrictEqual(res.body.data, { id, created_at, price: 19000 });
  });

  it('修改圖片時整批替換', async () => {
    const { id } = (await send('POST', '/tours', await tourInput())).body.data;
    const images = [(await createMedia()).url, (await createMedia()).url];

    const res = await send('PATCH', `/tours/${id}`, { images });
    assert.equal(res.status, 200);
    assert.deepEqual(imageUrls(res), images);
    assert.equal(await countRows('tour_images'), 2);
  });

  it('欄位或圖片不正確時不能新增', async () => {
    const { url } = await createMedia();
    const cases = [
      [{ title: ' ' }, '請輸入行程名稱'],
      [{ title: '字'.repeat(101) }, '行程名稱最多 100 字'],
      [{ region_id: 'abc' }, '請選擇地區'],
      [{ region_id: UNKNOWN_ID }, '地區不存在'],
      [{ summary: '字'.repeat(256) }, '行程摘要最多 255 字'],
      [{ departure_city: '花蓮' }, '請選擇出發城市'],
      [{ min_group_size: 0 }, '成團人數格式錯誤'],
      [{ price: -1 }, '優惠價格式錯誤'],
      [{ price: 2147483648 }, '優惠價格式錯誤'],
      [{ origin_price: '30000' }, '原價格式錯誤'],
      [{ images: [] }, '請至少提供一張圖片'],
      [{ images: Array(7).fill(url) }, '每個行程最多 6 張圖片'],
      [{ images: ['https://example.com/a.jpg'] }, '請從圖庫選擇圖片'],
      [{ images: [`${url}x`] }, '有圖片不在圖庫中，請重新選擇'],
    ];
    const input = await tourInput();
    for (const [values, message] of cases) {
      assertFailed(await send('POST', '/tours', { ...input, ...values }), message);
    }
    assert.equal(await countRows('tours'), 0);
  });

  it('修改失敗時，行程和圖片維持原狀', async () => {
    const created = (await send('POST', '/tours', await tourInput())).body.data;
    const { url } = await createMedia();

    assertFailed(
      await send('PATCH', `/tours/${created.id}`, { title: '新名稱', images: [`${url}x`] }),
      '有圖片不在圖庫中，請重新選擇',
    );
    assertFailed(
      await send('PATCH', `/tours/${created.id}`, { title: '新名稱', region_id: UNKNOWN_ID }),
      '地區不存在',
    );
    assert.deepEqual((await send('GET', `/tours/${created.id}`)).body.data, created);
  });

  it('刪除行程時一併刪除圖片和梯次', async () => {
    const tour = await createTour();
    await createDeparture(tour);
    await createTourImage(tour, (await createMedia()).url, 0);

    assert.equal((await send('DELETE', `/tours/${tour.id}`)).status, 200);
    for (const table of ['tours', 'tour_images', 'tour_departures']) {
      assert.equal(await countRows(table), 0, table);
    }
    assert.equal(await countRows('media'), 1);
  });

  it('行程有訂單時不能刪除，圖片和梯次都保留', async () => {
    const tour = await createTour();
    await createTourImage(tour, (await createMedia()).url, 0);
    await placeOrder(await createDeparture(tour));

    assertFailed(await send('DELETE', `/tours/${tour.id}`), /已有訂單紀錄/);
    for (const table of ['tours', 'tour_images', 'tour_departures']) {
      assert.equal(await countRows(table), 1, table);
    }
  });

  it('行程不存在時回 400', async () => {
    for (const [method, body] of [['GET'], ['PATCH', { price: 1 }], ['DELETE']]) {
      assertFailed(await send(method, `/tours/${UNKNOWN_ID}`, body), '行程不存在');
    }
  });
});

describe('梯次管理', () => {
  it('新增梯次，列表依出發日期排序', async () => {
    const tour = await createTour();
    const path = `/tours/${tour.id}/departures`;

    for (const days of [20, 1, 10]) {
      const res = await send('POST', path, { departure_date: taipeiDate(days), capacity: 16 });
      assert.equal(res.status, 201);
    }
    const res = await send('GET', path);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map(({ departure_date }) => departure_date),
      [taipeiDate(1), taipeiDate(10), taipeiDate(20)],
    );
    assert.partialDeepStrictEqual(res.body.data[0], {
      capacity: 16,
      booked_count: 0,
      is_enabled: true,
    });
  });

  it('日期、名額不正確，或同一天已有梯次時不能新增', async () => {
    const tour = await createTour();
    await createDeparture(tour, { departure_date: taipeiDate(5) });
    const cases = [
      [{ departure_date: taipeiDate(0) }, '出發日期必須晚於今天'],
      [{ departure_date: '2099-02-30' }, '請輸入正確的出發日期'],
      [{ departure_date: taipeiDate(5) }, '這個日期已經有梯次'],
      [{ capacity: 0 }, '名額須為 1 以上的整數'],
    ];
    for (const [values, message] of cases) {
      const body = { departure_date: taipeiDate(10), capacity: 20, ...values };
      assertFailed(await send('POST', `/tours/${tour.id}/departures`, body), message);
    }
    assert.equal(await countRows('tour_departures'), 1);
  });

  it('沒有人報名時可以修改日期、名額和開放狀態', async () => {
    const departure = await createDeparture(await createTour());
    const changes = { departure_date: taipeiDate(50), capacity: 8, is_enabled: false };
    const res = await send('PATCH', `/departures/${departure.id}`, changes);
    assert.equal(res.status, 200);
    assert.partialDeepStrictEqual(res.body.data, changes);
  });

  it('修改日期時不能是今天以前，也不能和其他梯次重複', async () => {
    const tour = await createTour();
    await createDeparture(tour, { departure_date: taipeiDate(5) });
    const { id } = await createDeparture(tour, { departure_date: taipeiDate(10) });
    const patchDate = (departure_date) => send('PATCH', `/departures/${id}`, { departure_date });

    assertFailed(await patchDate(taipeiDate(0)), '出發日期必須晚於今天');
    assertFailed(await patchDate(taipeiDate(5)), '這個日期已經有梯次');
  });

  it('有人報名後不能改日期，名額不能低於已報名人數', async () => {
    const { id } = await createDeparture(await createTour(), { booked_count: 6 });
    const patch = (body) => send('PATCH', `/departures/${id}`, body);

    assertFailed(await patch({ departure_date: taipeiDate(40) }), /已有人報名/);
    assertFailed(await patch({ capacity: 5 }), '名額不能少於已報名人數（6 人）');
    assert.equal((await patch({ capacity: 6 })).body.data.capacity, 6);
  });

  it('有人同時下單時，依最新的已報名人數檢查名額和日期', async () => {
    const tour = await createTour();
    const cases = [
      [{ capacity: 10, booked_count: 5 }, { capacity: 6 }, /名額不能少於已報名人數（8 人）/],
      [{ capacity: 10 }, { departure_date: taipeiDate(60) }, /已有人報名/],
    ];
    for (const [index, [values, changes, message]] of cases.entries()) {
      const departure = await createDeparture(tour, {
        departure_date: taipeiDate(30 + index),
        ...values,
      });
      const [order, updated] = await runWhileLocked('tour_departures', departure.id, [
        () => request('POST', '/api/orders', { body: orderInput([[departure, 3]]) }),
        () => send('PATCH', `/departures/${departure.id}`, changes),
      ]);
      assert.equal(order.status, 201);
      assertFailed(updated, message);
    }
  });

  it('已出發的梯次可以修改名額，日期相同不視為修改', async () => {
    const departure_date = taipeiDate(-5);
    const { id } = await createDeparture(await createTour(), { departure_date, booked_count: 6 });
    const res = await send('PATCH', `/departures/${id}`, { departure_date, capacity: 10 });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.capacity, 10);
  });

  it('沒有訂單的梯次可以刪除', async () => {
    const { id } = await createDeparture(await createTour());
    assert.equal((await send('DELETE', `/departures/${id}`)).status, 200);
    assert.equal(await countRows('tour_departures'), 0);
  });

  it('有人報名，或只剩已取消的訂單時，都不能刪除', async () => {
    const { id } = await createDeparture(await createTour());
    const order = await placeOrder({ id });
    assertFailed(await send('DELETE', `/departures/${id}`), /已有人報名/);

    await send('PATCH', `/orders/${order.id}/status`, { status: 'CANCELLED' });
    assertFailed(await send('DELETE', `/departures/${id}`), /有訂單紀錄/);
    assert.equal(await countRows('tour_departures'), 1);
  });

  it('行程或梯次不存在時回 400', async () => {
    const path = `/tours/${UNKNOWN_ID}/departures`;
    const body = { departure_date: taipeiDate(10), capacity: 20 };
    assertFailed(await send('GET', path), '行程不存在');
    assertFailed(await send('POST', path, body), '行程不存在');
    assertFailed(await send('PATCH', `/departures/${UNKNOWN_ID}`, body), '梯次不存在');
    assertFailed(await send('DELETE', `/departures/${UNKNOWN_ID}`), '梯次不存在');
  });
});

describe('優惠券管理', () => {
  const input = { title: '夏季優惠', code: 'SUMMER', percent: 85, due_date: '2099-12-31' };

  it('列表依到期日由晚到早分頁', async () => {
    const ids = await createNewestFirst(11, (due_date) => createCoupon({ due_date }));
    await assertPagination('/coupons', 10, ids);
  });

  it('新增後可以使用，停用後不能使用', async () => {
    const checkCoupon = () => request('POST', '/api/coupons/check', { body: { code: input.code } });

    const created = await send('POST', '/coupons', input);
    assert.equal(created.status, 201);
    assert.partialDeepStrictEqual(created.body.data, {
      title: '夏季優惠',
      code: 'SUMMER',
      percent: 85,
      due_date: '2099-12-31',
      is_enabled: true,
    });
    assert.equal((await checkCoupon()).status, 200);

    const updated = await send('PATCH', `/coupons/${created.body.data.id}`, { is_enabled: false });
    assert.equal(updated.status, 200);
    assert.partialDeepStrictEqual(updated.body.data, { code: 'SUMMER', is_enabled: false });
    assert.equal((await checkCoupon()).status, 400);
  });

  it('修改到期日，忽略不允許修改的欄位', async () => {
    const { id } = await createCoupon();
    const res = await send('PATCH', `/coupons/${id}`, { due_date: '2099-01-31', id: UNKNOWN_ID });
    assert.equal(res.status, 200);
    assert.partialDeepStrictEqual(res.body.data, { id, due_date: '2099-01-31' });
  });

  it('欄位不正確時不能新增', async () => {
    const cases = [
      [{ title: '' }, '請輸入優惠券名稱'],
      [{ code: '' }, '請輸入優惠碼'],
      [{ percent: 0 }, '折扣百分比須為 1~100 的整數'],
      [{ percent: 101 }, '折扣百分比須為 1~100 的整數'],
      [{ due_date: '2099-13-01' }, '請輸入正確的到期日'],
    ];
    for (const [values, message] of cases) {
      assertFailed(await send('POST', '/coupons', { ...input, ...values }), message);
    }
    assert.equal(await countRows('coupons'), 0);
  });

  it('優惠碼不能重複，修改時可以沿用自己的代碼', async () => {
    const used = await createCoupon({ code: 'SUMMER' });
    const other = await createCoupon({ code: 'WINTER' });

    assertFailed(await send('POST', '/coupons', input), '此優惠碼已存在');
    assertFailed(await send('PATCH', `/coupons/${other.id}`, { code: 'SUMMER' }), '此優惠碼已存在');
    assert.equal((await send('PATCH', `/coupons/${used.id}`, { code: 'SUMMER' })).status, 200);
  });

  it('沒有使用過的可以刪除，已被訂單使用的不能刪除', async () => {
    const unused = await createCoupon();
    const used = await createCoupon();
    await placeOrder(await createDeparture(await createTour()), { coupon_code: used.code });

    assert.equal((await send('DELETE', `/coupons/${unused.id}`)).status, 200);
    assertFailed(await send('DELETE', `/coupons/${used.id}`), /已被訂單使用/);
    assert.equal(await countRows('coupons'), 1);
  });

  it('優惠券不存在時回 400', async () => {
    assertFailed(await send('PATCH', `/coupons/${UNKNOWN_ID}`, { percent: 50 }), '優惠券不存在');
    assertFailed(await send('DELETE', `/coupons/${UNKNOWN_ID}`), '優惠券不存在');
  });
});

describe('訂單列表', () => {
  it('由新到舊分頁', async () => {
    const ids = await createNewestFirst(11, (created_at) => createOrder({ created_at }));
    await assertPagination('/orders', 10, ids);
  });

  it('包含明細和優惠券', async () => {
    const coupon = await createCoupon();
    const departure = await createDeparture(await createTour({ title: '峇里島' }));
    const order = await placeOrder(departure, { coupon_code: coupon.code });

    const res = await send('GET', '/orders');
    assert.deepEqual(res.body.data, [order]);
    assert.equal(order.items[0].title_snapshot, '峇里島');
    assert.equal(order.coupon.id, coupon.id);
  });
});

describe('圖庫', () => {
  // 不包含上傳、匯入、刪除成功的情況（需要連線到 Cloudinary）
  const upload = (field, content, type) => {
    const form = new FormData();
    form.append(field, new Blob([content], { type }), 'test.jpg');
    return send('POST', '/media', form);
  };

  it('列表由新到舊分頁', async () => {
    const ids = await createNewestFirst(25, (created_at) => createMedia({ created_at }));
    await assertPagination('/media', 24, ids);
  });

  it('檔案格式、大小或欄位不正確時不能上傳', async () => {
    const tooLarge = Buffer.alloc(5 * 1024 * 1024 + 1);
    assertFailed(await upload('image', 'x', 'image/gif'), '只接受 jpg、png、webp 格式的圖片');
    assertFailed(await upload('image', tooLarge, 'image/jpeg'), '圖片不能超過 5MB');
    assertFailed(await upload('file', 'x', 'image/jpeg'), '請用 image 欄位上傳圖片');
    assertFailed(await send('POST', '/media', new FormData()), '請選擇要上傳的圖片');
    assert.equal(await countRows('media'), 0);
  });

  it('只能匯入 https 的網址', async () => {
    for (const url of ['http://example.com/a.jpg', 'a.jpg', '']) {
      assertFailed(await send('POST', '/media/import', { url }), '請輸入 https 開頭的圖片網址');
    }
  });

  it('使用中的圖片不能刪除，並列出使用的行程', async () => {
    const media = await createMedia();
    await createTourImage(await createTour({ title: '峇里島' }), media.url, 0);
    await createTourImage(await createTour({ title: '肯亞' }), media.url, 0);

    const res = await send('DELETE', `/media/${media.id}`);
    assertFailed(res, /還有行程在使用/);
    assert.match(res.body.message, /峇里島/);
    assert.match(res.body.message, /肯亞/);
    const [row] = await query('SELECT id FROM media WHERE id = $1', [media.id]);
    assert.equal(row.id, media.id);
  });

  it('圖片不存在時回 400', async () => {
    assertFailed(await send('DELETE', `/media/${UNKNOWN_ID}`), '圖片不存在');
  });
});

describe('頁碼', () => {
  it('頁碼不是正整數時回傳第 1 頁', async () => {
    for (const path of ['/tours', '/coupons', '/orders', '/media']) {
      for (const page of ['-1', '0', '1.5', 'abc']) {
        const res = await send('GET', `${path}?page=${page}`);
        assert.equal(res.status, 200, `${path}?page=${page}`);
        assert.equal(res.body.meta.page, 1);
      }
    }
  });
});

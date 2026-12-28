// 訂單與名額
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { useServer, request } = require('./helpers/server');
const { query, runWhileLocked } = require('./helpers/db');
const {
  UNKNOWN_ID,
  taipeiDate,
  createTour,
  createDeparture,
  createCoupon,
  createMedia,
  createTourImage,
  createOrder,
  createAdmin,
  orderInput,
  bookedCount,
  countRows,
} = require('./helpers/fixtures');

useServer();

const postOrder = (body) => request('POST', '/api/orders', { body });
const cancelOrder = (id, token) =>
  request('PATCH', `/api/admin/orders/${id}/status`, { token, body: { status: 'CANCELLED' } });

/** 下單必須失敗，且沒有留下任何訂單資料 */
async function assertOrderRejected(body, message) {
  const res = await postOrder(body);
  assert.equal(res.status, 400);
  assert.match(res.body.message, message);
  assert.equal(await countRows('orders'), 0);
  assert.equal(await countRows('order_items'), 0);
}

describe('建立訂單', () => {
  it('成功時回傳金額和明細，並增加已報名人數', async () => {
    const tourA = await createTour({ title: '峇里島', price: 20000 });
    const tourB = await createTour({ title: '肯亞', price: 50000, unit: '位' });
    const departureA = await createDeparture(tourA, { booked_count: 3 });
    const departureB = await createDeparture(tourB);
    const cover = await createMedia();
    const second = await createMedia();
    await createTourImage(tourA, second.url, 1);
    await createTourImage(tourA, cover.url, 0);

    const res = await postOrder(
      orderInput(
        [
          [departureA, 2],
          [departureB, 1],
        ],
        { message: '素食' },
      ),
    );

    assert.equal(res.status, 201);
    const order = res.body.data;
    assert.equal(order.status, 'PENDING');
    assert.equal(order.total_amount, 90000);
    assert.equal(order.message, '素食');
    assert.equal(order.coupon, null);
    assert.match(order.order_number, /^[2-9A-HJKMNP-Z]{10}$/);

    const items = Object.fromEntries(order.items.map((item) => [item.title_snapshot, item]));
    assert.equal(order.items.length, 2);
    assert.equal(items['峇里島'].unit_price_snapshot, 20000);
    assert.equal(items['峇里島'].quantity, 2);
    assert.equal(items['峇里島'].subtotal, 40000);
    assert.deepEqual(items['峇里島'].departure, {
      id: departureA.id,
      departure_date: taipeiDate(30),
    });
    assert.deepEqual(items['峇里島'].tour, { id: tourA.id, unit: '人', image: cover.url });
    assert.equal(items['肯亞'].subtotal, 50000);
    assert.deepEqual(items['肯亞'].tour, { id: tourB.id, unit: '位', image: null });

    assert.equal(await bookedCount(departureA), 5);
    assert.equal(await bookedCount(departureB), 1);
  });

  it('套用優惠碼，金額四捨五入', async () => {
    const departure = await createDeparture(await createTour({ price: 1005 }));
    const coupon = await createCoupon({ percent: 90 });

    const res = await postOrder(orderInput([[departure, 1]], { coupon_code: coupon.code }));

    assert.equal(res.status, 201);
    // 1005 × 90% = 904.5
    assert.equal(res.body.data.total_amount, 905);
    assert.equal(res.body.data.items[0].subtotal, 1005);
    assert.equal(res.body.data.coupon.id, coupon.id);
  });

  it('優惠碼不存在、停用或過期時失敗，名額不變', async () => {
    const departure = await createDeparture(await createTour());
    const disabled = await createCoupon({ is_enabled: false });
    const expired = await createCoupon({ due_date: taipeiDate(-1) });

    for (const coupon_code of ['NOPE', disabled.code, expired.code]) {
      await assertOrderRejected(
        orderInput([[departure, 1]], { coupon_code }),
        /優惠碼無效或已過期/,
      );
    }
    assert.equal(await bookedCount(departure), 0);
  });

  it('名額不足時失敗並顯示剩餘名額；剛好用完名額時成功', async () => {
    const departure = await createDeparture(await createTour(), { capacity: 10, booked_count: 8 });

    await assertOrderRejected(orderInput([[departure, 3]]), /名額不足，剩 2 位/);
    assert.equal(await bookedCount(departure), 8);

    assert.equal((await postOrder(orderInput([[departure, 2]]))).status, 201);
    assert.equal(await bookedCount(departure), 10);
  });

  it('其中一個梯次失敗時，所有梯次的名額都不變', async () => {
    const available = await createDeparture(await createTour());
    const full = await createDeparture(await createTour(), { capacity: 5, booked_count: 5 });

    await assertOrderRejected(
      orderInput([
        [available, 2],
        [full, 1],
      ]),
      /名額不足/,
    );
    assert.equal(await bookedCount(available), 0);
    assert.equal(await bookedCount(full), 5);
  });

  it('多人同時搶最後的名額時不會超賣', async () => {
    const departure = await createDeparture(await createTour(), { capacity: 10, booked_count: 7 });
    const send = () => postOrder(orderInput([[departure, 1]]));

    const results = await runWhileLocked('tour_departures', departure.id, Array(5).fill(send));

    const statuses = results.map((res) => res.status).sort();
    assert.deepEqual(statuses, [201, 201, 201, 400, 400]);
    assert.equal(await bookedCount(departure), 10);
    assert.equal(await countRows('orders'), 3);
  });

  it('兩筆訂單的梯次順序相反時，不會互相等待而失敗', async () => {
    const departureA = await createDeparture(await createTour());
    const departureB = await createDeparture(await createTour());

    const results = await runWhileLocked('tour_departures', departureA.id, [
      () =>
        postOrder(
          orderInput([
            [departureA, 1],
            [departureB, 1],
          ]),
        ),
      () =>
        postOrder(
          orderInput([
            [departureB, 1],
            [departureA, 1],
          ]),
        ),
    ]);

    assert.deepEqual(
      results.map((res) => res.status),
      [201, 201],
    );
    assert.equal(await bookedCount(departureA), 2);
    assert.equal(await bookedCount(departureB), 2);
  });

  it('忽略前端自行填寫的金額、狀態和訂單編號', async () => {
    const departure = await createDeparture(await createTour({ price: 20000 }));
    const res = await postOrder(
      orderInput([[departure, 1]], { total_amount: 1, status: 'PAID', order_number: 'HACKED' }),
    );
    assert.equal(res.status, 201);
    assert.equal(res.body.data.total_amount, 20000);
    assert.equal(res.body.data.status, 'PENDING');
    assert.notEqual(res.body.data.order_number, 'HACKED');
  });

  it('行程下架、梯次關閉或不存在時不能報名', async () => {
    const offline = await createDeparture(await createTour({ is_enabled: false }));
    const closed = await createDeparture(await createTour(), { is_enabled: false });

    for (const departure of [offline, closed, { id: UNKNOWN_ID }]) {
      await assertOrderRejected(orderInput([[departure, 1]]), /已停止報名/);
    }
  });

  it('當天出發和已出發的梯次不能報名，明天出發的可以', async () => {
    const tour = await createTour();
    const today = await createDeparture(tour, { departure_date: taipeiDate(0) });
    const past = await createDeparture(tour, { departure_date: taipeiDate(-1) });
    const tomorrow = await createDeparture(tour, { departure_date: taipeiDate(1) });

    await assertOrderRejected(orderInput([[today, 1]]), /已截止報名/);
    await assertOrderRejected(orderInput([[past, 1]]), /已截止報名/);
    assert.equal((await postOrder(orderInput([[tomorrow, 1]]))).status, 201);
  });

  it('梯次 id 不分大小寫，不能用大小寫不同的 id 重複報名', async () => {
    const departure = await createDeparture(await createTour(), { capacity: 25 });
    const upperCase = { id: departure.id.toUpperCase() };

    await assertOrderRejected(
      orderInput([
        [departure, 20],
        [upperCase, 20],
      ]),
      /同一個梯次請合併成一筆/,
    );
    assert.equal(await bookedCount(departure), 0);

    assert.equal((await postOrder(orderInput([[upperCase, 2]]))).status, 201);
    assert.equal(await bookedCount(departure), 2);
  });

  it('欄位格式錯誤時失敗', async () => {
    const departure = await createDeparture(await createTour(), { capacity: 100 });
    const item = { departure_id: departure.id, quantity: 1 };
    const cases = [
      [{ customer_name: '  ' }, '請輸入姓名'],
      [{ customer_name: '王'.repeat(51) }, '姓名最多 50 字'],
      [{ customer_email: '' }, '請輸入 Email'],
      [{ customer_email: 'guest' }, 'Email 格式錯誤'],
      [{ customer_phone: '' }, '請輸入電話'],
      [{ customer_phone: '1234567' }, '電話須為 8～10 碼數字'],
      [{ customer_address: '' }, '請輸入地址'],
      [{ payment_method: 'Cash' }, '請選擇付款方式'],
      [{ items: undefined }, '購物車是空的'],
      [{ items: [] }, '購物車是空的'],
      [{ items: [{ ...item, departure_id: 'abc' }] }, '請選擇出發日期'],
      [{ items: [{ ...item, quantity: 0 }] }, '數量格式錯誤'],
      [{ items: [{ ...item, quantity: 1.5 }] }, '數量格式錯誤'],
      [{ items: [{ ...item, quantity: 21 }] }, '同一個梯次最多報名 20 人'],
      [{ items: [item, item] }, '同一個梯次請合併成一筆'],
    ];

    for (const [values, message] of cases) {
      const res = await postOrder(orderInput([], { items: [item], ...values }));
      assert.equal(res.status, 400, message);
      assert.equal(res.body.message, message);
    }
    assert.equal(await countRows('orders'), 0);
    assert.equal(await bookedCount(departure), 0);
  });

  it('同一個梯次剛好 20 人時可以報名', async () => {
    const departure = await createDeparture(await createTour(), { capacity: 30 });
    assert.equal((await postOrder(orderInput([[departure, 20]]))).status, 201);
    assert.equal(await bookedCount(departure), 20);
  });
});

describe('查詢訂單', () => {
  it('行程改名、改價後，訂單內容不變', async () => {
    const tour = await createTour({ title: '舊名稱', price: 20000 });
    const departure = await createDeparture(tour);
    const { body } = await postOrder(orderInput([[departure, 2]]));

    await query(`UPDATE tours SET title = '新名稱', price = 99999 WHERE id = $1`, [tour.id]);

    const res = await request('GET', `/api/orders/${body.data.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.total_amount, 40000);
    assert.equal(res.body.data.items[0].title_snapshot, '舊名稱');
    assert.equal(res.body.data.items[0].unit_price_snapshot, 20000);
  });

  it('不回傳名額上限和已報名人數', async () => {
    const departure = await createDeparture(await createTour());
    const { body } = await postOrder(orderInput([[departure, 1]]));

    const res = await request('GET', `/api/orders/${body.data.id}`);
    assert.equal(res.status, 200);
    assert.doesNotMatch(JSON.stringify(res.body), /capacity|booked_count/);
  });

  it('訂單不存在時回 400', async () => {
    const res = await request('GET', `/api/orders/${UNKNOWN_ID}`);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, '訂單不存在');
  });
});

describe('付款', () => {
  it('待付款的訂單改為已付款', async () => {
    const order = await createOrder();
    const res = await request('POST', `/api/orders/${order.id}/pay`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'PAID');
  });

  it('其他狀態或不存在的訂單不能付款', async () => {
    for (const status of ['PAID', 'CANCELLED', 'COMPLETED']) {
      const order = await createOrder({ status });
      const res = await request('POST', `/api/orders/${order.id}/pay`);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, '這筆訂單不是待付款狀態');
    }
    const res = await request('POST', `/api/orders/${UNKNOWN_ID}/pay`);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, '訂單不存在');
  });

  it('付款和取消同時發生且取消先完成時，付款失敗', async () => {
    const { token } = await createAdmin();
    const departure = await createDeparture(await createTour());
    const { id } = (await postOrder(orderInput([[departure, 2]]))).body.data;

    const [cancelled, paid] = await runWhileLocked('orders', id, [
      () => cancelOrder(id, token),
      () => request('POST', `/api/orders/${id}/pay`),
    ]);

    assert.equal(cancelled.status, 200);
    assert.equal(await bookedCount(departure), 0);
    const [order] = await query('SELECT status FROM orders WHERE id = $1', [id]);
    assert.equal(order.status, 'CANCELLED');
    assert.equal(paid.status, 400);
  });
});

describe('後台更新訂單狀態', () => {
  it('更新狀態，不影響名額', async () => {
    const { token } = await createAdmin();
    const departure = await createDeparture(await createTour());
    const { id } = (await postOrder(orderInput([[departure, 2]]))).body.data;

    // 已完成可以改回已付款，用於更正誤按
    for (const status of ['PAID', 'COMPLETED', 'PAID']) {
      const res = await request('PATCH', `/api/admin/orders/${id}/status`, {
        token,
        body: { status },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.status, status);
    }
    assert.equal(await bookedCount(departure), 2);
  });

  it('取消訂單時釋出所有梯次的名額，取消後不能改回其他狀態', async () => {
    const { token } = await createAdmin();
    const departureA = await createDeparture(await createTour(), { booked_count: 4 });
    const departureB = await createDeparture(await createTour());
    const order = await postOrder(
      orderInput([
        [departureA, 2],
        [departureB, 3],
      ]),
    );
    const { id } = order.body.data;

    const res = await cancelOrder(id, token);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'CANCELLED');
    assert.equal(await bookedCount(departureA), 4);
    assert.equal(await bookedCount(departureB), 0);

    const reopened = await request('PATCH', `/api/admin/orders/${id}/status`, {
      token,
      body: { status: 'PENDING' },
    });
    assert.equal(reopened.status, 400);
    assert.equal(reopened.body.message, '已取消的訂單不能改回其他狀態');
  });

  it('已完成的訂單不能取消，名額不變', async () => {
    const { token } = await createAdmin();
    const departure = await createDeparture(await createTour());
    const { id } = (await postOrder(orderInput([[departure, 2]]))).body.data;
    await query(`UPDATE orders SET status = 'COMPLETED' WHERE id = $1`, [id]);

    const res = await cancelOrder(id, token);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, '已完成的訂單不能取消');
    const [order] = await query('SELECT status FROM orders WHERE id = $1', [id]);
    assert.equal(order.status, 'COMPLETED');
    assert.equal(await bookedCount(departure), 2);
  });

  it('取消訂單和其他人下單同時發生時，名額計算正確', async () => {
    const { token } = await createAdmin();
    const departure = await createDeparture(await createTour());
    const { id } = (await postOrder(orderInput([[departure, 2]]))).body.data;

    const [ordered, cancelled] = await runWhileLocked('tour_departures', departure.id, [
      () => postOrder(orderInput([[departure, 3]])),
      () => cancelOrder(id, token),
    ]);

    assert.equal(ordered.status, 201);
    assert.equal(cancelled.status, 200);
    assert.equal(await bookedCount(departure), 3);
  });

  it('同時取消兩次，名額只釋出一次', async () => {
    const { token } = await createAdmin();
    const departure = await createDeparture(await createTour(), { booked_count: 5 });
    const { id } = (await postOrder(orderInput([[departure, 2]]))).body.data;

    const results = await runWhileLocked('orders', id, [
      () => cancelOrder(id, token),
      () => cancelOrder(id, token),
    ]);

    assert.deepEqual(
      results.map((res) => res.status),
      [200, 200],
    );
    assert.equal(await bookedCount(departure), 5);
  });

  it('可以取消沒有梯次的舊訂單', async () => {
    const { token } = await createAdmin();
    const tour = await createTour();
    const order = await createOrder();
    await query(
      `INSERT INTO order_items (order_id, tour_id, title_snapshot, unit_price_snapshot, quantity, subtotal)
       VALUES ($1, $2, '舊行程', 20000, 1, 20000)`,
      [order.id, tour.id],
    );

    const res = await cancelOrder(order.id, token);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.items[0].departure, null);
  });

  it('狀態不正確或訂單不存在時回 400', async () => {
    const { token } = await createAdmin();
    const order = await createOrder();

    const invalid = await request('PATCH', `/api/admin/orders/${order.id}/status`, {
      token,
      body: { status: 'SHIPPED' },
    });
    assert.equal(invalid.status, 400);
    assert.match(invalid.body.message, /狀態必須是/);

    const missing = await cancelOrder(UNKNOWN_ID, token);
    assert.equal(missing.status, 400);
    assert.equal(missing.body.message, '訂單不存在');
  });
});

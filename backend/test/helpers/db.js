// 測試資料庫的建立、清空、查詢和寫入
const { Client, Pool } = require('pg');
const { TEST_ENV } = require('./env');

const connection = {
  host: TEST_ENV.DB_HOST,
  port: Number(TEST_ENV.DB_PORT),
  user: TEST_ENV.DB_USERNAME,
  password: TEST_ENV.DB_PASSWORD,
};

let pool;

/** 透過預設的 postgres 資料庫連線，用於建立和刪除測試資料庫 */
async function withMaintenanceClient(callback) {
  const client = new Client({ ...connection, database: 'postgres' });
  await client.connect();
  try {
    await callback(client);
  } finally {
    await client.end();
  }
}

const dropDatabase = (client) =>
  client.query(`DROP DATABASE IF EXISTS ${TEST_ENV.DB_DATABASE} WITH (FORCE)`);

/** 刪除並重建測試資料庫，資料表由後端啟動時的 migration 建立 */
async function recreateDatabase() {
  await withMaintenanceClient(async (client) => {
    await dropDatabase(client);
    await client.query(`CREATE DATABASE ${TEST_ENV.DB_DATABASE}`);
  });
  pool = new Pool({ ...connection, database: TEST_ENV.DB_DATABASE });
}

/** 關閉連線並刪除測試資料庫 */
async function removeDatabase() {
  await pool?.end();
  await withMaintenanceClient((client) => dropDatabase(client));
}

async function query(sql, params) {
  const { rows } = await pool.query(sql, params);
  return rows;
}

/** 新增一筆資料，回傳寫入後的整列 */
async function insert(table, row) {
  const columns = Object.keys(row);
  const placeholders = columns.map((_, index) => `$${index + 1}`);
  const [created] = await query(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`,
    Object.values(row),
  );
  return created;
}

/** 清空所有資料表，保留 migration 紀錄 */
async function clearTables() {
  const tables = await query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'migrations'`,
  );
  await query(`TRUNCATE ${tables.map(({ tablename }) => `"${tablename}"`).join(', ')} CASCADE`);
}

/** 等到有指定數量的資料庫連線正在等待鎖定 */
async function waitForBlocked(count) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const [{ blocked }] = await query(
      `SELECT count(*)::int AS blocked FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock'`,
    );
    if (blocked >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`等不到 ${count} 個請求同時等待鎖定`);
}

/**
 * 模擬多個請求同時修改同一列：先鎖住該列，等所有請求都在等待後再解除
 * @param {string} table
 * @param {string} id
 * @param {(() => Promise<object>)[]} requests
 */
async function runWhileLocked(table, id, requests) {
  const client = await pool.connect();
  const pending = [];
  try {
    await client.query('BEGIN');
    await client.query(`SELECT id FROM ${table} WHERE id = $1 FOR UPDATE`, [id]);
    for (const send of requests) {
      pending.push(send());
      await waitForBlocked(pending.length);
    }
  } finally {
    await client.query('COMMIT');
    client.release();
  }
  return Promise.all(pending);
}

module.exports = {
  recreateDatabase,
  removeDatabase,
  query,
  insert,
  clearTables,
  runWhileLocked,
};

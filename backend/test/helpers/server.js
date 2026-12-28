// 啟動後端並透過 HTTP 呼叫 API
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { before, beforeEach, after } = require('node:test');
const { TEST_ENV } = require('./env');
const { recreateDatabase, removeDatabase, clearTables } = require('./db');

const BACKEND_ROOT = path.join(__dirname, '../..');
const SERVER_ENTRY = 'app.js';
const START_TIMEOUT_MS = 20_000;

let baseUrl;
let serverProcess;
let requestCount = 0;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function startServer(env) {
  const port = await getFreePort();
  baseUrl = `http://localhost:${port}`;
  serverProcess = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: BACKEND_ROOT,
    env: { ...process.env, ...TEST_ENV, ...env, PORT: String(port) },
    stdio: ['ignore', 'ignore', 'inherit'],
  });

  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) throw new Error('後端啟動失敗，原因見上方訊息');
    try {
      const res = await fetch(`${baseUrl}/healthcheck`);
      if (res.ok) return;
    } catch {
      // 後端尚未開始接受連線，稍後重試
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('後端啟動逾時');
}

function stopServer() {
  if (!serverProcess || serverProcess.exitCode !== null) return undefined;
  return new Promise((resolve) => {
    serverProcess.once('exit', resolve);
    serverProcess.kill();
  });
}

/**
 * 每個測試檔呼叫一次，負責啟動和關閉後端與資料庫，並在每個測試前清空資料
 * @param {{ TZ?: string }} [env] 需要覆蓋的環境變數
 */
function useServer(env) {
  before(async () => {
    await recreateDatabase();
    await startServer(env);
  });
  beforeEach(clearTables);
  after(async () => {
    await stopServer();
    await removeDatabase();
  });
}

/** 每次回傳不同的 IP，避免觸發次數限制 */
function nextIp() {
  requestCount += 1;
  return `10.0.${Math.floor(requestCount / 250)}.${(requestCount % 250) + 1}`;
}

/**
 * 呼叫 API。body 是物件時送 JSON，是 FormData 或字串時原樣送出
 * @param {string} method
 * @param {string} url 以 / 開頭的路徑，例如 /api/tours
 * @param {{ body?: object | string | FormData, token?: string, ip?: string }} [options]
 * @returns {Promise<{ status: number, body: any }>} 回應不是 JSON 時 body 為文字
 */
async function request(method, url, { body, token, ip = nextIp() } = {}) {
  const headers = { 'X-Forwarded-For': ip };
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload = body;
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    if (typeof body !== 'string') payload = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${url}`, { method, headers, body: payload });
  const text = await res.text();
  const isJson = res.headers.get('content-type')?.includes('application/json');
  return { status: res.status, body: isJson ? JSON.parse(text) : text };
}

module.exports = { useServer, request, nextIp };

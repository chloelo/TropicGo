// 從 openapi.yaml 讀取 API 清單，供權限和 id 格式的測試使用
const fs = require('node:fs');
const path = require('node:path');
const YAML = require('yaml');

const openapi = YAML.parse(fs.readFileSync(path.join(__dirname, '../../openapi.yaml'), 'utf8'));

const endpoints = Object.entries(openapi.paths).flatMap(([route, operations]) =>
  Object.keys(operations)
    .filter((method) => ['get', 'post', 'patch', 'put', 'delete'].includes(method))
    .map((method) => ({ method: method.toUpperCase(), route: `/api${route}` })),
);

const LOGIN_ROUTE = '/api/admin/auth/login';

/** 需要登入的 API */
const adminEndpoints = endpoints.filter(
  ({ route }) => route.startsWith('/api/admin/') && route !== LOGIN_ROUTE,
);

module.exports = { endpoints, adminEndpoints };

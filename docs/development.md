# 開發文件

從零開始在本機跑起專案，以及日常開發、正式環境的操作說明。第一次使用照著[第一次啟動](#第一次啟動)由上往下做即可。

除非另外註明，指令都在專案根目錄執行。

## 目錄

- [第一次啟動](#第一次啟動)
- [平常開發](#平常開發)
- [常用指令](#常用指令)
- [API 測試](#api-測試)
- [Seed 範例資料](#seed-範例資料)
- [修改資料表（migration）](#修改資料表migration)
- [梯次的規則](#梯次的規則)
- [API 規格與 Swagger](#api-規格與-swagger)
- [帳號與密碼](#帳號與密碼)
- [部署與正式環境](#部署與正式環境)

## 第一次啟動

### 1. 環境需求

- Node.js 24（與 Render、Vercel 使用的版本相同）
- Docker Desktop（本機 PostgreSQL）
- Cloudinary 帳號（免費方案即可），用來存放圖片

### 2. 安裝套件

```bash
npm --prefix backend ci
npm --prefix frontend ci
```

### 3. 建立環境變數檔

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

`backend/.env` 至少要填 `CLOUDINARY_CLOUD_NAME`、`CLOUDINARY_API_KEY`、`CLOUDINARY_API_SECRET`（Cloudinary Console → Settings → API Keys），其他可以先用範例值。`frontend/.env` 的 `VITE_DEMO_*` 要和 `backend/.env` 的 `DEMO_*` 一致，否則登入頁的「使用示範帳號登入」會失敗。

**後端（`backend/.env`）**

| 變數 | 說明 |
| --- | --- |
| `PORT` | 後端 port，預設 8080 |
| `NODE_ENV` | 正式環境設為 `production`，會啟用較嚴格的設定檢查 |
| `DB_HOST`、`DB_PORT`、`DB_USERNAME`、`DB_PASSWORD`、`DB_DATABASE` | 資料庫連線，範例值對應 `docker-compose.yml` 的 postgres |
| `DB_ENABLE_SSL` | 連線是否使用 SSL，Neon 要設為 `true` |
| `DB_SYNCHRONIZE` | 固定為 `false`，資料表結構由 migration 管理 |
| `JWT_SECRET` | JWT 簽章密鑰，正式環境至少 32 字元 |
| `JWT_EXPIRES_DAY` | 登入有效期限，預設 `1d` |
| `CORS_ORIGINS` | 允許呼叫 API 的前端網域，多個用逗號分隔 |
| `API_DOCS_ENABLED` | 是否開啟 `/api-docs`。不設定時開發環境開啟、正式環境關閉 |
| `ADMIN_EMAIL`、`ADMIN_PASSWORD` | 管理員帳密，只給 seed 和 reset-password 使用 |
| `DEMO_EMAIL`、`DEMO_PASSWORD` | 示範帳號帳密，只給 seed 和 reset-password 使用 |
| `CLOUDINARY_CLOUD_NAME`、`CLOUDINARY_API_KEY`、`CLOUDINARY_API_SECRET` | Cloudinary 帳號，圖庫上傳和 seed 範例圖片都會用到。`API_SECRET` 等於密碼 |
| `CLOUDINARY_FOLDER` | 圖片存放的資料夾，本機 `tropicgo-dev`、正式環境 `tropicgo-prod`。本機和正式環境共用同一個帳號，分開資料夾才不會在本機刪到正式站的圖 |

正式環境（`NODE_ENV=production`）缺少 `JWT_SECRET`、資料庫連線、`CORS_ORIGINS` 或 Cloudinary 設定時，伺服器會直接拒絕啟動。

**前端（`frontend/.env`）**

| 變數 | 說明 |
| --- | --- |
| `VITE_API_BASE_URL` | API 位址，結尾為 `/api` |
| `VITE_SITE_URL` | 網站網址，用於分享預覽，結尾不加斜線 |
| `VITE_DEMO_EMAIL`、`VITE_DEMO_PASSWORD` | 登入頁「使用示範帳號登入」的帳密，不設定就不顯示按鈕 |

`VITE_` 開頭的變數會在 build 時寫進前端程式，任何人都看得到，不能放機密資料。示範帳號是唯讀的，所以可以放。

### 4. 啟動資料庫

先開 Docker Desktop，再啟動 PostgreSQL：

```bash
docker compose up -d postgres
```

### 5. 建立資料表

不用另外執行。後端連線資料庫時會自動執行還沒跑過的 migration（`migrationsRun: true`），下一步的 seed 和啟動後端都會建好資料表。

### 6. 建立範例資料

```bash
npm --prefix backend run seed
```

會依序建立基本資料（地區、優惠券、管理員和示範帳號）、產品（範例圖片會上傳到 Cloudinary）、未來 6 個月的梯次。可以重複執行，詳細說明見 [Seed 範例資料](#seed-範例資料)。

### 7. 啟動前後端

開兩個終端機分別執行：

```bash
npm --prefix backend run dev
npm --prefix frontend run dev
```

| 服務 | 網址 |
| --- | --- |
| 前台 | http://localhost:5173 |
| 後台 | http://localhost:5173/admin/login |
| API | http://localhost:8080/api |
| API 文件 | http://localhost:8080/api-docs/ |

後台用 `backend/.env` 的 `ADMIN_EMAIL`、`ADMIN_PASSWORD` 登入，或按「使用示範帳號登入」。

## 平常開發

```bash
# 電腦重開機後要先開 Docker Desktop，再啟動資料庫
docker compose up -d postgres

npm --prefix backend run dev
npm --prefix frontend run dev
```

### 用 Docker 跑完整後端（選用）

想確認 Docker 映像檔能正常運作時使用，平常開發不需要。

```bash
docker compose up -d --build backend
```

Cloudinary 金鑰從 `backend/.env` 讀取，其他環境變數以 `docker-compose.yml` 為準，佔用 8080 port，要先停掉 `npm run dev` 的後端。

## 常用指令

### 後端（`npm --prefix backend run <指令>`，或在 `backend/` 裡 `npm run <指令>`）

| 指令 | 說明 |
| --- | --- |
| `dev` | 啟動開發伺服器，修改程式會自動重啟 |
| `build` | 型別檢查，並把 `src` 編譯到 `dist` |
| `type-check` | 只做型別檢查，不產生檔案 |
| `start` | 執行 `dist` 裡編譯好的後端，要先執行 `build` |
| `test` | 編譯後執行 API 測試，見 [API 測試](#api-測試) |
| `seed` | 建立範例資料，見 [Seed 範例資料](#seed-範例資料) |
| `seed:neon` | 對正式資料庫執行 `seed`，見[對正式資料庫執行指令](#對正式資料庫執行指令) |
| `reset-password -- admin`／`-- demo` | 把帳號密碼重設成 `.env` 裡的值 |
| `reset-password:neon -- admin`／`-- demo` | 重設正式環境的帳號密碼 |
| `migration:generate -- src/db/migrations/<名稱>` | 依 entity 的變更產生 migration |
| `migration:run` | 執行還沒跑過的 migration |
| `migration:revert` | 還原最後一個 migration |
| `format` | Prettier 格式化 |

### 前端（`npm --prefix frontend run <指令>`）

| 指令 | 說明 |
| --- | --- |
| `dev` | 啟動開發伺服器 |
| `build` | 型別檢查並打包 |
| `preview` | 預覽打包結果 |
| `type-check` | TypeScript 型別檢查 |
| `gen-api` | 依 `backend/openapi.yaml` 重新產生 API client |
| `lint` | ESLint 檢查並自動修正 |
| `format` | Prettier 格式化 |

## API 測試

```bash
docker compose up -d postgres
npm --prefix backend test
```

測試會先編譯，再啟動 `dist` 裡的後端，透過 HTTP 呼叫 API，並直接查詢資料庫確認結果。

- 每個測試檔使用自己的資料庫（`tropicgo_test_` 加上檔名），開始前建立、結束後刪除，不影響開發用的 `tropicgo`
- 環境變數固定寫在 `backend/test/helpers/env.js`，不會使用 `.env` 的資料庫和 Cloudinary 帳號
- 不連線到 Cloudinary，圖片上傳、匯入、刪除成功的情況需要手動測試
- 權限和 id 格式的測試從 `openapi.yaml` 讀取 API 清單，新增 API 後更新文件就會自動涵蓋
- 測試時間固定從台灣凌晨 2 點開始，此時台灣和 UTC 的日期不同，才能測出日期判斷的錯誤

## Seed 範例資料

`npm run seed` 的入口是 `backend/src/scripts/seed/index.js`，依序執行三個步驟，每個步驟都可以重複執行：

| 步驟 | 檔案 | 做的事 |
| --- | --- | --- |
| 1. 基本資料 | `seed/base.js` | 地區、優惠券、管理員和示範帳號。只建立不存在的資料，已存在的不會改動 |
| 2. 產品 | `seed/tours.js` | 把產品同步成範例資料，範例圖片先上傳到 Cloudinary 圖庫（已上傳的不重複上傳）。**會覆蓋和刪除資料**，見下方說明 |
| 3. 梯次 | `seed/departures.js` | 幫上架中的產品補上未來 6 個月的梯次。只新增，不修改或刪除 |

### 產品步驟會覆蓋資料

- 已存在的產品，欄位和圖片會整組被覆蓋
- 不在範例裡的產品會被刪除（有訂單引用的保留）

因此在後台新增或修改過的產品，執行後都會不見。連到本機以外的資料庫時會**跳過這個步驟**，其他步驟照常執行；確定要執行必須加上 `--allow-remote`（例如 `npm run seed:neon -- --allow-remote`），正式環境上線後不應再使用。

### 梯次步驟的規則

範圍是下個月起的 6 個月，每個月 1 團：

- 出發日在週三到週六輪流，名額在 20、25、30 人輪流，每個產品固定同一組
- 某個月份已經有梯次（包含後台新增、關閉報名的），就跳過那個月
- 每隔幾個月執行一次，就會補滿到 6 個月後

不想讓某個月出團時，在後台把那一團改成「關閉報名」，不要刪除；刪除後那個月沒有梯次，下次執行又會補回來。

## 修改資料表（migration）

資料表結構由 migration 管理（`DB_SYNCHRONIZE=false`），後端連線時會自動執行還沒跑過的 migration，部署和 seed 前都不用另外執行。

修改資料表的流程：

1. 修改 `backend/src/entities/` 裡的 entity
2. 產生 migration（名稱用英文描述變更內容）：

   ```bash
   cd backend
   npm run migration:generate -- src/db/migrations/AddTourSlug
   ```

3. 檢查產生的檔案內容是否正確
4. 重新啟動後端，migration 會自動執行
5. commit entity 和 migration 檔案，部署後正式環境也會自動執行

## 梯次的規則

梯次是同一個產品的不同出發日期，各自有名額。客人下單時選的是梯次。

**報名與名額**

- 已報名人數存在梯次的 `booked_count`，建立訂單時累加；下單時用 `SELECT ... FOR UPDATE` 鎖住梯次再檢查名額，同時下單也不會超賣
- 未付款的訂單也會占名額；後台把訂單改成「已取消」時釋出名額，已取消的訂單不能改回其他狀態，已完成的訂單不能取消
- 每筆訂單裡同一個梯次最多 20 人，也不能超過剩餘名額
- 出發當天起（台灣時間）停止報名；前台只顯示開放中、出發日期在今天之後的梯次，額滿的也會顯示
- 已報名人數達到產品的成團人數時，前台顯示「已成團」

**後台管理**

- 有人報名後，不能改出發日期、不能刪除，名額不能改得比已報名人數少
- 不想再收報名時，改成「關閉報名」
- 有訂單紀錄的梯次（包含已取消的訂單）無法刪除
- 刪除產品時會一併刪除它的梯次；有訂單的產品無法刪除

## API 規格與 Swagger

API 規格寫在 [backend/openapi.yaml](../backend/openapi.yaml)，前端的 API client 和 Swagger 文件都由它產生。

### 修改 API 時

1. 修改 `backend/openapi.yaml`
2. 修改後端程式
3. 重新產生前端 API client 並格式化：

   ```bash
   npm --prefix frontend run gen-api
   npm --prefix frontend run format
   ```

4. 依型別錯誤修正前端程式（`npm --prefix frontend run type-check`）

規格和實際行為不一致時，線上 Swagger 文件就會是錯的，所以修改 API 一定要同步更新規格。

### 在 Swagger 試打需要登入的 API

1. 在前端後台登入
2. 開 DevTools（F12）→ Network，點後台的任一頁（例如產品管理）
3. 點 `tours?page=1` 這類後台 API 請求 → Headers → Request Headers → `Authorization`，按右鍵 Copy value
   - 也可以從 Application → Local Storage → `tropicgo_admin_token` 複製（這裡沒有 `Bearer ` 前綴）
4. 開 Swagger 頁面，按右上角 Authorize，貼上 token（刪掉前面的 `Bearer `），按 Authorize 再按 Close

token 有效期限 1 天。本機和正式環境的 token 不能互用（資料庫和 `JWT_SECRET` 都不同）。

## 帳號與密碼

後台登入比對的是資料庫裡的帳號，不是 `.env`。`.env` 的 `ADMIN_*`、`DEMO_*` 只在執行指令時使用：

| 情境 | 做法 |
| --- | --- |
| 建立帳號 | `seed`：帳號不存在才建立，已存在的帳號不會被改動 |
| 改密碼、忘記密碼 | 改 `.env` 的密碼，再執行 `reset-password -- admin`（或 `-- demo`） |

本機改密碼：

```bash
# 1. 修改 backend/.env 的 ADMIN_PASSWORD
# 2. 重設
npm --prefix backend run reset-password -- admin
```

改示範帳號（`demo`）的密碼時，前端的 `VITE_DEMO_PASSWORD` 也要改成一樣（本機改 `frontend/.env`，正式環境改 Vercel 的環境變數並重新部署）。

改 email 後執行 `seed` 會建立新帳號，舊帳號仍會留在資料庫。

## 部署與正式環境

### 服務

| 服務 | 用途 | 設定 |
| --- | --- | --- |
| Vercel | 前端 | 根目錄 `frontend`，Vite preset，Node.js 24.x；`frontend/vercel.json` 讓所有路徑導回 `index.html` |
| Render | 後端 | 根目錄 `backend`，Docker，Singapore，Free；健康檢查 `/healthcheck` |
| Neon | PostgreSQL | Singapore，Postgres 18 |
| Cloudinary | 圖片 | 與本機共用同一個帳號，正式環境用 `tropicgo-prod` 資料夾 |
| UptimeRobot | 監控 | 每 5 分鐘呼叫 `/healthcheck`，同時讓 Render 免費方案不休眠。`/healthcheck` 不查資料庫，Neon 閒置時才能休眠、不耗用運算額度 |

### 部署

push 到 `main` 後，Vercel 和 Render 會自動部署。資料表 migration 會在後端啟動時自動執行。

只改環境變數時：

- Render：Environment 頁面儲存時選 **Save, rebuild, and deploy**
- Vercel：環境變數只在 build 時讀取，改完要到 Deployments 對最新一筆 Redeploy

### 環境變數

**Render（後端）**：`NODE_ENV=production`、`JWT_SECRET`（用 Render 的 Generate 產生）、`DB_HOST`、`DB_PORT`、`DB_USERNAME`、`DB_PASSWORD`、`DB_DATABASE`、`DB_ENABLE_SSL=true`、`DB_SYNCHRONIZE=false`、`CORS_ORIGINS=https://tropicgo.vercel.app`、`API_DOCS_ENABLED=true`、`CLOUDINARY_CLOUD_NAME`、`CLOUDINARY_API_KEY`、`CLOUDINARY_API_SECRET`、`CLOUDINARY_FOLDER=tropicgo-prod`

**Vercel（前端）**：`VITE_API_BASE_URL=https://tropicgo-api.onrender.com/api`、`VITE_SITE_URL=https://tropicgo.vercel.app`、`VITE_DEMO_EMAIL`、`VITE_DEMO_PASSWORD`

### 對正式資料庫執行指令

在自己的電腦執行，指令透過 `backend/.env.neon.local` 的連線資料直接連到 Neon。這個檔案已被 gitignore，只存在本機，內容包含：

```
DB_HOST、DB_PORT、DB_USERNAME、DB_PASSWORD、DB_DATABASE、DB_ENABLE_SSL、DB_SYNCHRONIZE、
ADMIN_EMAIL、ADMIN_PASSWORD、DEMO_EMAIL、DEMO_PASSWORD
```

| 指令（在 `backend/` 執行） | 說明 |
| --- | --- |
| `npm run seed:neon` | 建立缺少的基本資料，並幫上架中的產品補上未來 6 個月的梯次。產品步驟會自動跳過，不會改動後台的產品資料。每隔幾個月執行一次，讓正式站一直有梯次可以報名 |
| `npm run reset-password:neon -- admin` | 把正式環境的管理員密碼重設成 `.env.neon.local` 裡的值 |

注意事項：

- 這些指令會立刻改到正式資料
- `.env.neon.local` 的密碼要保持和正式環境一致；寫錯的話，`reset-password:neon` 會把正式環境的密碼改成錯的值（修正檔案後再執行一次即可）
- `.env.neon.local` 不存在時指令會直接報錯，不會改連其他資料庫
- 不要對正式環境加 `--allow-remote` 執行 seed，後台修改過的產品會被覆蓋或刪除

### Render 免費方案

- 閒置約 15 分鐘會休眠，UptimeRobot 每 5 分鐘呼叫一次讓它保持運作
- 每月 750 小時的免費額度，一個服務整月不休眠約 744 小時；在 Render 多開服務會超過額度

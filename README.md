# TropicGo 熱趣

> 熱帶旅遊報名電商：前台選梯次下單、後台管理行程與訂單。原為串接課程 API 的前端作品，我自學後端後改寫成 Vue 3 + Express + PostgreSQL 全端專案並部署上線。

**[線上 Demo](https://tropicgo.vercel.app)** ・ [後台（一鍵示範帳號登入）](https://tropicgo.vercel.app/admin/login) ・ [API 文件 Swagger](https://tropicgo-api.onrender.com/api-docs/)

> 後端在 Render 免費方案，第一次開啟可能要等數十秒喚醒。結帳可用優惠碼 `tropicgo90`。

<img src="docs/screenshots/home.png" alt="TropicGo 首頁">

- **前端**：Vue 3 · TypeScript · Vite · Pinia · Naive UI · UnoCSS
- **後端**：Node.js · TypeScript · Express 5 · PostgreSQL · TypeORM · Zod · JWT
- **部署**：Docker · Vercel · Render · Neon · Cloudinary

## 功能

- **前台**：依地區篩選行程、選出發梯次（顯示剩餘名額與成團狀態）、收藏、購物車 → 填資料 → 模擬付款，可用優惠碼，RWD
- **後台**：產品、梯次、訂單、優惠券管理；產品介紹用 Tiptap 文字編輯器；圖庫上傳圖片到 Cloudinary 供產品挑選
- **兩種角色**：管理員可完整操作，示範帳號唯讀

完整功能與安全性說明見 [docs/features.md](docs/features.md)。

## 開發歷程

- **v1**：前端課程作品（Vue 2），串接課程提供的 API
- **v2**：課程 API 下架後，自己設計資料庫與後端 API、把前端升級到 Vue 3 + TypeScript，並完成部署
- 需求與技術決策、程式審查與驗收由我負責；實作過程使用 Claude Code 協作。例如審查時發現範例資料腳本連到正式資料庫會覆蓋產品資料，因此拆出獨立的重設密碼指令，並讓腳本遇到非本機資料庫時預設跳過

## 技術重點

### 1. 同時下單不超賣

建立訂單包在 transaction 內，以 `SELECT ... FOR UPDATE` 鎖定梯次後再檢查名額；多個梯次依 id 排序後加鎖，避免兩筆訂單互相等待造成 deadlock。訂單明細存價格快照，之後改價不影響舊訂單。
→ [controllers/orders.ts](backend/src/controllers/orders.ts)、[utils/departures.ts](backend/src/utils/departures.ts)

### 2. Spec-first API

先寫 [openapi.yaml](backend/openapi.yaml)，前端由規格產生型別化 API client，後端依規格實作，同一份規格就是線上 Swagger 文件。取捨：多一步維護規格，換來前後端型別一致、改欄位時編譯期就會報錯。

### 3. 資料庫設計與 migration

9 張資料表（行程、梯次、訂單、訂單明細、優惠券、圖庫等），結構全部以 TypeORM migration 管理，正式環境關閉 `synchronize`，避免自動改表弄掉資料。

### 4. 後端把關權限與輸入

示範帳號的寫入請求由後端回 403（不只隱藏按鈕）；Zod 驗證請求內容，長度上限對齊資料庫欄位；登入與下單有 rate limit；正式環境缺少必要環境變數時拒絕啟動。

### 5. 圖片上傳

Multer 接收後轉存 Cloudinary（縮圖、CDN）；只收 jpg / png / webp，仍被產品使用的圖片不能刪除。

## 架構

```
Vue 3 SPA（Vercel） → Express API（Render, Docker） → PostgreSQL（Neon）
                                                 └→ Cloudinary（圖片）
```

## 截圖

<table>
  <tr>
    <th>產品列表</th>
    <th>結帳：填寫資料</th>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/products.png" alt="產品列表" width="100%"></td>
    <td width="50%"><img src="docs/screenshots/cart.png" alt="結帳：填寫資料" width="100%"></td>
  </tr>
</table>

<table>
  <tr>
    <th>後台：產品管理 › 梯次</th>
    <th>手機版</th>
  </tr>
  <tr>
    <td width="75%"><img src="docs/screenshots/admin.png" alt="後台梯次管理：名額與已報名人數" width="100%"></td>
    <td width="25%"><img src="docs/screenshots/mobile.png" alt="手機版產品頁：選擇出發日期" width="100%"></td>
  </tr>
</table>

## 本機執行

需要 Node.js 24、Docker Desktop、Cloudinary 帳號（免費方案）。

```bash
docker compose up -d postgres
npm --prefix backend ci && npm --prefix frontend ci
cp backend/.env.example backend/.env      # 填入 Cloudinary 金鑰
cp frontend/.env.example frontend/.env
npm --prefix backend run seed              # 會自動跑 migration 建表，再建立範例資料
npm --prefix backend run dev               # 另開終端機：npm --prefix frontend run dev
```

環境變數說明、migration、部署細節見 [docs/development.md](docs/development.md)。

## v1 舊版

[線上版](https://chloelo.github.io/TropicGo/)・[原始碼 v1.0](https://github.com/chloelo/TropicGo/tree/v1.0)

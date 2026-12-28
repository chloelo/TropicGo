# 第一段：安裝全部套件（包含 TypeScript），把 src 編譯成 dist
FROM node:24-alpine3.24 AS build

WORKDIR /app
COPY package*.json .npmrc ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# 第二段：正式執行的映像檔，只放執行需要的套件和編譯結果
FROM node:24-alpine3.24

WORKDIR /app
COPY package*.json .npmrc ./
RUN npm ci --omit=dev

COPY openapi.yaml ./
COPY --from=build /app/dist ./dist

EXPOSE 8080

# 不用 root 執行：萬一程式被攻破，攻擊者只拿到一般使用者的權限，也改不了屬於 root 的程式檔
USER node
CMD ["node", "dist/app.js"]

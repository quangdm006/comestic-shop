# Image backend, build qua 3 chặng (multi-stage). Chỉ chặng cuối thành image thật,
# nên image không chứa trình biên dịch TypeScript, devDependencies hay mã nguồn .ts.

# ---- Chặng 1: biên dịch TypeScript -> dist/ ----
FROM node:26-alpine AS build
WORKDIR /app
# Copy riêng 2 file package trước: khi chỉ sửa code, Docker dùng lại kết quả
# "npm ci" đã lưu (layer cache), build nhanh hơn nhiều.
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY seed ./seed
RUN npm run build

# ---- Chặng 2: chỉ thư viện cần khi chạy thật ----
FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- Chặng 3: image cuối ----
FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app
# File thuộc root, app chạy bằng user "node": đọc được nhưng không sửa được code của mình.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# package.json và migrations/ cần cho Job "npm run migrate".
COPY package.json ./
COPY migrations ./migrations

# Dùng số 1000 (user "node") thay vì tên: K8s cần số để kiểm tra runAsNonRoot.
USER 1000
EXPOSE 3000
# Gọi thẳng node, không qua "npm start": node là tiến trình số 1 (PID 1) nên nhận
# được SIGTERM từ K8s và tắt an toàn (xem src/server.ts).
CMD ["node", "dist/src/server.js"]

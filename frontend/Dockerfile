# Image frontend: build React bằng Node, rồi chỉ giữ file tĩnh và nginx.

# ---- Chặng 1: build ra dist/ ----
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Chặng 2: image cuối ----
# Bản "unprivileged" chạy bằng user thường (uid 101) nên nghe cổng 8080,
# vì user thường không mở được cổng dưới 1024 như 80.
FROM nginxinc/nginx-unprivileged:stable-alpine
# Lúc container khởi động, nginx thay ${BACKEND_URL} trong file template bằng biến
# môi trường. Nhờ vậy đổi địa chỉ backend không cần build lại image.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
# "backend" = tên service trong docker-compose, và tên Service trên K8s.
ENV BACKEND_URL=http://backend:3000
EXPOSE 8080

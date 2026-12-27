# GLOWIE – Shop mỹ phẩm (dự án cá nhân cho CV DevOps)

## Bối cảnh
- Giao diện gốc là web tĩnh, đã chuyển hết sang React và xoá khỏi repo
  (xem lại: git show 5bdb85a:index.html; CSS gốc nằm ở frontend/src/styles/base.css).
- Mục tiêu: chuyển thành React + TypeScript (frontend), Node.js + TypeScript (backend), PostgreSQL.
- Claude viết phần code ứng dụng. Phần hạ tầng (Dockerfile, docker-compose,
  Kubernetes, CI/CD, Docker Hub): Claude chỉ viết khi tôi yêu cầu, tôi review
  và hỏi lại những chỗ chưa hiểu.
- Tôi làm DevOps, không xuất phát từ dev. Khi giải thích code hay SQL, dùng ngôn
  ngữ đơn giản, có ví dụ dữ liệu, và nói rõ điều đó ảnh hưởng gì khi vận hành.

## Stack
- Frontend: React + TypeScript + Vite. Giữ đúng thiết kế, màu sắc, bố cục của giao diện gốc.
- Backend: Node.js + TypeScript + Express, kiểm tra input bằng zod.
- DB: PostgreSQL, thư viện `pg`, viết SQL thuần (không ORM).
- Migration: node-pg-migrate, file migration viết bằng SQL, mỗi thay đổi một file.
- Metrics: prom-client.

## Thiết kế database (đã chốt, không tự ý đổi)
Quan hệ:
  categories ─┐
              ├─< products >─< order_items >─ orders
  brands ─────┘

- categories: id, name, slug (unique), parent_id → categories.id (NULL = danh mục gốc)
- brands: id, name (unique), note, emoji, bg
- products: id, category_id → categories, brand_id → brands, name, emoji,
  price, old_price, stock, rating, sold, is_flash_sale, created_at
- orders: id, customer_name, phone, address, total, status, created_at
- order_items: id, order_id → orders (ON DELETE CASCADE), product_id → products,
  quantity, unit_price

Quy tắc:
- Tiền lưu bằng số nguyên VND (INTEGER/BIGINT), không dùng số thực.
- Ràng buộc CHECK: price >= 0, old_price >= price (nếu có), stock >= 0,
  quantity > 0, rating trong khoảng 0–5.
- status chỉ nhận: pending, confirmed, shipping, completed, cancelled.
- order_items.unit_price lưu giá TẠI THỜI ĐIỂM MUA, không đổi khi giá sản phẩm đổi.
- Index cho: products(category_id), products(brand_id), products(is_flash_sale),
  orders(phone), order_items(order_id); index tìm kiếm tên sản phẩm (pg_trgm).
- Mỗi index và ràng buộc phải có chú thích ngắn trong file migration giải thích vì sao.

## Quy tắc nghiệp vụ đặt hàng
- Giá và tổng tiền tính ở backend từ DB, không tin giá frontend gửi lên.
- Đặt hàng chạy trong MỘT transaction: khoá các dòng sản phẩm (SELECT ... FOR UPDATE)
  → kiểm tra tồn kho → tạo orders → ghi order_items → trừ stock, tăng sold.
- Hết hàng: ROLLBACK toàn bộ, trả 409 kèm tên sản phẩm thiếu.

## Yêu cầu để chạy tốt trên Kubernetes
- Mọi cấu hình đọc từ biến môi trường (DATABASE_URL, PORT, LOG_LEVEL, DB_POOL_MAX...),
  có .env.example, không ghi secret vào code hay Git.
- Backend stateless, chạy được nhiều replica.
- Pool kết nối DB có giới hạn (DB_POOL_MAX, mặc định 10) và timeout.
- GET /healthz: tiến trình sống. GET /readyz: kiểm tra DB, lỗi thì trả 503.
- GET /metrics (Prometheus): số request, độ trễ, lỗi theo route, kết nối pool DB.
- Log JSON ra stdout, mỗi request một dòng, không log dữ liệu cá nhân (SĐT, địa chỉ).
- Bắt SIGTERM: ngừng nhận request mới, xử lý xong request đang chạy, đóng pool rồi thoát.
- Migration và seed là lệnh riêng (npm run migrate, npm run seed),
  KHÔNG tự chạy khi server khởi động. Seed chạy lại nhiều lần không bị trùng dữ liệu.
- Frontend gọi API bằng đường dẫn tương đối /api. Khi dev dùng proxy của Vite.

## Quy tắc làm việc
- Lập kế hoạch trước khi code. Làm theo thứ tự database → backend → frontend → tài liệu.
  Mỗi phần chạy được rồi mới sang phần tiếp theo.
- Sau phần database: giải thích từng bảng kèm ví dụ dữ liệu, rồi dừng để tôi duyệt.
- Không thêm tính năng ngoài phạm vi trong câu lệnh.
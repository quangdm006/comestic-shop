# GLOWIE backend

API cho shop mỹ phẩm GLOWIE: Node.js + TypeScript + Express + PostgreSQL.

## Chạy trên máy

Cần Node.js 26 (chạy thẳng file `.ts`, không cần bước build khi dev) và một PostgreSQL.

```powershell
docker run -d --name glowie-pg -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=glowie -p 5432:5432 postgres:16
```

```powershell
cd backend
npm install
copy .env.example .env    # rồi sửa mật khẩu trong DATABASE_URL
npm run migrate
npm run seed
npm run dev               # http://localhost:3000, tự khởi động lại khi sửa code
```

## Lệnh npm

| Lệnh | Việc làm |
|---|---|
| `npm run dev` | Chạy server khi phát triển |
| `npm run build` | Biên dịch TypeScript ra `dist/` |
| `npm start` | Chạy bản đã build (`dist/src/server.js`), dùng cho production |
| `npm run typecheck` | Kiểm tra lỗi kiểu, không tạo file |
| `npm test` | Chạy test trên DB riêng `glowie_test` (tự tạo, tự migrate, tự seed) |
| `npm run migrate` | Áp dụng migration chưa chạy |
| `npm run migrate:down` | Gỡ migration gần nhất |
| `npm run migrate:create -- <tên>` | Tạo file migration SQL mới |
| `npm run seed` | Nạp dữ liệu mẫu (chạy lại không trùng) |
| `npm run seed:prod` | Như trên, chạy từ bản đã build |

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `DATABASE_URL` | (bắt buộc) | Chuỗi kết nối PostgreSQL. Là secret |
| `NODE_ENV` | `development` | `development`, `production`, `test` |
| `PORT` | `3000` | Cổng HTTP |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` |
| `DB_POOL_MAX` | `10` | Số kết nối DB tối đa **mỗi pod** |
| `DB_CONNECT_TIMEOUT_MS` | `5000` | Chờ lấy kết nối tối đa bao lâu |
| `DB_IDLE_TIMEOUT_MS` | `30000` | Kết nối rảnh bao lâu thì đóng |
| `DB_STATEMENT_TIMEOUT_MS` | `5000` | Câu SQL chạy quá thời gian này bị huỷ |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Thời gian tối đa để tắt an toàn sau SIGTERM |
| `ADMIN_TOKEN` | (trống) | Mã vào API quản trị. Là secret. Trống = tắt API quản trị (404). Đặt thì ≥ 16 ký tự |
| `SESSION_TTL_DAYS` | `30` | Phiên đăng nhập của khách hết hạn sau bao nhiêu ngày |
| `COOKIE_SECURE` | `false` | `true` = cookie đăng nhập chỉ gửi qua HTTPS. Bật khi đã có HTTPS (Ingress + TLS) |

Thiếu `DATABASE_URL` hoặc giá trị sai kiểu: server dừng ngay và in lỗi JSON
(`"msg":"cấu hình không hợp lệ"`). Trên K8s pod sẽ CrashLoopBackOff, xem `kubectl logs` là biết.

## API

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/categories` | Danh mục dạng cây 3 cấp |
| GET | `/api/brands` | Thương hiệu |
| GET | `/api/products` | Danh sách sản phẩm (xem tham số bên dưới) |
| GET | `/api/products/flash-sale` | Sản phẩm flash sale, giảm nhiều nhất trước |
| GET | `/api/products/:id` | Chi tiết sản phẩm |
| POST | `/api/orders` | Đặt hàng |
| GET | `/api/orders/:id?phone=` | Tra cứu đơn (phải đúng SĐT) |
| POST | `/api/auth/register` | Đăng ký `{fullName, phone, password}`, đăng nhập luôn. SĐT đã có: 409 |
| POST | `/api/auth/login` | Đăng nhập `{phone, password}`. Sai: 401 |
| POST | `/api/auth/logout` | Đăng xuất (xoá phiên trong DB) |
| GET | `/api/auth/me` | Ai đang đăng nhập; chưa đăng nhập trả `{"user": null}` |
| GET | `/api/me/orders?page=` | Đơn hàng của tài khoản đang đăng nhập. Chưa đăng nhập: 401 |
| GET | `/healthz` | Liveness: tiến trình còn sống |
| GET | `/readyz` | Readiness: kết nối được DB, chưa trong quá trình tắt |
| GET | `/metrics` | Metrics Prometheus |

Tham số `GET /api/products`: `category` (slug, gồm cả danh mục con), `brand` (id),
`q` (tìm theo tên sản phẩm hoặc thương hiệu, gõ không dấu được), `minPrice`, `maxPrice`,
`sort` (`newest` | `price_asc` | `price_desc` | `best_selling`), `page`, `limit` (tối đa 50).

Ví dụ đặt hàng:

```json
POST /api/orders
{
  "customerName": "Nguyễn Thị Lan",
  "phone": "0901234567",
  "address": "12 Hàng Bài, Hà Nội",
  "items": [{ "productId": 1, "quantity": 2 }, { "productId": 3, "quantity": 1 }]
}
```

| Kết quả | Mã |
|---|---|
| Thành công, trả đơn kèm tổng tiền tính từ DB | 201 |
| Dữ liệu sai (kèm lỗi từng trường) / sản phẩm không tồn tại | 400 |
| Không đủ hàng (kèm tên, số yêu cầu, số còn) | 409 |

## API quản trị

Mọi đường dẫn `/api/admin/*` cần header `Authorization: Bearer <ADMIN_TOKEN>`.
Thiếu hoặc sai mã: 401. `ADMIN_TOKEN` trống: 404 (API quản trị tắt hẳn).

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/admin/me` | Kiểm tra mã (trang admin gọi khi đăng nhập) |
| GET | `/api/admin/summary?lowStock=10` | Số đơn theo trạng thái, doanh thu đơn hoàn thành, sản phẩm sắp hết |
| GET | `/api/admin/orders?status=&phone=&from=&to=&page=` | Danh sách đơn, lọc theo trạng thái / SĐT / khoảng ngày đặt (`YYYY-MM-DD`, giờ Việt Nam, lấy cả 2 đầu) |
| GET | `/api/admin/orders/:id` | Chi tiết đơn (kèm SĐT, địa chỉ, các dòng hàng) |
| PATCH | `/api/admin/orders/:id/status` | Đổi trạng thái, body `{"status":"confirmed"}` |
| GET | `/api/admin/products?q=&category=&brand=&stock=&flash=&page=` | Danh sách sản phẩm kèm tồn kho. `category` = slug (gồm danh mục con), `brand` = id, `stock` = `out` (0) / `low` (1–10) / `in` (> 10), `flash` = `true` / `false` |
| POST | `/api/admin/products` | Thêm sản phẩm: `categoryId`, `brandId`, `name`, `price`, `stock`, tuỳ chọn `oldPrice`, `emoji`, `imageUrl`, `isFlashSale`. Trùng tên trong cùng thương hiệu: 409 |
| PATCH | `/api/admin/products/:id` | Sửa `price`, `oldPrice` (null = bỏ), `stock` (kèm `expectedStock`), `isFlashSale` |

Vòng đời đơn: `pending → confirmed → shipping → completed`; từ 3 trạng thái đầu có thể
`cancelled`. Không nhảy cóc, không quay lui (409). Huỷ đơn hoàn lại tồn kho và giảm số
đã bán trong cùng một transaction; 2 admin huỷ cùng lúc thì chỉ hoàn kho một lần.

Sửa tồn kho phải gửi `expectedStock` (tồn kho admin thấy trên màn hình). Nếu khách vừa
mua làm tồn kho thay đổi, server trả 409 thay vì ghi đè.

Ví dụ:

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" http://localhost:3000/api/admin/summary
```

## Ghi chú vận hành

- **Tài khoản khách hàng**: mật khẩu băm bằng scrypt (có sẵn trong Node), không lưu mật khẩu thô.
  Phiên đăng nhập là cookie httpOnly `glowie_session`; DB (bảng `sessions`) chỉ lưu bản băm SHA-256.
  Phiên nằm trong DB nên backend vẫn stateless: rolling update hay đổi pod không làm khách bị đăng xuất.
  Đặt hàng khi đã đăng nhập thì đơn có `user_id`; khách vãng lai vẫn đặt được (`user_id` NULL).
  Mỗi lần đăng nhập tốn khoảng 16 MB RAM và vài chục ms CPU để băm mật khẩu, nên đăng nhập dồn dập
  làm tăng CPU pod backend.
- **Chưa có giới hạn số lần đăng nhập sai** (chống dò mật khẩu). Khi có Ingress, nên đặt rate limit
  cho `/api/auth/login` và `/api/auth/register` ở đó.
- **Log tài khoản** chỉ ghi `userId`, không ghi SĐT, tên, mật khẩu.
- **Mã quản trị không lưu phiên ở server**: mỗi request tự mang mã, nên backend vẫn stateless,
  pod nào nhận request cũng kiểm tra được. Đổi mã = đổi `ADMIN_TOKEN` rồi restart pod;
  trang admin đang mở sẽ tự về màn hình đăng nhập (401).
- **Log thao tác quản trị** chỉ ghi mã đơn / mã sản phẩm và trạng thái, không ghi SĐT, địa chỉ.

- **Liveness không kiểm tra DB**: DB chết thì restart pod API cũng vô ích.
  Readiness mới kiểm tra DB: lỗi thì K8s ngừng gửi traffic vào pod, không restart.
- **SIGTERM**: `/readyz` chuyển 503, server ngừng nhận kết nối mới, chờ request đang chạy xong,
  đóng pool DB rồi thoát mã 0. Đặt `SHUTDOWN_TIMEOUT_MS` nhỏ hơn `terminationGracePeriodSeconds`.
- **Số kết nối DB**: tổng = `DB_POOL_MAX` × số replica (kể cả khi HPA scale lên) phải nhỏ hơn
  `max_connections` của Postgres (mặc định 100). Metrics `db_pool_connections{state="waiting"}`
  lớn hơn 0 kéo dài nghĩa là pool thiếu kết nối.
- **Log**: JSON ra stdout, mỗi request một dòng; không ghi query string, body, SĐT, địa chỉ.
- **Metrics** dùng mẫu route (`/api/products/:id`) làm nhãn, không dùng id thật, để Prometheus không phình to.
- **Migration và seed** không tự chạy khi server khởi động: trên K8s chạy bằng Job riêng
  (`npm run migrate`, `npm run seed:prod`) trước khi deploy API. Migration đầu tiên tạo extension
  nên cần user Postgres có quyền owner DB.
- Bản build (`dist/`) cần `node_modules` gồm dependencies (không cần devDependencies),
  thư mục `migrations/` và `package.json` để chạy migration.

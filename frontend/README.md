# GLOWIE – Frontend

React 19 + TypeScript + Vite, chuyển từ bản web tĩnh (`index.html`, `css/style.css`, `js/`
ở thư mục gốc). Giao diện giữ nguyên: `src/styles/base.css` là bản sao của `css/style.css`,
`src/styles/pages.css` chỉ thêm phần cho các trang mới.

## Chạy khi phát triển

Cần backend chạy ở cổng 3000 trước (xem `backend/README.md`).

```bash
npm install
npm run dev          # http://localhost:5173
```

Vite chuyển mọi request `/api/...` sang backend (proxy). Đổi địa chỉ backend bằng
biến `API_PROXY_TARGET` (mặc định `http://localhost:3000`):

```bash
API_PROXY_TARGET=http://localhost:4000 npm run dev
```

## Build

```bash
npm run build        # kiểm tra kiểu (tsc) rồi tạo thư mục dist/
npm run preview      # xem thử bản build ở máy
```

`dist/` chỉ gồm file tĩnh (HTML, JS, CSS), khoảng 330 KB, gzip khoảng 100 KB.

## Lưu ý khi triển khai

- **Gọi API bằng đường dẫn tương đối `/api`.** Bản build không chứa địa chỉ backend,
  nên cùng một bản build chạy được ở mọi môi trường (dev, staging, prod) mà không phải
  build lại. Phía trước cần một thứ chuyển `/api` sang backend: nginx
  `location /api { proxy_pass ... }` hoặc Ingress có 2 path (`/api` sang service backend,
  `/` sang service frontend).
- **Web một trang (SPA):** các đường dẫn `/products`, `/checkout`, `/orders/lookup` không
  có file thật. Web server phải trả về `index.html` cho mọi đường dẫn không phải file
  (nginx: `try_files $uri /index.html;`). Nếu thiếu, khách tải lại trang `/checkout` sẽ gặp 404.
- **Cache:** file trong `dist/assets/` có mã hash trong tên (`index-Cn2i9nIa.js`), nên
  cache lâu được (`Cache-Control: public, max-age=31536000, immutable`). Riêng `index.html`
  nên để `no-cache`, để khách nhận bản mới ngay sau khi deploy.
- Frontend không có biến môi trường lúc chạy và không chứa secret.
- Giỏ hàng lưu trong `localStorage` của trình duyệt (khoá `glowie_cart_v2`), không lưu ở
  server. Backend vì vậy vẫn stateless.

## Các trang

| Đường dẫn        | Nội dung |
|------------------|----------|
| `/`              | Trang chủ như bản gốc; dữ liệu flash sale, thương hiệu, bán chạy, hàng mới, gợi ý lấy từ API |
| `/products`      | Danh sách sản phẩm: lọc danh mục, thương hiệu, khoảng giá, tìm kiếm, sắp xếp, phân trang. Bộ lọc nằm trên URL, ví dụ `/products?category=son-moi&sort=price_asc` |
| `/checkout`      | Form giao hàng và giỏ hàng. Hết hàng (409) thì báo sản phẩm thiếu và có nút giảm số lượng về mức còn hàng |
| `/orders/lookup` | Tra cứu đơn bằng mã đơn và số điện thoại |
| `/admin`         | Quản trị: nhập `ADMIN_TOKEN` để vào. Tổng quan (đơn theo trạng thái, doanh thu, sắp hết hàng), `/admin/orders` (lọc, xem chi tiết, chuyển trạng thái, huỷ đơn hoàn kho), `/admin/products` (sửa giá, giá gốc, tồn kho, flash sale). Code tải riêng, khách mua hàng không tải phần này |

## Cấu trúc

```
src/
  main.tsx              khai báo các trang (router)
  api.ts                kiểu dữ liệu và hàm gọi API
  store.tsx             giỏ hàng, toast, ngăn kéo, xem nhanh (dùng chung toàn app)
  useApi.ts             hook gọi API: trạng thái đang tải / lỗi / thử lại
  format.ts             định dạng tiền, ngày, nhãn trạng thái
  content.ts            nội dung tĩnh: slide, tin tức, từ khoá
  components/           Header, Layout, ProductCard, Overlays (giỏ, menu, xem nhanh)
  pages/                Home, Products, Checkout, OrderLookup
  admin/                trang quản trị /admin: AdminApp (đăng nhập + khung), Dashboard, Orders, Products
  styles/               base.css (bản gốc), pages.css (phần thêm), admin.css (trang quản trị)
```

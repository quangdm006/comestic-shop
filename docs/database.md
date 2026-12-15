# Database GLOWIE – giải thích cho người làm DevOps

## Tổng quan

```
categories ─┐
            ├─< products >─< order_items >─ orders
brands ─────┘
```

`─<` nghĩa là "một – nhiều": một thương hiệu có nhiều sản phẩm, một đơn có nhiều dòng hàng.

| Bảng | Lưu gì | Số dòng sau seed |
|---|---|---|
| `categories` | Danh mục 3 cấp: gốc → nhóm → mục con | 82 |
| `brands` | Thương hiệu | 6 |
| `products` | Sản phẩm, giá, tồn kho | 20 |
| `orders` | Đơn hàng | 0 |
| `order_items` | Từng dòng hàng trong đơn | 0 |
| `pgmigrations` | Do node-pg-migrate tạo, ghi lại migration nào đã chạy | 5 |

## Từng bảng, kèm ví dụ dữ liệu

### categories – danh mục nhiều cấp

| id | name | slug | parent_id |
|---|---|---|---|
| 19 | Trang Điểm | trang-diem | NULL |
| 20 | Trang điểm mặt | trang-diem-trang-diem-mat | 19 |
| 21 | Kem Lót | trang-diem-trang-diem-mat-kem-lot | 20 |

- `parent_id` trỏ về chính bảng này. `NULL` là danh mục gốc.
- `slug` là tên dạng đường dẫn URL, không trùng. Cấp con ghép slug của cha để tránh
  trùng (nhóm "Son môi" nằm trong danh mục "Son Môi"). Bỏ dấu mà vẫn trùng ("Trang điểm mặt"
  và "Trang điểm mắt") thì seed thêm hậu tố: `trang-diem-trang-diem-mat-2`.
- Sản phẩm hiện gắn vào danh mục **gốc** (giống giao diện gốc).

### brands – thương hiệu

| id | name | note |
|---|---|---|
| 2 | VELVET KISS | Mua 2 tặng 1 |
| 1 | ROSÉ LAB | Giảm 40% |

Thông tin thương hiệu chỉ lưu **một lần**. Đổi khuyến mãi thì sửa đúng 1 dòng.

### products – sản phẩm

| id | brand_id | category_id | name | price | old_price | stock | is_flash_sale |
|---|---|---|---|---|---|---|---|
| 1 | 2 | 11 | Son kem lì Velvet Kiss #05 | 189000 | 299000 | 20 | true |

- `brand_id`, `category_id` là **khoá ngoại**: DB từ chối nếu trỏ tới thương hiệu/danh mục không tồn tại.
- Tiền là **số nguyên VND**, không dùng số thực (số thực tính tiền bị sai lệch kiểu 0.1 + 0.2 ≠ 0.3).
- `image_url` (thêm ở migration `1765800000005_product-images.sql`): đường dẫn ảnh, ví dụ `/images/products/son-kem-li.jpg`. DB chỉ lưu đường dẫn, file ảnh nằm ở frontend (`frontend/public/images/products/`). Sau này có thể chuyển ảnh sang CDN hoặc object storage, chỉ cần đổi giá trị thành `https://...`, không phải sửa code. Để `NULL` thì web hiện emoji.

### orders và order_items – đơn hàng

**orders**

| id | customer_name | phone | total | status |
|---|---|---|---|---|
| 501 | Lan | 0901234567 | 477000 | pending |

**order_items**

| order_id | product_id | quantity | unit_price |
|---|---|---|---|
| 501 | 1 | 2 | 189000 |
| 501 | 3 | 1 | 99000 |

- Một đơn có nhiều sản phẩm, một sản phẩm nằm trong nhiều đơn: quan hệ **nhiều – nhiều**,
  nên cần bảng trung gian `order_items`.
- `unit_price` là giá **lúc mua**. Tháng sau son tăng giá thì đơn cũ vẫn đúng.

## Ràng buộc: DB tự chặn dữ liệu sai

Đã thử trên DB thật, tất cả đều bị từ chối:

| Thử làm | Ràng buộc chặn |
|---|---|
| Đặt `stock = -1` | `stock >= 0` |
| Giá gốc thấp hơn giá bán | `old_price >= price` |
| Trạng thái gõ sai `shiping` | `status IN (...)` |
| SĐT `12345` | `phone ~ '^0[0-9]{9}$'` |
| Sản phẩm thuộc danh mục 999 không tồn tại | khoá ngoại |
| Xoá thương hiệu còn sản phẩm | `ON DELETE RESTRICT` |
| Ảnh `javascript:...` hoặc `http://...` | `image_url ~ '^(/|https://)'` |

Ý nghĩa vận hành: dù code ứng dụng có lỗi, dữ liệu trong DB vẫn đúng.

## Index: "mục lục" giúp tìm nhanh

| Index | Phục vụ |
|---|---|
| `products(category_id)`, `products(brand_id)` | Lọc theo danh mục, thương hiệu |
| `products(id) WHERE is_flash_sale` | Lấy sản phẩm flash sale. Index "một phần", chỉ chứa dòng flash sale nên rất nhỏ |
| GIN trigram trên tên đã bỏ dấu | Tìm kiếm `ILIKE '%chong nang%'`, gõ không dấu vẫn ra "chống nắng" |
| `categories(parent_id)` | Dựng cây menu |
| `orders(phone)` | Tra cứu đơn theo SĐT |
| `order_items(order_id, product_id)` UNIQUE | Lấy các dòng của 1 đơn; chặn 1 sản phẩm xuất hiện 2 dòng trong cùng đơn |
| `order_items(product_id)` | Tìm đơn chứa 1 sản phẩm |

Khoá ngoại trong PostgreSQL **không tự tạo index**, nên phải tạo tay.
Đổi lại, index làm việc ghi chậm hơn một chút và tốn ổ đĩa: chỉ đặt ở cột hay dùng để lọc.

Kiểm tra index có được dùng không:

```sql
EXPLAIN SELECT id FROM products WHERE immutable_unaccent(lower(name)) LIKE '%chong nang%';
-- Bitmap Index Scan on idx_products_name_search   ← đang dùng index
```

## Transaction đặt hàng (sẽ làm ở phần backend)

Ba việc phải **cùng thành công hoặc cùng huỷ**:

```sql
BEGIN;
SELECT id, price, stock FROM products WHERE id IN (1, 3) FOR UPDATE; -- khoá 2 dòng này
-- kiểm tra stock đủ không; thiếu thì ROLLBACK
INSERT INTO orders (...) RETURNING id;
INSERT INTO order_items (...);
UPDATE products SET stock = stock - 2, sold = sold + 2 WHERE id = 1;
COMMIT;
```

`FOR UPDATE` khoá các dòng sản phẩm: hai người cùng mua món cuối cùng thì người thứ hai
phải chờ người thứ nhất xong, rồi mới thấy tồn kho đã về 0. Không có khoá thì cả hai
đều mua được và tồn kho bị âm (dù ràng buộc `stock >= 0` sẽ chặn ở bước cuối).

## Migration: thay đổi cấu trúc DB có kiểm soát

- Mỗi file trong `backend/migrations/` là một thay đổi, chạy theo thứ tự tên file.
- Mỗi file có 2 phần: `-- Up Migration` (áp dụng) và `-- Down Migration` (gỡ ra).
- Bảng `pgmigrations` ghi lại file nào đã chạy, nên `npm run migrate` chạy lại chỉ áp dụng file mới.
- **Không sửa file migration đã chạy.** Muốn đổi thì tạo file mới (`npm run migrate:create -- ten-thay-doi`).

| Lệnh | Việc làm |
|---|---|
| `npm run migrate` | Áp dụng các migration chưa chạy |
| `npm run migrate:down` | Gỡ migration gần nhất |
| `npm run seed` | Nạp dữ liệu mẫu. Chạy lại không tạo trùng |

Trên K8s, `migrate` và `seed` sẽ chạy bằng **Job** trước khi deploy phiên bản API mới.

## Lưu ý khi vận hành

- Migration đầu tạo extension `pg_trgm` và `unaccent`: cần user có quyền owner DB hoặc superuser.
  Nếu app dùng user quyền thấp, chạy migration bằng user riêng có quyền cao hơn.
- Seed dùng một transaction: lỗi giữa chừng thì không để lại dữ liệu dở dang.
- Tên bảng/cột không đổi sau khi đã có dữ liệu thật mà không có migration chuyển đổi.

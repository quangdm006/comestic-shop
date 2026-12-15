-- Up Migration

-- Ảnh sản phẩm. Chỉ lưu ĐƯỜNG DẪN tới ảnh, không lưu file ảnh trong DB:
-- ảnh lưu trong DB làm bảng phình to, backup/restore chậm, và mỗi lần hiện ảnh
-- đều phải đi qua backend. Đường dẫn có thể là file tĩnh của frontend
-- ("/images/products/son-kem-li.jpg") hoặc một CDN/object storage ("https://...").
--
-- Cho phép NULL: sản phẩm chưa có ảnh thì giao diện hiện emoji như cũ.
-- Thêm cột cho phép NULL, không có DEFAULT: PostgreSQL chỉ sửa định nghĩa bảng,
-- không ghi lại từng dòng, nên chạy tức thì và không khoá bảng lâu (an toàn khi
-- đang có khách đặt hàng).
ALTER TABLE products ADD COLUMN image_url TEXT;

-- Chỉ nhận đường dẫn tương đối của site (bắt đầu bằng "/") hoặc https, tối đa 500 ký tự.
-- Chặn nhập nhầm "http://" (trình duyệt cảnh báo nội dung không an toàn trên trang https)
-- hoặc "javascript:..." (có thể bị lợi dụng chèn mã).
ALTER TABLE products ADD CONSTRAINT products_image_url_check
  CHECK (image_url IS NULL OR (length(image_url) <= 500 AND image_url ~ '^(/|https://)'));

-- Down Migration

ALTER TABLE products DROP CONSTRAINT products_image_url_check;
ALTER TABLE products DROP COLUMN image_url;

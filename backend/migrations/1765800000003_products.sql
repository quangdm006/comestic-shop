-- Up Migration

CREATE TABLE products (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- Khoá ngoại: sản phẩm phải thuộc 1 danh mục và 1 thương hiệu CÓ THẬT.
  -- RESTRICT: không cho xoá danh mục/thương hiệu khi còn sản phẩm dùng nó.
  category_id   INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  brand_id      INTEGER NOT NULL REFERENCES brands(id)     ON DELETE RESTRICT,
  name          TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  emoji         TEXT,
  -- Tiền là số nguyên VND: số thực (float) tính tiền bị sai lệch kiểu 0.1 + 0.2.
  price         INTEGER NOT NULL CHECK (price >= 0),
  -- Giá gốc (giá gạch ngang). Có thể trống; nếu có thì không được thấp hơn giá bán.
  old_price     INTEGER CHECK (old_price IS NULL OR old_price >= price),
  -- Tồn kho không bao giờ âm: dù code có lỗi, DB vẫn chặn bán quá số lượng.
  stock         INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  -- NUMERIC(2,1): đúng 1 chữ số thập phân, ví dụ 4.8.
  rating        NUMERIC(2,1) NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  sold          INTEGER NOT NULL DEFAULT 0 CHECK (sold >= 0),
  is_flash_sale BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Một thương hiệu không có 2 sản phẩm trùng tên. Seed dựa vào đây để chạy lại không trùng.
  UNIQUE (brand_id, name)
);

-- Lọc sản phẩm theo danh mục / thương hiệu (trang danh sách, tab "Bán chạy").
CREATE INDEX idx_products_category_id ON products (category_id);
CREATE INDEX idx_products_brand_id    ON products (brand_id);

-- Index "một phần": chỉ chứa các dòng đang flash sale (số ít), nên nhỏ và nhanh
-- hơn index toàn bảng cho câu hỏi "lấy các sản phẩm flash sale".
CREATE INDEX idx_products_flash_sale ON products (id) WHERE is_flash_sale;

-- Tìm kiếm theo tên, không phân biệt hoa thường và có dấu hay không.
-- GIN + gin_trgm_ops giúp ILIKE '%chong nang%' dùng được index.
CREATE INDEX idx_products_name_search
  ON products USING GIN (immutable_unaccent(lower(name)) gin_trgm_ops);

-- Down Migration

DROP TABLE products;

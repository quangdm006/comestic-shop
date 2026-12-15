-- Up Migration

CREATE TABLE categories (
  -- Khoá chính, DB tự tăng 1, 2, 3...
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       TEXT NOT NULL CHECK (length(trim(name)) > 0),  -- không cho tên rỗng
  -- slug: tên dạng URL ("cham-soc-da"). UNIQUE để mỗi đường dẫn trỏ đúng 1 danh mục,
  -- và để lệnh seed chạy lại nhận ra danh mục đã có (không tạo trùng).
  slug       TEXT NOT NULL UNIQUE,
  -- Danh mục cha. NULL = danh mục gốc (cấp 1).
  -- ON DELETE RESTRICT: không cho xoá danh mục cha khi vẫn còn danh mục con.
  parent_id  INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
  -- Thứ tự hiển thị trên menu.
  sort_order INTEGER NOT NULL DEFAULT 0,
  CHECK (parent_id IS NULL OR parent_id <> id)                -- không tự làm cha của chính mình
);

-- Tìm danh mục con theo cha (dựng cây menu). Khoá ngoại KHÔNG tự tạo index.
CREATE INDEX idx_categories_parent_id ON categories (parent_id);

-- Down Migration

DROP TABLE categories;

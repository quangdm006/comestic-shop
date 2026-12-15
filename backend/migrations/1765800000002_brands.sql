-- Up Migration

CREATE TABLE brands (
  id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- UNIQUE: không có 2 thương hiệu trùng tên; seed chạy lại cũng không tạo trùng.
  name  TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
  note  TEXT,          -- dòng khuyến mãi, ví dụ "Mua 2 tặng 1"
  emoji TEXT,          -- hình minh hoạ trên giao diện
  bg    TEXT           -- màu nền banner (CSS gradient)
);

-- Down Migration

DROP TABLE brands;

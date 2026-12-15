-- Up Migration

-- pg_trgm: cho phép tìm kiếm "gần đúng" theo một phần chữ (ví dụ gõ "chong nang"
-- trong tên "Kem chống nắng") mà vẫn dùng được index, thay vì đọc toàn bộ bảng.
-- Lưu ý vận hành: tạo extension cần quyền cao (owner DB hoặc superuser).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- unaccent: bỏ dấu tiếng Việt ("Chống Nắng" -> "Chong Nang") để khách gõ
-- không dấu vẫn tìm ra sản phẩm có dấu.
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Hàm bọc unaccent thành IMMUTABLE: PostgreSQL chỉ cho tạo index trên hàm
-- IMMUTABLE (cùng đầu vào luôn ra cùng kết quả). Hàm unaccent gốc không được
-- đánh dấu như vậy nên phải bọc lại.
CREATE OR REPLACE FUNCTION immutable_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;

-- Down Migration

DROP FUNCTION IF EXISTS immutable_unaccent(text);
DROP EXTENSION IF EXISTS unaccent;
DROP EXTENSION IF EXISTS pg_trgm;

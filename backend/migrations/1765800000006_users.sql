-- Up Migration

-- Tài khoản khách hàng. Đăng nhập bằng số điện thoại + mật khẩu
-- (shop đã dùng SĐT để giao hàng và tra cứu đơn, nên khách không phải nhớ thêm email).
CREATE TABLE users (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- UNIQUE: mỗi SĐT chỉ đăng ký được 1 tài khoản. Ràng buộc này tự tạo index,
  -- nên tìm tài khoản theo SĐT lúc đăng nhập nhanh mà không cần index riêng.
  -- Cùng quy tắc SĐT với bảng orders: 10 chữ số, bắt đầu bằng 0.
  phone         TEXT NOT NULL UNIQUE CHECK (phone ~ '^0[0-9]{9}$'),
  full_name     TEXT NOT NULL CHECK (length(trim(full_name)) > 0),
  -- KHÔNG lưu mật khẩu, chỉ lưu kết quả băm bằng scrypt kèm muối ngẫu nhiên
  -- (dạng "scrypt$<tham số>$<muối>$<kết quả>"). Lộ bảng này cũng không đọc ngược ra
  -- được mật khẩu, và 2 người cùng mật khẩu vẫn có chuỗi băm khác nhau.
  password_hash TEXT NOT NULL CHECK (password_hash LIKE 'scrypt$%'),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Phiên đăng nhập. Trình duyệt giữ một chuỗi ngẫu nhiên trong cookie; DB chỉ lưu
-- bản băm SHA-256 của chuỗi đó. Lộ bảng này cũng không dùng để đăng nhập được.
-- Lưu phiên trong DB (không lưu trong bộ nhớ pod) nên backend vẫn stateless:
-- pod nào nhận request cũng kiểm tra được, chạy bao nhiêu replica cũng được.
-- Đăng xuất = xoá dòng, có hiệu lực ngay trên mọi pod.
CREATE TABLE sessions (
  -- Băm SHA-256 dạng hex (64 ký tự) của chuỗi trong cookie. Là khoá chính nên
  -- mỗi request tra phiên bằng index, rất nhanh.
  token_hash  TEXT PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  -- CASCADE: xoá tài khoản thì mọi phiên của tài khoản đó cũng mất theo.
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Phiên hết hạn thì bị từ chối dù cookie còn.
  expires_at  TIMESTAMPTZ NOT NULL CHECK (expires_at > created_at)
);

-- Đăng xuất khỏi mọi thiết bị (xoá mọi phiên của 1 người), và giúp xoá tài khoản nhanh
-- (CASCADE phải tìm các phiên theo user_id).
CREATE INDEX idx_sessions_user_id ON sessions (user_id);
-- Dọn phiên hết hạn: DELETE ... WHERE expires_at < now() không phải đọc cả bảng.
CREATE INDEX idx_sessions_expires_at ON sessions (expires_at);

-- Gắn đơn hàng với tài khoản. Cho phép NULL: khách vãng lai vẫn đặt hàng như cũ,
-- và 2 đơn đã có trên production giữ nguyên (user_id = NULL).
-- Thêm cột NULL không DEFAULT: Postgres chỉ sửa định nghĩa bảng, không ghi lại từng dòng,
-- chạy tức thì.
-- SET NULL: xoá tài khoản thì đơn hàng vẫn còn (cần cho doanh thu, đối soát),
-- chỉ mất liên kết với tài khoản.
ALTER TABLE orders ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- Trang "Đơn hàng của tôi": lấy các đơn của 1 tài khoản. Bảng orders còn nhỏ nên tạo index
-- thường (khoá ghi vài mili giây). Khi bảng đã lớn nên dùng CREATE INDEX CONCURRENTLY
-- trong một migration riêng không chạy trong transaction.
CREATE INDEX idx_orders_user_id ON orders (user_id);

-- Down Migration

DROP INDEX idx_orders_user_id;
ALTER TABLE orders DROP COLUMN user_id;
DROP TABLE sessions;
DROP TABLE users;

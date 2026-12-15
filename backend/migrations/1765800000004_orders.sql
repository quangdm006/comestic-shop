-- Up Migration

CREATE TABLE orders (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_name TEXT NOT NULL CHECK (length(trim(customer_name)) > 0),
  -- Số điện thoại Việt Nam: 10 chữ số, bắt đầu bằng 0.
  phone         TEXT NOT NULL CHECK (phone ~ '^0[0-9]{9}$'),
  address       TEXT NOT NULL CHECK (length(trim(address)) > 0),
  -- BIGINT cho tổng tiền: đơn lớn vẫn không bị tràn số.
  total         BIGINT NOT NULL CHECK (total >= 0),
  -- Chỉ nhận các trạng thái đã định nghĩa, gõ sai ("shiping") là DB từ chối.
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'confirmed', 'shipping', 'completed', 'cancelled')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tra cứu đơn theo số điện thoại.
CREATE INDEX idx_orders_phone ON orders (phone);

CREATE TABLE order_items (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- CASCADE: xoá đơn hàng thì các dòng của đơn đó cũng bị xoá theo.
  order_id    INTEGER NOT NULL REFERENCES orders(id)   ON DELETE CASCADE,
  -- RESTRICT: không cho xoá sản phẩm đã từng có người mua (giữ lịch sử đơn).
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity    INTEGER NOT NULL CHECK (quantity > 0),
  -- Giá TẠI THỜI ĐIỂM MUA. Giá sản phẩm đổi về sau thì đơn cũ vẫn đúng.
  unit_price  INTEGER NOT NULL CHECK (unit_price >= 0),
  -- Mỗi sản phẩm chỉ xuất hiện 1 dòng trong 1 đơn (mua 2 cái thì quantity = 2).
  -- Ràng buộc này tự tạo index bắt đầu bằng order_id, nên cũng là index
  -- để lấy các dòng của 1 đơn; không cần tạo thêm index riêng cho order_id.
  UNIQUE (order_id, product_id)
);

-- Tìm các đơn có chứa 1 sản phẩm, và giúp kiểm tra RESTRICT khi xoá sản phẩm nhanh hơn.
CREATE INDEX idx_order_items_product_id ON order_items (product_id);

-- Down Migration

DROP TABLE order_items;
DROP TABLE orders;

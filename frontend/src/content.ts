// Nội dung trình bày tĩnh (banner, từ khoá, tin tức) lấy từ giao diện gốc.
// Không nằm trong database vì không phải dữ liệu bán hàng.

export const SLIDES = [
  { tag: 'Siêu sale cuối năm', title: 'FLASH SALE 12.12 – Giảm đến 50%', text: 'Hàng ngàn sản phẩm chính hãng giá sốc, chỉ áp dụng khi mua online.', emoji: '🛍️', bg: 'linear-gradient(120deg,#e8336d,#ff7b54)' },
  { tag: 'Deal hot tháng 12', title: 'Mua 1 tặng 1 son môi Velvet Kiss', text: 'Số lượng có hạn – nhanh tay kẻo lỡ!', emoji: '💋', bg: 'linear-gradient(120deg,#8e2de2,#4a00e0)' },
  { tag: 'Skincare mùa đông', title: 'Cấp ẩm chuyên sâu cùng Aqua Bloom', text: 'Giảm 30% toàn bộ dòng Hyaluronic, tặng kèm mặt nạ.', emoji: '💧', bg: 'linear-gradient(120deg,#0093e9,#80d0c7)' },
  { tag: 'Miễn phí vận chuyển', title: 'Freeship cho đơn từ 299K', text: 'Giao nhanh 2h tại Hà Nội & TP.HCM.', emoji: '🚚', bg: 'linear-gradient(120deg,#232526,#6b4f7a)' },
];

// Lối tắt danh mục. `to` là đường dẫn trang danh sách sản phẩm.
export const QUICK_LINKS = [
  { emoji: '📌', label: 'Hàng mới về', to: '/products?sort=newest' },
  { emoji: '💄', label: 'Son môi', to: '/products?category=son-moi' },
  { emoji: '🎨', label: 'Make up', to: '/products?category=trang-diem' },
  { emoji: '🧴', label: 'Skincare', to: '/products?category=cham-soc-da' },
  { emoji: '🛁', label: 'Bodycare', to: '/products?category=cham-soc-co-the' },
  { emoji: '🌸', label: 'Nước hoa', to: '/products?category=nuoc-hoa' },
  { emoji: '💇‍♀️', label: 'Chăm sóc tóc', to: '/products?category=cham-soc-toc' },
  { emoji: '📰', label: 'Blog', to: '/#news' },
];

export const NAV_LINKS = [
  { label: 'Hàng mới về', to: '/products?sort=newest' },
  { label: 'Hot combo 🔥', to: '/products?category=hot-combo' },
  { label: 'Khuyến mại', to: '/#deal' },
  { label: 'Flash Sale ⚡', to: '/#flash', highlight: true },
  { label: 'Thương hiệu', to: '/#brands' },
  { label: 'Blog', to: '/#news' },
  { label: 'Tra cứu đơn hàng', to: '/orders/lookup' },
];

// Tab "Bán chạy": slug danh mục ('' = tất cả).
export const BEST_TABS = [
  { label: 'Tất cả', slug: '' },
  { label: 'Son Môi', slug: 'son-moi' },
  { label: 'Trang Điểm', slug: 'trang-diem' },
  { label: 'Chăm Sóc Da', slug: 'cham-soc-da' },
  { label: 'Nước Hoa', slug: 'nuoc-hoa' },
];

export const KEYWORDS = ['kem chống nắng', 'son kem lì', 'tẩy trang', 'serum b5', 'cushion', 'mascara', 'nước hoa nữ', 'mặt nạ', 'sữa rửa mặt', 'body mist'];

type News = { title: string; date: string; emoji: string; desc?: string };
export const NEWS_TABS = [
  { key: 'su-kien', label: 'Sự kiện' },
  { key: 'khuyen-mai', label: 'Khuyến mại' },
  { key: 'tips', label: 'Tips làm đẹp' },
] as const;
export const NEWS: Record<(typeof NEWS_TABS)[number]['key'], News[]> = {
  'su-kien': [
    { title: 'Meet & Greet cùng chuyên gia trang điểm tại GLOWIE Hà Nội', date: '12/12/2026', emoji: '🎤', desc: 'Sự kiện workshop trang điểm miễn phí với nhiều phần quà giá trị dành cho khách hàng.' },
    { title: 'Khai trương cửa hàng GLOWIE thứ 21 tại Đà Nẵng', date: '05/12/2026', emoji: '🎉' },
    { title: 'GLOWIE Beauty Week: tuần lễ làm đẹp với ưu đãi đến 60%', date: '28/11/2026', emoji: '🗓️' },
    { title: 'Ra mắt bộ sưu tập son Velvet Kiss mùa lễ hội', date: '20/11/2026', emoji: '💄' },
  ],
  'khuyen-mai': [
    { title: 'Flash Sale 12.12 – săn deal chính hãng chỉ từ 9K', date: '10/12/2026', emoji: '⚡', desc: 'Khung giờ vàng mỗi ngày, số lượng giới hạn cho từng sản phẩm.' },
    { title: 'Đặc quyền mua online: tặng quà mỗi đơn từ 499K', date: '01/12/2026', emoji: '🎁' },
    { title: 'Freeship toàn quốc tháng 12', date: '01/12/2026', emoji: '🚚' },
    { title: 'Ưu đãi thành viên: x2 điểm thưởng cuối tuần', date: '25/11/2026', emoji: '⭐' },
  ],
  tips: [
    { title: 'Chu trình skincare mùa đông cho da khô và nhạy cảm', date: '11/12/2026', emoji: '❄️', desc: 'Những bước cơ bản giúp làn da luôn căng mọng trong thời tiết hanh khô.' },
    { title: 'Cách chọn màu son hợp với tông da', date: '03/12/2026', emoji: '💋' },
    { title: '5 lỗi thường gặp khi dùng kem chống nắng', date: '26/11/2026', emoji: '☀️' },
    { title: 'Layering serum đúng cách cho người mới bắt đầu', date: '18/11/2026', emoji: '🧪' },
  ],
};
export const NEWS_BG = ['#fde8ef', '#eef4ff', '#f0fbf4', '#fff6e5'];

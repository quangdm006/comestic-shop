// Dữ liệu demo (minh họa). Thay bằng API thật khi có backend.
const CATEGORIES = [
  { name: 'Hot combo 🔥', groups: [{ title: 'Combo', items: ['Combo dưỡng da', 'Combo trang điểm', 'Combo chăm sóc tóc'] }] },
  { name: 'Hàng mới về', groups: [{ title: 'Mới nhất', items: ['Son mới', 'Skincare mới', 'Nước hoa mới'] }] },
  { name: 'Son Môi', groups: [{ title: 'Son môi', items: ['Son Thỏi', 'Son Kem', 'Son Dưỡng', 'Son Bóng', 'Mặt Nạ Ngủ Môi', 'Tẩy Tế Bào Chết Môi'] }] },
  { name: 'Trang Điểm', groups: [
    { title: 'Trang điểm mặt', items: ['Kem Lót', 'Kem Nền - BB Cream', 'Phấn Phủ', 'Phấn Má', 'Phấn Nước - Cushion', 'Xịt Khóa Nền'] },
    { title: 'Trang điểm mắt', items: ['Mascara', 'Kẻ Mắt', 'Phấn Mắt', 'Kẻ Mày'] }] },
  { name: 'Chăm Sóc Da', groups: [
    { title: 'Làm sạch', items: ['Tẩy Trang', 'Sữa Rửa Mặt', 'Tẩy Tế Bào Chết'] },
    { title: 'Dưỡng da', items: ['Toner', 'Serum', 'Kem Dưỡng', 'Mặt Nạ'] },
    { title: 'Đặc trị', items: ['Trị Mụn', 'Trị Thâm', 'Kem Chống Nắng'] }] },
  { name: 'Minisize 🔖', groups: [{ title: 'Minisize', items: ['Skincare mini', 'Nước hoa mini', 'Son mini'] }] },
  { name: 'Dụng Cụ', groups: [{ title: 'Dụng cụ', items: ['Cọ trang điểm', 'Mút - Bông phấn', 'Kẹp mi'] }] },
  { name: 'Nước Hoa', groups: [{ title: 'Nước hoa', items: ['Nước Hoa Nam', 'Nước Hoa Nữ', 'Body Mist'] }] },
  { name: 'Chăm Sóc Cơ Thể', groups: [{ title: 'Cơ thể', items: ['Sữa Tắm', 'Dưỡng Thể', 'Tẩy Da Chết Body', 'Khử Mùi'] }] },
  { name: 'Chăm Sóc Tóc', groups: [{ title: 'Tóc', items: ['Dầu Gội', 'Dầu Xả', 'Ủ Tóc', 'Xịt Dưỡng Tóc'] }] },
  { name: 'Thực Phẩm Chức Năng', groups: [{ title: 'TPCN', items: ['Collagen', 'Vitamin', 'Viên uống trắng da'] }] },
  { name: 'Gift set', groups: [{ title: 'Quà tặng', items: ['Hộp quà', 'Thiệp', 'Set quà tặng'] }] },
];

const BRANDS = [
  { name: 'ROSÉ LAB', note: 'Giảm 40%', emoji: '🌹', bg: 'linear-gradient(135deg,#ffd1dc,#ff9a9e)' },
  { name: 'VELVET KISS', note: 'Mua 2 tặng 1', emoji: '💋', bg: 'linear-gradient(135deg,#fbc2eb,#a18cd1)' },
  { name: 'DERMA PURE', note: 'Tặng minisize', emoji: '🧪', bg: 'linear-gradient(135deg,#d4fc79,#96e6a1)' },
  { name: 'AQUA BLOOM', note: 'Giảm 25%', emoji: '💧', bg: 'linear-gradient(135deg,#a1c4fd,#c2e9fb)' },
  { name: 'SUNNY DAY', note: 'Deal 99K', emoji: '☀️', bg: 'linear-gradient(135deg,#fddb92,#f6d365)' },
  { name: 'MISS PETAL', note: 'Quà tặng', emoji: '🌸', bg: 'linear-gradient(135deg,#ffecd2,#fcb69f)' },
];

const BG = ['#fde8ef', '#eef4ff', '#f0fbf4', '#fff6e5', '#f4eefe', '#e9f8fb'];

// [brand, name, emoji, price, oldPrice, category, rating, sold]
const RAW = [
  ['VELVET KISS', 'Son kem lì Velvet Kiss Matte Lip Tint #05 Rose Brick 4g', '💄', 189000, 299000, 'Son Môi', 4.8, 2310],
  ['VELVET KISS', 'Son thỏi Velvet Kiss Satin Lipstick #12 Coral 3.5g', '💄', 225000, 320000, 'Son Môi', 4.7, 1520],
  ['ROSÉ LAB', 'Son dưỡng có màu Rosé Lab Lip Balm Tinted 3g', '🌹', 99000, 150000, 'Son Môi', 4.6, 980],
  ['MISS PETAL', 'Son bóng Miss Petal Glossy Jelly #02 Peach 5ml', '✨', 145000, 210000, 'Son Môi', 4.5, 640],
  ['ROSÉ LAB', 'Mặt nạ ngủ môi Rosé Lab Berry Lip Sleeping Mask 20g', '🫐', 159000, 230000, 'Son Môi', 4.9, 3120],
  ['AQUA BLOOM', 'Phấn nước Aqua Bloom Glow Cushion SPF50+ #21 15g', '🪞', 399000, 560000, 'Trang Điểm', 4.8, 1890],
  ['MISS PETAL', 'Mascara Miss Petal Long & Curl Waterproof 8g', '👁️', 179000, 250000, 'Trang Điểm', 4.6, 2050],
  ['SUNNY DAY', 'Kem lót kiềm dầu Sunny Day Pore Primer 30ml', '🧴', 210000, 280000, 'Trang Điểm', 4.4, 720],
  ['VELVET KISS', 'Bảng phấn mắt Velvet Kiss 10 ô Sunset Palette', '🎨', 329000, 450000, 'Trang Điểm', 4.7, 860],
  ['MISS PETAL', 'Phấn má hồng Miss Petal Blush #03 Peach Fuzz 5g', '🍑', 135000, 190000, 'Trang Điểm', 4.5, 530],
  ['DERMA PURE', 'Nước tẩy trang Derma Pure Micellar Water Sensitive 400ml', '💧', 239000, 350000, 'Chăm Sóc Da', 4.9, 5420],
  ['DERMA PURE', 'Kem chống nắng Derma Pure UV Fluid SPF50+ PA++++ 50ml', '☀️', 389000, 495000, 'Chăm Sóc Da', 4.8, 4210],
  ['AQUA BLOOM', 'Serum cấp ẩm Aqua Bloom Hyaluronic B5 30ml', '🧪', 279000, 420000, 'Chăm Sóc Da', 4.7, 3010],
  ['ROSÉ LAB', 'Sữa rửa mặt Rosé Lab Gentle Foam Cleanser 150ml', '🫧', 149000, 199000, 'Chăm Sóc Da', 4.6, 2760],
  ['SUNNY DAY', 'Toner hoa cúc Sunny Day Calendula Toner 250ml', '🌼', 219000, 310000, 'Chăm Sóc Da', 4.7, 1440],
  ['AQUA BLOOM', 'Mặt nạ giấy Aqua Bloom Hydra Sheet Mask (Hộp 10)', '🎭', 189000, 300000, 'Chăm Sóc Da', 4.5, 3880],
  ['MISS PETAL', 'Nước hoa nữ Miss Petal Blossom EDP 50ml', '🌸', 690000, 990000, 'Nước Hoa', 4.8, 410],
  ['SUNNY DAY', 'Body mist Sunny Day Citrus Splash 236ml', '🍊', 199000, 280000, 'Nước Hoa', 4.4, 690],
  ['ROSÉ LAB', 'Sữa tắm Rosé Lab Rose Petal Shower Gel 500ml', '🛁', 165000, 230000, 'Chăm Sóc Cơ Thể', 4.6, 1210],
  ['DERMA PURE', 'Dầu gội Derma Pure Anti-Hairfall Shampoo 300ml', '💆‍♀️', 245000, 330000, 'Chăm Sóc Tóc', 4.5, 870],
];

const PRODUCTS = RAW.map(([brand, name, emoji, price, old, cat, rating, sold], i) => ({
  id: i + 1, brand, name, emoji, price, old, cat, rating, sold,
  bg: BG[i % BG.length],
  isNew: i % 4 === 1,
  fast: i % 3 === 0, // Giao 2h
}));

const SLIDES = [
  { tag: 'Siêu sale cuối năm', title: 'FLASH SALE 12.12 – Giảm đến 50%', text: 'Hàng ngàn sản phẩm chính hãng giá sốc, chỉ áp dụng khi mua online.', emoji: '🛍️', bg: 'linear-gradient(120deg,#e8336d,#ff7b54)' },
  { tag: 'Deal hot tháng 12', title: 'Mua 1 tặng 1 son môi Velvet Kiss', text: 'Số lượng có hạn – nhanh tay kẻo lỡ!', emoji: '💋', bg: 'linear-gradient(120deg,#8e2de2,#4a00e0)' },
  { tag: 'Skincare mùa đông', title: 'Cấp ẩm chuyên sâu cùng Aqua Bloom', text: 'Giảm 30% toàn bộ dòng Hyaluronic, tặng kèm mặt nạ.', emoji: '💧', bg: 'linear-gradient(120deg,#0093e9,#80d0c7)' },
  { tag: 'Miễn phí vận chuyển', title: 'Freeship cho đơn từ 299K', text: 'Giao nhanh 2h tại Hà Nội & TP.HCM.', emoji: '🚚', bg: 'linear-gradient(120deg,#232526,#6b4f7a)' },
];

const KEYWORDS = ['kem chống nắng', 'son kem lì', 'tẩy trang', 'serum b5', 'cushion', 'mascara', 'nước hoa nữ', 'mặt nạ', 'sữa rửa mặt', 'body mist'];

const NEWS = {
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
  'tips': [
    { title: 'Chu trình skincare mùa đông cho da khô và nhạy cảm', date: '11/12/2026', emoji: '❄️', desc: 'Những bước cơ bản giúp làn da luôn căng mọng trong thời tiết hanh khô.' },
    { title: 'Cách chọn màu son hợp với tông da', date: '03/12/2026', emoji: '💋' },
    { title: '5 lỗi thường gặp khi dùng kem chống nắng', date: '26/11/2026', emoji: '☀️' },
    { title: 'Layering serum đúng cách cho người mới bắt đầu', date: '18/11/2026', emoji: '🧪' },
  ],
};

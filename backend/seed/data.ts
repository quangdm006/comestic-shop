// Dữ liệu khởi tạo, chép từ giao diện gốc js/data.js.
// [brand, name, emoji, price, oldPrice, category, rating, sold]
export const CATEGORIES = [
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

export const BRANDS = [
  { name: 'ROSÉ LAB', note: 'Giảm 40%', emoji: '🌹', bg: 'linear-gradient(135deg,#ffd1dc,#ff9a9e)' },
  { name: 'VELVET KISS', note: 'Mua 2 tặng 1', emoji: '💋', bg: 'linear-gradient(135deg,#fbc2eb,#a18cd1)' },
  { name: 'DERMA PURE', note: 'Tặng minisize', emoji: '🧪', bg: 'linear-gradient(135deg,#d4fc79,#96e6a1)' },
  { name: 'AQUA BLOOM', note: 'Giảm 25%', emoji: '💧', bg: 'linear-gradient(135deg,#a1c4fd,#c2e9fb)' },
  { name: 'SUNNY DAY', note: 'Deal 99K', emoji: '☀️', bg: 'linear-gradient(135deg,#fddb92,#f6d365)' },
  { name: 'MISS PETAL', note: 'Quà tặng', emoji: '🌸', bg: 'linear-gradient(135deg,#ffecd2,#fcb69f)' },
];

// Cột cuối của mỗi sản phẩm: tên file ảnh (không có đuôi .jpg) trong
// frontend/public/images/products/. Nguồn ảnh ghi trong CREDITS.md cùng thư mục đó.
export const PRODUCTS: [string, string, string, number, number, string, number, number, string][] = [
  ['VELVET KISS', 'Son kem lì Velvet Kiss Matte Lip Tint #05 Rose Brick 4g', '💄', 189000, 299000, 'Son Môi', 4.8, 2310, 'son-kem-li'],
  ['VELVET KISS', 'Son thỏi Velvet Kiss Satin Lipstick #12 Coral 3.5g', '💄', 225000, 320000, 'Son Môi', 4.7, 1520, 'son-thoi'],
  ['ROSÉ LAB', 'Son dưỡng có màu Rosé Lab Lip Balm Tinted 3g', '🌹', 99000, 150000, 'Son Môi', 4.6, 980, 'son-duong'],
  ['MISS PETAL', 'Son bóng Miss Petal Glossy Jelly #02 Peach 5ml', '✨', 145000, 210000, 'Son Môi', 4.5, 640, 'son-bong'],
  ['ROSÉ LAB', 'Mặt nạ ngủ môi Rosé Lab Berry Lip Sleeping Mask 20g', '🫐', 159000, 230000, 'Son Môi', 4.9, 3120, 'mat-na-ngu-moi'],
  ['AQUA BLOOM', 'Phấn nước Aqua Bloom Glow Cushion SPF50+ #21 15g', '🪞', 399000, 560000, 'Trang Điểm', 4.8, 1890, 'phan-nuoc-cushion'],
  ['MISS PETAL', 'Mascara Miss Petal Long & Curl Waterproof 8g', '👁️', 179000, 250000, 'Trang Điểm', 4.6, 2050, 'mascara'],
  ['SUNNY DAY', 'Kem lót kiềm dầu Sunny Day Pore Primer 30ml', '🧴', 210000, 280000, 'Trang Điểm', 4.4, 720, 'kem-lot'],
  ['VELVET KISS', 'Bảng phấn mắt Velvet Kiss 10 ô Sunset Palette', '🎨', 329000, 450000, 'Trang Điểm', 4.7, 860, 'bang-phan-mat'],
  ['MISS PETAL', 'Phấn má hồng Miss Petal Blush #03 Peach Fuzz 5g', '🍑', 135000, 190000, 'Trang Điểm', 4.5, 530, 'phan-ma-hong'],
  ['DERMA PURE', 'Nước tẩy trang Derma Pure Micellar Water Sensitive 400ml', '💧', 239000, 350000, 'Chăm Sóc Da', 4.9, 5420, 'nuoc-tay-trang'],
  ['DERMA PURE', 'Kem chống nắng Derma Pure UV Fluid SPF50+ PA++++ 50ml', '☀️', 389000, 495000, 'Chăm Sóc Da', 4.8, 4210, 'kem-chong-nang'],
  ['AQUA BLOOM', 'Serum cấp ẩm Aqua Bloom Hyaluronic B5 30ml', '🧪', 279000, 420000, 'Chăm Sóc Da', 4.7, 3010, 'serum-cap-am'],
  ['ROSÉ LAB', 'Sữa rửa mặt Rosé Lab Gentle Foam Cleanser 150ml', '🫧', 149000, 199000, 'Chăm Sóc Da', 4.6, 2760, 'sua-rua-mat'],
  ['SUNNY DAY', 'Toner hoa cúc Sunny Day Calendula Toner 250ml', '🌼', 219000, 310000, 'Chăm Sóc Da', 4.7, 1440, 'toner'],
  ['AQUA BLOOM', 'Mặt nạ giấy Aqua Bloom Hydra Sheet Mask (Hộp 10)', '🎭', 189000, 300000, 'Chăm Sóc Da', 4.5, 3880, 'mat-na-giay'],
  ['MISS PETAL', 'Nước hoa nữ Miss Petal Blossom EDP 50ml', '🌸', 690000, 990000, 'Nước Hoa', 4.8, 410, 'nuoc-hoa-nu'],
  ['SUNNY DAY', 'Body mist Sunny Day Citrus Splash 236ml', '🍊', 199000, 280000, 'Nước Hoa', 4.4, 690, 'body-mist'],
  ['ROSÉ LAB', 'Sữa tắm Rosé Lab Rose Petal Shower Gel 500ml', '🛁', 165000, 230000, 'Chăm Sóc Cơ Thể', 4.6, 1210, 'sua-tam'],
  ['DERMA PURE', 'Dầu gội Derma Pure Anti-Hairfall Shampoo 300ml', '💆‍♀️', 245000, 330000, 'Chăm Sóc Tóc', 4.5, 870, 'dau-goi'],
];

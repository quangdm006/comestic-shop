// Nội dung trình bày tĩnh (banner, từ khoá, tin tức) lấy từ giao diện gốc.
// Không nằm trong database vì không phải dữ liệu bán hàng.

export const SLIDES = [
  { tag: 'Siêu sale cuối năm', title: 'FLASH SALE 12.12 – Giảm đến 50%', text: 'Hàng ngàn sản phẩm chính hãng giá sốc, chỉ áp dụng khi mua online.', emoji: '🛍️', image: '/images/products/bang-phan-mat.jpg', bg: 'linear-gradient(120deg,#e8336d,#ff7b54)' },
  { tag: 'Deal hot tháng 12', title: 'Mua 1 tặng 1 son môi Velvet Kiss', text: 'Số lượng có hạn – nhanh tay kẻo lỡ!', emoji: '💋', image: '/images/products/son-kem-li.jpg', bg: 'linear-gradient(120deg,#8e2de2,#4a00e0)' },
  { tag: 'Skincare mùa đông', title: 'Cấp ẩm chuyên sâu cùng Aqua Bloom', text: 'Giảm 30% toàn bộ dòng Hyaluronic, tặng kèm mặt nạ.', emoji: '💧', image: '/images/products/serum-cap-am.jpg', bg: 'linear-gradient(120deg,#0093e9,#80d0c7)' },
  { tag: 'Miễn phí vận chuyển', title: 'Freeship cho đơn từ 299K', text: 'Giao nhanh 2h tại Hà Nội & TP.HCM.', emoji: '🚚', image: '/images/products/body-mist.jpg', bg: 'linear-gradient(120deg,#232526,#6b4f7a)' },
];

// Lối tắt danh mục. `to` là đường dẫn trang danh sách sản phẩm.
export const QUICK_LINKS = [
  { emoji: '📌', image: '/images/products/toner.jpg', label: 'Hàng mới về', to: '/products?sort=newest' },
  { emoji: '💄', image: '/images/products/son-thoi.jpg', label: 'Son môi', to: '/products?category=son-moi' },
  { emoji: '🎨', image: '/images/products/bang-phan-mat.jpg', label: 'Make up', to: '/products?category=trang-diem' },
  { emoji: '🧴', image: '/images/products/serum-cap-am.jpg', label: 'Skincare', to: '/products?category=cham-soc-da' },
  { emoji: '🛁', image: '/images/products/sua-tam.jpg', label: 'Bodycare', to: '/products?category=cham-soc-co-the' },
  { emoji: '🌸', image: '/images/products/nuoc-hoa-nu.jpg', label: 'Nước hoa', to: '/products?category=nuoc-hoa' },
  { emoji: '💇‍♀️', image: '/images/products/dau-goi.jpg', label: 'Chăm sóc tóc', to: '/products?category=cham-soc-toc' },
  { emoji: '📰', image: '/images/products/mat-na-giay.jpg', label: 'Blog', to: '/#news' },
];

export const NAV_LINKS = [
  { label: 'Hàng mới về', to: '/products?sort=newest' },
  { label: 'Hot combo', to: '/products?category=hot-combo', icon: 'flame' },
  { label: 'Khuyến mại', to: '/#deal' },
  { label: 'Flash Sale', to: '/#flash', highlight: true, icon: 'zap' },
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

// Tin tức. "Tin mỹ phẩm" và "Tips làm đẹp" là nội dung THẬT: tóm tắt bằng lời của mình,
// có ghi nguồn và link tới bài gốc (mở tab mới). Khi thêm tin, chỉ đưa tin đã đọc bài gốc
// để kiểm chứng. "Khuyến mại" là chương trình của chính cửa hàng (link nội bộ).
export type NewsIcon = 'event' | 'sparkles' | 'sun' | 'droplet' | 'zap' | 'truck' | 'gift';
export type News = {
  title: string;
  desc: string;
  icon: NewsIcon;
  image: string;   // ảnh minh hoạ (file tĩnh trong public/images)
  date?: string;
  source?: string; // tên nguồn, hiện dưới tiêu đề
  url?: string;    // link bài gốc (bên ngoài)
  to?: string;     // link trong shop
};
export const NEWS_TABS = [
  { key: 'tin-tuc', label: 'Tin làm đẹp' },
  { key: 'tips', label: 'Tips làm đẹp' },
  { key: 'khuyen-mai', label: 'Khuyến mại' },
] as const;
export const NEWS: Record<(typeof NEWS_TABS)[number]['key'], News[]> = {
  'tin-tuc': [
    {
      title: 'Hơn 3.000 thương hiệu từ 24 quốc gia dự triển lãm làm đẹp tại TP.HCM',
      desc: 'Vietbeauty & Cosmobeauté Vietnam và Beautycare Plus 2026 diễn ra 23–25/7 tại TP.HCM, hơn 600 đơn vị trưng bày. Theo Statista, thị trường làm đẹp và chăm sóc cá nhân Việt Nam tiến gần mốc 3 tỷ USD trong năm 2026.',
      date: '24/07/2026', source: 'VnBusiness', icon: 'event',
      image: '/images/news/trien-lam.jpg', url: 'https://vnbusiness.vn/hon-3000-thuong-hieu-tu-24-quoc-gia-du-trien-lam-lam-dep-tai-tphcm.html',
    },
    {
      title: 'Peel da khi hanh khô: chọn loại nhẹ, giãn tần suất',
      desc: 'Bác sĩ Bệnh viện Tâm Anh khuyên ưu tiên AHA nồng độ thấp, enzyme hoặc PHA, 2–4 tuần mới peel một lần; da quá khô, nhạy cảm nên tránh.',
      date: '08/12/2025', source: 'VnExpress', icon: 'sparkles',
      image: '/images/news/peel-da.jpg', url: 'https://vnexpress.net/luu-y-peel-da-khi-hanh-kho-4991086.html',
    },
    {
      title: 'Kiểm soát viêm da cơ địa mùa đông',
      desc: 'Dưỡng ẩm ít nhất 2 lần/ngày, tốt nhất trong 3 phút sau khi tắm; tắm nước ấm dưới 10 phút, dùng sữa tắm dịu nhẹ; không tự dùng lại đơn thuốc cũ.',
      date: '02/02/2026', source: 'Tuổi Trẻ', icon: 'droplet',
      image: '/images/news/viem-da.jpg', url: 'https://tuoitre.vn/chuyen-gia-chi-cach-kiem-soat-viem-da-co-dia-mua-dong-2026020209201928.htm',
    },
  ],
  tips: [
    {
      title: 'Da khô mùa hanh: 7 cách bác sĩ da liễu khuyên làm tại nhà',
      desc: 'Tắm 5–10 phút bằng nước ấm, dùng sữa rửa nhẹ, thoa kem dưỡng ngay khi da còn ẩm, dùng máy tạo độ ẩm, đeo găng tay khi rửa bát hay ra ngoài trời lạnh.',
      source: 'Viện Da liễu Hoa Kỳ (AAD)', icon: 'droplet',
      image: '/images/news/da-kho.jpg', url: 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/dermatologists-tips-relieve-dry-skin',
    },
    {
      title: '5 lỗi thường gặp khi dùng kem chống nắng',
      desc: 'Chọn sai loại (cần phổ rộng, SPF 30+), thoa quá ít, chỉ thoa khi trời nắng, dùng chai đã hết hạn, và chỉ trông vào kem chống nắng mà không che chắn.',
      source: 'Viện Da liễu Hoa Kỳ (AAD)', icon: 'sun',
      image: '/images/products/kem-chong-nang.jpg', url: 'https://www.aad.org/public/everyday-care/sun-protection/shade-clothing-sunscreen/common-sunscreen-mistakes',
    },
    {
      title: 'Thoa bao nhiêu kem chống nắng là đủ?',
      desc: 'Mặt cần khoảng 1 thìa cà phê (dài bằng ngón trỏ và ngón giữa). Thoa trước khi ra ngoài 15 phút, thoa lại mỗi 2 giờ hoặc sau khi bơi, ra mồ hôi.',
      source: 'Viện Da liễu Hoa Kỳ (AAD)', icon: 'sun',
      image: '/images/news/thoa-chong-nang.jpg', url: 'https://www.aad.org/public/everyday-care/sun-protection/shade-clothing-sunscreen/how-to-apply-sunscreen',
    },
  ],
  'khuyen-mai': [
    {
      title: 'Flash Sale mỗi ngày – giảm đến 37%',
      desc: '10 sản phẩm giảm sâu nhất của shop, kết thúc lúc 23:59 hằng ngày. Số lượng có hạn theo tồn kho.',
      image: '/images/products/son-kem-li.jpg', icon: 'zap', to: '/#flash',
    },
    { title: 'Miễn phí giao hàng cho đơn từ 299.000đ', desc: 'Áp dụng toàn quốc.', image: '/images/news/freeship.jpg', icon: 'truck', to: '/products' },
    { title: 'Son Velvet Kiss: mua 2 tặng 1', desc: 'Áp dụng cho các dòng son Velvet Kiss.', image: '/images/news/qua-tang.jpg', icon: 'gift', to: '/products?brand=2' },
  ],
};
export const NEWS_BG = ['#fde8ef', '#eef4ff', '#f0fbf4', '#fff6e5'];

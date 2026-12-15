import { ArrowUp, Clock, Mail, MapPin, MessageCircle, Phone, Truck, Zap } from 'lucide-react';
import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { Outlet, useLocation } from 'react-router';
import { api } from '../api.ts';
import { useStore } from '../store.tsx';
import { useApi } from '../useApi.ts';
import { Header } from './Header.tsx';
import { Overlays } from './Overlays.tsx';

// Khung chung của mọi trang: thanh trên, header, nội dung trang, footer, các lớp nổi.
export function Layout() {
  // Danh mục dùng cho menu, tải một lần. Lỗi thì menu trống, trang vẫn dùng được.
  const { data: categories } = useApi(() => api.categories(), []);
  useScrollOnNavigate();

  return (
    <>
      <div className="topbar">
        <div className="container topbar__inner">
          <span><Truck size={15} /> Miễn phí giao hàng cho đơn từ 299K</span>
          <span className="topbar__mid"><Zap size={15} /> Giao nhanh 2h nội thành</span>
          <span>Hotline: <a href="tel:19001234">1900 1234</a></span>
        </div>
      </div>
      <Header categories={categories ?? []} />
      <main><Outlet /></main>
      <Footer />
      <FloatContact />
      <Overlays categories={categories ?? []} />
    </>
  );
}

// Chuyển trang thì cuộn lên đầu; đường dẫn có #flash, #brands... thì cuộn tới mục đó
// (chờ một chút để nội dung trang kịp hiển thị).
function useScrollOnNavigate() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    if (!hash) { window.scrollTo({ top: 0 }); return; }
    const t = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 100);
    return () => window.clearTimeout(t);
  }, [pathname, search, hash]);
}

function FloatContact() {
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 500);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="float-contact">
      <a href="tel:19001234" className="fc fc-phone" title="Hotline"><Phone size={20} /></a>
      <a href="#" className="fc fc-msg" title="Messenger" onClick={e => e.preventDefault()}><MessageCircle size={21} /></a>
      <a href="#" className="fc fc-zalo" title="Zalo" onClick={e => e.preventDefault()}>Z</a>
      <button className={`fc fc-top ${showTop ? 'show' : ''}`} title="Lên đầu trang" onClick={() => window.scrollTo({ top: 0 })}><ArrowUp size={20} /></button>
    </div>
  );
}

function Footer() {
  const { toast } = useStore();
  const subscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.currentTarget.reset();
    toast('Cảm ơn bạn đã đăng ký nhận bản tin!');
  };
  const noop = (e: MouseEvent) => e.preventDefault();
  return (
    <footer className="footer">
      <div className="newsletter">
        <div className="container newsletter__inner">
          <div>
            <h3>Đăng ký nhận bản tin</h3>
            <p>Đừng bỏ lỡ hàng ngàn sản phẩm và chương trình siêu hấp dẫn</p>
          </div>
          <form className="newsletter__form" onSubmit={subscribe}>
            <input type="email" placeholder="Nhập email của bạn" required />
            <button type="submit">Đăng ký</button>
          </form>
        </div>
      </div>

      <div className="container footer__grid">
        <div>
          <a href="/" className="logo logo--light">GLOW<span>IE</span></a>
          <p>GLOWIE là hệ thống mỹ phẩm chính hãng, kết hợp mua sắm online và trải nghiệm tại cửa hàng, quy tụ hơn 300 thương hiệu trong và ngoài nước.</p>
          <p className="slogan">GLOWIE – Shine your own way!</p>
          <div className="socials" onClick={noop}>
            <a href="#" aria-label="Facebook">f</a><a href="#" aria-label="Instagram">◎</a>
            <a href="#" aria-label="YouTube">▶</a><a href="#" aria-label="TikTok">♪</a><a href="#" aria-label="Zalo">Z</a>
          </div>
        </div>
        <div>
          <h4>Chính sách</h4>
          <ul onClick={noop}>
            {['Chính sách và quy định chung', 'Hình thức thanh toán', 'Chính sách đổi trả và hoàn tiền',
              'Phí vận chuyển và giao hàng', 'Chính sách bảo mật thông tin', 'Hướng dẫn mua hàng']
              .map(t => <li key={t}><a href="#">{t}</a></li>)}
          </ul>
        </div>
        <div>
          <h4>Về GLOWIE</h4>
          <ul onClick={noop}>
            {['Giới thiệu', 'Tin tức sự kiện', 'Tips làm đẹp', 'Khách hàng thân thiết', 'Tuyển dụng', 'Liên hệ']
              .map(t => <li key={t}><a href="#">{t}</a></li>)}
          </ul>
        </div>
        <div>
          <h4>Liên hệ</h4>
          <ul className="contact">
            <li><MapPin size={16} /> Hệ thống 20+ cửa hàng</li>
            <li><Phone size={16} /> Hotline: <a href="tel:19001234">1900 1234</a></li>
            <li><Mail size={16} /> Email: hotro@glowie.vn</li>
            <li><Clock size={16} /> 8:00 – 22:00 tất cả các ngày</li>
          </ul>
          <div className="payments"><span>VISA</span><span>Master</span><span>MoMo</span><span>COD</span></div>
        </div>
      </div>
      <div className="footer__bottom">© 2026 GLOWIE. Website demo – dữ liệu sản phẩm chỉ mang tính minh họa.</div>
    </footer>
  );
}

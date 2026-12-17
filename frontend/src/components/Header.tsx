import { Flame, Menu, PackageSearch, Search as SearchIcon, ShoppingBag, UserRound, Zap } from 'lucide-react';
import { ProductImage } from './ProductImage.tsx';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, type CategoryNode, type Product } from '../api.ts';
import { NAV_LINKS } from '../content.ts';
import { money, thumbBg } from '../format.ts';
import { useStore } from '../store.tsx';
import { useAuth } from '../auth.tsx';

export function Header({ categories }: { categories: CategoryNode[] }) {
  const { cartCount, bump, openDrawer } = useStore();
  const { user } = useAuth();
  const location = useLocation();
  const badgeRef = useRef<HTMLElement>(null);

  // Hiệu ứng nảy số đếm giỏ hàng mỗi lần thêm sản phẩm.
  useEffect(() => {
    const b = badgeRef.current;
    if (!b || !bump) return;
    b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }, [bump]);

  return (
    <header className="header">
      <div className="container header__inner">
        <button className="icon-btn header__burger" aria-label="Menu" onClick={() => openDrawer('menu')}><Menu size={24} /></button>
        <Link to="/" className="logo">GLOW<span>IE</span></Link>
        <Search />
        <div className="header__actions">
          {/* Đã đăng nhập: tới "Đơn hàng của tôi". Chưa: tới trang đăng nhập, rồi quay lại trang đang xem. */}
          {user ? (
            <Link to="/account/orders" className="header__action">
              <span className="header__icon"><UserRound size={22} strokeWidth={1.8} /></span>
              <span className="header__text"><small>Xin chào</small><b>{user.fullName.split(' ').pop()}</b></span>
            </Link>
          ) : (
            <Link to="/login" state={{ from: location.pathname + location.search }} className="header__action">
              <span className="header__icon"><UserRound size={22} strokeWidth={1.8} /></span>
              <span className="header__text"><small>Đăng nhập / Đăng ký</small><b>Tài khoản</b></span>
            </Link>
          )}
          <Link to="/orders/lookup" className="header__action hide-sm">
            <span className="header__icon"><PackageSearch size={22} strokeWidth={1.8} /></span>
            <span className="header__text"><small>Tra cứu</small><b>Đơn hàng</b></span>
          </Link>
          <button className="header__action cart-btn" onClick={() => openDrawer('cart')}>
            <span className="header__icon"><ShoppingBag size={22} strokeWidth={1.8} /><em className="badge" ref={badgeRef}>{cartCount}</em></span>
            <span className="header__text"><small>Giỏ hàng</small><b>của bạn</b></span>
          </button>
        </div>
      </div>

      <nav className="nav">
        <div className="container nav__inner">
          <MegaMenu categories={categories} />
          <ul className="nav__links">
            {NAV_LINKS.map(l => (
              <li key={l.label}><Link to={l.to} className={l.highlight ? 'hl' : ''}>{l.label}{l.icon === 'flame' && <Flame size={15} />}{l.icon === 'zap' && <Zap size={15} />}</Link></li>
            ))}
          </ul>
        </div>
      </nav>
    </header>
  );
}

// Menu danh mục: cột trái là danh mục gốc, bên phải là các nhóm và mục con.
function MegaMenu({ categories }: { categories: CategoryNode[] }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const current = categories[active];
  return (
    <div className="nav__cat" onMouseLeave={() => setOpen(false)}>
      <button className="nav__cat-btn" onMouseEnter={() => setOpen(true)} onClick={() => setOpen(o => !o)}>
        <Menu size={18} /> Danh mục sản phẩm
      </button>
      {categories.length > 0 && (
        <div className={`mega ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
          <ul className="mega__list">
            {categories.map((c, i) => (
              <li key={c.id} className={i === active ? 'active' : ''} onMouseEnter={() => setActive(i)}>
                <Link to={`/products?category=${c.slug}`}>{c.name}</Link><span>›</span>
              </li>
            ))}
          </ul>
          <div className="mega__panel">
            {current?.children.map(g => (
              <div key={g.id}>
                <h5><Link to={`/products?category=${g.slug}`}>{g.name}</Link></h5>
                {g.children.map(item => (
                  <Link key={item.id} to={`/products?category=${item.slug}`}>{item.name}</Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Ô tìm kiếm có gợi ý. Chờ người dùng ngừng gõ 250ms rồi mới gọi API
// (debounce), để không bắn một request cho mỗi phím bấm.
function Search() {
  const [q, setQ] = useState('');
  const [show, setShow] = useState(false);
  const [results, setResults] = useState<Product[] | null>(null);
  const boxRef = useRef<HTMLFormElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { openQuickView } = useStore();

  useEffect(() => {
    const term = q.trim();
    if (!term) { setResults(null); return; }
    let active = true;
    const t = window.setTimeout(() => {
      api.products({ q: term, limit: 6, sort: 'best_selling' })
        .then(r => { if (active) setResults(r.items); })
        .catch(() => { if (active) setResults([]); });
    }, 250);
    return () => { active = false; window.clearTimeout(t); };
  }, [q]);

  // Đóng gợi ý khi bấm ra ngoài hoặc khi chuyển trang.
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setShow(false); };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  useEffect(() => setShow(false), [location]);

  // Từ khoá từ mục "Top tìm kiếm" ở trang chủ.
  useEffect(() => {
    const onPick = (e: Event) => { setQ((e as CustomEvent<string>).detail); setShow(true); window.scrollTo({ top: 0 }); };
    window.addEventListener('glowie:search', onPick);
    return () => window.removeEventListener('glowie:search', onPick);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term) navigate(`/products?q=${encodeURIComponent(term)}`);
  };

  return (
    <form className="search" ref={boxRef} onSubmit={submit}>
      <input
        type="text" value={q} autoComplete="off"
        placeholder="Tìm sản phẩm, thương hiệu bạn mong muốn..."
        onChange={e => { setQ(e.target.value); setShow(true); }}
        onFocus={() => setShow(true)}
      />
      <button type="submit" aria-label="Tìm kiếm"><SearchIcon size={18} strokeWidth={2.2} /></button>
      <div className={`search__suggest ${show && results ? 'show' : ''}`}>
        {results?.length ? results.map(p => (
          <div key={p.id} className="suggest-item" onClick={() => { setShow(false); openQuickView(p.id); }}>
            <div className="thumb" style={{ background: thumbBg(p.id) }}><ProductImage src={p.imageUrl} emoji={p.emoji} alt={p.name} /></div>
            <div><div>{p.name}</div><b>{money(p.price)}</b></div>
          </div>
        )) : <div className="suggest-empty">Không tìm thấy sản phẩm phù hợp</div>}
      </div>
    </form>
  );
}

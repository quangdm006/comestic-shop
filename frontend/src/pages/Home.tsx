import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { api } from '../api.ts';
import { BEST_TABS, KEYWORDS, NEWS, NEWS_BG, NEWS_TABS, QUICK_LINKS, SLIDES } from '../content.ts';
import { ErrorBox, ProductList } from '../components/ProductCard.tsx';
import { useApi } from '../useApi.ts';

export function Home() {
  return (
    <>
      <section className="container hero">
        <Slider />
        <div className="hero__side">
          <a href="#flash" className="side-banner sb1"><b>FLASH SALE</b><span>Giảm đến 50%</span></a>
          <a href="#deal" className="side-banner sb2"><b>ĐẶC QUYỀN ONLINE</b><span>Quà tặng mỗi đơn</span></a>
        </div>
      </section>

      <section className="container quick">
        {QUICK_LINKS.map(q => (
          <Link key={q.label} to={q.to} className="quick__item"><span>{q.emoji}</span>{q.label}</Link>
        ))}
      </section>

      <FlashSale />

      <section className="container promo-banners">
        <Link to="/products?q=rose%20lab" className="promo pb1"><small>Thương hiệu tuần này</small><b>ROSÉ LAB</b><span>Ưu đãi đến 40%</span></Link>
        <Link to="/products?q=velvet%20kiss" className="promo pb2"><small>Son mới ra mắt</small><b>VELVET KISS</b><span>Mua 2 tặng 1</span></Link>
        <Link to="/products?q=derma%20pure" className="promo pb3"><small>Dược mỹ phẩm</small><b>DERMA PURE</b><span>Tặng minisize</span></Link>
      </section>

      <Brands />

      <section className="container section" id="deal">
        <div className="section__head"><h2>Đặc quyền online</h2></div>
        <div className="perks">
          <div className="perk pk1"><b>Giao hỏa tốc 2H</b><span>Áp dụng nội thành Hà Nội &amp; TP.HCM</span></div>
          <div className="perk pk2"><b>Freeship toàn quốc</b><span>Cho đơn hàng từ 299.000đ</span></div>
        </div>
      </section>

      <BestSellers />
      <NewArrivals />
      <Suggestions />

      <section className="container section">
        <div className="section__head"><h2>Top tìm kiếm</h2></div>
        <div className="keywords">
          {KEYWORDS.map((k, i) => (
            // Bấm từ khoá: điền vào ô tìm kiếm trên header và hiện gợi ý.
            <a key={k} href="#" onClick={e => {
              e.preventDefault();
              window.dispatchEvent(new CustomEvent('glowie:search', { detail: k }));
            }}><em>#{i + 1}</em>{k}</a>
          ))}
        </div>
      </section>

      <News />

      <section className="container commits">
        <div><span>✅</span><b>100% chính hãng</b><small>Cam kết hoàn tiền 200% nếu phát hiện hàng giả</small></div>
        <div><span>🔄</span><b>Đổi trả 30 ngày</b><small>Thủ tục đơn giản, nhanh chóng</small></div>
        <div><span>🚚</span><b>Giao nhanh 2h</b><small>Nội thành Hà Nội &amp; TP.HCM</small></div>
        <div><span>🎁</span><b>Quà tặng hấp dẫn</b><small>Tích điểm thành viên mỗi đơn hàng</small></div>
      </section>
    </>
  );
}

function Slider() {
  const [cur, setCur] = useState(0);
  const [tick, setTick] = useState(0); // đổi giá trị để khởi động lại bộ đếm tự chuyển
  const x0 = useRef<number | null>(null);
  const go = (i: number) => { setCur((i + SLIDES.length) % SLIDES.length); setTick(t => t + 1); };

  useEffect(() => {
    const t = window.setInterval(() => setCur(c => (c + 1) % SLIDES.length), 4500);
    return () => window.clearInterval(t);
  }, [tick]);

  return (
    <div className="slider">
      <div
        className="slider__track" style={{ transform: `translateX(-${cur * 100}%)` }}
        onTouchStart={e => { x0.current = e.touches[0].clientX; }}
        onTouchEnd={e => {
          if (x0.current === null) return;
          const dx = e.changedTouches[0].clientX - x0.current;
          if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1));
          x0.current = null;
        }}
      >
        {SLIDES.map(s => (
          <div key={s.title} className="slide" style={{ background: s.bg }}>
            <small>{s.tag}</small><h3>{s.title}</h3><p>{s.text}</p>
            <a href="#flash" className="btn-primary">Mua ngay</a>
            <span className="slide__emoji">{s.emoji}</span>
          </div>
        ))}
      </div>
      <button className="slider__arrow prev" onClick={() => go(cur - 1)}>‹</button>
      <button className="slider__arrow next" onClick={() => go(cur + 1)}>›</button>
      <div className="slider__dots">
        {SLIDES.map((_, i) => (
          <button key={i} className={i === cur ? 'active' : ''} aria-label={`Slide ${i + 1}`} onClick={() => go(i)} />
        ))}
      </div>
    </div>
  );
}

// Hàng sản phẩm cuộn ngang, có nút trái/phải.
function Carousel({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => {
    const row = ref.current?.querySelector('.product-row');
    if (row) row.scrollBy({ left: row.clientWidth * 0.8 * dir });
  };
  return (
    <div className="carousel" ref={ref}>
      <button className="carousel__btn prev" onClick={() => scroll(-1)}>‹</button>
      {children}
      <button className="carousel__btn next" onClick={() => scroll(1)}>›</button>
    </div>
  );
}

function Countdown() {
  const end = useMemo(() => { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); }, []);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((end - now) / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <div className="countdown">
      <span>Kết thúc sau</span>
      <b>{pad(Math.floor(s / 3600))}</b>:<b>{pad(Math.floor((s % 3600) / 60))}</b>:<b>{pad(s % 60)}</b>
    </div>
  );
}

function FlashSale() {
  const { data, error, loading, retry } = useApi(() => api.flashSale(), []);
  return (
    <section className="container section flash" id="flash">
      <div className="flash__head">
        <h2>⚡ FLASH SALE</h2>
        <Countdown />
      </div>
      <Carousel><ProductList items={data} loading={loading} error={error} retry={retry} flash row /></Carousel>
    </section>
  );
}

function Brands() {
  const { data, error, retry } = useApi(() => api.brands(), []);
  return (
    <section className="container section" id="brands">
      <div className="section__head">
        <h2>Thương hiệu</h2>
        <Link to="/products" className="see-all">Xem tất cả ›</Link>
      </div>
      {error ? <ErrorBox message={error} retry={retry} /> : (
        <div className="brands">
          {data?.map(b => (
            <Link key={b.id} to={`/products?brand=${b.id}`} className="brand">
              <div className="brand__banner" style={{ background: b.bg ?? undefined }}>{b.emoji}</div>
              <div className="brand__logo">{b.name}<small>{b.note}</small></div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function BestSellers() {
  const [slug, setSlug] = useState('');
  const { data, error, loading, retry } = useApi(
    () => api.products({ category: slug || undefined, sort: 'best_selling', limit: 10 }), [slug]);
  return (
    <section className="container section">
      <div className="section__head">
        <h2>Bán chạy</h2>
        <div className="tabs">
          {BEST_TABS.map(t => (
            <button key={t.label} className={`tab ${t.slug === slug ? 'active' : ''}`} onClick={() => setSlug(t.slug)}>{t.label}</button>
          ))}
        </div>
      </div>
      <ProductList items={data?.items} loading={loading} error={error} retry={retry} />
    </section>
  );
}

function NewArrivals() {
  const { data, error, loading, retry } = useApi(() => api.products({ sort: 'newest', limit: 10 }), []);
  return (
    <section className="container section" id="new">
      <div className="section__head">
        <h2>Hàng mới về</h2>
        <Link to="/products?sort=newest" className="see-all">Xem tất cả ›</Link>
      </div>
      <Carousel><ProductList items={data?.items} loading={loading} error={error} retry={retry} row /></Carousel>
    </section>
  );
}

// "Gợi ý cho bạn": xáo trộn danh sách, bấm "Xem thêm" hiện thêm 5 sản phẩm.
function Suggestions() {
  const { data, error, loading, retry } = useApi(() => api.products({ limit: 50 }), []);
  const shuffled = useMemo(() => (data ? [...data.items].sort(() => Math.random() - 0.5) : null), [data]);
  const [shown, setShown] = useState(10);
  return (
    <section className="container section">
      <div className="section__head"><h2>Gợi ý cho bạn</h2></div>
      <ProductList items={shuffled?.slice(0, shown)} loading={loading} error={error} retry={retry} />
      {shuffled && shown < shuffled.length && (
        <div className="center"><button className="btn-outline" onClick={() => setShown(s => s + 5)}>Xem thêm sản phẩm</button></div>
      )}
    </section>
  );
}

function News() {
  const [tab, setTab] = useState<(typeof NEWS_TABS)[number]['key']>('su-kien');
  const [main, ...rest] = NEWS[tab];
  return (
    <section className="container section" id="news">
      <div className="section__head">
        <h2>Tin tức</h2>
        <div className="tabs">
          {NEWS_TABS.map(t => (
            <button key={t.key} className={`tab ${t.key === tab ? 'active' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
        </div>
      </div>
      <div className="news">
        <div className="news__main">
          <div className="news__img" style={{ background: NEWS_BG[0] }}>{main.emoji}</div>
          <h3>{main.title}</h3><small>{main.date}</small><p>{main.desc}</p>
        </div>
        <div className="news__side">
          {rest.map((n, i) => (
            <div key={n.title} className="news__item">
              <div className="news__img" style={{ background: NEWS_BG[i + 1] }}>{n.emoji}</div>
              <div><h4>{n.title}</h4><small>{n.date}</small></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const money = n => n.toLocaleString('vi-VN') + 'đ';
const pct = p => Math.round((1 - p.price / p.old) * 100);
const stars = r => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));
const soldText = n => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : n);
const byId = id => PRODUCTS.find(p => p.id === id);

/* ============ PRODUCT CARD ============ */
function cardHTML(p, { flash = false } = {}) {
  const left = flash ? Math.max(5, 100 - (p.sold % 90)) : 0;
  return `
  <div class="card" data-id="${p.id}">
    <div class="thumb" style="background:${p.bg}" data-quick="${p.id}">
      ${p.emoji}
      <span class="card__badge">-${pct(p)}%</span>
      ${p.fast ? '<span class="card__tag">Giao 2h</span>' : p.isNew ? '<span class="card__tag">Mới</span>' : ''}
      <span class="card__quick">Xem nhanh</span>
    </div>
    <div class="card__body">
      <div class="card__price"><b>${money(p.price)}</b><s>${money(p.old)}</s></div>
      <div class="card__brand">${p.brand}</div>
      <div class="card__name" title="${p.name}">${p.name}</div>
      ${flash
        ? `<div class="sold-bar"><i style="width:${100 - left}%"></i><span>${left <= 20 ? 'Sắp cháy hàng' : 'Đã bán ' + soldText(p.sold)}</span></div>`
        : `<div class="card__meta"><span class="stars">${stars(p.rating)}</span><span>Đã bán ${soldText(p.sold)}</span></div>`}
      <button class="add-btn" data-add="${p.id}">Thêm vào giỏ</button>
    </div>
  </div>`;
}
const render = (el, list, opt) => (el.innerHTML = list.map(p => cardHTML(p, opt)).join(''));

/* ============ MEGA MENU ============ */
function initMenu() {
  const mega = $('#mega');
  mega.innerHTML = `<ul class="mega__list">${CATEGORIES.map((c, i) =>
    `<li data-i="${i}" class="${i === 0 ? 'active' : ''}">${c.name}<span>›</span></li>`).join('')}</ul>
    <div class="mega__panel" id="megaPanel"></div>`;
  const panel = $('#megaPanel');
  const show = i => {
    panel.innerHTML = CATEGORIES[i].groups.map(g =>
      `<div><h5>${g.title}</h5>${g.items.map(x => `<a href="#">${x}</a>`).join('')}</div>`).join('');
    $$('.mega__list li').forEach(li => li.classList.toggle('active', +li.dataset.i === i));
  };
  $$('.mega__list li').forEach(li => li.addEventListener('mouseenter', () => show(+li.dataset.i)));
  show(0);

  // mobile
  $('#mobileMenuList').innerHTML = CATEGORIES.map(c => `<li><a href="#">${c.name}</a></li>`).join('') +
    $$('.nav__links a').map(a => `<li><a href="${a.getAttribute('href')}">${a.textContent}</a></li>`).join('');
  $('#burger').onclick = () => openDrawer('#mobileMenu');
  $$('#mobileMenu a').forEach(a => a.addEventListener('click', closeAll));
}

/* ============ SLIDER ============ */
function initSlider() {
  const track = $('#sliderTrack'), dots = $('#sliderDots');
  track.innerHTML = SLIDES.map(s => `
    <div class="slide" style="background:${s.bg}">
      <small>${s.tag}</small><h3>${s.title}</h3><p>${s.text}</p>
      <a href="#flash" class="btn-primary">Mua ngay</a>
      <span class="slide__emoji">${s.emoji}</span>
    </div>`).join('');
  dots.innerHTML = SLIDES.map((_, i) => `<button data-i="${i}" aria-label="Slide ${i + 1}"></button>`).join('');
  let cur = 0, timer;
  const go = i => {
    cur = (i + SLIDES.length) % SLIDES.length;
    track.style.transform = `translateX(-${cur * 100}%)`;
    $$('button', dots).forEach((d, k) => d.classList.toggle('active', k === cur));
  };
  const auto = () => { clearInterval(timer); timer = setInterval(() => go(cur + 1), 4500); };
  $('#prevSlide').onclick = () => { go(cur - 1); auto(); };
  $('#nextSlide').onclick = () => { go(cur + 1); auto(); };
  dots.onclick = e => { if (e.target.dataset.i) { go(+e.target.dataset.i); auto(); } };
  // swipe
  let x0 = null;
  track.addEventListener('touchstart', e => (x0 = e.touches[0].clientX), { passive: true });
  track.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) { go(cur + (dx < 0 ? 1 : -1)); auto(); }
    x0 = null;
  });
  go(0); auto();
}

/* ============ COUNTDOWN ============ */
function initCountdown() {
  const end = new Date(); end.setHours(23, 59, 59, 999);
  const pad = n => String(n).padStart(2, '0');
  const tick = () => {
    let s = Math.max(0, Math.floor((end - Date.now()) / 1000));
    $('#cdH').textContent = pad(Math.floor(s / 3600));
    $('#cdM').textContent = pad(Math.floor((s % 3600) / 60));
    $('#cdS').textContent = pad(s % 60);
  };
  tick(); setInterval(tick, 1000);
}

/* ============ SECTIONS ============ */
function initSections() {
  // Flash sale: top discount
  render($('#flashList'), [...PRODUCTS].sort((a, b) => pct(b) - pct(a)).slice(0, 10), { flash: true });

  // Brands
  $('#brandList').innerHTML = BRANDS.map(b => `
    <a href="#" class="brand">
      <div class="brand__banner" style="background:${b.bg}">${b.emoji}</div>
      <div class="brand__logo">${b.name}<small>${b.note}</small></div>
    </a>`).join('');

  // Best sellers with tabs
  const tabs = ['Tất cả', 'Son Môi', 'Trang Điểm', 'Chăm Sóc Da', 'Nước Hoa'];
  $('#bestTabs').innerHTML = tabs.map((t, i) => `<button class="tab ${i ? '' : 'active'}" data-cat="${t}">${t}</button>`).join('');
  const showBest = cat => {
    const list = PRODUCTS.filter(p => cat === 'Tất cả' || p.cat === cat).sort((a, b) => b.sold - a.sold).slice(0, 10);
    render($('#bestGrid'), list);
  };
  $('#bestTabs').onclick = e => {
    const t = e.target.closest('.tab'); if (!t) return;
    $$('#bestTabs .tab').forEach(x => x.classList.toggle('active', x === t));
    showBest(t.dataset.cat);
  };
  showBest('Tất cả');

  // New arrivals
  render($('#newList'), [...PRODUCTS].reverse().slice(0, 10));

  // Suggestions + load more
  let shown = 10;
  const shuffled = [...PRODUCTS].sort(() => Math.random() - .5);
  const showSuggest = () => {
    render($('#suggestGrid'), shuffled.slice(0, shown));
    $('#loadMore').style.display = shown >= shuffled.length ? 'none' : '';
  };
  $('#loadMore').onclick = () => { shown += 5; showSuggest(); };
  showSuggest();

  // Keywords
  $('#keywords').innerHTML = KEYWORDS.map((k, i) => `<a href="#" data-kw="${k}"><em>#${i + 1}</em>${k}</a>`).join('');
  $('#keywords').onclick = e => {
    const a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    $('#searchInput').value = a.dataset.kw;
    $('#searchInput').focus(); doSuggest();
    window.scrollTo({ top: 0 });
  };

  // News
  const showNews = cat => {
    const [main, ...rest] = NEWS[cat];
    $('#newsList').innerHTML = `
      <a href="#" class="news__main">
        <div class="news__img" style="background:${BG[0]}">${main.emoji}</div>
        <h3>${main.title}</h3><small>${main.date}</small><p>${main.desc || ''}</p>
      </a>
      <div class="news__side">${rest.map((n, i) => `
        <a href="#" class="news__item">
          <div class="news__img" style="background:${BG[i + 1]}">${n.emoji}</div>
          <div><h4>${n.title}</h4><small>${n.date}</small></div>
        </a>`).join('')}</div>`;
  };
  $('#newsTabs').onclick = e => {
    const t = e.target.closest('.tab'); if (!t) return;
    $$('#newsTabs .tab').forEach(x => x.classList.toggle('active', x === t));
    showNews(t.dataset.cat);
  };
  showNews('su-kien');

  // Carousel arrows
  $$('[data-scroll]').forEach(btn => btn.addEventListener('click', () => {
    const row = document.getElementById(btn.dataset.scroll);
    row.scrollBy({ left: row.clientWidth * 0.8 * +btn.dataset.dir });
  }));
}

/* ============ SEARCH ============ */
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();
function doSuggest() {
  const q = norm($('#searchInput').value.trim());
  const box = $('#searchSuggest');
  if (!q) return box.classList.remove('show');
  const res = PRODUCTS.filter(p => norm(p.name + ' ' + p.brand + ' ' + p.cat).includes(q)).slice(0, 6);
  box.innerHTML = res.length
    ? res.map(p => `<div class="suggest-item" data-quick="${p.id}">
        <div class="thumb" style="background:${p.bg}">${p.emoji}</div>
        <div><div>${p.name}</div><b>${money(p.price)}</b></div></div>`).join('')
    : `<div class="suggest-empty">Không tìm thấy sản phẩm phù hợp</div>`;
  box.classList.add('show');
}
function initSearch() {
  $('#searchInput').addEventListener('input', doSuggest);
  $('#searchInput').addEventListener('focus', doSuggest);
  $('#searchForm').onsubmit = e => { e.preventDefault(); doSuggest(); };
  document.addEventListener('click', e => { if (!e.target.closest('.search')) $('#searchSuggest').classList.remove('show'); });
}

/* ============ CART ============ */
let cart = JSON.parse(localStorage.getItem('glowie_cart') || '[]');
const saveCart = () => { localStorage.setItem('glowie_cart', JSON.stringify(cart)); renderCart(); };

function addToCart(id, qty = 1) {
  const item = cart.find(i => i.id === id);
  item ? (item.qty += qty) : cart.push({ id, qty });
  saveCart();
  const b = $('#cartCount'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  toast('✓ Đã thêm vào giỏ hàng');
}
function renderCart() {
  const count = cart.reduce((s, i) => s + i.qty, 0);
  $('#cartCount').textContent = $('#cartCount2').textContent = count;
  $('#cartTotal').textContent = money(cart.reduce((s, i) => s + byId(i.id).price * i.qty, 0));
  $('#cartItems').innerHTML = cart.length ? cart.map(i => {
    const p = byId(i.id);
    return `<div class="cart-item">
      <div class="thumb" style="background:${p.bg}">${p.emoji}</div>
      <div>
        <div class="cart-item__name">${p.name}</div>
        <div class="cart-item__price">${money(p.price)}</div>
        <div class="qty"><button data-dec="${p.id}">−</button><span>${i.qty}</span><button data-inc="${p.id}">+</button></div>
      </div>
      <button class="cart-item__remove" data-del="${p.id}" title="Xóa">🗑</button>
    </div>`;
  }).join('') : `<div class="cart__empty"><div>🛒</div>Giỏ hàng của bạn đang trống</div>`;
}
function initCart() {
  $('#cartBtn').onclick = () => openDrawer('#cart');
  $('#cartItems').onclick = e => {
    const t = e.target, id = +(t.dataset.inc || t.dataset.dec || t.dataset.del);
    if (!id) return;
    const item = cart.find(i => i.id === id);
    if (t.dataset.inc) item.qty++;
    if (t.dataset.dec) item.qty--;
    if (t.dataset.del || item.qty <= 0) cart = cart.filter(i => i.id !== id);
    saveCart();
  };
  $('#checkoutBtn').onclick = () => {
    if (!cart.length) return toast('Giỏ hàng đang trống');
    toast('🎉 Đặt hàng thành công! (demo)');
    cart = []; saveCart(); closeAll();
  };
  renderCart();
}

/* ============ QUICK VIEW ============ */
function quickView(id) {
  const p = byId(id);
  $('#modalBody').innerHTML = `
    <div class="thumb" style="background:${p.bg}">${p.emoji}</div>
    <div>
      <div class="card__brand">${p.brand}</div>
      <h3>${p.name}</h3>
      <div class="card__meta" style="justify-content:flex-start;gap:12px"><span class="stars">${stars(p.rating)}</span><span>${p.rating}/5</span><span>Đã bán ${soldText(p.sold)}</span></div>
      <div class="card__price" style="margin-top:12px"><b>${money(p.price)}</b><s>${money(p.old)}</s><span class="card__badge" style="position:static">-${pct(p)}%</span></div>
      <p>Sản phẩm chính hãng thuộc danh mục <b>${p.cat}</b>. ${p.fast ? 'Hỗ trợ giao nhanh 2h nội thành.' : 'Giao hàng toàn quốc 2–4 ngày.'} Đổi trả trong 30 ngày.</p>
      <div class="row">
        <div class="qty"><button id="mqDec">−</button><span id="mqVal">1</span><button id="mqInc">+</button></div>
        <button class="btn-primary" id="mqAdd">Thêm vào giỏ hàng</button>
      </div>
    </div>`;
  let q = 1;
  $('#mqDec').onclick = () => ($('#mqVal').textContent = q = Math.max(1, q - 1));
  $('#mqInc').onclick = () => ($('#mqVal').textContent = ++q);
  $('#mqAdd').onclick = () => { addToCart(id, q); closeAll(); };
  $('#modal').classList.add('show');
}

/* ============ DRAWERS / UTIL ============ */
function openDrawer(sel) { $(sel).classList.add('open'); $('#overlay').classList.add('show'); }
function closeAll() {
  $$('.cart, .mobile-menu').forEach(d => d.classList.remove('open'));
  $('#overlay').classList.remove('show'); $('#modal').classList.remove('show');
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

function initGlobal() {
  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) return addToCart(+add.dataset.add);
    const qv = e.target.closest('[data-quick]');
    if (qv) { $('#searchSuggest').classList.remove('show'); return quickView(+qv.dataset.quick); }
    if (e.target.closest('[data-close]') || e.target === $('#overlay') || e.target === $('#modal')) closeAll();
  });
  document.addEventListener('keydown', e => e.key === 'Escape' && closeAll());

  const top = $('#toTop');
  window.addEventListener('scroll', () => top.classList.toggle('show', scrollY > 500));
  top.onclick = () => scrollTo({ top: 0 });

  $('#newsletterForm').onsubmit = e => { e.preventDefault(); e.target.reset(); toast('💌 Cảm ơn bạn đã đăng ký nhận bản tin!'); };
}

initMenu(); initSlider(); initCountdown(); initSections(); initSearch(); initCart(); initGlobal();

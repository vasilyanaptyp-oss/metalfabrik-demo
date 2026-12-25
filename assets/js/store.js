/* Metalfabrik demo · store.js (owner: builder-catalog-search)
 * Guest wishlist, quote basket (no online payment, with "Continue shopping") and a mock login that unlocks 3D files.
 * Everything lives in localStorage; nothing is sent anywhere. Drawers reuse the design-system classes
 * (.drawer, .drawer__panel, .line-item, .btn, .field, .input, .toast) inside a native <dialog> (focus trap, Esc).
 *
 * Header hooks (no JS needed in layout.js):
 *   [data-mf | data-mf-open = "wishlist" | "cart" | "login"]  → open the wishlist drawer / basket drawer / login dialog
 *   window event 'mf:open' {detail:{panel}}                    → same; we call preventDefault()
 *   [data-mf-count="wishlist" | "cart"]                        → live count (+ data-count, [data-empty] when 0)
 *   [data-mf-user-label]                                       → "Log in" / "My account"
 *   [data-mf-wish="<product id>"]                              → toggles the product in the wishlist (aria-pressed synced)
 *   [data-mf-add="<product id>"]                               → adds the product to the basket and opens it
 * API (exports, also window.MF.store):
 *   known(products[])  register product objects so drawers can show name/image/price
 *   wishlist.has(id) .toggle(prodOrId) .add() .remove(id) .list() .count() .open()
 *   cart.add(prodOrItem, {qty, options, sku, price, open}) .lines() .count() .total() .setQty(key,n) .remove(key) .clear() .open()
 *       item form (product page): {id, slug, sku, name, config, options:[{name, values:[]}], qty, price_from_eur, image, url, from}
 *   auth.user() .isLoggedIn() .login({email,…}) (no e-mail → opens the dialog, resolves true/false) .logout() .open('login'|'register')
 *   ui.openCart() .openWishlist() .openAuth() .toast(text) .close()
 * Events (bubbling from document, so window listeners get them too):
 *   'mf:store' {type, cart, wishlist} · 'mf:storechange' {type} · 'mf:auth' {user} · 'mf:authchange' {loggedIn}
 */
import { t, tn, tr, lang, onLang, price, siteUrl, getJSON, getProducts } from './i18n.js';
import { urls } from './breadcrumbs.js';

const K = { wish: 'mf.wishlist', cart: 'mf.cart', user: 'mf.user', quotes: 'mf.quotes', downloads: 'mf.downloads', accounts: 'mf.accounts' };
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------------- product snapshots
const registry = new Map();
export function known(products) {
  (products || []).forEach((p) => { if (p && p.id != null) registry.set(String(p.id), p); });
}
function snapshot(p) {
  if (!p) return null;
  const qs = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const from = p.from || (qs && (/category\.html/i.test(location.pathname) ? qs.get('c') : /product\.html/i.test(location.pathname) ? qs.get('from') : '')) || '';
  const options = p.options ? normOptions(p.options) : null;
  return {
    id: String(p.id), slug: p.slug || String(p.id), sku: p.sku || '',
    name: p.name || p.sku || String(p.id),
    img: (p.images && p.images[0]) || p.image || p.img || '',
    price: p.price_from_eur != null ? Number(p.price_from_eur) : (p.price != null ? Number(p.price) : null),
    exact: p.exact != null ? !!p.exact : false,
    ...(options && options.length ? { options } : {}),
    config: p.config_label || p.config || null,
    url: p.url || '',
    from,
  };
}
let lightPromise = null;
async function resolveMissing(entries) {
  const missing = entries.filter((e) => !e.name || !e.img);
  if (!missing.length) return;
  if (missing.some((e) => !registry.has(e.id))) {
    lightPromise = lightPromise || getJSON('catalog').then((c) => (Array.isArray(c) && c.length ? c : getProducts()));
    known(await lightPromise);
  }
  missing.forEach((e) => {
    const s = snapshot(registry.get(e.id));
    if (!s) return;
    for (const k of Object.keys(s)) if (!e[k] && s[k]) e[k] = s[k];
  });
}

// ---------------------------------------------------------------------------- wishlist
let wish = read(K.wish, []);
function toSnap(p) {
  if (p && typeof p === 'object') return snapshot(p);
  const hit = registry.get(String(p));
  if (hit) return snapshot(hit);
  const from = typeof location !== 'undefined' && /category\.html/i.test(location.pathname) ? (new URLSearchParams(location.search).get('c') || '') : '';
  return { id: String(p), from };
}
export const wishlist = {
  list: () => wish.slice(),
  count: () => wish.length,
  has: (id) => wish.some((w) => w.id === String(id)),
  add(p, opts) {
    const s = toSnap(p);
    if (!s) return false;
    opts = opts || {};
    const options = opts.options ? normOptions(opts.options) : (s.options || null);
    const sku = opts.sku || s.sku || '';
    const img = opts.image || opts.img || s.img || '';
    const unit = opts.price != null ? Number(opts.price) : s.price;
    const exact = opts.exact != null ? !!opts.exact : !!s.exact;
    const item = {
      ...s,
      sku,
      img,
      price: unit,
      exact,
      ...(options && options.length ? { options } : {}),
      at: Date.now(),
    };
    const idx = wish.findIndex((w) => w.id === s.id);
    if (idx !== -1) {
      const hasVariant = !!(opts.sku || opts.options || opts.image || opts.img || opts.price != null ||
        (p && typeof p === 'object' && (p.options || p.sku || p.image || p.img || p.price != null)));
      if (hasVariant) {
        wish[idx] = { ...wish[idx], ...item };
        save('wishlist');
      }
      return true;
    }
    wish.unshift(item);
    save('wishlist');
    return true;
  },
  remove(id) { wish = wish.filter((w) => w.id !== String(id)); save('wishlist'); return false; },
  toggle(p) {
    const id = String(p && typeof p === 'object' ? p.id : p);
    return wishlist.has(id) ? wishlist.remove(id) : wishlist.add(p);
  },
  open: () => openWishlist(),
};

// ---------------------------------------------------------------------------- basket (quote request)
let lines = read(K.cart, []);
let liveRegion = null;
function announce(text) {
  if (!text) return;
  if (!liveRegion) {
    liveRegion = document.createElement('div');
    liveRegion.className = 'visually-hidden mf-live';
    liveRegion.setAttribute('role', 'status');
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('aria-atomic', 'true');
  }
  const host = dlg && dlg.open ? dlg : document.body;
  if (liveRegion.parentNode !== host) host.appendChild(liveRegion);
  liveRegion.textContent = '';
  setTimeout(() => { if (liveRegion) liveRegion.textContent = text; }, 20);
}
function normOptions(o) {
  if (!o) return [];
  if (Array.isArray(o)) return o.map((x) => ({ name: x.name, value: x.value != null ? x.value : (x.values || []).map(tr).join(', ') }));
  return Object.entries(o).map(([name, value]) => ({ name, value }));
}
export const cart = {
  lines: () => lines.slice(),
  count: () => lines.reduce((n, l) => n + (l.qty || 1), 0),
  add(p, opts) {
    opts = opts || {};
    const isItem = p && typeof p === 'object' && !p.images && ('image' in p || 'options' in p || 'qty' in p);
    const s = toSnap(p);
    const options = normOptions(opts.options || (isItem ? p.options : null));
    const sku = opts.sku || s.sku || '';
    const img = opts.image || (isItem && p.image) || s.img || '';
    const exact = opts.exact != null ? !!opts.exact : (isItem && p.exact != null ? !!p.exact : false);
    const key = s.id + '|' + sku + '|' + JSON.stringify(options.map((o) => [tr(o.name), tr(o.value)]));
    const qty = Math.max(1, Math.min(999, parseInt(opts.qty != null ? opts.qty : isItem ? p.qty : 1, 10) || 1));
    const unit = opts.price != null ? Number(opts.price) : s.price;
    const ex = lines.find((l) => l.key === key);
    if (ex) {
      ex.qty = Math.min(999, ex.qty + qty);
      if (img) ex.img = img;
      if (exact) ex.exact = true;
      if (unit != null) ex.price = unit;
    } else {
      lines.push({ ...s, img, key, sku, options, qty, price: unit, exact, from: (isItem && p.from) || opts.from || '', at: Date.now() });
    }
    save('cart');
    announce(t('cart.status.added', { name: tr(s.name) }));
    if (opts.open) openCart();
    return key;
  },
  setQty(key, n) {
    const l = lines.find((x) => x.key === key);
    if (!l) return;
    n = parseInt(n, 10);
    if (!n || n < 1) return cart.remove(key);
    l.qty = Math.min(999, n);
    save('cart');
    announce(t('cart.status.qty', { name: tr(l.name), qty: l.qty }));
  },
  remove(key) {
    const l = lines.find((x) => x.key === key);
    lines = lines.filter((x) => x.key !== key);
    save('cart');
    if (l) announce(t('cart.status.removed', { name: tr(l.name) }));
  },
  clear() { lines = []; save('cart'); },
  total: () => lines.reduce((s, l) => s + (l.price || 0) * (l.qty || 1), 0),
  allExact: () => lines.length > 0 && lines.every((l) => l.price > 0 && l.exact === true),
  open: () => openCart(),
};

// ---------------------------------------------------------------------------- auth (mock)
let authWaiters = [];
export const auth = {
  user: () => read(K.user, null),
  isLoggedIn: () => !!read(K.user, null),
  /* signed in and not switched off by the admin (3D file access) */
  has3d() { const u = auth.user(); return !!u && (!window.MFDemo || !window.MFDemo.access3d || window.MFDemo.access3d(u.email)); },
  /* every 3D download is logged with who, when, product and file; the admin shows the log */
  log3d(d) {
    const u = auth.user() || {};
    const list = read(K.downloads, []);
    list.unshift({ at: new Date().toISOString(), email: u.email || '', name: u.name || '', company: u.company || '', ...d });
    write(K.downloads, list.slice(0, 200));
  },
  login(u) {
    if (!u || !u.email) {
      if (auth.isLoggedIn()) return Promise.resolve(true);
      openAuth('login');
      return new Promise((resolve) => authWaiters.push(resolve));
    }
    const user = { email: String(u.email).trim(), name: u.name || '', company: u.company || '', at: Date.now() };
    write(K.user, user);
    const known3d = read(K.accounts, []).filter((a) => a.email !== user.email);
    write(K.accounts, [{ email: user.email, name: user.name, company: user.company, at: new Date().toISOString() }, ...known3d].slice(0, 20));
    syncAuth();
    emit('mf:auth', { user });
    emit('mf:authchange', { loggedIn: true, user });
    return user;
  },
  logout() {
    try { localStorage.removeItem(K.user); } catch (e) {}
    syncAuth();
    emit('mf:auth', { user: null });
    emit('mf:authchange', { loggedIn: false, user: null });
  },
  open(mode) { openAuth(mode || 'login'); },
};
function settleAuthWaiters() {
  const ok = auth.isLoggedIn();
  authWaiters.forEach((r) => r(ok));
  authWaiters = [];
}

function save(type) {
  if (type === 'wishlist') write(K.wish, wish);
  if (type === 'cart') write(K.cart, lines);
  syncCounts();
  if (type === 'wishlist') syncWishButtons();
  emit('mf:store', { type, cart: cart.count(), wishlist: wishlist.count() });
  emit('mf:storechange', { type: type === 'cart' ? 'quote' : type });
  if (view && (view.type === type || (type === 'cart' && view.type === 'wishlist'))) renderView();
}

// ---------------------------------------------------------------------------- DOM sync
function syncCounts() {
  const c = { wishlist: wishlist.count(), cart: cart.count() };
  document.querySelectorAll('[data-mf-count]').forEach((el) => {
    const n = c[el.getAttribute('data-mf-count')];
    if (n == null) return;
    el.textContent = n ? (n > 99 ? '99+' : String(n)) : '';
    el.setAttribute('data-count', String(n));
    el.toggleAttribute('data-empty', n === 0);
  });
}
function syncWishButtons(root) {
  (root || document).querySelectorAll('[data-mf-wish]').forEach((el) => {
    const on = wishlist.has(el.getAttribute('data-mf-wish'));
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
    const label = on ? t('wish.remove') : t('wish.add');
    el.setAttribute('aria-label', label);
    el.setAttribute('title', label);
  });
}
function syncAuth() {
  const u = auth.user();
  const initial = u ? (u.name || u.email || '?').trim().charAt(0).toUpperCase() : '';
  // page-wide flag for any CSS/JS: <html data-auth="in|out"> (+ data-user-initial)
  document.documentElement.dataset.auth = u ? 'in' : 'out';
  if (u) document.documentElement.dataset.userInitial = initial; else delete document.documentElement.dataset.userInitial;
  document.querySelectorAll('[data-mf="login"], [data-mf-open="login"]').forEach((el) => {
    el.toggleAttribute('data-auth', !!u);
    if (u) el.setAttribute('data-user-initial', initial); else el.removeAttribute('data-user-initial');
    const label = u ? t('auth.signedIn', { email: u.email }) + ' · ' + t('auth.account') : t('auth.login');
    el.setAttribute('aria-label', label);
    el.setAttribute('title', label);
  });
  document.querySelectorAll('[data-mf-user-label]').forEach((el) => { el.textContent = u ? t('auth.account') : t('auth.login'); });
  document.querySelectorAll('[data-mf-user-email]').forEach((el) => { el.textContent = u ? u.email : ''; el.hidden = !u; });
}
export function sync(root) { syncCounts(); syncWishButtons(root); syncAuth(); }

// ---------------------------------------------------------------------------- UI shell (native dialog + design-system drawer classes)
let dlg = null;
let view = null; // {type:'cart'|'wishlist'|'auth', step?, mode?, count?}
let lastFocus = null;
let closeTimer = null;

export function ensureCss() {
  // catalog.css is linked on catalog pages; elsewhere it is loaded on first need (dialog, dropdown) and awaited
  if (window.__mfCatCss) return window.__mfCatCss;
  const have = [...document.styleSheets].some((s) => s.href && s.href.includes('/catalog.css'));
  if (have) return (window.__mfCatCss = Promise.resolve());
  let l = document.querySelector('link[href*="catalog.css"]');
  window.__mfCatCss = new Promise((res) => {
    if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = siteUrl('assets/css/catalog.css'); document.head.appendChild(l); }
    l.addEventListener('load', () => res(), { once: true });
    l.addEventListener('error', () => res(), { once: true });
    setTimeout(res, 1500);
  });
  return window.__mfCatCss;
}

const mfIcon = (name, cls) => (window.MF && typeof window.MF.icon === 'function'
  ? window.MF.icon(name, cls || '')
  : `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="${siteUrl('assets/img/site/icons.svg')}#${name}"/></svg>`);
const ICON = {
  get close() { return mfIcon('x'); },
  get minus() { return mfIcon('minus', 'icon--sm'); },
  get plus() { return mfIcon('plus', 'icon--sm'); },
  get heart() { return mfIcon('heart', 'icon--lg'); },
  get bag() { return mfIcon('shopping-cart-simple', 'icon--lg'); },
  get check() { return mfIcon('check', 'icon--lg'); },
  get lock() { return mfIcon('lock-simple'); },
  get arrow() { return mfIcon('arrow-right', 'icon--sm icon--move'); },
};

function shell() {
  if (dlg) return dlg;
  ensureCss();
  dlg = document.createElement('dialog');
  dlg.className = 'drawer mf-dialog';
  dlg.setAttribute('aria-labelledby', 'mf-dlg-title');
  dlg.innerHTML = '<div class="drawer__scrim" data-act="close"></div><div class="drawer__panel mf-dialog__panel"></div>';
  document.body.appendChild(dlg);
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('close', () => {
    dlg.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    const was = view;
    view = null;
    if (was && was.type === 'auth') settleAuthWaiters();
    if (lastFocus && lastFocus.isConnected && lastFocus.focus) lastFocus.focus();
  });
  return dlg;
}

async function open(v) {
  clearToasts();
  const lateCss = window.MF && window.MF.ensureLateCss && window.MF.ensureLateCss();
  await Promise.all([ensureCss(), lateCss]);
  const d = shell();
  clearTimeout(closeTimer);
  view = v;
  d.classList.toggle('drawer--center', v.type === 'auth');
  d.dataset.view = v.type;
  renderView().then(() => focusFirst());
  if (!d.open) {
    lastFocus = document.activeElement;
    document.body.classList.add('is-locked');
    d.showModal();
    // the mobile menu (layout.js) may close itself in the same click and drop the scroll lock: set it again
    const show = () => { d.classList.add('is-open'); document.body.classList.add('is-locked'); };
    if (reduce()) { show(); requestAnimationFrame(show); }
    else requestAnimationFrame(() => requestAnimationFrame(show));
  } else d.classList.add('is-open');
  // another component (mobile menu) may move focus back to its own button while closing
  setTimeout(() => { if (d.open && !d.contains(document.activeElement)) focusFirst(); }, 420);
}
function close() {
  if (!dlg || !dlg.open) return;
  dlg.classList.remove('is-open');
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => { if (dlg.open) dlg.close(); }, reduce() ? 0 : 320);
}
function focusFirst() {
  if (!dlg) return;
  const f = dlg.querySelector('[autofocus]') || dlg.querySelector('.mf-dialog__close');
  if (f) f.focus({ preventScroll: true });
}

function head(title, sub) {
  return `<header class="drawer__head"><h2 id="mf-dlg-title" class="drawer__title">${esc(title)}${sub ? ` <span class="mf-dialog__sub">${esc(sub)}</span>` : ''}</h2>
  <button type="button" class="icon-btn mf-dialog__close" data-act="close" aria-label="${esc(t('ui.close'))}">${ICON.close}</button></header>`;
}
function optionsHtml(opts) {
  if (!opts || !opts.length) return '';
  return '<ul class="mf-line__opts">' + opts.map((o) => `<li><span>${esc(tr(o.name))}:</span> ${esc(tr(o.value))}</li>`).join('') + '</ul>';
}
function thumb(src, href) {
  const img = src ? `<img class="stage__img" src="${esc(siteUrl(src))}" alt="" width="144" height="144" loading="eager" decoding="async">` : '';
  return `<a class="stage mf-line__media" href="${esc(href)}" tabindex="-1" aria-hidden="true">${img}</a>`;
}
const lineHref = (l) => {
  const base = l.url ? l.url : urls.product(l.slug || l.id, l.from);
  if (l.sku && !/[?&]sku=/i.test(base)) return base + (base.includes('?') ? '&' : '?') + 'sku=' + encodeURIComponent(l.sku);
  return base;
};

async function renderView() {
  if (!dlg || !view) return;
  const panel = dlg.querySelector('.mf-dialog__panel');
  const v = view;
  if (v.type === 'cart') {
    await resolveMissing(lines);
    let savedForm = null;
    if (v.step === 'form') {
      const existingForm = panel.querySelector('form.mf-form[data-form="quote"]');
      if (existingForm) savedForm = Object.fromEntries(new FormData(existingForm).entries());
    }
    panel.innerHTML = v.step === 'form' ? cartForm() : v.step === 'done' ? cartDone(v) : cartList();
    if (v.step === 'form') {
      prefillForm(panel);
      if (savedForm) {
        const newForm = panel.querySelector('form.mf-form[data-form="quote"]');
        if (newForm) {
          for (const [k, val] of Object.entries(savedForm)) {
            const el = newForm.elements.namedItem(k);
            if (el && 'value' in el) el.value = val;
          }
        }
      }
      syncDeliveryFields(panel);
    }
  } else if (v.type === 'wishlist') {
    await resolveMissing(wish);
    panel.innerHTML = wishList();
  } else if (v.type === 'auth') {
    panel.innerHTML = authView(v.mode);
  }
}

// ---- basket views
function emptyBlock(icon, text) {
  return `<div class="drawer__body mf-dialog__empty"><span class="mf-dialog__emptyicon" aria-hidden="true">${icon}</span><p>${esc(text)}</p></div>`;
}
function cartList() {
  const n = cart.count();
  if (!lines.length) {
    return head(t('cart.title')) + emptyBlock(ICON.bag, t('cart.empty')) +
      `<footer class="drawer__foot"><a class="btn btn--accent btn--block" href="${esc(urls.categories())}">${esc(t('nav.allCategories'))} ${ICON.arrow}</a>
      <button type="button" class="btn btn--ghost btn--block" data-act="continue">${esc(t('cart.continue'))}</button></footer>`;
  }
  const items = lines.map((l) => {
    const name = tr(l.name);
    const href = lineHref(l);
    const prefix = l.exact === true ? '' : `${esc(t('price.from'))} `;
    const priceHtml = l.price
      ? (l.qty > 1
        ? `${prefix}<span class="mf-line__unit">${esc(price(l.price))} × ${l.qty} =</span> <b>${esc(price(l.price * l.qty))}</b>`
        : `${prefix}<b>${esc(price(l.price))}</b> <span class="mf-line__unit">${esc(t('cart.unit'))}</span>`)
      : esc(t('price.onRequest'));
    return `<li class="line-item mf-line" data-key="${esc(l.key)}">
      ${thumb(l.img, href)}
      <div class="mf-line__main">
        <a class="line-item__name" href="${esc(href)}">${esc(name)}</a>
        ${l.sku && l.sku !== name && !name.includes(l.sku) ? `<span class="mf-line__sku">${esc(l.sku)}</span>` : ''}
        ${optionsHtml(l.options)}
        <div class="mf-line__row">
          <div class="mf-qty" role="group" aria-label="${esc(t('cart.qty'))}: ${esc(name)}">
            <button type="button" data-act="dec" aria-label="${esc(t('cart.qtyDec'))}"${l.qty <= 1 ? ' disabled' : ''}>${ICON.minus}</button>
            <input type="text" inputmode="numeric" pattern="[0-9]*" value="${l.qty}" aria-label="${esc(t('cart.qty'))}" data-act="qty">
            <button type="button" data-act="inc" aria-label="${esc(t('cart.qtyInc'))}">${ICON.plus}</button>
          </div>
          <span class="price mf-line__price">${priceHtml}</span>
        </div>
      </div>
      <button type="button" class="icon-btn mf-line__remove" data-act="remove" aria-label="${esc(t('cart.remove'))}: ${esc(name)}">${ICON.close}</button>
    </li>`;
  }).join('');
  const total = cart.total();
  const allExact = cart.allExact();
  return head(t('cart.title'), tn('cart.items', 'cart.item1', n)) +
    `<div class="drawer__body"><ul class="mf-lines">${items}</ul></div>
    <footer class="drawer__foot">
      ${total ? `<p class="mf-total"><span>${esc(allExact ? t('cart.totalExact') : t('cart.total'))}</span><span class="price price--lg">${allExact ? '' : `${esc(t('price.from'))} `}<b>${esc(price(total))}</b> <span class="price__vat">${esc(t('price.exVat'))}</span></span></p>` : ''}
      <p class="mf-note">${esc(t('cart.note'))}</p>
      <button type="button" class="btn btn--accent btn--block" data-act="to-form">${esc(t('cart.request'))} ${ICON.arrow}</button>
      <button type="button" class="btn btn--ghost btn--block" data-act="continue">${esc(t('cart.continue'))}</button>
    </footer>`;
}

function field(name, label, type, opts) {
  opts = opts || {};
  const id = 'mf-f-' + name;
  const req = opts.required ? ' required aria-required="true"' : '';
  const ph = opts.placeholder ? ` placeholder="${esc(opts.placeholder)}"` : '';
  let ctl;
  if (type === 'textarea') {
    ctl = `<textarea class="textarea" id="${id}" name="${name}" rows="3"${ph}${req}></textarea>`;
  } else if (type === 'select') {
    ctl = `<select class="select input" id="${id}" name="${name}"${req}>${(opts.options || []).map((o) => `<option value="${esc(o.value)}"${o.selected ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  } else {
    ctl = `<input class="input" id="${id}" name="${name}" type="${type}"${ph}${opts.auto ? ` autocomplete="${opts.auto}"` : ''}${opts.list ? ` list="${opts.list}"` : ''}${req}${opts.autofocus ? ' autofocus' : ''}${type === 'email' ? ' inputmode="email"' : ''}>`;
  }
  return `<div class="field"><label class="field__label" for="${id}">${esc(label)}${opts.required ? ' <span aria-hidden="true">*</span>' : ''}</label>${ctl}<p class="field__error" id="${id}-err" hidden></p></div>`;
}

function cartForm() {
  const n = cart.count();
  const total = cart.total();
  const allExact = cart.allExact();
  const summary = lines.map((l) => `<li><span class="mf-summary__q">${esc(l.qty)}×</span><span>${esc(tr(l.name))}${l.sku && !tr(l.name).includes(l.sku) ? ` <em>${esc(l.sku)}</em>` : ''}</span></li>`).join('');
  const summaryTotal = total
    ? `<li class="mf-summary__total"><span>${esc(allExact ? t('cart.totalExact') : t('cart.total'))}</span><strong>${allExact ? '' : `${esc(t('price.from'))} `}${esc(price(total))} <span class="price__vat">${esc(t('price.exVat'))}</span></strong></li>`
    : '';
  return head(t('cart.request'), tn('cart.items', 'cart.item1', n)) +
    `<form class="mf-form" novalidate data-form="quote">
      <div class="drawer__body">
        <div class="mf-form__errors" role="alert" hidden tabindex="-1"></div>
        <ul class="mf-summary">${summary}${summaryTotal}</ul>
        <h3 class="mf-form__title t-caps">${esc(t('cart.form.title'))}</h3>
        ${field('name', t('cart.form.name'), 'text', { required: true, auto: 'name', autofocus: true })}
        ${field('company', t('cart.form.company'), 'text', { auto: 'organization' })}
        ${field('projectRef', t('cart.form.projectRef'), 'text', { placeholder: t('cart.form.projectRefPlaceholder') })}
        ${field('regNo', t('cart.form.regNo'), 'text')}
        ${field('email', t('cart.form.email'), 'email', { required: true, auto: 'email' })}
        ${field('delivery', t('cart.form.delivery'), 'select', { options: [
          { value: 'delivery', label: t('cart.form.deliveryShip'), selected: true },
          { value: 'pickup', label: t('cart.form.deliveryPickup') },
        ] })}
        ${field('country', t('cart.form.country'), 'text', { required: true, auto: 'country-name', list: 'mf-countries' })}
        ${field('cityPostal', t('cart.form.cityPostal'), 'text', { auto: 'postal-code' })}
        ${field('phone', t('cart.form.phone'), 'tel', { auto: 'tel' })}
        ${field('message', t('cart.form.message'), 'textarea', { placeholder: t('cart.form.messagePlaceholder') })}
        <p class="mf-note">${esc(t('cart.note'))}</p>
        <datalist id="mf-countries">${countryOptions()}</datalist>
      </div>
      <footer class="drawer__foot">
        <button type="submit" class="btn btn--accent btn--block">${esc(t('cart.form.send'))} ${ICON.arrow}</button>
        <button type="button" class="btn btn--ghost btn--block" data-act="to-list">${esc(t('cart.form.back'))}</button>
      </footer>
    </form>`;
}
function syncDeliveryFields(root) {
  const f = root && root.querySelector('form.mf-form[data-form="quote"]');
  if (!f || !f.elements.delivery) return;
  const pickup = f.elements.delivery.value === 'pickup';
  const countryEl = f.elements.country;
  const cityEl = f.elements.cityPostal;
  if (countryEl) {
    const wrap = countryEl.closest('.field');
    if (wrap) wrap.hidden = pickup;
    if (pickup) {
      countryEl.required = false;
      countryEl.removeAttribute('required');
      countryEl.removeAttribute('aria-required');
      countryEl.removeAttribute('aria-invalid');
      const err = f.querySelector('#mf-f-country-err');
      if (err) { err.textContent = ''; err.hidden = true; }
    } else {
      countryEl.required = true;
      countryEl.setAttribute('required', '');
      countryEl.setAttribute('aria-required', 'true');
    }
  }
  if (cityEl) {
    const wrap = cityEl.closest('.field');
    if (wrap) wrap.hidden = pickup;
  }
}

function prefillForm(root) {
  const u = auth.user();
  const f = root.querySelector('form.mf-form');
  if (!f || !u) return;
  if (u.email) f.elements.email.value = u.email;
  if (u.name) f.elements.name.value = u.name;
  if (u.company) f.elements.company.value = u.company;
}

const EUROPE = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'CH', 'GB', 'UA', 'AL', 'BA', 'ME', 'MK', 'RS', 'MD'];
function countryOptions() {
  let names;
  try { const dn = new Intl.DisplayNames([lang()], { type: 'region' }); names = EUROPE.map((c) => dn.of(c)); } catch (e) { names = EUROPE; }
  names.sort((a, b) => a.localeCompare(b, lang()));
  return names.map((n) => `<option value="${esc(n)}"></option>`).join('');
}

function makeRef() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MF-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${rnd}`;
}

function downloadCsv(quote) {
  if (!quote || !quote.lines) return;
  const csvEsc = (v) => {
    const s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const projectRef = (quote.contact && quote.contact.projectRef) ? String(quote.contact.projectRef).trim() : '';
  const metaLines = [];
  if (projectRef) metaLines.push([t('cart.done.projectRef'), projectRef].map(csvEsc).join(','));
  const header = [
    t('cart.done.sku'),
    t('cart.done.product'),
    t('cart.done.options'),
    t('cart.done.qty'),
    `${t('cart.done.unitPrice')} (${t('price.exVat')})`,
    `${t('cart.done.lineTotal')} (${t('price.exVat')})`,
  ];
  const rows = quote.lines.map((l) => {
    const optsText = (l.options || []).map((o) => `${tr(o.name)}: ${tr(o.value)}`).join('; ');
    const unit = Number(l.price) || 0;
    const lineEx = unit * (l.qty || 1);
    return [
      l.sku || '',
      tr(l.name),
      optsText,
      l.qty || 1,
      unit ? unit.toFixed(2) : '',
      unit ? lineEx.toFixed(2) : '',
    ].map(csvEsc).join(',');
  });
  const totalEx = quote.lines.reduce((s, l) => s + (Number(l.price) || 0) * (l.qty || 1), 0);
  if (totalEx > 0) {
    rows.push(['', t('cart.totalExact').toUpperCase(), '', quote.lines.reduce((s, l) => s + (l.qty || 1), 0), '', totalEx.toFixed(2)].map(csvEsc).join(','));
  }
  const csv = '\uFEFF' + [...metaLines, header.map(csvEsc).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${quote.ref || 'metalfabrik-quote'}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 250);
}

function cartDone(v) {
  const q = v.quote;
  const rowsHtml = q && q.lines ? q.lines.map((l) => {
    const optsText = (l.options || []).map((o) => `${tr(o.name)}: ${tr(o.value)}`).join(' · ');
    const unit = Number(l.price) || 0;
    const lineEx = unit * (l.qty || 1);
    return `<li class="mf-done-item">
      <div class="mf-done-item__main">
        <span class="mf-done-item__sku">${esc(l.sku || '–')}</span>
        <span class="mf-done-item__name">${esc(tr(l.name))}</span>
        ${optsText ? `<span class="mf-done-item__opts">${esc(optsText)}</span>` : ''}
      </div>
      <div class="mf-done-item__price">
        ${unit ? `<span class="mf-done-item__calc">${esc(l.qty)} × ${esc(price(unit))}</span><span class="mf-done-item__total">${esc(price(lineEx))}</span>` : `<span class="mf-done-item__calc">${esc(l.qty)}×</span><span class="mf-done-item__total">${esc(t('cart.done.onRequest'))}</span>`}
      </div>
    </li>`;
  }).join('') : '';
  const totalEx = q ? q.total : 0;
  const c = (q && q.contact) || {};
  const metaBits = [
    c.company,
    c.projectRef ? `${t('cart.done.projectRef')}: ${c.projectRef}` : '',
    c.regNo ? `${t('cart.done.regNoShort')}: ${c.regNo}` : '',
    c.delivery === 'pickup'
      ? t('cart.form.deliveryPickup')
      : [t('cart.form.deliveryShip'), [c.cityPostal, c.country].filter(Boolean).join(', ')].filter(Boolean).join(': '),
  ].filter(Boolean);
  return head(t('cart.done.title')) +
    `<div class="drawer__body mf-done">
      <div class="mf-done__head">
        <span class="mf-dialog__emptyicon mf-done__icon" aria-hidden="true">${ICON.check}</span>
        <div>
          ${q && q.ref ? `<p class="mf-done__ref t-caps">${esc(t('cart.done.ref'))}: <b>${esc(q.ref)}</b></p>` : ''}
          <p role="status">${esc(t('cart.done.text', { n: tn('cart.items', 'cart.item1', v.count || 0) }))}</p>
        </div>
      </div>
      ${metaBits.length ? `<p class="mf-done__meta">${esc(metaBits.join(' · '))}</p>` : ''}
      ${rowsHtml ? `<div class="mf-done-receipt">
        <ul class="mf-done-list">${rowsHtml}</ul>
        ${totalEx ? `<dl class="mf-done-totals"><div class="mf-done-totals__row"><dt>${esc(t('cart.done.totalExVat'))}</dt><dd>${esc(price(totalEx))}</dd></div></dl>` : ''}
      </div>
      <p class="mf-note">${esc(t('cart.done.vatNote'))}</p>` : ''}
    </div>
    <footer class="drawer__foot">
      ${q && q.lines ? `<div class="mf-done__actions">
        <button type="button" class="btn btn--ghost btn--sm" data-act="print-quote">${esc(t('cart.done.print'))}</button>
        <button type="button" class="btn btn--ghost btn--sm" data-act="csv-quote">${esc(t('cart.done.csv'))}</button>
      </div>` : ''}
      <a class="btn btn--accent btn--block" href="${esc(urls.categories())}">${esc(t('cart.done.close'))} ${ICON.arrow}</a>
      <button type="button" class="btn btn--ghost btn--block" data-act="close">${esc(t('ui.close'))}</button>
    </footer>`;
}

// ---- wishlist view
function wishList() {
  if (!wish.length) {
    return head(t('wish.title')) + emptyBlock(ICON.heart, t('wish.empty')) +
      `<footer class="drawer__foot"><a class="btn btn--accent btn--block" href="${esc(urls.categories())}">${esc(t('nav.allCategories'))} ${ICON.arrow}</a>
      <button type="button" class="btn btn--ghost btn--block" data-act="continue">${esc(t('cart.continue'))}</button></footer>`;
  }
  const items = wish.map((w) => {
    const name = tr(w.name);
    const href = lineHref(w);
    const showSku = w.sku && w.sku !== name && !name.includes(w.sku);
    const optsHtml = optionsHtml(w.options);
    const priceHtml = w.price
      ? `${w.exact === true ? '' : `${esc(t('price.from'))} `}<b>${esc(price(w.price))}</b> <span class="price__vat">${esc(t('price.exVat'))}</span>`
      : '';
    return `<li class="line-item mf-line" data-id="${esc(w.id)}">
      ${thumb(w.img, href)}
      <div class="mf-line__main">
        <a class="line-item__name" href="${esc(href)}">${esc(name)}</a>
        ${showSku ? `<span class="mf-line__sku">${esc(w.sku)}</span>` : ''}
        ${optsHtml}
        <div class="mf-line__row">
          <span class="price mf-line__price">${priceHtml}</span>
          <button type="button" class="btn btn--sm btn--ghost" data-act="wish-to-cart">${esc(t('cart.add'))}</button>
        </div>
      </div>
      <button type="button" class="icon-btn mf-line__remove" data-act="unwish" aria-label="${esc(t('wish.remove'))}: ${esc(name)}">${ICON.close}</button>
    </li>`;
  }).join('');
  return head(t('wish.title'), t('wish.count', { n: wish.length })) +
    `<div class="drawer__body"><ul class="mf-lines">${items}</ul></div>
    <footer class="drawer__foot">
      ${cart.count() ? `<button type="button" class="btn btn--accent btn--block" data-act="to-cart">${esc(t('cart.title'))} (${cart.count()}) ${ICON.arrow}</button>` : ''}
      <button type="button" class="btn btn--ghost btn--block" data-act="continue">${esc(t('cart.continue'))}</button></footer>`;
}

// ---- auth view
function authView(mode) {
  const u = auth.user();
  if (u) {
    return head(t('auth.account')) + `<div class="drawer__body mf-auth">
      <span class="mf-dialog__emptyicon" aria-hidden="true">${ICON.check}</span>
      <p class="mf-auth__who">${esc(t('auth.signedIn', { email: u.email }))}</p>
      <p class="mf-note">${esc(t('auth.unlocked'))}</p></div>
      <footer class="drawer__foot"><button type="button" class="btn btn--ghost btn--block" data-act="logout">${esc(t('auth.logout'))}</button>
      <button type="button" class="btn btn--block" data-act="close">${esc(t('ui.close'))}</button></footer>`;
  }
  const reg = mode === 'register';
  return head(reg ? t('auth.regTitle') : t('auth.title')) +
    `<form class="mf-form" novalidate data-form="${reg ? 'register' : 'login'}">
      <div class="drawer__body mf-auth">
        <p class="mf-auth__why">${ICON.lock}<span>${esc(t('auth.why'))}</span></p>
        ${reg ? field('name', t('auth.name'), 'text', { required: true, auto: 'name', autofocus: true }) : ''}
        ${reg ? field('company', t('auth.company'), 'text', { auto: 'organization' }) : ''}
        ${field('email', t('auth.email'), 'email', { required: true, auto: 'email', autofocus: !reg })}
        ${field('password', t('auth.password'), 'password', { required: true, auto: reg ? 'new-password' : 'current-password' })}
        ${reg ? '' : `<div class="mf-auth__forgot">
          <button type="button" class="link mf-auth__forgot-btn" data-act="forgot-pw" aria-expanded="false" aria-controls="mf-forgot-note">${esc(t('auth.forgot'))}</button>
          <p class="mf-auth__forgot-note" id="mf-forgot-note" role="status" hidden>${esc(t('auth.forgotNote'))}</p>
        </div>
        <p class="mf-note">${esc(t('auth.demoHint'))}</p>`}
      </div>
      <footer class="drawer__foot">
        <button type="submit" class="btn btn--accent btn--block">${esc(reg ? t('auth.regSubmit') : t('auth.submit'))} ${ICON.arrow}</button>
        ${reg ? '' : `<button type="button" class="btn btn--ghost btn--block" data-act="demo-login">${esc(t('auth.demoBtn'))}</button>`}
        <p class="mf-auth__switch">${esc(reg ? t('auth.haveAccount') : t('auth.noAccount'))}
          <button type="button" class="link" data-act="${reg ? 'to-login' : 'to-register'}">${esc(reg ? t('auth.login') : t('auth.register'))}</button></p>
      </footer>
    </form>`;
}

// ---- form validation + submit
function validate(form) {
  let ok = true;
  let first = null;
  const errors = [];
  form.querySelectorAll('input, textarea, select').forEach((el) => {
    const err = form.querySelector('#' + el.id + '-err');
    const lbl = form.querySelector(`label[for="${el.id}"]`);
    const fieldName = lbl ? lbl.textContent.replace('*', '').trim() : el.name;
    let msg = '';
    const v = el.value.trim();
    if (el.required && !v) msg = t('cart.form.required');
    else if (el.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = t('cart.form.emailInvalid');
    else if (el.type === 'password' && v && v.length < 6) msg = t('auth.pwShort');
    if (err) { err.textContent = msg; err.hidden = !msg; }
    if (msg) {
      el.setAttribute('aria-invalid', 'true');
      el.setAttribute('aria-describedby', el.id + '-err');
      errors.push({ id: el.id, name: fieldName, msg });
      ok = false;
      first = first || el;
    } else {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    }
  });
  const summaryBox = form.querySelector('.mf-form__errors');
  if (summaryBox) {
    if (errors.length) {
      summaryBox.innerHTML = `<p><b>${esc(t('cart.form.errorSummary'))}</b></p><ul>` +
        errors.map((er) => `<li><a href="#${esc(er.id)}">${esc(er.name)}</a>: ${esc(er.msg)}</li>`).join('') + '</ul>';
      summaryBox.hidden = false;
    } else {
      summaryBox.innerHTML = '';
      summaryBox.hidden = true;
    }
  }
  if (first) first.focus();
  return ok;
}

function onSubmit(e) {
  const form = e.target.closest && e.target.closest('form.mf-form');
  if (!form || !dlg || !dlg.contains(form)) return;
  e.preventDefault();
  if (!validate(form)) return;
  const kind = form.getAttribute('data-form');
  const data = Object.fromEntries(new FormData(form).entries());
  if (kind === 'quote') {
    const count = cart.count();
    const ref = makeRef();
    const snapshotLines = lines.map((l) => ({
      id: l.id, sku: l.sku, name: l.name, options: l.options || [],
      qty: l.qty || 1, price: l.price ? Number(l.price) : 0, exact: !!l.exact,
    }));
    const snapshotTotal = snapshotLines.reduce((s, l) => s + l.price * l.qty, 0);
    const snapshotAllExact = snapshotLines.length > 0 && snapshotLines.every((l) => l.price > 0 && l.exact);
    const quote = {
      ref,
      at: new Date().toISOString(),
      contact: {
        name: data.name, company: data.company, projectRef: (data.projectRef || '').trim(), regNo: data.regNo,
        email: data.email, delivery: data.delivery || 'delivery',
        country: data.country, cityPostal: data.cityPostal, phone: data.phone,
      },
      message: data.message,
      lines: snapshotLines,
      total: snapshotTotal,
      allExact: snapshotAllExact,
    };
    const quotes = read(K.quotes, []);
    quotes.unshift(quote);
    write(K.quotes, quotes.slice(0, 20));
    lines = [];
    write(K.cart, lines);
    syncCounts();
    emit('mf:store', { type: 'cart', cart: 0, wishlist: wishlist.count() });
    emit('mf:storechange', { type: 'quote' });
    view = { type: 'cart', step: 'done', count, quote };
    renderView().then(focusFirst);
    return;
  }
  if (kind === 'login' || kind === 'register') {
    // mock: any valid e-mail + 6+ character password signs in; the password is never stored
    auth.login({ email: data.email, name: data.name, company: data.company });
    settleAuthWaiters();
    close();
    toast(t('auth.signedIn', { email: data.email }) + '. ' + t('auth.unlocked'));
  }
}

function onDialogClick(e) {
  if (!dlg || !dlg.contains(e.target)) return;
  const errLink = e.target.closest('.mf-form__errors a[href^="#"]');
  if (errLink) {
    e.preventDefault();
    const target = dlg.querySelector(errLink.getAttribute('href'));
    if (target) target.focus();
    return;
  }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.getAttribute('data-act');
  const li = b.closest('.mf-line');
  const go = (v) => { view = v; dlg.dataset.view = v.type; renderView().then(focusFirst); };
  switch (act) {
    case 'close': case 'continue': close(); break;
    case 'to-form': go({ type: 'cart', step: 'form' }); break;
    case 'to-list': case 'to-cart': go({ type: 'cart', step: 'list' }); break;
    case 'print-quote': window.print(); break;
    case 'csv-quote': if (view && view.quote) downloadCsv(view.quote); break;
    case 'remove': if (li) { cart.remove(li.dataset.key); refocus('.mf-line__remove'); } break;
    case 'dec': if (li) { const l = lines.find((x) => x.key === li.dataset.key); if (l && l.qty > 1) cart.setQty(l.key, l.qty - 1); refocus(`.mf-line[data-key="${CSS.escape(li.dataset.key)}"] [data-act="dec"]`); } break;
    case 'inc': if (li) { const l = lines.find((x) => x.key === li.dataset.key); if (l) cart.setQty(l.key, l.qty + 1); refocus(`.mf-line[data-key="${CSS.escape(li.dataset.key)}"] [data-act="inc"]`); } break;
    case 'unwish': if (li) { wishlist.remove(li.dataset.id); refocus('.mf-line__remove'); } break;
    case 'wish-to-cart': if (li) { const w = wish.find((x) => x.id === li.dataset.id); if (w) { cart.add({ ...w, images: w.img ? [w.img] : [], price_from_eur: w.price }, { sku: w.sku, options: w.options, image: w.img, price: w.price, exact: w.exact, from: w.from }); go({ type: 'cart', step: 'list' }); } } break;
    case 'forgot-pw': { const note = dlg.querySelector('#mf-forgot-note'); if (note) { const show = note.hidden; note.hidden = !show; b.setAttribute('aria-expanded', String(show)); } } break;
    case 'to-register': go({ type: 'auth', mode: 'register' }); break;
    case 'to-login': go({ type: 'auth', mode: 'login' }); break;
    case 'demo-login':
      auth.login({ email: 'demo@metalfabrik.eu', name: 'Demo Architect' });
      settleAuthWaiters();
      close();
      toast(t('auth.signedIn', { email: 'demo@metalfabrik.eu' }) + '. ' + t('auth.unlocked'));
      break;
    case 'logout': auth.logout(); close(); toast(t('auth.loggedOut')); break;
  }
}
function refocus(sel) {
  setTimeout(() => {
    if (!dlg) return;
    let f = dlg.querySelector(sel) || dlg.querySelector('.mf-line__remove') || dlg.querySelector('.drawer__foot .btn') || dlg.querySelector('.mf-dialog__close');
    if (f && f.disabled) f = f.parentNode.querySelector('[data-act="inc"]') || dlg.querySelector('.mf-dialog__close');
    if (f) f.focus();
  }, 40);
}
function onDialogInput(e) {
  if (!dlg || !dlg.contains(e.target)) return;
  const inp = e.target.closest && e.target.closest('input[data-act="qty"]');
  if (!inp) return;
  const clean = inp.value.replace(/\D+/g, '').slice(0, 3);
  if (inp.value !== clean) inp.value = clean;
}
function onDialogChange(e) {
  if (!dlg || !dlg.contains(e.target)) return;
  const del = e.target.closest && e.target.closest('select[name="delivery"]');
  if (del) { syncDeliveryFields(dlg); return; }
  const inp = e.target.closest && e.target.closest('input[data-act="qty"]');
  if (!inp) return;
  const li = inp.closest('.mf-line');
  if (!li) return;
  const raw = inp.value.replace(/\D+/g, '').slice(0, 3);
  if (!raw) {
    const l = lines.find((x) => x.key === li.dataset.key);
    if (l) inp.value = String(l.qty);
    return;
  }
  cart.setQty(li.dataset.key, raw);
}

// ---------------------------------------------------------------------------- toast (design-system .toast)
let toastHost = null;
let toastTimer = null;
function clearToasts() {
  clearTimeout(toastTimer);
  document.querySelectorAll('.toast-host .toast').forEach((el) => el.remove());
}
export function toast(text) {
  ensureCss();
  if (!toastHost) {
    toastHost = document.createElement('div');
    toastHost.className = 'toast-host mf-toast-host';
  }
  const host = dlg && dlg.open && dlg.classList.contains('is-open') ? dlg : document.body; // inside an open modal so it stays above the backdrop
  if (toastHost.parentNode !== host) host.appendChild(toastHost);
  let el = toastHost.firstElementChild;
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    toastHost.appendChild(el);
  }
  el.textContent = text;
  requestAnimationFrame(() => el.classList.add('is-in'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-in'), 2800);
}

export function openCart() { open({ type: 'cart', step: 'list' }); }
export function openWishlist() { open({ type: 'wishlist' }); }
export function openAuth(mode) { open({ type: 'auth', mode: mode || 'login' }); }
export const ui = { openCart, openWishlist, openAuth, toast, close };

function openPanel(kind) {
  if (kind === 'wishlist') openWishlist();
  else if (kind === 'cart' || kind === 'quote' || kind === 'basket') openCart();
  else if (kind === 'login' || kind === 'account') openAuth('login');
  else return false;
  return true;
}

// ---------------------------------------------------------------------------- global listeners
let viaEvent = false;
window.addEventListener('mf:open', (e) => {
  const panel = e.detail && e.detail.panel;
  if (openPanel(panel)) { e.preventDefault(); viaEvent = true; setTimeout(() => { viaEvent = false; }); }
});
document.addEventListener('click', (e) => {
  if (!e.target.closest) return;
  const hook = e.target.closest('[data-mf], [data-mf-open]');
  if (hook && !(dlg && dlg.contains(hook))) {
    const kind = hook.getAttribute('data-mf') || hook.getAttribute('data-mf-open');
    if (['wishlist', 'cart', 'login'].includes(kind)) {
      e.preventDefault();
      if (!viaEvent) openPanel(kind);
      return;
    }
  }
  const w = e.target.closest('[data-mf-wish]');
  if (w && !(dlg && dlg.contains(w))) {
    e.preventDefault();
    e.stopPropagation();
    const on = wishlist.toggle(w.getAttribute('data-mf-wish'));
    toast(on ? t('wish.added') : t('wish.removed'));
    return;
  }
  const a = e.target.closest('[data-mf-add]');
  if (a) { e.preventDefault(); cart.add(a.getAttribute('data-mf-add'), { open: true }); return; }
  onDialogClick(e);
});
document.addEventListener('submit', onSubmit);
document.addEventListener('input', onDialogInput);
document.addEventListener('change', onDialogChange);
window.addEventListener('storage', (e) => {
  if (e.key === K.wish) wish = read(K.wish, []);
  else if (e.key === K.cart) lines = read(K.cart, []);
  else if (e.key !== K.user) return;
  sync();
  if (view) renderView();
});
onLang(() => { sync(); if (view) renderView(); });
// a missing image file must never show alt text or a broken-image icon inside a stage / list thumb
document.addEventListener('error', (e) => {
  const el = e.target;
  if (el && el.tagName === 'IMG' && el.closest('.stage, .mf-suggest, .sr-row__link, .line-item')) el.classList.add('is-broken');
}, true);
function boot() { sync(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
document.addEventListener('mf:layout', () => sync());
// header injected later (layout.js): re-sync when hook elements appear
new MutationObserver((muts) => {
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType === 1 && (n.matches('[data-mf],[data-mf-open],[data-mf-count],[data-mf-wish]') || n.querySelector('[data-mf],[data-mf-open],[data-mf-count],[data-mf-wish]'))) { sync(); return; }
  }
}).observe(document.documentElement, { childList: true, subtree: true });

const api = { known, wishlist, cart, quote: cart, auth, ui, sync, toast, open: openPanel };
window.MF = window.MF || {};
window.MF.store = api;
export default api;

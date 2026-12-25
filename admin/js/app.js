/* Metalfabrik admin (demo) · app.js: login, shell, routing. */
import { $, $$, esc, icon, MF, session, store, load, onChange, onExternal, LE, img, thumbOf, hydrate, invalidate, users, me, setMe, can, initials, ROLES } from './core.js';
import { toast, confirmDialog } from './ui.js';
import { SCREENS as NAV } from './screens.js';
import { newRequests } from './v-requests.js';

const app = document.getElementById('app');
const VIEWS = {
  products: () => import('./v-products.js'),
  product: () => import('./v-editor.js'),
  categories: () => import('./v-categories.js'),
  prices: () => import('./v-prices.js'),
  import: () => import('./v-import.js'),
  home: () => import('./v-home.js'),
  blog: () => import('./v-blog.js'),
  pages: () => import('./v-pages.js'),
  media: () => import('./v-media.js'),
  access: () => import('./v-access.js'),
  requests: () => import('./v-requests.js'),
  palettes: () => import('./v-palettes.js'),
  history: () => import('./v-history.js'),
  users: () => import('./v-users.js'),
  log: () => import('./v-log.js'),
  translations: () => import('./v-translations.js'),
  help: () => import('./v-help.js'),
};
let current = null;      /* {leave(): boolean|Promise<boolean>, destroy()} returned by the active view */
let routing = false;
let lastHash = '';

export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, q = ''] = h.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { parts, q: new URLSearchParams(q) };
}
export const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };

/* ------------------------------------------------------------ login */
function renderLogin(err = '') {
  document.title = 'Sign in · Metalfabrik admin';
  app.innerHTML = `<main class="login">
      <form class="login__card" novalidate>
        <a class="login__brand" href="../index.html" aria-label="Metalfabrik: open the site"><img class="login__logo" src="../assets/img/site/logo.svg" alt="Metalfabrik" width="157" height="48"></a>
        <h1 class="login__title">Sign in</h1>
        <p class="login__lead">Products, prices, photos and texts of the site, in one place.</p>
        <div class="field"><label for="lg-u">Username</label><input class="input" id="lg-u" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required aria-describedby="lg-u-e"><span class="field__err" id="lg-u-e" data-e="username" hidden>Enter your username.</span></div>
        <div class="field"><label for="lg-p">Password</label><input class="input" id="lg-p" name="password" type="password" autocomplete="current-password" required aria-describedby="lg-p-e"><span class="field__err" id="lg-p-e" data-e="password" hidden>Enter your password.</span></div>
        <p class="login__err" role="alert" data-err>${esc(err)}</p>
        <button class="btn btn--primary btn--block" type="submit">Sign in</button>
        <div class="login__demo"><span><span class="eyebrow">Demo access</span><b class="code">demo</b> <span class="muted">/</span> <b class="code">metalfabrik</b></span><button class="btn btn--sm" type="button" data-fill>Fill in</button></div>
        <p class="login__note">Demo: your changes are saved only in this browser.</p>
      </form>
  </main>`;
  const f = $('form', app);
  /* a field that is empty gets its own message; "wrong username or password" is only said when both were filled in */
  const need = (inp) => { const empty = !inp.value.trim(); $(`[data-e="${inp.name}"]`, f).hidden = !empty; inp.classList.toggle('is-invalid', empty); inp.setAttribute('aria-invalid', String(empty)); return empty; };
  [f.username, f.password].forEach((inp) => inp.addEventListener('input', () => { if (inp.classList.contains('is-invalid')) need(inp); $('[data-err]', f).textContent = ''; }));
  $('[data-fill]', f).onclick = () => { f.username.value = 'demo'; f.password.value = 'metalfabrik'; need(f.username); need(f.password); $('[data-err]', f).textContent = ''; $('button[type=submit]', f).focus(); };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const noUser = need(f.username), noPass = need(f.password);
    if (noUser || noPass) { $('[data-err]', f).textContent = ''; (noUser ? f.username : f.password).focus(); return; }
    if (f.username.value.trim().toLowerCase() === 'demo' && f.password.value === 'metalfabrik') {
      const enter = () => {
        session.login();
        if (!location.hash || location.hash === '#/login') history.replaceState(null, '', '#/products');
        boot();
      };
      if (me().twofa) renderCode(enter); else enter();
    } else {
      $('[data-err]', f).textContent = 'Wrong username or password. Use the demo access shown below.';
      f.password.value = ''; f.password.focus();
    }
  });
  setTimeout(() => f.username.focus(), 30);
}

/* the second step of the login for people with two-factor login; the demo shows the code that the authenticator app would show */
function renderCode(enter) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  app.innerHTML = `<main class="login">
      <form class="login__card" novalidate>
        <a class="login__brand" href="../index.html" aria-label="Metalfabrik: open the site"><img class="login__logo" src="../assets/img/site/logo.svg" alt="Metalfabrik" width="157" height="48"></a>
        <h1 class="login__title">Enter the code</h1>
        <p class="login__lead">${esc(me().name)} signs in with a second step: the 6 digits from the authenticator app.</p>
        <div class="field"><label for="lg-c">Code</label><input class="input code" id="lg-c" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" aria-describedby="lg-c-e"></div>
        <p class="login__err" role="alert" id="lg-c-e" data-err></p>
        <button class="btn btn--primary btn--block" type="submit">Sign in</button>
        <div class="login__demo"><span><span class="eyebrow">Demo code</span><b class="code">${code.slice(0, 3)} ${code.slice(3)}</b></span><button class="btn btn--sm" type="button" data-fill>Fill in</button></div>
        <button class="link" type="button" data-back style="justify-self:start">Back to the password</button>
      </form>
  </main>`;
  const f = $('form', app);
  $('[data-fill]', f).onclick = () => { f.code.value = code; $('[data-err]', f).textContent = ''; $('button[type=submit]', f).focus(); };
  $('[data-back]', f).onclick = () => renderLogin();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (f.code.value.replace(/\s+/g, '') === code) { enter(); return; }
    $('[data-err]', f).textContent = f.code.value.trim() ? 'This code is not right. Use the demo code shown below.' : 'Enter the 6-digit code.';
    f.code.select(); f.code.focus();
  });
  setTimeout(() => f.code.focus(), 30);
}

/* ------------------------------------------------------------ shell */
function shell() {
  app.innerHTML = `<div class="shell">
    <aside class="side" id="side" aria-label="Admin navigation">
      <a class="side__brand" href="#/products" aria-label="Metalfabrik admin: products"><img src="../assets/img/site/logo.svg" alt="Metalfabrik" width="144" height="44"><span>Admin</span></a>
      <nav class="nav" data-navbox></nav>
      <div class="side__foot">
        <a class="side__link" href="../index.html" target="_blank" rel="noopener"><span>View site</span>${icon('ext', 'icon--sm')}</a>
      </div>
    </aside>
    <div class="scrim" data-scrim></div>
    <div class="main">
      <header class="top">
        <button class="btn btn--ghost btn--icon top__menu" type="button" data-menu aria-label="Open menu" aria-controls="side" aria-expanded="false">${icon('menu')}</button>
        <div class="gsearch" role="search"><input class="input" type="search" placeholder="Search products, SKU, posts" aria-label="Search products, SKU and posts" data-gs autocomplete="off"><span class="kbd" aria-hidden="true">/</span><span class="gsearch__go" aria-hidden="true">${icon('search', 'icon--sm')}</span><div class="pop" data-gs-pop hidden></div></div>
        <div class="top__right">
          <a class="btn btn--ghost top__site" href="../index.html" target="_blank" rel="noopener" aria-label="View site" title="View site">${icon('globe')}<span>View site</span></a>
          <div class="umenu"><button class="umenu__btn" type="button" data-um aria-haspopup="menu" aria-expanded="false"><span class="avatar" data-av></span><span class="name" data-uname></span>${icon('chevd', 'icon--sm')}</button>
            <div class="menu" role="menu" data-um-menu hidden>
              <div class="menu__head" data-uhead></div>
              <div class="menu__as" role="group" aria-label="Demo: see the admin as" data-uas></div>
              <a role="menuitem" href="../index.html" target="_blank" rel="noopener">${icon('ext')} View site</a>
              <a role="menuitem" href="#/help">${icon('help')} Help</a>
              <button role="menuitem" type="button" data-reset class="is-danger">${icon('reset')} Reset demo…</button>
              <button role="menuitem" type="button" data-logout>${icon('logout')} Log out</button>
            </div></div>
        </div>
      </header>
      <main class="view" id="view" tabindex="-1"></main>
    </div>
  </div>`;
  drawUser();
  const sh = $('.shell', app);
  const setNav = (on) => { sh.classList.toggle('is-nav', on); $('[data-menu]', app).setAttribute('aria-expanded', String(on)); };
  $('[data-menu]', app).onclick = () => setNav(!sh.classList.contains('is-nav'));
  $('[data-scrim]', app).onclick = () => setNav(false);
  $('#side', app).addEventListener('click', (e) => { if (e.target.closest('a')) setNav(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sh.classList.contains('is-nav')) { setNav(false); $('[data-menu]', app).focus(); } });
  /* user menu */
  const um = $('[data-um]', app), menu = $('[data-um-menu]', app);
  const setMenu = (on, refocus) => { menu.hidden = !on; um.setAttribute('aria-expanded', String(on)); if (!on && refocus) um.focus(); };
  um.onclick = (e) => { e.stopPropagation(); setMenu(menu.hidden); };
  /* keyboard: Escape closes the menu and gives the focus back to its button; arrows move between the items */
  document.addEventListener('keydown', (e) => {
    if (menu.hidden && !(e.target === um && (e.key === 'ArrowDown' || e.key === 'ArrowUp'))) return;
    if (e.key === 'Escape') { e.preventDefault(); setMenu(false, true); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || !e.target.closest('.umenu')) return;
    e.preventDefault();
    setMenu(true);
    const items = $$('[role^="menuitem"]', menu), i = items.indexOf(document.activeElement);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
    items[next].focus();
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.umenu')) setMenu(false); });
  menu.addEventListener('click', (e) => { const as = e.target.closest('[data-as]'); if (e.target.closest('a,button')) setMenu(false); if (as) switchTo(as.dataset.as); });
  $('[data-logout]', app).onclick = async () => { if (current && current.leave && !(await current.leave())) return; current = null; session.logout(); renderLogin(); };
  $('[data-reset]', app).onclick = resetDemo;
  /* phones: a short placeholder that fits the field */
  const mq = window.matchMedia('(max-width: 640px)');
  const setPh = () => { const i = $('[data-gs]', app); if (i) i.placeholder = mq.matches ? 'Search' : 'Search products, SKU, posts'; };
  setPh(); mq.addEventListener('change', setPh);
  globalSearch();
  countProducts();
}
/* the menu and the name in the header follow the person and the role */
function drawUser() {
  if (!$('.shell', app)) return;
  const u = me(), role = (r) => (ROLES[r] || ROLES.editor).label;
  $('[data-navbox]', app).innerHTML = NAV.map(([g, items]) => [g, items.filter(([k]) => can(k))]).filter(([, items]) => items.length)
    .map(([g, items]) => `<div class="nav__label">${g}</div>${items.map(([k, l, ic]) => `<a href="#/${k}" data-nav="${k}">${icon(ic)}<span>${l}</span>${k === 'products' ? '<span class="n" data-n-products></span>' : k === 'requests' ? '<span class="n n--new" data-n-requests hidden></span>' : ''}</a>`).join('')}`).join('')
    + `<div class="nav__label">Support</div><a href="#/help" data-nav="help">${icon('help')}<span>Help</span></a>`;
  $('[data-av]', app).textContent = initials(u.name);
  $('[data-uname]', app).textContent = u.name;
  $('[data-uhead]', app).innerHTML = `<b>${esc(u.name)}</b><br><span class="small muted">${role(u.role)}</span>`;
  $('[data-uas]', app).innerHTML = `<span class="eyebrow">Demo: see the admin as</span>${users().map((x) => `<button role="menuitemradio" type="button" data-as="${esc(x.id)}" aria-checked="${x.id === u.id}">${x.id === u.id ? icon('check') : '<span class="icon"></span>'}<span class="grow">${esc(x.name)}</span><span class="small muted">${role(x.role)}</span></button>`).join('')}`;
  markNav();
  countProducts();
}
window.addEventListener('mf:me', drawUser);
const navKeyOf = (key) => (key === 'product' || key === 'history' ? 'products' : key);
function markNav() {
  const key = navKeyOf(parseHash().parts[0] || 'products');
  $$('[data-nav]', app).forEach((a) => (a.dataset.nav === key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
}
async function switchTo(id) {
  if (id === me().id) return;
  if (current && current.leave && !(await current.leave())) return;
  current = null;
  setMe(id); drawUser();
  await route(true);
  toast(`You now see the admin as ${me().name} (${(ROLES[me().role] || ROLES.editor).label})`);
}
async function countProducts() {
  const rq = $('[data-n-requests]', app);
  if (rq) { const n = newRequests(); rq.hidden = !n; rq.innerHTML = `${n}<span class="sr"> new</span>`; }
  const el = $('[data-n-products]', app); if (!el) return;
  const list = await load('catalog');
  el.textContent = list.filter((p) => !p._deleted).length;
}
onChange(() => countProducts());

async function resetDemo() {
  const st = store.get();
  const n = (st.log || []).length;
  const ok = await confirmDialog({ title: 'Reset the demo?', body: `This removes every change saved in this browser${n ? ` (${n} recent change${n > 1 ? 's' : ''})` : ''}: products, prices, photos, categories, home page, blog posts and pages go back to the original catalogue, and the requests and 3D downloads from the demo site are cleared. This cannot be undone.`, ok: 'Reset demo', danger: true });
  if (!ok) return;
  await MF.reset();
  try { localStorage.removeItem('mfdemo.preview'); } catch { /* ignore */ }
  invalidate();
  const ui = await import('./ui.js'); ui.resetLibrary();
  if (current && current.destroy) current.destroy();
  current = null;
  drawUser();
  location.hash = '#/products';
  await route(true);
  toast('Demo reset · the site shows the original catalogue again', { link: { label: 'View site', href: '../index.html' } });
}

/* global search: products (SKU / name), categories, blog posts */
function globalSearch() {
  const inp = $('[data-gs]', app), pop = $('[data-gs-pop]', app);
  let hits = [], sel = 0;
  const draw = async () => {
    const q = inp.value.trim().toLowerCase();
    if (!q) { pop.hidden = true; return; }
    const [prods, cats, posts] = await Promise.all([load('catalog'), load('categories'), load('blog')]);
    const P = prods.filter((p) => !p._deleted && ((p.sku || '').toLowerCase().includes(q) || LE(p.name).toLowerCase().includes(q) || (p.variation_skus || []).some((s) => s.toLowerCase().includes(q)))).sort((a, b) => { const r = (p) => { const k = (p.sku || '').toLowerCase(); return k === q ? 0 : k.startsWith(q) ? 1 : 2; }; return r(a) - r(b); }).slice(0, 7);
    const C = cats.filter((c) => LE(c.name).toLowerCase().includes(q) || LE(c.name, 'lv').toLowerCase().includes(q)).slice(0, 3);
    const B = posts.filter((b) => LE(b.title).toLowerCase().includes(q)).slice(0, 3);
    hits = [...P.map((p) => ({ href: `#/product/${encodeURIComponent(p.id)}`, html: `${img(thumbOf((p.images || [])[0], (p.image_meta || [])[0]), { cls: '', w: 72, h: 72 })}<span class="grow"><b>${esc(LE(p.name))}</b><br><span class="psku">${esc(p.sku)}</span></span>`, g: 'Products' })),
      ...C.map((c) => ({ href: `#/categories?edit=${encodeURIComponent(c.id)}`, html: `<span class="grow"><b>${esc(LE(c.name))}</b> <span class="muted small">Category</span></span>`, g: 'Categories' })),
      ...B.map((b) => ({ href: `#/blog/${encodeURIComponent(b.slug)}`, html: `<span class="grow"><b>${esc(LE(b.title))}</b> <span class="muted small">Blog post</span></span>`, g: 'Blog' }))];
    sel = 0;
    let g = '';
    pop.innerHTML = hits.map((h, i) => `${h.g !== g ? `<div class="pop__group">${(g = h.g)}</div>` : ''}<a class="pop__item" href="${h.href}" data-i="${i}" aria-selected="${i === 0}">${h.html}</a>`).join('') || `<div class="pop__empty">Nothing found for “${esc(inp.value)}”. Try a SKU like 11210.SOLAR.</div>`;
    pop.hidden = false;
    hydrate(pop);
  };
  inp.addEventListener('input', draw);
  inp.addEventListener('focus', () => { if (inp.value) draw(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(hits.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); $$('[data-i]', pop).forEach((b, i) => b.setAttribute('aria-selected', String(i === sel))); }
    if (e.key === 'Enter' && hits[sel]) { e.preventDefault(); location.hash = hits[sel].href; inp.value = ''; pop.hidden = true; inp.blur(); }
    if (e.key === 'Escape') { inp.value = ''; pop.hidden = true; inp.blur(); }
  });
  pop.addEventListener('mousedown', (e) => e.preventDefault());
  pop.addEventListener('click', (e) => { if (e.target.closest('a')) { inp.value = ''; pop.hidden = true; } });
  inp.addEventListener('blur', () => setTimeout(() => { pop.hidden = true; }, 150));
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !e.target.closest('input, textarea, select, [contenteditable]') && !document.querySelector('.modal-wrap')) { e.preventDefault(); inp.focus(); }
  });
}

/* ------------------------------------------------------------ routing */
async function route(force = false) {
  if (!session.on()) { renderLogin(); return; }
  if (!$('.shell', app)) shell();
  if (routing) return;
  const hash = location.hash || '#/products';
  if (!force && current && current.leave && lastHash && hash !== lastHash) {
    routing = true;
    const ok = await current.leave();
    routing = false;
    if (!ok) { history.replaceState(null, '', lastHash); return; }
  }
  if (current && current.destroy) current.destroy();
  current = null;
  lastHash = hash;
  const { parts, q } = parseHash();
  let key = parts[0] || 'products';
  if (key === 'login') { history.replaceState(null, '', '#/products'); key = 'products'; }
  if (!VIEWS[key]) key = 'products';
  markNav();
  /* a fresh element per screen, so listeners of the previous screen never fire here */
  const old = $('#view', app);
  const view = old.cloneNode(false);
  old.replaceWith(view);
  view.innerHTML = '<div class="loading" role="status" aria-label="Loading"><span class="skel skel--title"></span><span class="skel skel--line"></span><span class="skel skel--card"></span></div>';
  const TITLES = { products: 'Products', product: 'Product', categories: 'Categories', prices: 'Prices', import: 'Import / export', home: 'Home page', blog: 'Blog', pages: 'Footer pages', media: 'Media library', translations: 'Translations', access: '3D file access', requests: 'Requests and wishlists', palettes: 'Colour palettes', history: 'Version history', users: 'Users and roles', log: 'Change log', help: 'Help' };
  document.title = `${TITLES[key] || 'Admin'} · Metalfabrik admin`;
  /* the role decides which screens open, also when the address is typed by hand */
  if (!can(key)) {
    const adm = users().find((u) => u.role === 'admin');
    view.innerHTML = `<div class="panel"><div class="empty">${icon('lock')}<b>Your role does not open this screen</b><span>${esc(me().name)} is an ${(ROLES[me().role] || ROLES.editor).label}. ${esc(TITLES[key] || 'This screen')} is open to Admins.</span><span class="row" style="justify-content:center"><a class="btn" href="#/products">Back to products</a>${adm ? `<button class="btn btn--primary" type="button" data-toadmin>See the admin as ${esc(adm.name)}</button>` : ''}</span></div></div>`;
    const b = $('[data-toadmin]', view); if (b) b.onclick = () => switchTo(adm.id);
    view.focus({ preventScroll: true });
    return;
  }
  try {
    const mod = await VIEWS[key]();
    if (lastHash !== hash) return;
    view.innerHTML = '';
    current = (await mod.render(view, { parts, q, go })) || null;
    if (!q.get('section')) window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  } catch (e) {
    console.warn(e);
    view.innerHTML = `<div class="panel"><div class="empty"><b>This screen could not be opened</b><span>${esc(e.message || e)}</span><a class="btn" href="#/products">Back to products</a></div></div>`;
  }
}
window.addEventListener('hashchange', () => route());
/* another admin tab saved something: an editor decides for itself (it may hold unsaved text); any other screen is redrawn with the new data */
onExternal(() => {
  if (!session.on() || !$('.shell', app)) return;
  drawUser();
  if (current && current.external) { current.external(); return; }
  if (document.querySelector('.modal-wrap') || (current && current.dirty && current.dirty())) return;
  const y = window.scrollY;
  route(true).then(() => window.scrollTo(0, y));
});
window.addEventListener('beforeunload', (e) => { if (current && current.dirty && current.dirty()) { e.preventDefault(); e.returnValue = ''; } });

function boot() { route(true); }
boot();

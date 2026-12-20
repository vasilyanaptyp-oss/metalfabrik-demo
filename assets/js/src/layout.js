/* Metalfabrik demo · layout.js (owner: builder-design-system)
 * One script tag per page: <script type="module" src="assets/js/layout.js"></script>
 * - injects the site header (logo, Street furniture mega dropdown from data/categories.json, Catalogue PDF, search,
 *   EN/LV, login, wishlist, cart), the mobile drawer and the footer. Optional mounts: [data-site-header], [data-site-footer].
 * - loads i18n.js, store.js, search.js, breadcrumbs.js when they exist (their hooks: data-mf, data-mf-count, data-mf-search, data-lang).
 * - shared UI helpers on window.MF: icon, openDrawer, closeDrawer, openLightbox, toast, initCarousels, reveal, lang.
 * - fires document event "mf:layout" when header and footer are in the DOM.
 */

const ROOT = new URL('../../', import.meta.url);
const url = (p) => new URL(p, ROOT).href;
const MF = (window.MF = window.MF || {});
const doc = document;
doc.documentElement.classList.add('js');

/* second stylesheet (drawer, lightbox, mega, mobile nav): loaded strictly on first interaction via ensureLateCss() */
let lateCssP = null;
let lateCssDone = !!doc.querySelector('link[href*="components-late.css"]');
function ensureLateCss() {
  if (lateCssP) return lateCssP;
  if (lateCssDone) return (lateCssP = Promise.resolve());
  lateCssP = new Promise((res) => {
    const l = doc.createElement('link');
    l.rel = 'stylesheet';
    l.href = url('assets/css/components-late.css');
    l.onload = () => { lateCssDone = true; res(); };
    l.onerror = () => { lateCssDone = true; res(); };
    doc.head.append(l);
  });
  return lateCssP;
}
MF.ensureLateCss = ensureLateCss;
if (doc.querySelector('.drawer, .mega, .lightbox')) ensureLateCss();

/* ------------------------------------------------------------------ language */
function storedLang() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'lv') return q;
    const s = localStorage.getItem('mf.lang') || localStorage.getItem('mf_lang');
    return s === 'lv' ? 'lv' : 'en';
  } catch (e) { return 'en'; }
}
let LANG = storedLang();
const lang = () => (MF.i18n && MF.i18n.lang ? MF.i18n.lang() : LANG);
const tr = (f) => (f == null ? '' : typeof f === 'string' ? f : f[lang()] || f.en || '');
doc.documentElement.lang = LANG;

const S = {
  street: { en: 'Street furniture', lv: 'Ielu mēbeles' },
  catalogue: { en: 'Catalogue', lv: 'Katalogs' },
  materials: { en: 'Materials', lv: 'Materiāli' },
  about: { en: 'About', lv: 'Par mums' },
  custom: { en: 'Custom Furniture', lv: 'Individuālie risinājumi' },
  contacts: { en: 'Contact', lv: 'Kontakti' },
  search: { en: 'Search', lv: 'Meklēt' },
  searchPh: { en: 'Search products or SKU', lv: 'Meklēt produktus vai kodu' },
  siteSearch: { en: 'Site search', lv: 'Meklēšana vietnē' },
  login: { en: 'Log in', lv: 'Pieslēgties' },
  logout: { en: 'Log out', lv: 'Izrakstīties' },
  account: { en: 'My account', lv: 'Mans konts' },
  signedIn: { en: 'Signed in as {email}', lv: 'Pieslēdzāties kā {email}' },
  wishlist: { en: 'Wishlist', lv: 'Vēlmju saraksts' },
  cart: { en: 'Basket', lv: 'Grozs' },
  menu: { en: 'Menu', lv: 'Izvēlne' },
  close: { en: 'Close', lv: 'Aizvērt' },
  allCats: { en: 'All categories', lv: 'Visas kategorijas' },
  skip: { en: 'Skip to content', lv: 'Pāriet uz saturu' },
  langLabel: { en: 'Language', lv: 'Valoda' },
  claim: { en: 'Street furniture of our own design, made in Latvia.', lv: 'Pašu radītas ielu mēbeles, ražotas Latvijā.' },
  hours: { en: 'Mon–Fri 8:00–17:00', lv: 'P–Pk 8:00–17:00' },
  company: { en: 'Company', lv: 'Uzņēmums' },
  product: { en: 'Product', lv: 'Produkts' },
  ordering: { en: 'Ordering', lv: 'Pasūtīšana' },
  rights: { en: 'All rights reserved', lv: 'Visas tiesības aizsargātas' },
  reqs: { en: 'Requirements checklist', lv: 'Prasību saraksts' },
  prev: { en: 'Previous', lv: 'Iepriekšējais' },
  next: { en: 'Next', lv: 'Nākamais' },
  zoom: { en: 'Zoom', lv: 'Tuvināt' },
  home: { en: 'Metalfabrik home', lv: 'Metalfabrik sākums' },
  mainNav: { en: 'Main', lv: 'Galvenā navigācija' },
  imgViewer: { en: 'Image viewer', lv: 'Attēlu skatītājs' },
  newTab: { en: '(opens in new tab)', lv: '(atveras jaunā cilnē)' },
};

const FOOTER = [
  { title: S.company, links: [
    ['about', { en: 'About', lv: 'Par mums' }], ['privacy-policy', { en: 'Privacy Policy', lv: 'Privātuma politika' }],
    ['terms-conditions', { en: 'Terms & Conditions', lv: 'Lietošanas noteikumi' }], ['affiliate-partnerships', { en: 'Affiliate Partnerships', lv: 'Partnerība' }],
    ['contacts', { en: 'Contact', lv: 'Kontakti' }], ['@blog.html', { en: 'Blog', lv: 'Blogs' }] ] },
  { title: S.product, links: [
    ['materials-finish', { en: 'Materials and finish', lv: 'Materiāli un apstrāde' }], ['warranty', { en: 'Warranty', lv: 'Garantija' }],
    ['maintenance', { en: 'Maintenance', lv: 'Apkope' }], ['delivery', { en: 'Delivery', lv: 'Piegāde' }] ] },
  { title: S.ordering, links: [
    ['payment', { en: 'Payment', lv: 'Maksājumi' }], ['returns', { en: 'Returns', lv: 'Preces atgriešana' }], ['faq', { en: 'FAQ', lv: 'BUJ' }] ] },
];

/* Categories of the current metalfabrik.eu menu; replaced by data/categories.json when it exists. */
const SITE_IMG = 'assets/img/site/';
const FALLBACK_CATS = [
  ['benches', 'Benches', 'Soli'], ['picnic-tables', 'Picnic tables', 'Piknika galdi'], ['trash-bins', 'Trash bins', 'Atkritumu tvertnes'],
  ['bike-racks', 'Bike racks', 'Velonovietnes'], ['planters', 'Planters', 'Augu kastes'], ['tree-guards', 'Tree guards', 'Koku aizsargi'],
  ['barriers', 'Barriers', 'Barjeras'], ['shelters', 'Shelters', 'Nojumes'], ['loungers', 'Loungers', 'Zviļņi'],
  ['bollards', 'Bollards', 'Stabiņi'], ['info-stands', 'Info stands', 'Info stendi'], ['solar-furniture', 'Solar furniture', 'Solārās mēbeles'],
  ['modular-furniture', 'Modular furniture', 'Modulārās mēbeles'],
].map(([slug, en, lv], i) => ({ id: slug, slug, name: { en, lv }, order: i + 1 }));
const OWN_CAT_IMG = { benches: 1, 'trash-bins': 1, 'solar-furniture': 1, planters: 1, 'bike-racks': 1, 'modular-furniture': 1, 'picnic-tables': 1 };
const catImg = (c) => (c.image ? url(c.image) : OWN_CAT_IMG[c.slug] ? url(`${SITE_IMG}cat-${c.slug}-480.webp`) : '');

let CATS = FALLBACK_CATS;
let catsPromise = null;
async function loadCategories() {
  try {
    const j = await (window.__mfCats || (window.__mfCats = fetch(url('data/categories.json')).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
    if (!j) return;
    const list = (Array.isArray(j) ? j : j.categories || []).filter((c) => c && c.slug && c.published !== false && c.hidden !== true && !c.parent);
    if (list.length) CATS = list.sort((a, b) => (a.order || 0) - (b.order || 0));
  } catch (e) { /* keep fallback */ }
}
function ensureCategories() {
  if (catsPromise) return catsPromise;
  catsPromise = loadCategories().then(() => {
    if (CATS !== FALLBACK_CATS) refreshLazy();
    return CATS;
  });
  return catsPromise;
}
MF.categories = () => CATS;
MF.ensureCategories = ensureCategories;

/* ------------------------------------------------------------------ helpers */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* Icons of the shell are inlined once (no request, cheap <use>); any other icon comes from the shared sprite file. */
const INLINE_ICONS = `<symbol id="mfi-magnifying-glass" viewBox="0 0 256 256"><path d="M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/></symbol><symbol id="mfi-heart" viewBox="0 0 256 256"><path d="M178,40c-20.65,0-38.73,8.88-50,23.89C116.73,48.88,98.65,40,78,40a62.07,62.07,0,0,0-62,62c0,70,103.79,126.66,108.21,129a8,8,0,0,0,7.58,0C136.21,228.66,240,172,240,102A62.07,62.07,0,0,0,178,40ZM128,214.8C109.74,204.16,32,155.69,32,102A46.06,46.06,0,0,1,78,56c19.45,0,35.78,10.36,42.6,27a8,8,0,0,0,14.8,0c6.82-16.67,23.15-27,42.6-27a46.06,46.06,0,0,1,46,46C224,155.61,146.24,204.15,128,214.8Z"/></symbol><symbol id="mfi-shopping-cart-simple" viewBox="0 0 256 256"><path d="M104,216a16,16,0,1,1-16-16A16,16,0,0,1,104,216Zm88-16a16,16,0,1,0,16,16A16,16,0,0,0,192,200ZM239.71,74.14l-25.64,92.28A24.06,24.06,0,0,1,191,184H92.16A24.06,24.06,0,0,1,69,166.42L33.92,40H16a8,8,0,0,1,0-16H40a8,8,0,0,1,7.71,5.86L57.19,64H232a8,8,0,0,1,7.71,10.14ZM221.47,80H61.64l22.81,82.14A8,8,0,0,0,92.16,168H191a8,8,0,0,0,7.71-5.86Z"/></symbol><symbol id="mfi-user" viewBox="0 0 256 256"><path d="M230.92,212c-15.23-26.33-38.7-45.21-66.09-54.16a72,72,0,1,0-73.66,0C63.78,166.78,40.31,185.66,25.08,212a8,8,0,1,0,13.85,8c18.84-32.56,52.14-52,89.07-52s70.23,19.44,89.07,52a8,8,0,1,0,13.85-8ZM72,96a56,56,0,1,1,56,56A56.06,56.06,0,0,1,72,96Z"/></symbol><symbol id="mfi-list" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM40,72H216a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16ZM216,184H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z"/></symbol><symbol id="mfi-x" viewBox="0 0 256 256"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></symbol><symbol id="mfi-caret-down" viewBox="0 0 256 256"><path d="M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z"/></symbol><symbol id="mfi-arrow-right" viewBox="0 0 256 256"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></symbol><symbol id="mfi-arrow-left" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H59.31l58.35,58.34a8,8,0,0,1-11.32,11.32l-72-72a8,8,0,0,1,0-11.32l72-72a8,8,0,0,1,11.32,11.32L59.31,120H216A8,8,0,0,1,224,128Z"/></symbol><symbol id="mfi-magnifying-glass-plus" viewBox="0 0 256 256"><path d="M152,112a8,8,0,0,1-8,8H120v24a8,8,0,0,1-16,0V120H80a8,8,0,0,1,0-16h24V80a8,8,0,0,1,16,0v24h24A8,8,0,0,1,152,112Zm77.66,117.66a8,8,0,0,1-11.32,0l-50.06-50.07a88.11,88.11,0,1,1,11.31-11.31l50.07,50.06A8,8,0,0,1,229.66,229.66ZM112,184a72,72,0,1,0-72-72A72.08,72.08,0,0,0,112,184Z"/></symbol><symbol id="mfi-arrows-out-simple" viewBox="0 0 256 256"><path d="M216,48V96a8,8,0,0,1-16,0V67.31l-50.34,50.35a8,8,0,0,1-11.32-11.32L188.69,56H160a8,8,0,0,1,0-16h48A8,8,0,0,1,216,48ZM106.34,138.34,56,188.69V160a8,8,0,0,0-16,0v48a8,8,0,0,0,8,8H96a8,8,0,0,0,0-16H67.31l50.35-50.34a8,8,0,0,0-11.32-11.32Z"/></symbol><symbol id="mfi-minus" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128Z"/></symbol><symbol id="mfi-plus" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H136v80a8,8,0,0,1-16,0V136H40a8,8,0,0,1,0-16h80V40a8,8,0,0,1,16,0v80h80A8,8,0,0,1,224,128Z"/></symbol><symbol id="mfi-check" viewBox="0 0 256 256"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></symbol><symbol id="mfi-lock-simple" viewBox="0 0 256 256"><path d="M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96ZM208,208H48V96H208V208Z"/></symbol><symbol id="mfi-file-text" viewBox="0 0 256 256"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></symbol><symbol id="mfi-squares-four" viewBox="0 0 256 256"><path d="M104,40H56A16,16,0,0,0,40,56v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,104,40Zm0,64H56V56h48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,64H152V56h48Zm-96,32H56a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,104,136Zm0,64H56V152h48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,200,136Zm0,64H152V152h48Z"/></symbol>`;
const INLINE_SET = new Set(['magnifying-glass', 'heart', 'shopping-cart-simple', 'user', 'list', 'x', 'caret-down', 'arrow-right', 'arrow-left', 'magnifying-glass-plus', 'arrows-out-simple', 'minus', 'plus', 'check', 'lock-simple', 'file-text', 'squares-four']);
{ const holder = doc.createElement('div'); holder.hidden = true; holder.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${INLINE_ICONS}</svg>`; doc.body.prepend(holder); }
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="${INLINE_SET.has(name) ? '#mfi-' + name : url(SITE_IMG + 'icons.svg') + '#' + name}"/></svg>`;
MF.icon = icon;
MF.lang = lang;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const catalogueUrl = () => (lang() === 'lv' ? 'https://metalfabrik.eu/lv/katalogs/' : 'https://metalfabrik.eu/catalogue/');

/* ------------------------------------------------------------------ header */
const OWN_SKIP = !doc.querySelector('.skip-link');
function headerHTML() {
  const here = location.pathname.split('/').pop() || 'index.html';
  const langBtns = `<div class="lang-switch" role="group" aria-label="${esc(tr(S.langLabel))}">
      <button type="button" data-lang="en" aria-pressed="${lang() === 'en'}" lang="en">EN</button><span aria-hidden="true">/</span>
      <button type="button" data-lang="lv" aria-pressed="${lang() === 'lv'}" lang="lv">LV</button></div>`;
  return `
  ${OWN_SKIP ? `<a class="skip-link" href="#main">${esc(tr(S.skip))}</a>` : ''}
  <header class="site-header" data-mf-header>
    <div class="container site-header__bar">
      <a class="site-header__logo" href="${url('index.html')}" aria-label="${esc(tr(S.home))}">
        <img src="${url(SITE_IMG + 'logo.svg')}" width="124" height="38" alt="Metalfabrik"></a>
      <nav class="site-nav" aria-label="${esc(tr(S.mainNav))}">
        <div class="nav-mega-wrap">
          <button class="site-nav__link" type="button" data-mega-toggle aria-expanded="false" aria-controls="mf-mega">${esc(tr(S.street))} ${icon('caret-down', 'icon--sm')}</button>
          <div class="mega" id="mf-mega" data-mega></div>
        </div>
        <a class="site-nav__link" href="${catalogueUrl()}" target="_blank" rel="noopener" data-mf="catalogue">${esc(tr(S.catalogue))} <span class="site-nav__tag">PDF</span><span class="visually-hidden"> ${esc(tr(S.newTab))}</span></a>
        <a class="site-nav__link" href="${url('page.html?p=materials-finish')}"${here === 'page.html' && /p=materials-finish/.test(location.search) ? ' aria-current="page"' : ''}>${esc(tr(S.materials))}</a>
        <a class="site-nav__link" href="${url('page.html?p=about')}"${here === 'page.html' && /p=about/.test(location.search) ? ' aria-current="page"' : ''}>${esc(tr(S.about))}</a>
        <a class="site-nav__link" href="${url('page.html?p=contacts')}"${here === 'page.html' && /p=contacts/.test(location.search) ? ' aria-current="page"' : ''}>${esc(tr(S.contacts))}</a>
      </nav>
      <div class="site-header__tools">
        <form class="search-field search-field--pill site-header__search" role="search" aria-label="${esc(tr(S.siteSearch))}" action="${url('search.html')}" data-mf-search>
          <input class="search-field__input" type="search" name="q" autocomplete="off" placeholder="${esc(tr(S.searchPh))}" aria-label="${esc(tr(S.search))}">
          <button class="search-field__go" type="submit" aria-label="${esc(tr(S.search))}">${icon('magnifying-glass')}</button>
        </form>
        ${langBtns}
        <button class="icon-btn site-header__search-btn" type="button" data-search-toggle aria-expanded="false" aria-controls="mf-search-sheet" aria-label="${esc(tr(S.search))}">${icon('magnifying-glass')}</button>
        <button class="icon-btn" type="button" data-mf="login" aria-label="${esc(tr(S.login))}">${icon('user')}</button>
        <button class="icon-btn" type="button" data-mf="wishlist" aria-label="${esc(tr(S.wishlist))}">${icon('heart')}<span class="icon-btn__count" data-mf-count="wishlist" data-empty></span></button>
        <button class="icon-btn" type="button" data-mf="cart" aria-label="${esc(tr(S.cart))}">${icon('shopping-cart-simple')}<span class="icon-btn__count" data-mf-count="cart" data-empty></span></button>
        <button class="icon-btn site-header__menu-btn" type="button" data-menu-toggle aria-expanded="false" aria-controls="mf-mnav" aria-label="${esc(tr(S.menu))}">${icon('list')}</button>
      </div>
    </div>
  </header>
  <div class="search-scrim" data-search-scrim aria-hidden="true"></div>
  <div class="search-sheet" id="mf-search-sheet" data-search-sheet role="dialog" aria-modal="true" aria-label="${esc(tr(S.siteSearch))}" aria-hidden="true"></div>
  <div class="drawer" id="mf-mnav" data-drawer="menu" aria-hidden="true"></div>`;
}
/* Mega dropdown and mobile drawer bodies are built on first use (hover, focus or click), not on page load. */
/* The client's own thin line icons from the current metalfabrik.eu Street furniture menu. */
function megaHTML() {
  return `<div class="container mega__inner">
      <ul class="mega__list">
        ${CATS.map((c) => `<li><a class="mega__link" href="${url('category.html?c=' + encodeURIComponent(c.slug))}" data-cat="${esc(c.slug)}"><span class="mega__name">${esc(tr(c.name))}</span><span class="mega__meta">${c.product_count != null ? `<span class="mega__count t-num">${esc(c.product_count)}</span>` : ''}${icon('arrow-right', 'icon--sm')}</span></a></li>`).join('')}
        <li><a class="mega__link" href="https://metalfabrik.eu/custom-product/" target="_blank" rel="noopener"><span class="mega__name">${esc(tr(S.custom))}</span> ${icon('arrow-right', 'icon--sm')}<span class="visually-hidden"> ${esc(tr(S.newTab))}</span></a></li>
        <li><a class="mega__link mega__link--all" href="${url('categories.html')}">${esc(tr(S.allCats))} ${icon('arrow-right', 'icon--sm')}</a></li>
      </ul>
      <div class="stage mega__preview" aria-hidden="true">
        ${CATS.filter(catImg).map((c, i) => `<img class="stage__img${i === 0 ? ' is-active' : ''}" data-cat="${esc(c.slug)}" src="${catImg(c)}" width="480" height="300" alt=""${i === 0 ? '' : ' loading="lazy"'} decoding="async">`).join('')}
      </div>
    </div>`;
}
function drawerHTML() {
  const langBtns = `<div class="lang-switch" role="group" aria-label="${esc(tr(S.langLabel))}">
      <button type="button" data-lang="en" aria-pressed="${lang() === 'en'}" lang="en">EN</button><span aria-hidden="true">/</span>
      <button type="button" data-lang="lv" aria-pressed="${lang() === 'lv'}" lang="lv">LV</button></div>`;
  return `<div class="drawer__scrim" data-drawer-close></div>
    <div class="drawer__panel" role="dialog" aria-modal="true" aria-label="${esc(tr(S.menu))}">
      <header class="drawer__head">${langBtns}
        <button class="icon-btn" type="button" data-drawer-close aria-label="${esc(tr(S.close))}">${icon('x')}</button></header>
      <div class="drawer__body">
        <form class="search-field" role="search" aria-label="${esc(tr(S.siteSearch))}" action="${url('search.html')}" data-mf-search style="margin-bottom:var(--s-4)">
          ${icon('magnifying-glass')}
          <input class="search-field__input" type="search" name="q" autocomplete="off" placeholder="${esc(tr(S.searchPh))}" aria-label="${esc(tr(S.search))}">
        </form>
        <nav aria-label="${esc(tr(S.menu))}">
          <div class="m-nav__group">
            <a class="m-nav__link" href="${url('categories.html')}">${esc(tr(S.street))} ${icon('arrow-right')}</a>
            <div class="m-nav__sub">${CATS.map((c) => `<a href="${url('category.html?c=' + encodeURIComponent(c.slug))}">${esc(tr(c.name))}</a>`).join('')}<a href="https://metalfabrik.eu/custom-product/" target="_blank" rel="noopener">${esc(tr(S.custom))}<span class="visually-hidden"> ${esc(tr(S.newTab))}</span></a></div>
          </div>
          <div class="m-nav__group"><a class="m-nav__link" href="${catalogueUrl()}" target="_blank" rel="noopener" data-mf="catalogue">${esc(tr(S.catalogue))} <span class="site-nav__tag">PDF</span><span class="visually-hidden"> ${esc(tr(S.newTab))}</span></a></div>
          <div class="m-nav__group"><a class="m-nav__link" href="${url('page.html?p=materials-finish')}">${esc(tr(S.materials))} ${icon('arrow-right')}</a></div>
          <div class="m-nav__group"><a class="m-nav__link" href="${url('page.html?p=about')}">${esc(tr(S.about))} ${icon('arrow-right')}</a></div>
          <div class="m-nav__group"><a class="m-nav__link" href="${url('page.html?p=contacts')}">${esc(tr(S.contacts))} ${icon('arrow-right')}</a></div>
        </nav>
      </div>
      <footer class="drawer__foot m-nav__tools">
        <button class="btn btn--ghost" type="button" data-mf="login">${icon('user')} <span data-mf-user-label>${esc(tr(S.login))}</span></button>
        <button class="btn btn--ghost" type="button" data-mf="wishlist">${icon('heart')} ${esc(tr(S.wishlist))}</button>
      </footer>
    </div>`;
}
/* Mobile / tablet search: a full-width sheet over the header with the same suggestions (search.js attaches to form[data-mf-search]). */
function syncInert() {
  const modalOpen = !!doc.querySelector('.drawer.is-open, .lightbox.is-open, .search-sheet.is-open');
  ['main', '[data-site-footer]', '[data-mf-header]'].forEach((sel) => {
    const el = doc.querySelector(sel);
    if (el) el.toggleAttribute('inert', modalOpen);
  });
}
function setSearchSheet(open) {
  const sh = doc.querySelector('[data-search-sheet]'), scrim = doc.querySelector('[data-search-scrim]'), btn = doc.querySelector('[data-search-toggle]'); if (!sh) return;
  if (open) ensureLateCss();
  if (open && !sh.firstElementChild) {
    sh.innerHTML = `<form class="search-field search-field--lg" role="search" aria-label="${esc(tr(S.siteSearch))}" action="${url('search.html')}" data-mf-search>
        ${icon('magnifying-glass')}
        <input class="search-field__input" type="search" name="q" autocomplete="off" enterkeyhint="search" placeholder="${esc(tr(S.searchPh))}" aria-label="${esc(tr(S.search))}">
      </form>
      <button class="icon-btn" type="button" data-search-close aria-label="${esc(tr(S.close))}">${icon('x')}</button>`;
  }
  sh.classList.toggle('is-open', open); sh.setAttribute('aria-hidden', String(!open));
  if (scrim) scrim.classList.toggle('is-open', open);
  if (btn) btn.setAttribute('aria-expanded', String(open));
  if (open) { sh.addEventListener('keydown', trap); doc.body.classList.add('is-locked'); if (LAZY) loadExtras(); else if (LAZY_SEARCH) loadSearch(); const inp = sh.querySelector('input'); setTimeout(() => inp.focus({ preventScroll: true }), 60); }
  else { sh.removeEventListener('keydown', trap); if (!doc.querySelector('.drawer.is-open, .lightbox.is-open')) doc.body.classList.remove('is-locked'); }
  syncInert();
  if (!open && btn && !doc.querySelector('.drawer.is-open, .lightbox.is-open')) btn.focus({ preventScroll: true });
}
function ensureMega() { ensureLateCss(); if (CATS === FALLBACK_CATS) ensureCategories(); const m = doc.querySelector('[data-mega]'); if (m && !m.firstElementChild) m.innerHTML = megaHTML(); return m; }
function ensureDrawer() { ensureLateCss(); if (CATS === FALLBACK_CATS) ensureCategories(); const d = doc.getElementById('mf-mnav'); if (d && !d.firstElementChild) { d.innerHTML = drawerHTML(); if (MF.i18n && MF.i18n.apply) { try { MF.i18n.apply(d); } catch (e) {} } if (MF.store && MF.store.sync) { try { MF.store.sync(d); } catch (e) {} } } return d; }

function footerHTML() {
  const y = new Date().getFullYear();
  return `<footer class="site-footer" data-mf-footer>
    <div class="container">
      <div class="site-footer__top">
        <div class="site-footer__brand">
          <img src="${url(SITE_IMG + 'logo-light.svg')}" width="157" height="48" alt="Metalfabrik" loading="lazy">
          <p class="site-footer__claim">${esc(tr(S.claim))}</p>
          <p class="site-footer__contact"><a href="mailto:info@metalfabrik.eu">info@metalfabrik.eu</a><span>${esc(tr(S.hours))}</span></p>
        </div>
        ${FOOTER.map((col) => `<nav class="site-footer__col" aria-label="${esc(tr(col.title))}"><h2>${esc(tr(col.title))}</h2>
          <ul class="site-footer__links">${col.links.map(([slug, label]) => `<li><a href="${url(slug[0] === '@' ? slug.slice(1) : 'page.html?p=' + slug)}">${esc(tr(label))}</a></li>`).join('')}</ul></nav>`).join('')}
      </div>
      <div class="site-footer__bottom">
        <span>© ${y} metalfabrik.eu. ${esc(tr(S.rights))}.</span>
        <a href="${url('requirements.html')}">${esc(tr(S.reqs))}</a>
        <div class="lang-switch" role="group" aria-label="${esc(tr(S.langLabel))}">
          <button type="button" data-lang="en" aria-pressed="${lang() === 'en'}" lang="en">EN</button><span aria-hidden="true">/</span>
          <button type="button" data-lang="lv" aria-pressed="${lang() === 'lv'}" lang="lv">LV</button></div>
      </div>
    </div>
  </footer>`;
}

let headerMount, footerMount, lastH = '', lastF = '';
function renderShell() {
  if (!headerMount) {
    headerMount = doc.querySelector('[data-site-header]');
    if (!headerMount) { headerMount = doc.createElement('div'); headerMount.setAttribute('data-site-header', ''); doc.body.prepend(headerMount); }
    footerMount = doc.querySelector('[data-site-footer]');
    if (!footerMount) { footerMount = doc.createElement('div'); footerMount.setAttribute('data-site-footer', ''); doc.body.append(footerMount); }
  }
  const megaOpen = !!doc.querySelector('.mega.is-open');
  const drawerOpen = !!doc.querySelector('#mf-mnav.is-open');
  const hh = headerHTML(), fh = footerHTML();
  if (hh === lastH && fh === lastF) return;
  if (hh !== lastH) { headerMount.innerHTML = hh; lastH = hh; }
  if (fh !== lastF) { footerMount.innerHTML = fh; lastF = fh; }
  if (megaOpen) setMega(true, true);
  if (drawerOpen) { const d = ensureDrawer(); d.classList.add('is-open'); d.setAttribute('aria-hidden', 'false'); d.addEventListener('keydown', trap); const x = d.querySelector('[data-lang][aria-pressed="true"]'); if (x) x.focus({ preventScroll: true }); }
  const mainEl = doc.getElementById('main');
  if (mainEl && !mainEl.hasAttribute('tabindex')) mainEl.setAttribute('tabindex', '-1');
  watchScroll();
  syncCounts();
  syncInert();
  if (MF.store && MF.store.sync) { try { MF.store.sync(headerMount); } catch (e) {} }
  if (MF.i18n && MF.i18n.apply) { try { MF.i18n.apply(headerMount); MF.i18n.apply(footerMount); } catch (e) {} }
}
/* Counter badges and auth state before store.js is loaded (it takes over once it is). cart = sum of qty, wishlist = items. */
function syncCounts() {
  if (MF.store) return;
  const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const n = { cart: read('mf.cart').reduce((a, it) => a + (Number(it && it.qty) || 1), 0), wishlist: read('mf.wishlist').length };
  doc.querySelectorAll('[data-mf-count]').forEach((el) => { const v = n[el.getAttribute('data-mf-count')] || 0; el.textContent = v > 99 ? '99+' : String(v); el.toggleAttribute('data-empty', v === 0); });
  let u = null;
  try { const raw = localStorage.getItem('mf.user'); const parsed = raw ? JSON.parse(raw) : null; u = parsed && typeof parsed === 'object' ? parsed : null; } catch (e) { u = null; }
  if (u) {
    const initial = String(u.name || u.email || '?').trim().charAt(0).toUpperCase();
    if (doc.documentElement.dataset.auth !== 'in') doc.documentElement.dataset.auth = 'in';
    if (doc.documentElement.dataset.userInitial !== initial) doc.documentElement.dataset.userInitial = initial;
    const label = tr(S.signedIn).replace('{email}', u.email || u.name || '') + ' · ' + tr(S.account);
    doc.querySelectorAll('[data-mf="login"], [data-mf-open="login"]').forEach((el) => {
      if (el.getAttribute('data-auth') !== '1') el.setAttribute('data-auth', '1');
      if (el.getAttribute('data-user-initial') !== initial) el.setAttribute('data-user-initial', initial);
      if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
      if (el.getAttribute('title') !== label) el.setAttribute('title', label);
    });
    doc.querySelectorAll('[data-mf-user-label]').forEach((el) => { const acc = tr(S.account); if (el.textContent !== acc) el.textContent = acc; });
  } else if (doc.documentElement.dataset.auth === 'in') {
    delete doc.documentElement.dataset.auth;
    delete doc.documentElement.dataset.userInitial;
    doc.querySelectorAll('[data-mf="login"], [data-mf-open="login"]').forEach((el) => {
      el.removeAttribute('data-auth');
      el.removeAttribute('data-user-initial');
      el.setAttribute('aria-label', tr(S.login));
      el.removeAttribute('title');
    });
    doc.querySelectorAll('[data-mf-user-label]').forEach((el) => { el.textContent = tr(S.login); });
  }
}
/* categories.json arrived or changed: rebuild the lazy bodies the next time they are needed */
function refreshLazy() {
  const m = doc.querySelector('[data-mega]'); if (m && m.firstElementChild) m.innerHTML = m.classList.contains('is-open') ? megaHTML() : '';
  const d = doc.getElementById('mf-mnav'); if (d && d.firstElementChild && !d.classList.contains('is-open') && d.dataset.opening !== '1') d.innerHTML = '';
}

/* header shadow after the first pixels of scroll, without a scroll listener */
let sentinel, scrollIO;
function watchScroll() {
  const header = doc.querySelector('.site-header');
  if (!sentinel) {
    sentinel = doc.createElement('div');
    sentinel.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:24px;pointer-events:none;visibility:hidden';
    doc.body.prepend(sentinel);
  }
  if (scrollIO) scrollIO.disconnect();
  scrollIO = new IntersectionObserver(([e]) => header.classList.toggle('is-scrolled', !e.isIntersecting));
  scrollIO.observe(sentinel);
}

/* ------------------------------------------------------------------ mega menu */
let megaTimer, megaOpenedByHoverAt = 0, megaOpening = 0;
function setMega(open, instant) {
  const mega = open ? ensureMega() : doc.querySelector('[data-mega]'); const btn = doc.querySelector('[data-mega-toggle]');
  if (!mega || !btn) return;
  clearTimeout(megaTimer);
  if (!open) {
    megaOpening++;
    mega.classList.remove('is-open');
    btn.setAttribute('aria-expanded', 'false');
    return;
  }
  doc.querySelectorAll('[data-mf-search] input').forEach((inp) => { if (doc.activeElement === inp) inp.blur(); });
  doc.querySelectorAll('.mf-suggest').forEach((el) => { el.hidden = true; });
  const applyOpen = () => {
    const curMega = doc.querySelector('[data-mega]'), curBtn = doc.querySelector('[data-mega-toggle]');
    if (!curMega || !curBtn) return;
    curMega.classList.add('is-open');
    curBtn.setAttribute('aria-expanded', 'true');
  };
  if (lateCssDone) {
    applyOpen();
  } else {
    const token = ++megaOpening;
    ensureLateCss().then(() => {
      if (token !== megaOpening) return;
      applyOpen();
    });
  }
  if (instant) return;
}
function previewCat(slug) {
  const imgs = doc.querySelectorAll('.mega__preview img'); if (!imgs.length) return;
  const hit = [...imgs].find((i) => i.dataset.cat === slug); if (!hit) return;
  imgs.forEach((i) => i.classList.toggle('is-active', i === hit));
}
const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

doc.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('[data-search-toggle]')) { setSearchSheet(true); return; }
  if (t.closest('[data-search-close], [data-search-scrim]')) { setSearchSheet(false); return; }
  if (doc.querySelector('.search-sheet.is-open') && !t.closest('[data-search-sheet], .mf-suggest, [role="listbox"]')) setSearchSheet(false);
  if (t.closest('[data-mega-toggle]')) {
    const isOpen = !!doc.querySelector('.mega.is-open');
    if (isOpen && Date.now() - megaOpenedByHoverAt < 500) {
      const first = doc.querySelector('.mega .mega__link');
      if (first) first.focus();
      return;
    }
    setMega(!isOpen);
    return;
  }
  if (!t.closest('.nav-mega-wrap')) setMega(false);
  if (t.closest('[data-menu-toggle]')) { openDrawer(ensureDrawer(), t.closest('[data-menu-toggle]')); return; }
  const closer = t.closest('[data-drawer-close]');
  if (closer) { closeDrawer(closer.closest('.drawer')); return; }
  if (t.closest('#mf-mnav a, #mf-mnav [data-mf]')) closeDrawer(doc.getElementById('mf-mnav'));
  const lb = t.closest('[data-lightbox]');
  if (lb) {
    const group = lb.getAttribute('data-lightbox');
    const all = [...doc.querySelectorAll(`[data-lightbox="${CSS.escape(group)}"]`)];
    e.preventDefault();
    openLightbox(all.map((a) => ({ src: a.getAttribute('href') || a.dataset.src, alt: a.dataset.alt || (a.querySelector('img') || {}).alt || '' })), all.indexOf(lb), lb);
  }
});
doc.addEventListener('pointerover', (e) => {
  if (!finePointer()) return;
  const link = e.target.closest && e.target.closest('.mega__link[data-cat]');
  if (link) previewCat(link.dataset.cat);
  if (e.target.closest && e.target.closest('[data-mega-toggle]')) { ensureLateCss(); if (CATS === FALLBACK_CATS) ensureCategories(); clearTimeout(megaTimer); megaTimer = setTimeout(() => { if (!doc.querySelector('.mega.is-open')) megaOpenedByHoverAt = Date.now(); setMega(true); }, 90); }
  else if (e.target.closest && e.target.closest('[data-mega]')) clearTimeout(megaTimer);
  else if (doc.querySelector('.mega.is-open') && !(e.target.closest && e.target.closest('.site-header'))) { clearTimeout(megaTimer); megaTimer = setTimeout(() => setMega(false), 220); }
  else if (e.target.closest && e.target.closest('.site-nav__link:not([data-mega-toggle]), .site-header__tools')) { clearTimeout(megaTimer); megaTimer = setTimeout(() => setMega(false), 160); }
});
doc.addEventListener('focusin', (e) => {
  if (e.target.closest && e.target.closest('[data-mega-toggle]')) { ensureLateCss(); if (CATS === FALLBACK_CATS) ensureCategories(); }
  const link = e.target.closest && e.target.closest('.mega__link[data-cat]');
  if (link) previewCat(link.dataset.cat);
  if (doc.querySelector('.mega.is-open') && !e.target.closest('.nav-mega-wrap')) setMega(false);
});
doc.addEventListener('focusout', (e) => {
  const wrap = e.target.closest && e.target.closest('.nav-mega-wrap');
  if (!wrap || !doc.querySelector('.mega.is-open')) return;
  if (!e.relatedTarget || !wrap.contains(e.relatedTarget)) {
    setTimeout(() => { if (!wrap.contains(doc.activeElement)) setMega(false); }, 0);
  }
});
doc.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (doc.querySelector('.lightbox.is-open')) { closeLightbox(); return; }
  if (doc.querySelector('.search-sheet.is-open')) {
    if (doc.querySelector('.search-sheet .mf-suggest:not([hidden]) [aria-selected="true"]')) return;
    setSearchSheet(false); return;
  }
  const d = doc.querySelector('.drawer.is-open'); if (d) { closeDrawer(d); return; }
  if (doc.querySelector('.mega.is-open')) { setMega(false); const b = doc.querySelector('[data-mega-toggle]'); if (b) b.focus(); }
});

/* ------------------------------------------------------------------ drawer */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
let drawerReturn = null;
function trap(e) {
  if (e.key !== 'Tab') return;
  const host = e.currentTarget; const f = [...host.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
}
function openDrawer(el, opener) {
  if (!el) return;
  el.dataset.opening = '1';
  const p = ensureLateCss();
  const show = () => {
    delete el.dataset.opening;
    if (el.id === 'mf-mnav' && !el.firstElementChild) ensureDrawer();
    doc.querySelectorAll('.toast.is-in').forEach((n) => n.classList.remove('is-in'));
    drawerReturn = opener || doc.activeElement;
    el.classList.add('is-open'); el.setAttribute('aria-hidden', 'false'); doc.body.classList.add('is-locked');
    syncInert();
    const t = doc.querySelector('[data-menu-toggle]'); if (t && el.id === 'mf-mnav') t.setAttribute('aria-expanded', 'true');
    el.addEventListener('keydown', trap);
    const f = el.querySelector('[data-drawer-close].icon-btn') || el.querySelector(FOCUSABLE); if (f) setTimeout(() => f.focus({ preventScroll: true }), 60);
  };
  if (lateCssDone) show(); else p.then(show);
}
function closeDrawer(el) {
  if (!el) return;
  delete el.dataset.opening;
  if (!el.classList.contains('is-open')) return;
  el.classList.remove('is-open'); el.setAttribute('aria-hidden', 'true'); el.removeEventListener('keydown', trap);
  if (!doc.querySelector('.drawer.is-open, .lightbox.is-open, .search-sheet.is-open')) doc.body.classList.remove('is-locked');
  syncInert();
  const t = doc.querySelector('[data-menu-toggle]'); if (t && el.id === 'mf-mnav') t.setAttribute('aria-expanded', 'false');
  if (drawerReturn && drawerReturn.focus && doc.contains(drawerReturn)) drawerReturn.focus({ preventScroll: true });
}
MF.openDrawer = openDrawer; MF.closeDrawer = closeDrawer;
matchMedia('(min-width: 1241px)').addEventListener('change', (e) => { if (e.matches) closeDrawer(doc.getElementById('mf-mnav')); });

/* ------------------------------------------------------------------ lightbox with zoom */
let LB = null;
function buildLightbox() {
  const el = doc.createElement('div');
  el.className = 'lightbox'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-hidden', 'true'); el.setAttribute('aria-label', tr(S.imgViewer));
  el.innerHTML = `<div class="lightbox__bar"><span class="lightbox__count t-num" data-lb-count></span>
      <div class="row" style="gap:.25rem"><button class="icon-btn" type="button" data-lb-zoom aria-label="${esc(tr(S.zoom))}">${icon('magnifying-glass-plus')}</button>
      <button class="icon-btn" type="button" data-lb-close aria-label="${esc(tr(S.close))}">${icon('x')}</button></div></div>
    <div class="lightbox__view" data-lb-view><img class="lightbox__img" data-lb-img alt="" draggable="false"></div>
    <div class="lightbox__foot"><button class="icon-btn icon-btn--line" type="button" data-lb-prev aria-label="${esc(tr(S.prev))}">${icon('arrow-left')}</button>
      <button class="icon-btn icon-btn--line" type="button" data-lb-next aria-label="${esc(tr(S.next))}">${icon('arrow-right')}</button></div>`;
  doc.body.append(el);
  const view = el.querySelector('[data-lb-view]'), img = el.querySelector('[data-lb-img]');
  const st = { el, view, img, items: [], i: 0, z: 1, x: 0, y: 0, opener: null };
  const applyT = () => { img.style.transform = `translate3d(${st.x}px, ${st.y}px, 0) scale(${st.z})`; view.classList.toggle('is-zoomed', st.z > 1); };
  const clamp = () => {
    const mx = Math.max(0, (img.offsetWidth * st.z - view.clientWidth) / 2), my = Math.max(0, (img.offsetHeight * st.z - view.clientHeight) / 2);
    st.x = Math.min(mx, Math.max(-mx, st.x)); st.y = Math.min(my, Math.max(-my, st.y));
  };
  st.zoomTo = (z, cx, cy) => {
    z = Math.min(4, Math.max(1, z));
    if (z === 1) { st.x = 0; st.y = 0; }
    else if (cx != null) {
      const r = view.getBoundingClientRect(); const px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2; const k = z / st.z;
      st.x = px - (px - st.x) * k; st.y = py - (py - st.y) * k;
    }
    st.z = z; clamp(); applyT();
  };
  st.show = (i) => {
    st.i = (i + st.items.length) % st.items.length; const it = st.items[st.i];
    st.z = 1; st.x = 0; st.y = 0; applyT();
    img.src = it.src; img.alt = it.alt || '';
    el.querySelector('[data-lb-count]').textContent = `${st.i + 1} / ${st.items.length}`;
    const many = st.items.length > 1; el.querySelector('.lightbox__foot').hidden = !many;
  };
  let drag = null, moved = false;
  view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, ox: st.x, oy: st.y }; moved = false; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', (e) => {
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
    if (st.z > 1 && moved) { view.classList.add('is-panning'); st.x = drag.ox + dx; st.y = drag.oy + dy; clamp(); applyT(); }
  });
  view.addEventListener('pointerup', (e) => {
    if (!drag) return; const dx = e.clientX - drag.x; view.classList.remove('is-panning');
    if (!moved) st.zoomTo(st.z > 1 ? 1 : 2.5, e.clientX, e.clientY);
    else if (st.z === 1 && Math.abs(dx) > 60 && st.items.length > 1) st.show(st.i + (dx < 0 ? 1 : -1));
    drag = null;
  });
  view.addEventListener('pointercancel', () => { drag = null; view.classList.remove('is-panning'); });
  view.addEventListener('wheel', (e) => { e.preventDefault(); st.zoomTo(st.z * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX, e.clientY); }, { passive: false });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-lb-close]')) closeLightbox();
    else if (e.target.closest('[data-lb-prev]')) st.show(st.i - 1);
    else if (e.target.closest('[data-lb-next]')) st.show(st.i + 1);
    else if (e.target.closest('[data-lb-zoom]')) st.zoomTo(st.z > 1 ? 1 : 2.5);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') st.show(st.i - 1); else if (e.key === 'ArrowRight') st.show(st.i + 1);
    else if (e.key === '+' || e.key === '=') st.zoomTo(st.z * 1.25); else if (e.key === '-') st.zoomTo(st.z * 0.8);
    trap(e);
  });
  return st;
}
function refreshLightboxLabels() {
  if (!LB) return;
  LB.el.setAttribute('aria-label', tr(S.imgViewer));
  const map = { '[data-lb-close]': S.close, '[data-lb-zoom]': S.zoom, '[data-lb-prev]': S.prev, '[data-lb-next]': S.next };
  Object.keys(map).forEach((s) => { const b = LB.el.querySelector(s); if (b) b.setAttribute('aria-label', tr(map[s])); });
}
function openLightbox(items, index = 0, opener) {
  if (!items || !items.length) return;
  const p = ensureLateCss();
  const show = () => {
    LB = LB || buildLightbox();
    refreshLightboxLabels();
    LB.items = items; LB.opener = opener || doc.activeElement; LB.show(index);
    LB.el.classList.add('is-open'); LB.el.setAttribute('aria-hidden', 'false'); doc.body.classList.add('is-locked');
    syncInert();
    setTimeout(() => LB.el.querySelector('[data-lb-close]').focus({ preventScroll: true }), 40);
  };
  if (lateCssDone) show(); else p.then(show);
}
function closeLightbox() {
  if (!LB) return; LB.el.classList.remove('is-open'); LB.el.setAttribute('aria-hidden', 'true');
  if (!doc.querySelector('.drawer.is-open, .search-sheet.is-open')) doc.body.classList.remove('is-locked');
  syncInert();
  if (LB.opener && LB.opener.focus) LB.opener.focus({ preventScroll: true });
}
MF.openLightbox = openLightbox; MF.closeLightbox = closeLightbox;

/* ------------------------------------------------------------------ toast */
function toast(html, ms = 3600) {
  let host = doc.querySelector('.toast-host');
  if (!host) { host = doc.createElement('div'); host.className = 'toast-host'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); doc.body.append(host); }
  const t = doc.createElement('div'); t.className = 'toast'; t.innerHTML = html; host.append(t);
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('is-in')));
  setTimeout(() => { t.classList.remove('is-in'); setTimeout(() => t.remove(), 320); }, ms);
}
MF.notify = toast; if (!MF.toast) MF.toast = toast;

/* ------------------------------------------------------------------ carousels */
function initCarousel(root) {
  if (root.__mf) return; root.__mf = true;
  const track = root.querySelector('[data-carousel-track]') || root.querySelector('.carousel__track'); if (!track) return;
  const prev = root.querySelector('[data-carousel-prev]'), next = root.querySelector('[data-carousel-next]'), bar = root.querySelector('.carousel__progress i');
  const step = (dir) => {
    const slide = track.querySelector('.carousel__slide'); const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const unit = slide ? slide.getBoundingClientRect().width + gap : track.clientWidth;
    const n = Math.max(1, Math.floor((track.clientWidth + gap) / unit + 0.05));
    track.scrollBy({ left: dir * unit * n, behavior: reduced() ? 'auto' : 'smooth' });
  };
  let raf = 0;
  const update = () => {
    raf = 0;
    /* read once, then write: no forced layout between writes */
    const sw = track.scrollWidth, cw = track.clientWidth, left = track.scrollLeft, max = sw - cw;
    if (prev) prev.disabled = left <= 2;
    if (next) next.disabled = left >= max - 2;
    root.classList.toggle('is-static', max <= 2);
    if (bar) { const vis = cw / sw; bar.style.setProperty('--p', Math.min(1, vis + (max > 0 ? (left / max) * (1 - vis) : 1 - vis)).toFixed(4)); }
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
  if (prev) prev.addEventListener('click', () => step(-1));
  if (next) next.addEventListener('click', () => step(1));
  track.addEventListener('scroll', queue, { passive: true });
  new ResizeObserver(update).observe(track);      /* runs right after layout, also for the first measurement */
  if (!track.hasAttribute('tabindex')) track.setAttribute('tabindex', '0');
  track.addEventListener('keydown', (e) => {
    if (e.target !== track) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  /* mouse drag (touch uses native scrolling) */
  let d = null;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; d = { x: e.clientX, left: track.scrollLeft, moved: false }; });
  window.addEventListener('pointermove', (e) => {
    if (!d) return; const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) { d.moved = true; track.classList.add('is-dragging'); }
    if (d.moved) track.scrollLeft = d.left - dx;
  });
  const end = () => {
    if (!d) return; const was = d.moved; d = null;
    if (was) {
      track.classList.remove('is-dragging');
      const block = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      track.addEventListener('click', block, { capture: true, once: true });
      setTimeout(() => track.removeEventListener('click', block, { capture: true }), 0);
    }
  };
  window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  track.addEventListener('dragstart', (e) => e.preventDefault());
}
function initCarousels(root = doc) { root.querySelectorAll('[data-carousel]').forEach(initCarousel); }
MF.initCarousels = initCarousels;

/* ------------------------------------------------------------------ reveal on scroll */
let revealIO, revealArmed = false;
/* Content is never left hidden: anything in or above the viewport is shown at once (load, hash jumps, history, scroll end),
   the observer fires as soon as ANY part of an element intersects (tall sections included), and a late sweep is the safety net. */
function revealNow(root = doc) {
  const pending = root.querySelectorAll('[data-reveal]:not(.is-in)');
  if (!pending.length) return;
  const vh = window.innerHeight || doc.documentElement.clientHeight;
  for (let i = 0; i < pending.length; i++) {
    const el = pending[i];
    if (el.getBoundingClientRect().top < vh) { el.classList.add('is-in'); if (revealIO) revealIO.unobserve(el); }
  }
}
function armReveal() {
  if (revealArmed) return;
  revealArmed = true;
  const run = () => requestAnimationFrame(() => revealNow());
  ['hashchange', 'pageshow', 'load', 'scrollend', 'resize'].forEach((t) => window.addEventListener(t, run, { passive: true }));
  doc.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a[href*="#"]')) setTimeout(revealNow, 60); });
  setTimeout(() => revealNow(), 2500);
}
function reveal(root = doc) {
  const els = root.querySelectorAll('[data-reveal]:not(.is-in)');
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return; }
  armReveal();
  revealIO = revealIO || new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting || en.boundingClientRect.top < 0) { en.target.classList.add('is-in'); revealIO.unobserve(en.target); } });
  }, { rootMargin: '0px 0px 10% 0px', threshold: 0 });
  els.forEach((el) => revealIO.observe(el));
}
MF.reveal = reveal;

/* [data-en][data-lv] text pairs (static copy in pages) */
function applyPairs(root = doc) {
  const l = lang();
  root.querySelectorAll('[data-en]').forEach((el) => {
    const v = el.getAttribute('data-' + l) || el.getAttribute('data-en');
    if (v != null && el.textContent !== v) el.textContent = v;
  });
  root.querySelectorAll('[data-en-html]').forEach((el) => { el.innerHTML = el.getAttribute(`data-${l}-html`) || el.getAttribute('data-en-html'); });
}
MF.applyPairs = applyPairs;

/* ------------------------------------------------------------------ boot */
async function tryImport(name) {
  try { return await import(url('assets/js/' + name)); } catch (e) { return null; }
}
function fallbackHooks() {
  /* Only when store.js / i18n.js are not on the page: keep header controls alive. */
  doc.addEventListener('click', (e) => {
    const l = e.target.closest && e.target.closest('[data-lang]');
    if (l && !MF.i18n) {
      LANG = l.getAttribute('data-lang'); try { localStorage.setItem('mf.lang', LANG); } catch (err) {}
      doc.documentElement.lang = LANG; doc.dispatchEvent(new CustomEvent('mf:lang', { detail: { lang: LANG } }));
    }
    const h = e.target.closest && e.target.closest('[data-mf="cart"], [data-mf="wishlist"], [data-mf="login"]');
    if (h && !MF.store) {
      const k = h.getAttribute('data-mf'); const label = tr(k === 'cart' ? S.cart : k === 'wishlist' ? S.wishlist : S.login);
      toast(`${esc(label)}: <a href="${url('categories.html')}">${lang() === 'lv' ? 'Turpināt iepirkties' : 'Continue shopping'}</a>`);
    }
  });
}

renderShell();
if (lang() !== 'en') applyPairs();
setTimeout(() => { initCarousels(); reveal(); }, 0);
doc.addEventListener('mf:lang', () => { renderShell(); applyPairs(); });
doc.dispatchEvent(new CustomEvent('mf:layout'));
new MutationObserver((muts) => {
  if (muts.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches('[data-carousel],[data-reveal]') || n.querySelector('[data-carousel],[data-reveal]'))))) { initCarousels(); reveal(); }
}).observe(doc.body, { childList: true, subtree: true });

/* store.js and search.js: on pages marked <html data-mf-lazy> (home) they load on the first interaction,
   on <html data-mf-lazy-search> (product, category) store.js + breadcrumbs.js load eagerly and only search.js defers.
   Elsewhere everything loads right away as before. Pages that need them at once import them themselves. */
const LAZY = doc.documentElement.hasAttribute('data-mf-lazy');
const LAZY_SEARCH = !LAZY && doc.documentElement.hasAttribute('data-mf-lazy-search');
let extras = null;
function loadExtras() {
  ensureLateCss();
  if (!extras) extras = Promise.all([tryImport('store.js'), tryImport('search.js')]).then((r) => { if (MF.store && MF.store.sync) { try { MF.store.sync(); } catch (e) {} } return r; });
  return extras;
}
let searchP = null;
function loadSearch() {
  if (!searchP) searchP = tryImport('search.js');
  return searchP;
}
function armLazySearch() {
  const onFocus = (e) => { if (e.target.closest && e.target.closest('[data-mf-search]')) { cleanup(); loadSearch(); } };
  const onHover = (e) => { if (e.target.closest && e.target.closest('[data-mf-search]')) { cleanup(); loadSearch(); } };
  const onClick = (e) => { if (e.target.closest && e.target.closest('[data-mf-search], [data-search-toggle]')) { cleanup(); loadSearch(); } };
  const onPtr = (e) => { if (e.target.closest && e.target.closest('[data-search-toggle]')) { cleanup(); loadSearch(); } };
  const onKey = (e) => { if (e.target.closest && e.target.closest('[data-search-toggle]')) { cleanup(); loadSearch(); } };
  const cleanup = () => {
    doc.removeEventListener('focusin', onFocus, true);
    doc.removeEventListener('pointerover', onHover, true);
    doc.removeEventListener('click', onClick, true);
    doc.removeEventListener('pointerdown', onPtr, true);
    doc.removeEventListener('keydown', onKey, true);
  };
  doc.addEventListener('focusin', onFocus, true);
  doc.addEventListener('pointerover', onHover, { capture: true, passive: true });
  doc.addEventListener('click', onClick, true);
  doc.addEventListener('pointerdown', onPtr, true);
  doc.addEventListener('keydown', onKey, true);
}
function armLazy() {
  const wake = () => { ['pointerdown', 'keydown', 'touchstart', 'pointermove'].forEach((t) => window.removeEventListener(t, wake, true)); loadExtras(); };
  ['pointerdown', 'keydown', 'touchstart', 'pointermove'].forEach((t) => window.addEventListener(t, wake, { capture: true, passive: true }));
  /* a click that lands before store.js is ready still opens its panel */
  doc.addEventListener('click', (e) => {
    if (MF.store) return;
    const h = e.target.closest && e.target.closest('[data-mf="cart"], [data-mf="wishlist"], [data-mf="login"]'); if (!h) return;
    e.preventDefault(); const k = h.getAttribute('data-mf');
    loadExtras().then(() => { const ui = MF.store && MF.store.ui; if (!ui) return; if (k === 'cart') ui.openCart(); else if (k === 'wishlist') ui.openWishlist(); else ui.openAuth('login'); });
  }, true);
  const onSearchHover = (e) => {
    if (e.target.closest && e.target.closest('[data-mf-search]')) {
      doc.removeEventListener('pointerover', onSearchHover, true);
      loadExtras();
    }
  };
  doc.addEventListener('pointerover', onSearchHover, { capture: true, passive: true });
  doc.addEventListener('focusin', (e) => { if (e.target.closest && e.target.closest('[data-mf-search]')) loadExtras(); });
}

(async () => {
  await tryImport('i18n.js');
  if (LAZY) { armLazy(); if (doc.querySelector('[data-mf-crumbs]')) tryImport('breadcrumbs.js'); }
  else if (LAZY_SEARCH) { await Promise.all([tryImport('store.js'), tryImport('breadcrumbs.js')]); armLazySearch(); }
  else { await Promise.all([tryImport('store.js'), tryImport('breadcrumbs.js')]); tryImport('search.js'); }
  if (lang() !== LANG) { LANG = lang(); renderShell(); applyPairs(); }
  else if (MF.store && MF.store.sync) { try { MF.store.sync(); } catch (e) {} }
  if (MF.i18n && MF.i18n.apply) { try { MF.i18n.apply(headerMount); MF.i18n.apply(footerMount); } catch (e) {} }
  if (!LAZY) fallbackHooks();
  doc.dispatchEvent(new CustomEvent('mf:layout'));
})();

export { icon, openDrawer, closeDrawer, openLightbox, closeLightbox, ensureLateCss, toast, initCarousels, reveal, applyPairs, lang, tr, url, ROOT };

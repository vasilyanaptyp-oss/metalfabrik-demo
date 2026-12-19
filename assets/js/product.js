/* Metalfabrik demo: product page (spec 1.3)
   Renders product.html?p=<slug>&from=<category-slug> from site/data/*.json.
   Owner: builder-product-page. Uses i18n.js (language, data cache), breadcrumbs.js (origin category, urls)
   and store.js (wishlist, basket, mock login that unlocks 3D files). */
import i18n from './i18n.js';
import crumbs, { urls } from './breadcrumbs.js';
import shop from './store.js';

const qs = new URLSearchParams(location.search);
const root = document.getElementById('product');
const backEl = document.querySelector('[data-back]');

/* ---------- language ---------- */
const currentLang = () => (String(i18n.lang() || 'en').toLowerCase().startsWith('lv') ? 'lv' : 'en');
let lang = currentLang();

const UI = {
  en: {
    back: 'Back to',
    sku: 'SKU',
    from: 'from',
    exVat: 'excl. VAT',
    configurations: 'Configurations',
    configsLead: (n, fam) => `${fam} comes in ${n} configurations. Each one opens as its own product page.`,
    current: 'Current',
    loggedAs: 'Logged in as',
    logout: 'Log out',
    chooseOne: 'Choose one',
    chooseAny: 'Choose any',
    none: 'None',
    qty: 'Quantity',
    decrease: 'Decrease quantity',
    increase: 'Increase quantity',
    add: 'Add to basket',
    added: 'Added',
    wishAdd: 'Add to wishlist',
    wishRemove: 'Remove from wishlist',
    summary: 'Your selection',
    description: 'Description',
    readMore: 'Read the full description',
    readLess: 'Show less',
    specs: 'Specifications',
    installation: 'Installation',
    downloads: 'Downloads',
    downloadsLead: 'View a document in a new tab or save it.',
    view: 'View',
    download: 'Download',
    files3d: '3D files',
    files3dLead: 'Available to registered users.',
    loginToDownload: 'Log in to download',
    unlocked: 'Unlocked for your account.',
    colours: 'Colours',
    coloursLead: {
      1: 'One palette applies to the material of this product.',
      n: 'One palette for each material of this product.',
    },
    palette: { steel: 'Steel', pine: 'Pine wood', tropical: 'Tropical wood' },
    projects: 'Projects',
    related: 'Related products',
    zoom: 'Zoom',
    zoomHint: 'Click to zoom',
    close: 'Close',
    prev: 'Previous',
    next: 'Next',
    image: 'Image',
    of: 'of',
    gallery: 'Product images',
    notFoundTitle: 'Product not found',
    notFoundText: 'This link does not match any product in the catalogue.',
    allCategories: 'All categories',
    docs: {
      dimensions: 'Dimensions',
      product_sheet: 'Product sheet',
      installation: 'Installation manual',
      maintenance: 'Maintenance manual',
      lca: 'LCA report',
      other: 'Document',
    },
    dragHint: 'Drag to move. Click to zoom out.',
  },
  lv: {
    back: 'Atpakaļ:',
    sku: 'SKU',
    from: 'no',
    exVat: 'bez PVN',
    configurations: 'Konfigurācijas',
    configsLead: (n, fam) => `${fam}: ${n} konfigurācijas. Katra atveras kā atsevišķa produkta lapa.`,
    current: 'Pašreizējā',
    loggedAs: 'Pieslēdzies kā',
    logout: 'Izrakstīties',
    chooseOne: 'Izvēlieties vienu',
    chooseAny: 'Izvēlieties vairākas',
    none: 'Nav',
    qty: 'Daudzums',
    decrease: 'Samazināt daudzumu',
    increase: 'Palielināt daudzumu',
    add: 'Pievienot grozam',
    added: 'Pievienots',
    wishAdd: 'Pievienot vēlmju sarakstam',
    wishRemove: 'Noņemt no vēlmju saraksta',
    summary: 'Jūsu izvēle',
    description: 'Apraksts',
    readMore: 'Lasīt visu aprakstu',
    readLess: 'Rādīt mazāk',
    specs: 'Specifikācija',
    installation: 'Montāža',
    downloads: 'Lejupielādes',
    downloadsLead: 'Atveriet dokumentu jaunā cilnē vai saglabājiet to.',
    view: 'Skatīt',
    download: 'Lejupielādēt',
    files3d: '3D faili',
    files3dLead: 'Pieejami reģistrētiem lietotājiem.',
    loginToDownload: 'Pieslēgties, lai lejupielādētu',
    unlocked: 'Pieejami jūsu kontam.',
    colours: 'Krāsas',
    coloursLead: {
      1: 'Šī produkta materiālam atbilst viena palete.',
      n: 'Katram šī produkta materiālam ir sava palete.',
    },
    palette: { steel: 'Tērauds', pine: 'Priede', tropical: 'Tropu koks' },
    projects: 'Projekti',
    related: 'Saistītie produkti',
    zoom: 'Tuvināt',
    zoomHint: 'Klikšķiniet, lai tuvinātu',
    close: 'Aizvērt',
    prev: 'Iepriekšējais',
    next: 'Nākamais',
    image: 'Attēls',
    of: 'no',
    gallery: 'Produkta attēli',
    notFoundTitle: 'Produkts nav atrasts',
    notFoundText: 'Šī saite neatbilst nevienam kataloga produktam.',
    allCategories: 'Visas kategorijas',
    docs: {
      dimensions: 'Izmēri',
      product_sheet: 'Produkta lapa',
      installation: 'Montāžas instrukcija',
      maintenance: 'Kopšanas instrukcija',
      lca: 'LCA ziņojums',
      other: 'Dokuments',
    },
    dragHint: 'Velciet, lai pārvietotu. Klikšķis attālina.',
  },
};
const t = (k) => UI[lang][k] ?? UI.en[k] ?? k;

/* ---------- helpers ---------- */
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const L = (v) => (v == null ? '' : typeof v === 'object' ? v[lang] || v.en || v.lv || '' : String(v));
const lvMoney = new Map();
function money(n) {
  n = Number(n);
  if (lang !== 'lv') return i18n.price(n);
  // lv-LV drops the thousands space for 4-digit numbers by default: keep "2 115 €" everywhere
  const whole = Math.round(n * 100) % 100 === 0;
  if (!lvMoney.has(whole)) lvMoney.set(whole, new Intl.NumberFormat('lv-LV', { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }));
  return lvMoney.get(whole).format(n);
}
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* source texts: close the gaps left by removed links and fix four unambiguous typos of the original copy */
const tidy = (s) =>
  String(s || '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/\bInovative\b/g, 'Innovative')
    .replace(/\bsecuringa\b/g, 'securing a')
    .replace(/\b112 10\.SOLAR\b/g, '11210.SOLAR')
    .replace(/\bbenche([’'])s\b/g, 'bench$1s')
    .trim();
const afterPaint = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 160); });
const yieldTask = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
const codeHTML = (sku) => esc(sku || '').replace(/\./g, '.<wbr>');
const pad2 = (n) => String(n).padStart(2, '0');

const ic = (name, cls = '') => `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="assets/img/site/icons.svg#${name}"/></svg>`;
const ICON = {
  arrow: ic('arrow-right', 'icon--move'),
  back: ic('arrow-left'),
  plus: ic('plus', 'icon--sm'),
  heart: ic('heart'),
  zoom: ic('magnifying-glass-plus'),
  close: ic('x'),
  eye: ic('eye', 'icon--sm'),
  down: ic('download-simple', 'icon--sm'),
  lock: ic('lock-simple', 'icon--sm'),
  check: ic('check', 'icon--sm'),
};

/* images: data gives "…-960.webp" plus meta {base, widths, formats, alt, kind, w, h, trim}.
   trim = the same render cropped tight (used on stages and cards); the full frame stays for the zoom viewer. */
const WIDTHS = [480, 960, 1600];
const FORMATS = ['avif', 'webp'];
function imgOf(src, meta, fallbackAlt = '') {
  if (src && typeof src === 'object') { meta = src; src = meta.src; }
  const m = meta && typeof meta === 'object' ? meta : null;
  let base = m?.base || '';
  if (!base && src) {
    const mm = String(src).match(/^(.*)-960\.(webp|avif)$/i);
    if (mm) base = mm[1];
  }
  if (!src && base) src = `${base}-960.webp`;
  if (!src) return null;
  const widths = base ? m?.widths || WIDTHS : [];
  const formats = base ? m?.formats || FORMATS : [];
  const kind = m?.kind === 'photo' ? 'photo' : m?.kind ? 'render' : '';
  const tb = m?.trim && base ? m.trim.base || `${base}-trim` : '';
  return { src, base, widths, formats, alt: L(m?.alt_text) || L(m?.alt) || fallbackAlt, own: !!(L(m?.alt_text) || L(m?.alt)), kind, w: m?.w || null, h: m?.h || null, trim: tb ? { base: tb, w: m.trim.w || null, h: m.trim.h || null } : null };
}
const tight = (im) => (im && im.trim ? { ...im, base: im.trim.base, src: `${im.trim.base}-960.webp`, w: im.trim.w, h: im.trim.h, widths: WIDTHS, formats: FORMATS, trim: null } : im);
const srcsetOf = (im, fmt) => im.widths.map((w) => `${im.base}-${w}.${fmt} ${w}w`).join(', ');
function picture(im, { sizes = '100vw', alt = '', cls = '', eager = false, attrs = '', thumb = false } = {}) {
  const common = `alt="${esc(alt)}" ${im.w && im.h ? `width="${im.w}" height="${im.h}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false" ${cls ? `class="${cls}"` : ''} ${attrs}`;
  if (!im.base || !im.widths.length) return `<img src="${esc(im.src)}" ${common}>`;
  const last = im.formats.includes('webp') ? 'webp' : im.formats[im.formats.length - 1];
  const sources = im.formats
    .filter((f) => f !== last)
    .map((f) => `<source type="image/${f}" srcset="${esc(srcsetOf(im, f))}" sizes="${sizes}">`)
    .join('');
  return `<picture>${sources}<img src="${esc(thumb ? small(im) : im.src)}" srcset="${esc(srcsetOf(im, last))}" sizes="${sizes}" ${common}></picture>`;
}
const small = (im) => (im.base ? `${im.base}-480.webp` : im.src);
const largest = (im) => (im.base && im.widths.length ? `${im.base}-${Math.max(...im.widths)}.${im.formats.includes('webp') ? 'webp' : im.formats[0]}` : im.src);
/* only images whose kind the data does not state are sampled in the browser */
const kattr = (im) => (im && im.kind ? '' : 'data-kind-src');
const kindOf = (im) => (im && im.kind) || 'render';

/* render or photo? Cut-out renders have a white or transparent background: sample the edges once the image is loaded. */
const kindCache = new Map();
function detectKind(img) {
  const key = img.currentSrc || img.src;
  if (kindCache.has(key)) return kindCache.get(key);
  let kind = 'render';
  try {
    const s = 24;
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, s, s);
    const d = ctx.getImageData(0, 0, s, s).data;
    const light = (x, y) => { const i = (y * s + x) * 4; return d[i + 3] < 24 || (d[i] > 236 && d[i + 1] > 236 && d[i + 2] > 236); };
    const pts = [[0, 0], [s - 1, 0], [0, s - 1], [s - 1, s - 1], [s >> 1, 0], [0, s >> 1], [s - 1, s >> 1]];
    kind = pts.filter(([x, y]) => light(x, y)).length >= 5 ? 'render' : 'photo';
  } catch { /* keep default */ }
  kindCache.set(key, kind);
  return kind;
}
function watchKinds(scope, onKind) {
  scope.querySelectorAll('img[data-kind-src]').forEach((img) => {
    const run = () => { if (img.naturalWidth) onKind(img, detectKind(img)); };
    if (img.complete) run(); else img.addEventListener('load', run, { once: true });
  });
}

/* ---------- data ----------
   First screen: data/p/<slug>.json (one full product, requested by the inline script in product.html) + categories.json.
   Below the fold: catalog.json (light list for configuration and related cards), families.json, palettes.json.
   Fallback when the per-product file is missing: the full products.json. */
const dataUrl = (file) => new URL(`../../data/${file}`, import.meta.url);
async function fetchProduct(slug) {
  if (!slug || !/^[\w.-]+$/.test(slug)) return null;
  try {
    const r = await fetch(dataUrl(`p/${encodeURIComponent(slug)}.json`));
    if (!r.ok) return null;
    const p = await r.json();
    return p && p.id != null ? p : null;
  } catch { return null; }
}
const sameKey = (p, k) => [p.slug, p.id, p.sku].some((v) => String(v ?? '').toLowerCase() === k);
async function loadFirst(key) {
  const k = String(key || '').toLowerCase();
  const cats = i18n.getJSON('categories');
  const early = window.__ppProduct;
  let product = early ? await early.catch(() => null) : await fetchProduct(k);
  if (product && product.id == null) product = null;
  if (!product) {
    const light = (await i18n.getJSON('catalog')) || [];
    const hit = k ? light.find((p) => sameKey(p, k)) : light.find((p) => p.is_default_config !== false);
    if (hit) product = await fetchProduct(String(hit.slug).toLowerCase());
    if (!product) {
      const all = (await i18n.getProducts()) || [];
      product = (k ? all.find((p) => sameKey(p, k)) : all.find((p) => p.is_default_config !== false)) || null;
    }
  }
  return { products: product ? [product] : [], product, categories: (await cats) || [], families: [], palettes: {}, full: false };
}
async function loadRest() {
  const [light, fams, pals] = await Promise.all([i18n.getJSON('catalog'), i18n.getJSON('families'), i18n.getJSON('palettes')]);
  let products = Array.isArray(light) && light.length ? light.slice() : (await i18n.getProducts()) || [];
  const i = products.findIndex((p) => String(p.id) === String(DB.product.id));
  if (i >= 0) products[i] = DB.product; else products.push(DB.product);
  shop.known(products);
  Object.assign(DB, { products, families: fams || [], palettes: pals || {}, full: true });
}

let DB = null;
let state = null;

/* a missing AVIF/WebP variant must never leave a broken-image icon */
root.addEventListener('click', (e) => {
  const pr = e.target.closest('[data-project]');
  if (pr) return openLightbox(state.projects, Number(pr.dataset.project), pr);
  const pal = e.target.closest('[data-palette]');
  if (pal) openLightbox([state.palettes[Number(pal.dataset.palette)]], 0, pal);
});
root.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  const pic = img.closest('picture');
  if (pic && pic.querySelector('source')) { pic.querySelectorAll('source').forEach((x) => x.remove()); return; }
  if (img.hasAttribute('srcset')) { img.removeAttribute('srcset'); return; }
  img.style.visibility = 'hidden';
}, true);

const byId = (id) => DB.products.find((x) => String(x.id) === String(id)) || null;
const mainImg = (p) => tight(imgOf((p.images || [])[0], (p.image_meta || [])[0], L(p.name)));
const hoverImg = (p) => ((p.images || []).length > 1 ? tight(imgOf(p.images[1], (p.image_meta || [])[1], '')) : null);

/* ---------- render ----------
   Two passes: the first screen (gallery, title, price, options) paints first; everything below the fold is built
   after that paint in small tasks, so the main thread stays free. */
let restRun = 0;
/* Make `old` equal to `fresh` while the element on `path` (and its ancestors) stays attached: the picture never leaves the document. */
function graft(old, fresh, path, also = []) {
  [...old.attributes].forEach((a) => { if (!fresh.hasAttribute(a.name)) old.removeAttribute(a.name); });
  [...fresh.attributes].forEach((a) => old.setAttribute(a.name, a.value));
  if (!path.length) return;
  const sel = `:scope > ${path[0]}`;
  const keepOld = old.querySelector(sel);
  const keepNew = fresh.querySelector(sel);
  if (!keepOld || !keepNew) { old.replaceChildren(...fresh.childNodes); return; }
  // siblings that are already on screen with the same content (the big product code) also stay where they are
  const reuse = new Map();
  also.forEach((q) => {
    const o = old.querySelector(`:scope > ${q}`);
    const n = fresh.querySelector(`:scope > ${q}`);
    if (o && n && o.textContent.trim() === n.textContent.trim()) reuse.set(n, o);
  });
  const stay = new Set([keepOld, ...reuse.values()]);
  [...old.childNodes].forEach((n) => { if (!stay.has(n)) n.remove(); });
  let before = true;
  [...fresh.childNodes].forEach((n) => {
    if (n === keepNew) { before = false; return; }
    if (reuse.has(n)) return;
    if (before) old.insertBefore(n, keepOld); else old.appendChild(n);
  });
  graft(keepOld, keepNew, path.slice(1), also);
}
function onKind(img, kind) {
  const host = img.closest('[data-kind]');
  if (!host || host.dataset.kind === kind) return;
  host.dataset.kind = kind;
  if (host.matches('[data-slide]')) {
    const i = Number(host.dataset.slide);
    if (state.images[i]) state.images[i].kind = kind;
    root.querySelector(`[data-thumb="${i}"]`)?.setAttribute('data-kind', kind);
    const stage = root.querySelector('[data-stage]');
    if (stage && Number(stage.dataset.index || 0) === i) stage.dataset.kind = kind;
  }
}
function render() {
  lang = currentLang();
  const p = state.product;
  const name = L(p.name);
  state.category = crumbs.originCategory(p, DB.categories);
  if (state.category) crumbs.rememberCategory(state.category.slug);
  document.title = `${name} | Metalfabrik`;
  const md = document.querySelector('meta[name="description"]');
  if (md) md.content = firstParagraph(p).slice(0, 155);

  const tpl = document.createElement('template');
  tpl.innerHTML = `
    <section class="pp-hero" aria-label="${esc(name)}">
      ${galleryHTML(p)}
      ${buyHTML(p)}
    </section>`;
  const fresh = tpl.content.firstElementChild;
  const hero = root.querySelector(':scope > .pp-hero');
  const kept = hero?.querySelector('.pp-slide[data-slide="0"] > .pp-slide__btn > picture > img');
  if (hero && kept && !(kept.complete && !kept.naturalWidth) && !root.classList.contains('is-ready')) {
    // the main picture is already on screen (inline script in product.html): build the page around that very element
    graft(hero, fresh, ['.pp-gallery', '.pp-stage', '.pp-track', '.pp-slide', '.pp-slide__btn'], ['.pp-code']);
    const first = state.images[0];
    kept.alt = first?.alt || name;
    kept.draggable = false;
    if (first && !first.kind) kept.setAttribute('data-kind-src', '');
  } else if (hero) hero.replaceWith(fresh);
  else root.prepend(fresh);

  let rest = root.querySelector(':scope > [data-rest]');
  if (!rest) { rest = document.createElement('div'); rest.className = 'pp-rest'; rest.setAttribute('data-rest', ''); root.appendChild(rest); }
  rest.textContent = '';
  let bar = root.querySelector(':scope > [data-bar]');
  if (!bar) { bar = document.createElement('div'); bar.className = 'pp-bar'; bar.setAttribute('data-bar', ''); bar.hidden = true; root.appendChild(bar); }
  bar.innerHTML = `
      <div class="pp-bar__in">
        <div class="pp-bar__txt"><span class="pp-bar__name">${esc(name)}</span><span class="pp-bar__price" data-price-mini></span></div>
        <button class="btn btn--accent pp-bar__btn" type="button" data-add>${esc(t('add'))}</button>
      </div>`;
  root.querySelector(':scope > noscript')?.remove();
  root.setAttribute('aria-busy', 'false');
  root.classList.add('is-ready');

  crumbs.forProduct(p, DB.categories);
  renderBack();
  bindGallery();
  bindBuy();
  bindTitle();
  bindBar();
  updateBuy(false);
  watchKinds(root, onKind);
  renderRest();
}
async function renderRest() {
  const run = ++restRun;
  const p = state.product;
  await afterPaint();
  if (!DB.full) {
    await loadRest();
    resolveFamily();
  }
  if (run !== restRun) return;
  const host = root.querySelector('[data-rest]');
  if (!host) return;
  for (const part of [configsHTML, infoHTML, palettesHTML, projectsHTML, relatedHTML]) {
    const html = part(p);
    if (html) host.insertAdjacentHTML('beforeend', html);
    await yieldTask();
    if (run !== restRun) return;
  }
  bindCarousels();
  bindDownloads();
  bindMore();
  bindReveal();
  watchKinds(host, onKind);

  root.dataset.complete = '1';
  if (!renderRest.hashDone && location.hash.length > 1) {
    // deep link (#downloads, #description…): go there once the sections exist and the description has its final
    // (collapsed) height, and correct the position once more after late layout (lazy pictures, fonts)
    renderRest.hashDone = true;
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      const go = () => target.scrollIntoView({ block: 'start' });
      let moved = false;
      const stop = () => { moved = true; };
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => addEventListener(ev, stop, { once: true, passive: true }));
      go();
      requestAnimationFrame(() => requestAnimationFrame(go));
      [300, 900, 1800].forEach((ms) => setTimeout(() => { if (!moved) go(); }, ms));
    }
  }
}

function firstParagraph(p) {
  const blocks = p.description_blocks?.[lang] || p.description_blocks?.en;
  const hit = (blocks || []).find((b) => b.t === 'p');
  return tidy(hit ? hit.x : L(p.description).split(/\n+/)[0] || L(p.name));
}

/* back to category (static element in product.html, under the header next to the breadcrumbs) */
function renderBack() {
  if (!backEl) return;
  const cat = state.category;
  backEl.href = cat ? urls.category(cat) : urls.categories();
  backEl.querySelector('[data-back-label]').textContent = cat ? `${t('back')} ${L(cat.name)}` : t('allCategories');
  const slot = backEl.querySelector('[data-back-icon]');
  if (slot && !slot.firstChild) slot.outerHTML = ic('arrow-left', 'icon--sm');
  backEl.hidden = false;
}

/* gallery */
function galleryImages(p) {
  const name = L(p.name);
  const seen = new Set();
  const list = [];
  (p.images || []).forEach((src, i) => {
    const im = imgOf(src, (p.image_meta || [])[i], name);
    if (!im || seen.has(im.src)) return;
    seen.add(im.src);
    // every gallery image gets a real text alternative: the client's own alt, else product name + position
    if (!im.own || list.some((x) => x.alt === im.alt)) im.alt = `${name}: ${t('image').toLowerCase()} ${list.length + 1}`;
    list.push(im);
  });
  return list;
}
function codeOf(p) {
  const m = String(p.sku || '').match(/^(\d{4,6})/);
  return m ? m[1] : String(p.sku || '').slice(0, 6);
}
function galleryHTML(p) {
  const imgs = galleryImages(p);
  state.images = imgs;
  const many = imgs.length > 1;
  const name = L(p.name);
  return `
  <div class="pp-gallery${many ? '' : ' pp-gallery--single'}" id="gallery" data-gallery>
    ${
      many
        ? `<div class="pp-thumbs" role="tablist" aria-label="${esc(t('gallery'))}" data-thumbs>
        ${imgs
          .map(
            (im, i) => `<button class="pp-thumb" type="button" role="tab" aria-selected="${i === 0}" aria-label="${esc(t('image'))} ${i + 1} ${esc(t('of'))} ${imgs.length}" data-thumb="${i}" data-kind="${kindOf(im)}">
            <img src="${esc(small(tight(im)))}" alt="" width="96" height="96" loading="lazy" decoding="async">
          </button>`
          )
          .join('')}
      </div>`
        : ''
    }
    <div class="pp-stage" data-stage data-index="0" data-kind="${kindOf(imgs[0])}">
      <div class="pp-code" aria-hidden="true"><span>${esc(codeOf(p))}</span></div>
      <div class="pp-track" data-track tabindex="0" role="group" aria-roledescription="carousel" aria-label="${esc(t('gallery'))}">
        ${imgs
          .map(
            (im, i) => `<figure class="pp-slide" data-slide="${i}" data-kind="${kindOf(im)}">
            <button class="pp-slide__btn" type="button" data-open="${i}" aria-label="${esc(t('zoom'))}: ${esc(t('image').toLowerCase())} ${i + 1} ${esc(t('of'))} ${imgs.length}">
              ${picture(tight(im), { sizes: '(min-width: 900px) 56vw, 100vw', alt: im.alt, eager: i === 0, attrs: kattr(im) })}
            </button>
          </figure>`
          )
          .join('')}
      </div>
      <div class="pp-stage__ui">
        <span class="pp-count" data-count aria-hidden="true">${many ? `${pad2(1)} / ${pad2(imgs.length)}` : ''}</span>
        <span class="pp-zoomhint">${ICON.zoom}<span>${esc(t('zoomHint'))}</span></span>
        ${
          many
            ? `<span class="pp-stage__nav">
          <button class="pp-round" type="button" data-gprev aria-label="${esc(t('prev'))}">${ICON.back}</button>
          <button class="pp-round" type="button" data-gnext aria-label="${esc(t('next'))}">${ic('arrow-right')}</button>
        </span>`
            : ''
        }
      </div>
    </div>
  </div>`;
}

/* buy panel */
const attrsOf = (p) => (p.attributes || []).filter((a) => a && Array.isArray(a.values) && a.values.length);
function buyHTML(p) {
  const attrs = attrsOf(p);
  const cat = state.category;
  const cfg = configLabel(p);
  return `
  <div class="pp-buy" data-buy>
    <div class="pp-buy__in">
      <p class="pp-kicker">
        ${cat ? `<a href="${esc(urls.category(cat))}">${esc(L(cat.name))}</a>` : ''}
        ${cfg ? `<span class="pp-kicker__cfg">${esc(cfg)}</span>` : ''}
      </p>
      <h1 class="pp-title${L(p.name).length > 21 ? ' pp-title--long' : ''}" data-long="${L(p.name).length > 21 ? 1 : 0}">${titleHTML(p)}</h1>
      <div class="pp-meta">
        <p class="pp-sku"><span>${esc(t('sku'))}</span> <b data-sku>${esc(p.sku || '')}</b></p>
        <p class="pp-price" data-price></p>
      </div>
      ${attrs.length ? `<div class="pp-opts" id="options" data-opts>${attrs.map((a, i) => optionHTML(a, i)).join('')}</div>` : ''}
      <div class="pp-actions">
        <div class="pp-qty" role="group" aria-label="${esc(t('qty'))}">
          <button type="button" data-qty="-1" aria-label="${esc(t('decrease'))}">${ic('minus', 'icon--sm')}</button>
          <input type="text" inputmode="numeric" pattern="[0-9]*" value="${state.qty}" aria-label="${esc(t('qty'))}" data-qty-input>
          <button type="button" data-qty="1" aria-label="${esc(t('increase'))}">${ic('plus', 'icon--sm')}</button>
        </div>
        <button class="btn btn--accent btn--lg pp-cta" type="button" data-add data-add-main>
          <span class="pp-cta__label">${esc(t('add'))}</span>${ICON.arrow}
        </button>
        <button class="pp-wish" type="button" data-wish aria-pressed="false" aria-label="${esc(t('wishAdd'))}">${ICON.heart}</button>
      </div>
      <p class="pp-summary" data-summary></p>
    </div>
  </div>`;
}
/* The product code stays on one line. Only when it cannot fit the column does the title first get smaller and,
   as the last resort, break after a dot. Re-checked when the column width or the font changes. */
let titleRO = null;
function fitTitle() {
  const h = root.querySelector('.pp-title');
  const c = h?.querySelector('.pp-title__code');
  if (!h || !c) return;
  const long = h.dataset.long === '1';
  const code = c.textContent;
  h.classList.toggle('pp-title--long', long);
  h.classList.remove('pp-title--break', 'pp-title--tight');
  c.textContent = code; // no break opportunities inside the code by default
  const over = () => c.getBoundingClientRect().width > h.clientWidth + 0.5;
  if (!long && over()) h.classList.add('pp-title--long');
  if (over()) h.classList.add('pp-title--tight');
  if (over()) {
    h.classList.add('pp-title--break');
    c.innerHTML = codeHTML(code); // <wbr> after each dot
  }
}
function bindTitle() {
  titleRO?.disconnect();
  const h = root.querySelector('.pp-title');
  if (!h) return;
  let lastW = -1;
  titleRO = new ResizeObserver((ents) => {
    const w = Math.round(ents[0].contentRect.width);
    if (w === lastW) return;
    lastW = w;
    fitTitle();
  });
  titleRO.observe(h);
  document.fonts?.ready.then(fitTitle);
}

/* short designation of a configuration; labels that only repeat the product code are not shown */
function configLabel(p) {
  const label = L(p.config_label).trim();
  if (!label) return '';
  // word designations (Solo, Junior, Wave…) always show; only bare codes that repeat the SKU are dropped
  if (!/\p{L}/u.test(label) || String(p.sku || '').toLowerCase() === label.toLowerCase()) return '';
  return label;
}
function titleHTML(p) {
  const name = L(p.name);
  const sku = String(p.sku || '');
  // keep the product code unbroken so long names wrap between the words and the code
  if (sku && name.includes(sku)) {
    const i = name.indexOf(sku);
    return `${esc(name.slice(0, i))}<span class="pp-title__code">${esc(sku)}</span>${esc(name.slice(i + sku.length))}`;
  }
  return esc(name);
}
function defaultSelection(a) {
  const set = new Set();
  const multi = a.select === 'multi';
  a.values.forEach((v, i) => { if (v.default) set.add(i); });
  if (!multi) {
    if (set.size > 1) { const first = [...set][0]; set.clear(); set.add(first); }
    if (!set.size) set.add(0);
  }
  return set;
}
function optionHTML(a, i) {
  const multi = a.select === 'multi';
  const swatch = a.display === 'swatch' && a.values.some((v) => v.image);
  const fixed = !multi && a.values.length === 1;
  const open = i === 0 && !fixed;
  const id = `pp-opt-${i}`;
  const sel = state.selection.get(i);
  const head = `
        <span class="pp-opt__label">${esc(L(a.name))}</span>
        <span class="pp-opt__value" data-opt-value></span>
        <span class="pp-opt__thumb" data-opt-thumb aria-hidden="true"></span>`;
  if (fixed) {
    return `<section class="pp-opt pp-opt--fixed" data-opt="${i}" data-select="single" data-display="text">
      <h2 class="pp-opt__h"><span class="pp-opt__head">${head}</span></h2>
    </section>`;
  }
  return `
  <section class="pp-opt${open ? ' is-open' : ''}" data-opt="${i}" data-select="${multi ? 'multi' : 'single'}" data-display="${swatch ? 'swatch' : 'text'}">
    <h2 class="pp-opt__h">
      <button class="pp-opt__head" type="button" aria-expanded="${open}" aria-controls="${id}">
        ${head}
        <span class="pp-opt__toggle" aria-hidden="true">${ICON.plus}${ic('minus', 'icon--sm')}</span>
      </button>
    </h2>
    <div class="pp-opt__panel" id="${id}" ${open ? '' : 'inert'}>
      <div class="pp-opt__clip">
        <p class="pp-opt__hint">${esc(multi ? t('chooseAny') : t('chooseOne'))} · ${a.values.length}</p>
        <div class="pp-vals${swatch ? ' pp-vals--swatch' : ' pp-vals--text'}${a.values.length > 6 ? ' pp-vals--many' : ''}" role="${multi ? 'group' : 'radiogroup'}" aria-label="${esc(L(a.name))}">
          ${a.values
            .map((v, j) => {
              const on = sel.has(j);
              return `<button class="pp-val" type="button" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${on}" data-val="${j}"${!multi ? ` tabindex="${on ? 0 : -1}"` : ''}>
                ${
                  swatch
                    ? `<span class="pp-val__img" data-kind="render">${v.image ? `<img src="${esc(v.image_base ? `${v.image_base}-480.webp` : v.image)}" alt="" width="120" height="120" loading="lazy" decoding="async" data-kind-src>` : `<span class="pp-val__noimg">${esc(L(v.label).slice(0, 2))}</span>`}</span>`
                    : `<span class="pp-val__mark" aria-hidden="true">${ICON.check}</span>`
                }
                <span class="pp-val__label">${esc(L(v.label))}</span>
                <span class="pp-val__delta" data-delta></span>
              </button>`;
            })
            .join('')}
        </div>
      </div>
    </div>
  </section>`;
}

/* configurations */
function configsHTML() {
  const { configs, product, family } = state;
  if (!DB.full) return '';
  if (!configs || configs.length < 2) return '';
  const famName = family?.name ? L(family.name) : L(product.name);
  const from = state.category?.slug;
  return `
  <section class="pp-sec pp-configs" id="configurations" data-pp-reveal aria-labelledby="pp-configs-h">
    <header class="pp-sec__head">
      <div>
        <h2 class="pp-h2" id="pp-configs-h">${esc(t('configurations'))} <sup>${configs.length}</sup></h2>
        <p class="pp-lead">${esc(UI[lang].configsLead(configs.length, famName))}</p>
      </div>
      ${navHTML()}
    </header>
    <div class="pp-rail pp-rail--6" data-rail>
      ${configs
        .map((c) => {
          const cur = c.id === product.id;
          const im = mainImg(c);
          const label = configLabel(c);
          const inner = `
            <span class="pp-card__img" data-kind="${kindOf(im)}">${im ? picture(im, { sizes: CARD_SIZES, attrs: kattr(im), thumb: true, alt: cur ? L(c.name) : '' }) : ''}</span>
            <span class="pp-card__code">${codeHTML(c.sku)}</span>
            <span class="pp-card__label">${esc(label || L(c.name))}</span>
            ${cur ? `<span class="pp-card__now">${esc(t('current'))}</span>` : ''}`;
          return cur
            ? `<div class="pp-card pp-card--config is-current" aria-current="page" data-current>${inner}</div>`
            : `<a class="pp-card pp-card--config" href="${esc(urls.product(c, from))}" aria-label="${esc(label ? `${L(c.name)}: ${label}` : L(c.name))}">${inner}</a>`;
        })
        .join('')}
    </div>
  </section>`;
}
const CARD_SIZES = '(min-width: 1200px) 15vw, (min-width: 900px) 23vw, (min-width: 600px) 28vw, 44vw';
function navHTML() {
  return `<div class="pp-nav" data-nav>
    <button class="pp-round" type="button" data-prev aria-label="${esc(t('prev'))}">${ICON.back}</button>
    <button class="pp-round" type="button" data-next aria-label="${esc(t('next'))}">${ic('arrow-right')}</button>
  </div>`;
}

/* description: one plain text area (no custom tabs) + downloads, as sticky columns */
function blocksHTML(blocks) {
  const out = [];
  let list = [];
  const flush = () => { if (list.length) { out.push(`<ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`); list = []; } };
  let first = true;
  (blocks || []).forEach((b) => {
    const x = tidy(b.x);
    if (!x) return;
    if (b.t === 'li') { list.push(x.replace(/^[•\-–]\s*/, '')); return; }
    flush();
    if (b.t === 'h') out.push(first ? `<p class="pp-prose__lead">${esc(x)}</p>` : `<h3>${esc(x)}</h3>`);
    else if (b.t === 'h3') out.push(`<h3>${esc(x.replace(/:$/, ''))}</h3>`);
    else out.push(`<p>${esc(x)}</p>`);
    first = false;
  });
  flush();
  return out.join('');
}
function textHTML(txt) {
  const blocks = String(txt || '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      if (/^[•\-–]\s*/.test(s)) return { t: 'li', x: s };
      if (s.length < 48 && !/[.:;,!?]$/.test(s)) return { t: 'h3', x: s };
      return { t: 'p', x: s };
    });
  return blocksHTML(blocks);
}
function specsHTML(p) {
  const rows = p.specs?.[lang]?.length ? p.specs[lang] : p.specs?.en || [];
  if (!rows.length) return '';
  const cap = (s) => { const x = String(s).toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
  return `<h3>${esc(t('specs'))}</h3>
  <dl class="pp-specs">${rows
    .filter(([k]) => !/pallet|palet/i.test(String(k)))
    .map(([k, v]) => {
      const lines = String(v || '').split(/\n+/).map((s) => tidy(s.replace(/^[•\-–]\s*/, ''))).filter((s) => s && !/^(more about|vairāk par)/i.test(s));
      return `<div><dt>${esc(cap(k))}</dt><dd>${lines.map((s) => `<span>${esc(s)}</span>`).join('')}</dd></div>`;
    })
    .join('')}</dl>`;
}
function descriptionHTML(p) {
  const blocks = p.description_blocks?.[lang]?.length ? p.description_blocks[lang] : p.description_blocks?.en;
  let html = blocks?.length ? blocksHTML(blocks) : textHTML(L(p.description));
  html += specsHTML(p);
  const inst = L(p.installation_text);
  if (inst) {
    const body = textHTML(inst);
    html += /^<h3>/.test(body) ? body : `<h3>${esc(t('installation'))}</h3>${body}`;
  }
  return html;
}
function fileOf(x) {
  if (!x) return null;
  if (typeof x === 'string') x = { url: x, file: x.split('/').pop() };
  if (x.available === false) return null;
  const kb = Number(x.size_kb);
  const size = x.size || (kb ? (kb >= 1000 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`) : '');
  const url = x.local || x.url || x.href || '';
  const type = String(x.type || (x.file || url).split(/[?#]/)[0].split('.').pop() || '').toLowerCase();
  // "View" opens something a browser can show: the file itself for PDF/images, else the preview copy provided next to it
  const pv = x.preview_local || x.preview || x.preview_url || x.view || '';
  const view = (typeof pv === 'object' ? pv.local || pv.url : pv) || (/^(pdf|png|jpe?g|webp|gif|svg)$/.test(type) ? url : '');
  return { url, view, name: L(x.name) || L(x.label) || x.file || '', file: x.file || '', type, size };
}
const extOf = (f) => String(f.type || (f.file || f.url || f.name || '').split(/[?#]/)[0].split('.').pop() || '').toUpperCase().slice(0, 4);
function downloadsHTML(p) {
  const d = p.downloads || {};
  const docs = [];
  ['dimensions', 'product_sheet', 'installation', 'maintenance', 'lca'].forEach((k) => {
    const f = fileOf(d[k]);
    if (f && f.url) docs.push({ label: UI[lang].docs[k], f });
  });
  [].concat(d.other || []).forEach((x) => {
    const f = fileOf(x);
    if (f && f.url) docs.push({ label: f.name || UI[lang].docs.other, f });
  });
  const files3d = (d.files_3d || []).map(fileOf).filter(Boolean);
  if (!docs.length && !files3d.length) return '';
  const authed = !!shop.auth.user();
  return `
  <aside class="pp-dl" id="downloads" aria-labelledby="pp-dl-h" data-downloads>
    <h2 class="pp-h2" id="pp-dl-h">${esc(t('downloads'))}</h2>
    ${
      docs.length
        ? `<p class="pp-lead">${esc(t('downloadsLead'))}</p>
    <ul class="pp-files">
      ${docs
        .map(
          ({ label, f }) => `<li class="pp-file">
          <span class="pp-file__ext">${esc(extOf(f) || 'PDF')}</span>
          <span class="pp-file__name">${esc(label)}${f.size ? `<small>${esc(f.size)}</small>` : ''}</span>
          <span class="pp-file__acts">
            ${f.view ? `<a class="pp-file__act" href="${esc(f.view)}" target="_blank" rel="noopener" aria-label="${esc(`${t('view')}: ${label}`)}">${ICON.eye}<span>${esc(t('view'))}</span></a>` : ''}
            <a class="pp-file__act" href="${esc(f.url)}" download="${esc(f.file || '')}" aria-label="${esc(`${t('download')}: ${label}`)}">${ICON.down}<span>${esc(t('download'))}</span></a>
          </span>
        </li>`
        )
        .join('')}
    </ul>`
        : ''
    }
    ${
      files3d.length
        ? `<div class="pp-3d${authed ? ' is-unlocked' : ''}" data-3d>
      <h3 class="pp-h3">${esc(t('files3d'))}</h3>
      <p class="pp-lead" data-3d-lead>${esc(authed ? t('unlocked') : t('files3dLead'))}</p>
      <button class="btn btn--ghost btn--sm pp-3d__login" type="button" data-3d-login ${authed ? 'hidden' : ''}>${ICON.lock}<span>${esc(t('loginToDownload'))}</span></button>
      <p class="pp-3d__user" data-3d-user ${authed ? '' : 'hidden'}><span>${esc(t('loggedAs'))} <b data-3d-name></b></span><button class="pp-3d__out" type="button" data-3d-logout>${esc(t('logout'))}</button></p>
      <ul class="pp-files">
        ${files3d
          .map((f, i) => {
            const nm = f.name || f.file;
            return `<li class="pp-file pp-file--3d">
          <span class="pp-file__ext">${esc(extOf(f) || '3D')}</span>
          <span class="pp-file__name">${esc(nm)}</span>
          <span class="pp-file__acts">
            <a class="pp-file__act" href="${esc(f.url || '#downloads')}" ${f.url ? `download="${esc(f.file || '')}"` : ''} data-3d-file="${i}" ${authed ? '' : 'hidden'} aria-label="${esc(`${t('download')}: ${nm}`)}">${ICON.down}<span>${esc(t('download'))}</span></a>
            <span class="pp-file__lock" data-3d-lock ${authed ? 'hidden' : ''}>${ICON.lock}<span class="visually-hidden">${esc(t('files3dLead'))}</span></span>
          </span>
        </li>`;
          })
          .join('')}
      </ul>
    </div>`
        : ''
    }
  </aside>`;
}
function infoHTML(p) {
  const desc = descriptionHTML(p);
  const dl = downloadsHTML(p);
  if (!desc && !dl) return '';
  return `
  <section class="pp-sec pp-info${dl && desc ? '' : ' pp-info--solo'}" data-pp-reveal>
    ${
      desc
        ? `<article class="pp-desc" id="description" aria-labelledby="pp-desc-h">
      <h2 class="pp-h2" id="pp-desc-h">${esc(t('description'))}</h2>
      <div class="pp-prose" id="pp-prose" data-prose>${desc}</div>
      <button class="btn btn--ghost btn--sm pp-more" type="button" data-more aria-expanded="false" aria-controls="pp-prose" hidden><span>${esc(t('readMore'))}</span>${ic('plus', 'icon--sm')}</button>
    </article>`
        : ''
    }
    ${dl}
  </section>`;
}

/* palettes: fixed pictures with RAL numbers, one per material of the product */
function palettesHTML(p) {
  const keys = (Array.isArray(p.palettes) && p.palettes.length ? p.palettes : p.materials || []).filter((m) => DB.palettes?.[m]?.image);
  state.palettes = [];
  if (!keys.length) return '';
  return `
  <section class="pp-sec pp-pal" id="palettes" data-pp-reveal aria-labelledby="pp-pal-h">
    <header class="pp-sec__head">
      <div>
        <h2 class="pp-h2" id="pp-pal-h">${esc(t('colours'))}</h2>
        <p class="pp-lead">${esc(UI[lang].coloursLead[keys.length === 1 ? 1 : 'n'])}</p>
      </div>
    </header>
    <div class="pp-pal__grid" data-count="${keys.length}">
      ${keys
        .map((m) => {
          const pal = DB.palettes[m];
          const title = UI[lang].palette[m] || L(pal.name) || m;
          const im = imgOf(pal.image, pal.image_meta, title);
          const alt = L(pal.image_meta?.alt) || `${title} palette`;
          const groups = (pal.groups || []).filter((g) => g.colors?.length);
          const idx = state.palettes.push({ ...im, alt, kind: 'render' }) - 1;
          return `<figure class="pp-pal__item" data-material="${esc(m)}">
            <figcaption class="pp-pal__mat">${esc(title)}</figcaption>
            <button class="pp-pal__img" type="button" data-palette="${idx}" aria-label="${esc(`${t('zoom')}: ${title}`)}">
              <span class="pp-pal__zoom" aria-hidden="true">${ICON.zoom}</span>
              ${picture(im, { sizes: '(min-width: 1200px) 30vw, (min-width: 800px) 46vw, 92vw', alt })}
            </button>
            ${
              groups.length
                ? `<dl class="pp-pal__codes">${groups
                    .map((g) => `<div><dt>${esc(String(g.name).charAt(0) + String(g.name).slice(1).toLowerCase())}</dt><dd>${g.colors.map((c) => esc(String(c.code).replace(/^RAL\s*/i, 'RAL '))).join(', ')}</dd></div>`)
                    .join('')}</dl>`
                : ''
            }
          </figure>`;
        })
        .join('')}
    </div>
  </section>`;
}

/* projects */
function projectsHTML(p) {
  // only real installation photos count as projects: a render never appears here; no photos = no section
  const imgs = (p.project_images || [])
    .map((src, i) => imgOf(src, (p.project_image_meta || [])[i], L(p.name)))
    .filter((im, i) => im && im.kind === 'photo' && (p.project_image_meta || [])[i]?.is_project !== false);
  imgs.forEach((im, i) => {
    im.kind = 'photo';
    if (!im.own) im.alt = `${L(p.name)}: ${t('projects').toLowerCase()}, ${t('image').toLowerCase()} ${i + 1}`;
  });
  state.projects = imgs;
  if (!imgs.length) return '';
  return `
  <section class="pp-sec pp-projects" id="projects" data-pp-reveal aria-labelledby="pp-proj-h">
    <header class="pp-sec__head">
      <div><h2 class="pp-h2" id="pp-proj-h">${esc(t('projects'))}</h2></div>
      ${navHTML()}
    </header>
    <div class="pp-rail pp-rail--photos" data-rail>
      ${imgs
        .map(
          (im, i) => `<button class="pp-photo" type="button" data-project="${i}" aria-label="${esc(t('zoom'))}: ${esc(t('image').toLowerCase())} ${i + 1} ${esc(t('of'))} ${imgs.length}">
          ${picture(im, { sizes: '(min-width: 1500px) 24vw, (min-width: 1000px) 32vw, (min-width: 600px) 48vw, 86vw', alt: im.alt, thumb: true })}
        </button>`
        )
        .join('')}
    </div>
  </section>`;
}

/* related */
function relatedHTML(p) {
  const fam = new Set((state.configs || []).map((c) => String(c.id)));
  const list = (p.related || []).map(byId).filter((r) => r && r.id !== p.id && !fam.has(String(r.id)));
  if (!list.length) return '';
  const sizes = CARD_SIZES;
  return `
  <section class="pp-sec pp-related" id="related" data-pp-reveal aria-labelledby="pp-rel-h">
    <header class="pp-sec__head">
      <div><h2 class="pp-h2" id="pp-rel-h">${esc(t('related'))}</h2></div>
      ${navHTML()}
    </header>
    <div class="pp-rail pp-rail--6" data-rail>
      ${list
        .map((r) => {
          const im = mainImg(r);
          const hv = hoverImg(r);
          return `<a class="pp-card pp-card--product" href="${esc(urls.product(r))}">
            <span class="pp-card__img" data-kind="${kindOf(im)}">
              ${im ? picture(im, { sizes, attrs: kattr(im), thumb: true }) : ''}
              ${hv ? `<span class="pp-card__hover" data-kind="${kindOf(hv)}">${picture(hv, { sizes, thumb: true })}</span>` : ''}
            </span>
            <span class="pp-card__code">${codeHTML(r.sku)}</span>
            <span class="pp-card__label">${esc(L(r.name))}</span>
            ${r.price_from_eur != null ? `<span class="pp-card__price">${esc(t('from'))} <b>${money(r.price_from_eur)}</b></span>` : ''}
          </a>`;
        })
        .join('')}
    </div>
  </section>`;
}

/* ---------- selection → SKU, price, basket line ---------- */
function selectionSummary() {
  return attrsOf(state.product)
    .map((a, i) => {
      const idx = [...state.selection.get(i)].sort((x, y) => x - y);
      return { attr: a, values: idx.map((j) => a.values[j]) };
    })
    .filter((o) => o.values.length);
}
function selectedAttrs(selection = state.selection) {
  const map = {};
  attrsOf(state.product).forEach((a, i) => {
    const sel = selection.get(i);
    if (a.select === 'multi') {
      a.values.forEach((v, j) => { if (v.attr) map[v.attr] = sel.has(j) ? v.on ?? 'yes' : v.off ?? 'no'; });
    } else if (a.key) {
      const v = a.values[[...sel][0]];
      if (v) map[a.key] = v.value;
    }
  });
  return map;
}
function matchVariation(selection = state.selection) {
  const vars = state.product.variations || [];
  if (!vars.length) return null;
  const want = selectedAttrs(selection);
  return vars.find((v) => Object.entries(v.attrs || {}).every(([k, val]) => val === '' || val == null || want[k] === undefined || want[k] === val)) || null;
}
/* price and SKU of a selection: the matching variation of the real catalogue, else base price + price_delta of the chosen values */
function computed(selection = state.selection) {
  const p = state.product;
  const v = matchVariation(selection);
  if (v && v.price_eur != null) return { price: Number(v.price_eur), sku: v.sku || p.sku, exact: true, hasPrice: true, variation: v };
  let price = Number(p.price_from_eur);
  let sku = String(p.sku || '');
  let exact = false;
  attrsOf(p).forEach((a, i) => {
    [...selection.get(i)].sort((x, y) => x - y).forEach((j) => {
      const val = a.values[j];
      if (val.price_delta != null) { price += Number(val.price_delta) || 0; exact = true; }
      if (val.sku_suffix && !v) sku += `.${String(val.sku_suffix).replace(/^\./, '')}`;
    });
  });
  return { price, sku: v?.sku || sku, exact, hasPrice: p.price_from_eur != null, variation: v };
}
/* what choosing one value would do to the price, shown next to the value ("+€110") */
function deltaFor(i, j, base) {
  const a = attrsOf(state.product)[i];
  const multi = a.select === 'multi';
  const sel = state.selection.get(i);
  if (!multi && sel.has(j)) return 0;
  const alt = new Map(state.selection);
  const off = new Set(sel);
  const on = new Set(sel);
  if (multi) { off.delete(j); on.add(j); } else { on.clear(); on.add(j); }
  alt.set(i, on);
  const withIt = computed(alt);
  if (!withIt.exact) return 0;
  if (!multi) return base.exact ? withIt.price - base.price : 0;
  alt.set(i, off);
  const without = computed(alt);
  return without.exact ? withIt.price - without.price : 0;
}
function updateBuy(userAction = true) {
  const p = state.product;
  const c = computed();
  const priceHTML = c.hasPrice
    ? `${c.exact ? '' : `<span class="pp-price__from">${esc(t('from'))}</span> `}<b>${money(c.price)}</b> <span class="pp-price__vat">${esc(t('exVat'))}</span>`
    : '';
  const priceEl = root.querySelector('[data-price]');
  if (priceEl && priceEl.dataset.v !== priceHTML) {
    priceEl.innerHTML = priceHTML;
    if (priceEl.dataset.v != null && !reduceMotion()) priceEl.querySelector('b')?.animate([{ opacity: 0.25, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' });
    priceEl.dataset.v = priceHTML;
  }
  const mini = root.querySelector('[data-price-mini]');
  if (mini) mini.innerHTML = priceHTML;
  const skuEl = root.querySelector('[data-sku]');
  if (skuEl) skuEl.textContent = c.sku;

  attrsOf(p).forEach((a, i) => {
    const sec = root.querySelector(`[data-opt="${i}"]`);
    if (!sec) return;
    const sel = state.selection.get(i);
    const multi = a.select === 'multi';
    sec.querySelectorAll('[data-val]').forEach((b) => {
      const j = Number(b.dataset.val);
      const on = sel.has(j);
      b.setAttribute('aria-checked', String(on));
      if (!multi) b.tabIndex = on ? 0 : -1;
      const d = c.hasPrice ? deltaFor(i, j, c) : 0;
      const dEl = b.querySelector('[data-delta]');
      if (dEl) dEl.textContent = d ? `${d > 0 ? '+' : '−'}${money(Math.abs(d))}` : '';
    });
    const idx = [...sel].sort((x, y) => x - y);
    const valEl = sec.querySelector('[data-opt-value]');
    valEl.textContent = idx.length ? idx.map((j) => L(a.values[j].label)).join(', ') : t('none');
    valEl.classList.toggle('is-empty', !idx.length);
    const th = sec.querySelector('[data-opt-thumb]');
    if (sec.dataset.display === 'swatch') {
      th.innerHTML = idx
        .map((j) => a.values[j])
        .filter((v) => v.image)
        .slice(0, 2)
        .map((v) => `<img src="${esc(v.image_base ? `${v.image_base}-480.webp` : v.image)}" alt="" width="56" height="56" loading="lazy" decoding="async">`)
        .join('');
    }
  });

  const sum = selectionSummary();
  const sEl = root.querySelector('[data-summary]');
  if (sEl) {
    sEl.innerHTML = sum.length
      ? `<span class="pp-summary__k">${esc(t('summary'))}</span><span class="pp-summary__v">${sum.map((o) => `<span>${esc(o.values.map((v) => L(v.label)).join(', '))}</span>`).join('')}</span>`
      : '';
  }
  const w = root.querySelector('[data-wish]');
  if (w) {
    const on = shop.wishlist.has(p.id);
    w.setAttribute('aria-pressed', String(on));
    w.setAttribute('aria-label', on ? t('wishRemove') : t('wishAdd'));
  }
  // configuration switch: show the picture of the chosen variation when the gallery has it
  if (userAction && c.variation?.image && state.goTo) {
    const i = state.images.findIndex((im) => im.src === c.variation.image);
    if (i >= 0) state.goTo(i);
  }
}
function bindBuy() {
  const p = state.product;
  root.querySelectorAll('button.pp-opt__head').forEach((head) => {
    head.addEventListener('click', () => {
      const sec = head.closest('.pp-opt');
      const open = !sec.classList.contains('is-open');
      sec.classList.toggle('is-open', open);
      head.setAttribute('aria-expanded', String(open));
      sec.querySelector('.pp-opt__panel').toggleAttribute('inert', !open);
    });
  });
  root.querySelectorAll('[data-opt]').forEach((sec) => {
    const i = Number(sec.dataset.opt);
    const multi = sec.dataset.select === 'multi';
    const buttons = [...sec.querySelectorAll('[data-val]')];
    sec.addEventListener('click', (e) => {
      const b = e.target.closest('[data-val]');
      if (!b) return;
      const j = Number(b.dataset.val);
      const sel = state.selection.get(i);
      if (multi) { if (sel.has(j)) sel.delete(j); else sel.add(j); } else { sel.clear(); sel.add(j); }
      updateBuy(true);
    });
    if (!multi) {
      sec.addEventListener('keydown', (e) => {
        const b = e.target.closest('[data-val]');
        if (!b || !['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        const k = buttons.indexOf(b);
        const n = buttons[(k + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length];
        n.click();
        n.focus();
      });
    }
  });

  const input = root.querySelector('[data-qty-input]');
  const setQty = (n) => {
    state.qty = Math.max(1, Math.min(999, Math.round(Number(n)) || 1));
    input.value = state.qty;
  };
  root.querySelectorAll('[data-qty]').forEach((b) => b.addEventListener('click', () => setQty(state.qty + Number(b.dataset.qty))));
  input.addEventListener('change', () => setQty(input.value));
  input.addEventListener('input', () => { input.value = input.value.replace(/\D+/g, '').slice(0, 3); });

  root.querySelectorAll('[data-add]').forEach((b) =>
    b.addEventListener('click', () => {
      const c = computed();
      const both = (fn) => ({ en: fn('en'), lv: fn('lv') });
      const options = selectionSummary().map(({ attr, values }) => ({
        name: attr.name,
        value: both((l) => values.map((v) => (typeof v.label === 'object' ? v.label[l] || v.label.en : v.label)).join(', ')),
      }));
      shop.cart.add(p, { qty: state.qty, options, sku: c.sku, price: c.hasPrice ? c.price : null, open: true });
      const main = root.querySelector('[data-add-main]');
      const label = main.querySelector('.pp-cta__label');
      main.classList.add('is-done');
      label.textContent = t('added');
      clearTimeout(bindBuy.timer);
      bindBuy.timer = setTimeout(() => { main.classList.remove('is-done'); label.textContent = t('add'); }, 2200);
    })
  );

  const w = root.querySelector('[data-wish]');
  w.addEventListener('click', () => {
    shop.wishlist.toggle(p);
    updateBuy(false);
    if (!reduceMotion()) w.querySelector('svg').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.23,1,.32,1)' });
  });
}

/* ---------- gallery ---------- */
function bindGallery() {
  const g = root.querySelector('[data-gallery]');
  if (!g) return;
  const track = g.querySelector('[data-track]');
  const slides = [...g.querySelectorAll('[data-slide]')];
  const thumbs = [...g.querySelectorAll('[data-thumb]')];
  const count = g.querySelector('[data-count]');
  const stage = g.querySelector('[data-stage]');
  const rail = g.querySelector('[data-thumbs]');
  let cur = 0;

  const setActive = (i) => {
    if (i === cur) return;
    cur = i;
    stage.dataset.index = String(i);
    thumbs.forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
    if (count && slides.length > 1) count.textContent = `${pad2(i + 1)} / ${pad2(slides.length)}`;
    stage.dataset.kind = slides[i]?.dataset.kind || 'render';
    const th = thumbs[i];
    if (th && rail) {
      // keep the active thumbnail visible without scrolling the page
      const vertical = rail.scrollHeight > rail.clientHeight + 4;
      const opt = { behavior: reduceMotion() ? 'auto' : 'smooth' };
      if (vertical) rail.scrollTo({ top: th.offsetTop - rail.clientHeight / 2 + th.clientHeight / 2, ...opt });
      else rail.scrollTo({ left: th.offsetLeft - rail.clientWidth / 2 + th.clientWidth / 2, ...opt });
    }
  };
  const go = (i, smooth = true) => {
    const n = (i + slides.length) % slides.length;
    track.scrollTo({ left: slides[n].offsetLeft, behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' });
    setActive(n);
  };
  state.goTo = go;

  let raf = 0;
  let settle = 0;
  let touching = false;
  track.addEventListener('touchstart', () => { touching = true; }, { passive: true });
  track.addEventListener('touchend', () => { touching = false; }, { passive: true });
  track.addEventListener('touchcancel', () => { touching = false; }, { passive: true });
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      if (slides[i]) setActive(i);
    });
    // belt and braces for scroll-snap: once scrolling has stopped the track always rests exactly on a slide
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (touching) return;
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      if (slides[i] && Math.abs(track.scrollLeft - slides[i].offsetLeft) > 1) track.scrollTo({ left: slides[i].offsetLeft, behavior: reduceMotion() ? 'auto' : 'smooth' });
    }, 160);
  }, { passive: true });
  thumbs.forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.thumb))));
  g.querySelector('[data-gprev]')?.addEventListener('click', () => go(cur - 1));
  g.querySelector('[data-gnext]')?.addEventListener('click', () => go(cur + 1));
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  });

  // hover magnifier for mouse users; click or tap opens the full-screen viewer
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  slides.forEach((s) => {
    const btn = s.querySelector('.pp-slide__btn');
    const im = s.querySelector('img');
    btn.addEventListener('pointermove', (e) => {
      if (!fine.matches || e.pointerType !== 'mouse' || reduceMotion()) return;
      const r = btn.getBoundingClientRect();
      im.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
      s.classList.add('is-zoom');
    });
    btn.addEventListener('pointerleave', () => s.classList.remove('is-zoom'));
    btn.addEventListener('click', () => {
      s.classList.remove('is-zoom');
      openLightbox(state.images, Number(btn.dataset.open), btn);
    });
  });

}

/* ---------- full-screen viewer: zoom, pan, swipe, keys ---------- */
let lb = null;
function ensureLightbox() {
  if (lb) return lb;
  const el = document.createElement('dialog');
  el.className = 'pp-lb';
  el.innerHTML = `
    <div class="pp-lb__bar">
      <span class="pp-lb__count" data-lb-count></span>
      <span class="pp-lb__hint" data-lb-hint></span>
      <span class="pp-lb__tools">
        <button class="pp-round pp-round--ghost" type="button" data-lb-zoom>${ICON.zoom}</button>
        <button class="pp-round pp-round--ghost" type="button" data-lb-close>${ICON.close}</button>
      </span>
    </div>
    <div class="pp-lb__view" data-lb-view><img data-lb-img alt="" draggable="false"></div>
    <button class="pp-round pp-lb__prev" type="button" data-lb-prev>${ICON.back}</button>
    <button class="pp-round pp-lb__next" type="button" data-lb-next>${ic('arrow-right')}</button>
    <div class="pp-lb__thumbs" data-lb-thumbs></div>`;
  document.body.appendChild(el);

  const view = el.querySelector('[data-lb-view]');
  const img = el.querySelector('[data-lb-img]');
  const s = { list: [], i: 0, scale: 1, x: 0, y: 0, opener: null };
  const MAX = 3.2;
  const labels = () => {
    el.setAttribute('aria-label', t('gallery'));
    el.querySelector('[data-lb-zoom]').setAttribute('aria-label', t('zoom'));
    el.querySelector('[data-lb-close]').setAttribute('aria-label', t('close'));
    el.querySelector('[data-lb-prev]').setAttribute('aria-label', t('prev'));
    el.querySelector('[data-lb-next]').setAttribute('aria-label', t('next'));
  };

  const apply = (animate = false) => {
    img.style.transition = animate && !reduceMotion() ? 'transform 260ms cubic-bezier(.23,1,.32,1)' : 'none';
    img.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) scale(${s.scale})`;
    const z = s.scale > 1.01;
    el.classList.toggle('is-zoomed', z);
    el.querySelector('[data-lb-hint]').textContent = z ? t('dragHint') : '';
  };
  const clamp = () => {
    const mx = Math.max(0, (img.clientWidth * s.scale - view.clientWidth) / 2);
    const my = Math.max(0, (img.clientHeight * s.scale - view.clientHeight) / 2);
    s.x = Math.max(-mx, Math.min(mx, s.x));
    s.y = Math.max(-my, Math.min(my, s.y));
  };
  const zoomTo = (scale, cx, cy, animate = true) => {
    const r = view.getBoundingClientRect();
    const px = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2);
    const py = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
    const next = Math.max(1, Math.min(MAX, scale));
    const k = next / s.scale;
    s.x = px - (px - s.x) * k;
    s.y = py - (py - s.y) * k;
    s.scale = next;
    if (next === 1) { s.x = 0; s.y = 0; }
    clamp();
    apply(animate);
  };
  const show = (i, dir = 0) => {
    s.i = (i + s.list.length) % s.list.length;
    const im = s.list[s.i];
    s.scale = 1; s.x = 0; s.y = 0;
    apply(false);
    img.src = largest(im);
    img.alt = im.alt || L(state.product.name);
    el.dataset.kind = im.kind || 'render';
    if (dir && !reduceMotion()) img.animate([{ opacity: 0, transform: `translate3d(${dir * 28}px,0,0)` }, { opacity: 1, transform: 'translate3d(0,0,0)' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' });
    el.querySelector('[data-lb-count]').textContent = `${pad2(s.i + 1)} / ${pad2(s.list.length)}`;
    el.querySelectorAll('[data-lb-thumb]').forEach((b, k) => {
      b.setAttribute('aria-current', String(k === s.i));
      if (k === s.i) {
        const strip = b.parentElement;
        strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.clientWidth / 2, behavior: reduceMotion() ? 'auto' : 'smooth' });
      }
    });
    const multi = s.list.length > 1;
    el.querySelector('[data-lb-prev]').hidden = !multi;
    el.querySelector('[data-lb-next]').hidden = !multi;
  };
  img.addEventListener('load', () => {
    const im = s.list[s.i];
    if (im && !im.kind) el.dataset.kind = detectKind(img);
  });

  // pointers: two fingers pinch (scale around their midpoint + pan), one finger pans when zoomed or swipes to the
  // next image when not; a mouse click or a double tap toggles the zoom
  const pts = new Map();
  let down = null;
  let pinch = null;
  let lastTap = 0;
  const spread = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  view.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { view.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (pts.size === 2) {
      const g = spread();
      pinch = { d: g.d, scale: s.scale, x: g.x, y: g.y };
      down = null;
      return;
    }
    if (pts.size > 2) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: s.x, sy: s.y, t: performance.now(), moved: false, onImg: e.target === img };
  });
  view.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) {
      const g = spread();
      zoomTo(pinch.scale * (g.d / pinch.d), g.x, g.y, false);
      s.x += g.x - pinch.x; s.y += g.y - pinch.y;
      pinch.x = g.x; pinch.y = g.y; pinch.d = g.d; pinch.scale = s.scale;
      clamp();
      apply(false);
      return;
    }
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) down.moved = true;
    if (!down.moved) return;
    if (s.scale > 1.01) { s.x = down.sx + dx; s.y = down.sy + dy; clamp(); apply(false); }
    else if (s.list.length > 1) { img.style.transition = 'none'; img.style.transform = `translate3d(${dx * 0.9}px,0,0)`; }
  });
  const release = (e, cancelled) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pinch) {
      if (pts.size < 2) { pinch = null; down = null; if (s.scale < 1.05) zoomTo(1); lastTap = 0; }
      return;
    }
    if (!down || e.pointerId !== down.id) return;
    const d = down;
    down = null;
    if (cancelled) { apply(true); return; }
    const dx = e.clientX - d.x;
    const dt = Math.max(1, performance.now() - d.t);
    if (!d.moved) {
      if (e.pointerType === 'touch') {
        // touch: double tap toggles the zoom; a single tap beside the picture closes
        const now = performance.now();
        if (now - lastTap < 340) { lastTap = 0; zoomTo(s.scale > 1.01 ? 1 : 2.4, e.clientX, e.clientY); }
        else { lastTap = now; if (!d.onImg && s.scale <= 1.01) api.close(); }
        return;
      }
      if (s.scale > 1.01) zoomTo(1);
      else if (d.onImg) zoomTo(2.4, e.clientX, e.clientY);
      else api.close();
      return;
    }
    if (s.scale > 1.01) return;
    if (s.list.length > 1 && (Math.abs(dx) > 70 || Math.abs(dx) / dt > 0.45)) show(s.i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    else apply(true);
  };
  view.addEventListener('pointerup', (e) => release(e, false));
  view.addEventListener('pointercancel', (e) => release(e, true));
  view.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomTo(s.scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY, false);
  }, { passive: false });

  el.querySelector('[data-lb-zoom]').addEventListener('click', () => zoomTo(s.scale > 1.01 ? 1 : 2.4));
  el.querySelector('[data-lb-close]').addEventListener('click', () => api.close());
  el.querySelector('[data-lb-prev]').addEventListener('click', () => show(s.i - 1, -1));
  el.querySelector('[data-lb-next]').addEventListener('click', () => show(s.i + 1, 1));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && s.list.length > 1) show(s.i + 1, 1);
    else if (e.key === 'ArrowLeft' && s.list.length > 1) show(s.i - 1, -1);
    else if (e.key === '+' || e.key === '=') zoomTo(s.scale * 1.4);
    else if (e.key === '-') zoomTo(s.scale / 1.4);
  });
  el.addEventListener('close', () => {
    document.body.classList.remove('is-locked');
    s.opener?.focus?.({ preventScroll: true });
  });
  addEventListener('resize', () => { if (el.open) { clamp(); apply(false); } });

  const api = {
    open(list, i, opener) {
      s.list = list; s.opener = opener || null;
      labels();
      const th = el.querySelector('[data-lb-thumbs]');
      th.innerHTML = list.length > 1
        ? list.map((im, k) => `<button type="button" data-lb-thumb="${k}" data-kind="${kindOf(im)}" aria-label="${esc(t('image'))} ${k + 1}"><img src="${esc(small(tight(im)))}" alt="" width="64" height="64" loading="lazy" decoding="async"></button>`).join('')
        : '';
      th.querySelectorAll('[data-lb-thumb]').forEach((b) =>
        b.addEventListener('click', () => { const k = Number(b.dataset.lbThumb); if (k !== s.i) show(k, k > s.i ? 1 : -1); })
      );
      document.body.classList.add('is-locked');
      el.showModal();
      show(i);
    },
    close() { el.close(); },
  };
  lb = api;
  return api;
}
function openLightbox(list, i, opener) {
  if (list && list.length) ensureLightbox().open(list, i, opener);
}

/* ---------- carousels: native scroll + snap, buttons step by one "page" ---------- */
function bindCarousels() {
  root.querySelectorAll('[data-rail]').forEach((rail) => {
    const nav = rail.closest('.pp-sec')?.querySelector('[data-nav]');
    const prev = nav?.querySelector('[data-prev]');
    const next = nav?.querySelector('[data-next]');
    const update = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      const none = max <= 4;
      if (nav) nav.hidden = none;
      rail.classList.toggle('is-static', none);
      if (prev) prev.disabled = rail.scrollLeft <= 4;
      if (next) next.disabled = rail.scrollLeft >= max - 4;
    };
    const step = (dir) => {
      const first = rail.firstElementChild;
      const cs = getComputedStyle(rail);
      const gap = parseFloat(cs.columnGap) || 0;
      const w = first ? first.getBoundingClientRect().width + gap : rail.clientWidth;
      const inner = rail.clientWidth - 2 * (parseFloat(cs.paddingLeft) || 0);
      const per = Math.max(1, Math.floor((inner + gap + 1) / w));
      rail.scrollBy({ left: dir * w * per, behavior: reduceMotion() ? 'auto' : 'smooth' });
    };
    prev?.addEventListener('click', () => step(-1));
    next?.addEventListener('click', () => step(1));
    let raf = 0;
    rail.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }, { passive: true });
    // sizes are read inside the observer callback (layout is already done there): no forced reflow at start-up
    let first = true;
    new ResizeObserver(() => {
      if (first) {
        first = false;
        const cur = rail.querySelector('[data-current]');
        if (cur && cur.offsetLeft + cur.offsetWidth > rail.clientWidth) rail.scrollLeft = cur.offsetLeft - rail.clientWidth / 2 + cur.offsetWidth / 2;
      }
      update();
    }).observe(rail);
  });
}

/* ---------- downloads: 3D files behind the login wall ---------- */
let sync3d = null;
function bindDownloads() {
  sync3d = null;
  const box = root.querySelector('[data-3d]');
  if (!box) return;
  let asked = false;
  sync3d = () => {
    const authed = !!shop.auth.user();
    box.classList.toggle('is-unlocked', authed);
    box.querySelectorAll('[data-3d-login], [data-3d-lock]').forEach((b) => { b.hidden = authed; });
    const links = box.querySelectorAll('[data-3d-file]');
    links.forEach((a) => { a.hidden = !authed; });
    box.querySelector('[data-3d-lead]').textContent = authed ? t('unlocked') : t('files3dLead');
    const u = shop.auth.user();
    box.querySelector('[data-3d-user]').hidden = !authed;
    box.querySelector('[data-3d-name]').textContent = u ? u.name || u.email || '' : '';
    if (authed && asked) { asked = false; links[0]?.focus({ preventScroll: true }); }
  };
  box.querySelectorAll('[data-3d-login]').forEach((b) => b.addEventListener('click', () => { asked = true; shop.auth.open('login'); }));
  box.querySelector('[data-3d-logout]').addEventListener('click', () => shop.auth.logout());
  sync3d();
  box.querySelectorAll('[data-3d-file]').forEach((a) =>
    a.addEventListener('click', (e) => {
      if (!shop.auth.user()) { e.preventDefault(); asked = true; shop.auth.open('login'); return; }
      if (a.getAttribute('href').startsWith('#')) {
        // the demo holds no copy of the client's restricted files: confirm access instead of downloading
        e.preventDefault();
        shop.toast(`${a.closest('.pp-file').querySelector('.pp-file__name').textContent.trim()}: ${t('unlocked')}`);
      }
    })
  );
}
document.addEventListener('mf:auth', () => sync3d?.());

/* ---------- long description: collapsed on small screens, one tap opens it ---------- */
function bindMore() {
  const prose = root.querySelector('[data-prose]');
  const btn = root.querySelector('[data-more]');
  if (!prose || !btn) return;
  const mq = matchMedia('(max-width: 899px)');
  let open = false;
  const sync = () => {
    const need = mq.matches && prose.scrollHeight > 760;
    btn.hidden = !need;
    prose.classList.toggle('is-clamped', need && !open);
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('span').textContent = open ? t('readLess') : t('readMore');
    btn.classList.toggle('is-open', open);
  };
  btn.addEventListener('click', () => {
    open = !open;
    sync();
    if (!open) root.querySelector('#description').scrollIntoView({ block: 'start' });
  });
  mq.addEventListener('change', sync);
  sync();
}

/* ---------- reveal + sticky bar ---------- */
function bindReveal() {
  const els = root.querySelectorAll('[data-pp-reveal]');
  if (reduceMotion() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
  const io = new IntersectionObserver((ents) => {
    ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
  els.forEach((e) => io.observe(e));
}
let barIO = null;
function bindBar() {
  const bar = root.querySelector('[data-bar]');
  const main = root.querySelector('[data-add-main]');
  barIO?.disconnect();
  if (!bar || !main || !('IntersectionObserver' in window)) return;
  bar.hidden = false;
  bar.setAttribute('inert', '');
  barIO = new IntersectionObserver(([en]) => {
    const past = !en.isIntersecting && en.boundingClientRect.top < 0;
    bar.classList.toggle('is-on', past);
    bar.toggleAttribute('inert', !past);
    document.documentElement.classList.toggle('pp-has-bar', past);
  }, { threshold: 0 });
  barIO.observe(main);
}

/* ---------- not found ---------- */
function renderNotFound() {
  lang = currentLang();
  document.title = `${t('notFoundTitle')} | Metalfabrik`;
  if (backEl) {
    backEl.href = urls.categories();
    backEl.querySelector('[data-back-label]').textContent = t('allCategories');
    const slot = backEl.querySelector('[data-back-icon]');
    if (slot) slot.outerHTML = ic('arrow-left', 'icon--sm');
    backEl.hidden = false;
  }
  const some = DB.products.filter((p) => p.is_default_config !== false).slice(0, 6);
  root.innerHTML = `
    <section class="pp-missing">
      <h1 class="pp-title">${esc(t('notFoundTitle'))}</h1>
      <p class="pp-lead">${esc(t('notFoundText'))}</p>
      <p><a class="btn btn--accent" href="${esc(urls.categories())}">${esc(t('allCategories'))}${ICON.arrow}</a></p>
      ${
        some.length
          ? `<div class="pp-rail pp-rail--6 is-static">${some
              .map((r) => {
                const im = mainImg(r);
                return `<a class="pp-card pp-card--product" href="${esc(urls.product(r))}"><span class="pp-card__img" data-kind="${kindOf(im)}">${im ? picture(im, { sizes: CARD_SIZES, attrs: kattr(im), thumb: true }) : ''}</span><span class="pp-card__code">${codeHTML(r.sku)}</span><span class="pp-card__label">${esc(L(r.name))}</span></a>`;
              })
              .join('')}</div>`
          : ''
      }
    </section>`;
  root.setAttribute('aria-busy', 'false');
  root.classList.add('is-ready');
  watchKinds(root, (img, kind) => { const h = img.closest('[data-kind]'); if (h) h.dataset.kind = kind; });
  root.dataset.complete = '1';
}

/* ---------- boot ---------- */
function setProduct(product) {
  const selection = new Map();
  attrsOf(product).forEach((a, i) => selection.set(i, defaultSelection(a)));
  state = { product, family: null, configs: [], selection, qty: 1, images: [], projects: [], palettes: [], category: null, goTo: null };
}
function resolveFamily() {
  const product = state.product;
  const family =
    DB.families.find((f) => String(f.id) === String(product.family_id)) ||
    DB.families.find((f) => (f.configs || []).map(String).includes(String(product.id))) ||
    null;
  let configs = family ? (family.configs || []).map(byId).filter(Boolean) : [];
  if (configs.length < 2 && product.family_id != null) configs = DB.products.filter((p) => String(p.family_id) === String(product.family_id));
  if (configs.length && !configs.includes(product)) configs = [product, ...configs];
  state.family = family;
  state.configs = configs;
}

let notFound = false;
async function boot() {
  const key = qs.get('p') || qs.get('slug') || qs.get('id') || qs.get('sku') || qs.get('product');
  try {
    DB = await loadFirst(key);
  } catch (e) {
    console.warn('[product] data load failed', e);
    DB = { products: [], product: null, categories: [], families: [], palettes: {}, full: false };
  }
  const product = DB.product;
  if (!product) {
    notFound = true;
    const light = (await i18n.getJSON('catalog')) || [];
    DB.products = light;
    return renderNotFound();
  }
  setProduct(product);
  render();
}

i18n.onLang(() => {
  if (notFound) return renderNotFound();
  if (!state) return;
  const y = scrollY;
  render();
  scrollTo(0, y);
});
document.addEventListener('mf:store', (e) => {
  if (state && (!e.detail || e.detail.type === 'wishlist') && root.querySelector('[data-wish]')) updateBuy(false);
});

boot();

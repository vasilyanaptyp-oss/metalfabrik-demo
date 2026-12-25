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
    login: 'Log in',
    logout: 'Log out',
    chooseOne: 'Choose one',
    chooseAny: 'Choose any',
    none: 'None',
    qty: 'Quantity',
    decrease: 'Decrease quantity',
    increase: 'Increase quantity',
    add: 'Add to quote',
    added: 'Added to quote',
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
    files3dLead: 'Click any file to sign in or register.',
    noFilesHint: 'Drawings and CAD files for this model are available on request.',
    fullChart: 'Full chart',
    selectedQuote: 'Selected for quote',
    clear: 'Clear',
    copySku: 'Copy SKU',
    skuCopied: (s) => `SKU copied: ${s}`,
    askQuestion: 'Ask a question',
    jumpNav: 'Jump to section',
    jump: { configs: 'Configurations', downloads: 'PDF & DWG', colours: 'Colours', projects: 'Projects' },
    trust: {
      made: 'EN 1090 · Made in Latvia',
      warranty: '5-year warranty',
      warrantySolar: 'Warranty',
      delivery: 'Delivery across Europe',
      quote: 'Written quote in ≤2 working days',
    },
    blueprintZoom: 'Zoom dimensional drawing',
    loginToDownload: 'Log in to download',
    loginToDownloadFile: (n) => `Log in to download ${n}`,
    demoCadToast: (n) => `Demo preview: in production this downloads ${n} directly.`,
    printSheet: 'Print / Save Product Sheet (PDF)',
    printMeta: 'Specification sheet · metalfabrik.eu · Prices excl. VAT',
    unlocked: 'Unlocked for your account.',
    no3d: 'Your account has no 3D access yet. Write to us and we will switch it on.',
    snapped: (changes) => `Adjusted ${changes} to match available configuration.`,
    colours: 'Colours',
    coloursLead: {
      1: 'One palette applies to the material of this product.',
      n: 'One palette for each material of this product.',
    },
    palette: { steel: 'Steel', pine: 'Pine wood', tropical: 'Tropical wood', corten: 'Corten steel' },
    palGroup: { contemporary: 'Contemporary', nature: 'Nature', accents: 'Accents' },
    tropicalTags: ['Untreated natural', 'Oiled'],
    cortenNote: 'Weathering steel forms a self-protecting patina outdoors. Colour deepens naturally over time without painting.',
    cortenStages: ['Fresh', 'Weathering', 'Patina'],
    palDisabledReason: {
      tropical: 'Select Tropical wood in options above to choose this finish.',
      pine: 'Select Pine wood in options above to choose this finish.',
      steel: 'Not applicable to unpainted or Corten steel.',
    },
    touchHint: 'Pinch or double-tap to zoom',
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
    carouselRole: 'carousel',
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
    back: 'Atpakaļ uz:',
    sku: 'Kods',
    from: 'no',
    exVat: 'bez PVN',
    configurations: 'Konfigurācijas',
    configsLead: (n, fam) => `${fam}: ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'konfigurācija' : 'konfigurācijas'}. Katra atveras kā atsevišķa produkta lapa.`,
    current: 'Pašreizējā',
    loggedAs: 'Pieslēdzāties kā',
    login: 'Pieslēgties',
    logout: 'Izrakstīties',
    chooseOne: 'Izvēlieties vienu',
    chooseAny: 'Izvēlieties vairākas',
    none: 'Nav',
    qty: 'Daudzums',
    decrease: 'Samazināt daudzumu',
    increase: 'Palielināt daudzumu',
    add: 'Pievienot piedāvājumam',
    added: 'Pievienots piedāvājumam',
    wishAdd: 'Pievienot vēlmju sarakstam',
    wishRemove: 'Noņemt no vēlmju saraksta',
    summary: 'Jūsu izvēle',
    description: 'Apraksts',
    readMore: 'Lasīt visu aprakstu',
    readLess: 'Rādīt mazāk',
    specs: 'Specifikācija',
    installation: 'Uzstādīšana',
    downloads: 'Lejupielādes',
    downloadsLead: 'Atveriet dokumentu jaunā cilnē vai saglabājiet to.',
    view: 'Skatīt',
    download: 'Lejupielādēt',
    files3d: '3D faili',
    files3dLead: 'Klikšķiniet uz jebkura faila, lai pieslēgtos vai reģistrētos.',
    noFilesHint: 'Šī modeļa rasējumi un CAD faili pieejami pēc pieprasījuma.',
    fullChart: 'Pilna tabula',
    selectedQuote: 'Izvēlēts piedāvājumam',
    clear: 'Notīrīt',
    copySku: 'Kopēt kodu',
    skuCopied: (s) => `Kods nokopēts: ${s}`,
    askQuestion: 'Uzdot jautājumu',
    jumpNav: 'Pāriet uz sadaļu',
    jump: { configs: 'Konfigurācijas', downloads: 'PDF un DWG', colours: 'Krāsas', projects: 'Projekti' },
    trust: {
      made: 'EN 1090 · Ražots Latvijā',
      warranty: '5 gadu garantija',
      warrantySolar: 'Garantija',
      delivery: 'Piegāde visā Eiropā',
      quote: 'Rakstisks piedāvājums 1–2 darba dienās',
    },
    blueprintZoom: 'Tuvināt izmēru rasējumu',
    loginToDownload: 'Pieslēgties, lai lejupielādētu',
    loginToDownloadFile: (n) => `Pieslēgties, lai lejupielādētu ${n}`,
    demoCadToast: (n) => `Demo priekšskatījums: gatavajā vietnē fails ${n} tiktu lejupielādēts tieši.`,
    printSheet: 'Drukāt / saglabāt produkta lapu (PDF)',
    printMeta: 'Tehniskā lapa · metalfabrik.eu · Cenas bez PVN',
    unlocked: 'Pieejami Jūsu kontam.',
    no3d: 'Jūsu kontam vēl nav piekļuves 3D failiem. Rakstiet mums, un mēs to ieslēgsim.',
    snapped: (changes) => `Pielāgots (${changes}) atbilstoši pieejamajai konfigurācijai.`,
    colours: 'Krāsas',
    coloursLead: {
      1: 'Šī produkta materiālam atbilst viena palete.',
      n: 'Katram šī produkta materiālam ir sava palete.',
    },
    palette: { steel: 'Tērauds', pine: 'Priede', tropical: 'Tropu koks', corten: 'Corten tērauds' },
    palGroup: { contemporary: 'Mūsdienīgie', nature: 'Dabas', accents: 'Akcenti' },
    tropicalTags: ['Neapstrādāts dabīgs', 'Eļļots'],
    cortenNote: 'Corten tērauds ārtelpā dabiski veido aizsargājošu patinu. Tonis pakāpeniski padziļinās bez krāsošanas.',
    cortenStages: ['Jauns', 'Veidojas', 'Patina'],
    palDisabledReason: {
      tropical: 'Lai izvēlētos šo apdari, augstāk atzīmējiet tropu koku.',
      pine: 'Lai izvēlētos šo apdari, augstāk atzīmējiet priedes koku.',
      steel: 'Neattiecas uz nekrāsotu vai Corten tēraudu.',
    },
    touchHint: 'Tuviniet ar pirkstiem',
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
    carouselRole: 'karuselis',
    notFoundTitle: 'Produkts nav atrasts',
    notFoundText: 'Šī saite neatbilst nevienam kataloga produktam.',
    allCategories: 'Visas kategorijas',
    docs: {
      dimensions: 'Izmēri',
      product_sheet: 'Produkta lapa',
      installation: 'Uzstādīšanas instrukcija',
      maintenance: 'Apkopes instrukcija',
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
const LAt = (v, l) => (v == null ? '' : typeof v === 'object' ? v[l] || v.en || v.lv || '' : String(v));
const hasPalVal = (v) => v != null && v !== '';
function money(n) {
  return i18n.price(Number(n));
}
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* source texts: close the gaps left by removed links and fix unambiguous typos of the original copy */
const tidy = (s) =>
  String(s || '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/\bInovative\b/g, 'Innovative')
    .replace(/\bsecuringa\b/g, 'securing a')
    .replace(/\b112 10\.SOLAR\b/g, '11210.SOLAR')
    .replace(/\bbenche([’'])s\b/g, 'bench$1s')
    .replace(/\bof\s+of\b/gi, 'of')
    .replace(/\bthe\s+the\b/gi, 'the')
    .replace(/\bFor sea t:/g, 'For seat:')
    .replace(/\besthetic\b/g, 'aesthetic')
    .trim();
const updateSkipLink = () => {
  const skip = document.querySelector('.skip-link');
  if (skip) skip.textContent = skip.getAttribute(`data-${lang}`) || skip.textContent;
};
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
  copy: '<svg class="icon icon--sm" viewBox="0 0 256 256" aria-hidden="true"><path d="M216,32H88a8,8,0,0,0-8,8V80H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H168a8,8,0,0,0,8-8V176h40a8,8,0,0,0,8-8V40A8,8,0,0,0,216,32ZM160,208H48V96H160Zm48-48H176V88a8,8,0,0,0-8-8H96V48H208Z"/></svg>',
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
const BLANK_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function picture(im, { sizes = '100vw', alt = '', cls = '', eager = false, attrs = '', thumb = false, defer = false } = {}) {
  const common = `alt="${esc(alt)}" ${im.w && im.h ? `width="${im.w}" height="${im.h}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false" ${cls ? `class="${cls}"` : ''} ${attrs}`;
  if (!im.base || !im.widths.length) return `<img ${defer ? `src="${BLANK_GIF}" data-src` : 'src'}="${esc(im.src)}" ${common}>`;
  const last = im.formats.includes('webp') ? 'webp' : im.formats[im.formats.length - 1];
  const sources = im.formats
    .filter((f) => f !== last)
    .map((f) => `<source type="image/${f}" ${defer ? 'data-srcset' : 'srcset'}="${esc(srcsetOf(im, f))}" sizes="${sizes}">`)
    .join('');
  return `<picture>${sources}<img ${defer ? `src="${BLANK_GIF}" data-src` : 'src'}="${esc(thumb ? small(im) : im.src)}" ${defer ? 'data-srcset' : 'srcset'}="${esc(srcsetOf(im, last))}" sizes="${sizes}" ${common}></picture>`;
}
function thumbHTML(im) {
  const tm = tight(im);
  const src = small(tm);
  const avif = tm && tm.base && tm.formats?.includes('avif') ? `${tm.base}-480.avif` : '';
  const img = `<img src="${esc(src)}" alt="" width="96" height="96" loading="eager" decoding="async">`;
  return avif ? `<picture><source type="image/avif" srcset="${esc(avif)}">${img}</picture>` : img;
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
  }
  return { products: product ? [product] : [], product, categories: (await cats) || [], families: [], palettes: {}, full: false };
}
async function loadRest() {
  const [light, fams, pals] = await Promise.all([i18n.getJSON('catalog'), i18n.getJSON('families'), i18n.getJSON('palettes')]);
  let products = Array.isArray(light) && light.length ? light.slice() : (await i18n.getProducts()) || [];
  const i = products.findIndex((p) => String(p.id) === String(DB.product.id));
  if (i >= 0) { if (!DB.product.key_spec && products[i].key_spec) DB.product.key_spec = products[i].key_spec; products[i] = DB.product; } else products.push(DB.product);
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
  if (pal) return openLightbox([state.palettes[Number(pal.dataset.palette)]], 0, pal);
  const bp = e.target.closest('[data-blueprint]');
  if (bp && state.blueprint) return openLightbox([state.blueprint], 0, bp);
  const pick = e.target.closest('[data-pal-pick]');
  if (pick) {
    if (pick.disabled || pick.closest('.pp-pal__item.is-disabled, .pp-pal.is-disabled')) return;
    const mat = pick.dataset.palPick;
    const rawVal = pick.dataset.palVal;
    const val = mat === 'tropical' ? Number(rawVal) : rawVal;
    if (!state.palChoice) state.palChoice = {};
    if (state.palChoice[mat] === val) delete state.palChoice[mat];
    else state.palChoice[mat] = val;
    syncPalettesUI();
    updateBuy(false);
    const label = palTitle(mat);
    const resolved = hasPalVal(state.palChoice[mat]) ? resolvePalValue(mat, state.palChoice[mat], lang) : '';
    announceStatus(resolved ? `${label}: ${resolved}` : `${label}: ${t('clear')}`);
    return;
  }
  const clr = e.target.closest('[data-pal-clear]');
  if (clr) {
    const mat = clr.dataset.palClear;
    if (state.palChoice) delete state.palChoice[mat];
    syncPalettesUI();
    updateBuy(false);
  }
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
function trimThumbFor(p, src) {
  if (!src) return '';
  const metas = Array.isArray(p?.image_meta) ? p.image_meta : [];
  const hit =
    metas.find((m) => m && (m.src === src || (m.base && src.startsWith(m.base)))) ||
    (src === (p?.images || [])[0] ? metas[0] : null);
  return hit?.trim?.base ? `${hit.trim.base}-480.webp` : src;
}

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
  updateSkipLink();
  const p = state.product;
  const name = L(p.name);
  state.category = crumbs.originCategory(p, DB.categories);
  if (state.category) crumbs.rememberCategory(state.category.slug);
  document.title = `${name} · Metalfabrik`;
  const trimMeta = (s, n = 155) => {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    if (t.length <= n) return t;
    return t.slice(0, n).replace(/\s+\S*$/, '') + '…';
  };
  const descMeta = trimMeta(firstParagraph(p));
  const md = document.querySelector('meta[name="description"]');
  if (md) md.content = descMeta;
  const ogT = document.querySelector('meta[property="og:title"]'); if (ogT) ogT.content = document.title;
  const ogD = document.querySelector('meta[property="og:description"]'); if (ogD) ogD.content = descMeta;
  if ((p.images || [])[0]) {
    let ogI = document.querySelector('meta[property="og:image"]');
    if (!ogI) { ogI = document.createElement('meta'); ogI.setAttribute('property', 'og:image'); document.head.appendChild(ogI); }
    ogI.content = new URL(p.images[0], location.href).href;
  }
  try {
    const prices = (p.variations || []).map((v) => Number(v.price_eur)).filter((n) => n > 0);
    if (!prices.length && p.price_from_eur > 0) prices.push(Number(p.price_from_eur));
    const low = prices.length ? Math.min(...prices) : null;
    const high = prices.length ? Math.max(...prices) : null;
    const ldObj = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name,
      sku: p.sku,
      mpn: p.sku,
      brand: { '@type': 'Brand', name: 'Metalfabrik' },
      description: descMeta,
      image: (p.images || []).slice(0, 4).map((src) => new URL(src, location.href).href),
      material: (p.materials || []).join(', ') || undefined,
    };
    if (low != null) {
      ldObj.offers = low === high
        ? { '@type': 'Offer', priceCurrency: 'EUR', price: low, priceSpecification: { '@type': 'PriceSpecification', priceCurrency: 'EUR', price: low, valueAddedTaxIncluded: false }, url: location.href.split('&from=')[0].split('?from=')[0] }
        : { '@type': 'AggregateOffer', priceCurrency: 'EUR', lowPrice: low, highPrice: high, offerCount: prices.length, priceSpecification: { '@type': 'PriceSpecification', priceCurrency: 'EUR', valueAddedTaxIncluded: false }, url: location.href.split('&from=')[0].split('?from=')[0] };
    }
    let ldEl = document.getElementById('mf-product-ld');
    if (!ldEl) { ldEl = document.createElement('script'); ldEl.type = 'application/ld+json'; ldEl.id = 'mf-product-ld'; document.head.appendChild(ldEl); }
    ldEl.textContent = JSON.stringify(ldObj);
  } catch {}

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
  if (!bar) { bar = document.createElement('div'); bar.className = 'pp-bar'; bar.setAttribute('data-bar', ''); root.appendChild(bar); }
  bar.hidden = false;
  bar.innerHTML = `
      <div class="pp-bar__in">
        <div class="pp-bar__txt">
          <span class="pp-bar__head"><span class="pp-bar__name">${esc(name)}</span><span class="pp-bar__sku" data-sku-mini>${esc(p.sku || '')}</span></span>
          <span class="pp-bar__price" data-price-mini></span>
        </div>
        <div class="pp-bar__acts">
          <a class="btn btn--ghost btn--sm pp-bar__ask" href="page.html?p=contacts">${esc(t('askQuestion'))}</a>
          <button class="btn btn--accent pp-bar__btn" type="button" data-add>${esc(t('add'))}</button>
        </div>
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
    if (location.hash.length <= 1) {
      await new Promise((r) => {
        if ('requestIdleCallback' in window) requestIdleCallback(r, { timeout: 300 });
        else setTimeout(r, 150);
      });
    }
    if (run !== restRun) return;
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
  syncPalettesUI();
  updateJumps();
  watchKinds(host, onKind);

  root.dataset.complete = '1';
  if (!renderRest.hashDone && location.hash.length > 1) {
    // deep link (#downloads, #description…): go there once the sections exist and the description has its final
    // (collapsed) height, and correct the position once more after late layout (lazy pictures, fonts)
    renderRest.hashDone = true;
    const initHash = location.hash;
    const target = document.getElementById(initHash.slice(1));
    if (target) {
      const go = () => { if (location.hash === initHash) target.scrollIntoView({ block: 'start', behavior: 'instant' }); };
      let moved = false;
      const stop = () => { moved = true; };
      ['wheel', 'touchstart', 'keydown', 'pointerdown', 'hashchange'].forEach((ev) => addEventListener(ev, stop, { once: true, passive: true }));
      go();
      requestAnimationFrame(() => requestAnimationFrame(go));
      renderRest.hashTimers = [300, 900, 1800].map((ms) => setTimeout(() => { if (!moved) go(); }, ms));
    }
  }
  if (!renderRest.hashBound) {
    renderRest.hashBound = true;
    addEventListener('hashchange', () => {
      (renderRest.hashTimers || []).forEach(clearTimeout);
      renderRest.hashTimers = [];
      const id = location.hash.slice(1);
      const t = id && document.getElementById(id);
      if (t) t.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
}

function firstParagraph(p) {
  const blocks = p.description_blocks?.[lang] || p.description_blocks?.en;
  const hit = (blocks || []).find((b) => b.t === 'p');
  return tidy(hit ? hit.x : L(p.description).split(/\n+/)[0] || L(p.name));
}

/* back to category (static element in product.html, under the header next to the breadcrumbs) */
function categoryHrefWithFilters(cat) {
  if (!cat) return urls.categories();
  const base = urls.category(cat);
  if (crumbs.fromParam() !== cat.slug) return base;
  let stored = '';
  try { stored = sessionStorage.getItem(`mf_cat_qs_${cat.slug}`) || ''; } catch { /* ignore */ }
  if (!stored || !stored.startsWith('?')) return base;
  try {
    const [path, existing = ''] = base.split('?');
    const out = new URLSearchParams(existing);
    const saved = new URLSearchParams(stored);
    saved.delete('c');
    saved.delete('from');
    saved.delete('lang');
    const seenKeys = new Set();
    saved.forEach((_, k) => { if (!seenKeys.has(k)) { seenKeys.add(k); out.delete(k); } });
    saved.forEach((v, k) => out.append(k, v));
    const q = out.toString();
    return q ? `${path}?${q}` : path;
  } catch {
    return base;
  }
}
function renderBack() {
  if (!backEl) return;
  const cat = state.category;
  backEl.href = categoryHrefWithFilters(cat);
  backEl.querySelector('[data-back-label]').textContent = cat ? `${t('back')} ${L(cat.name)}` : t('allCategories');
  const slot = backEl.querySelector('[data-back-icon]');
  if (slot && !slot.firstChild) slot.outerHTML = ic('arrow-left', 'icon--sm');
  backEl.hidden = false;
}

/* gallery */
function galleryImages(p) {
  const name = L(p.name);
  const seen = new Set();
  const seenBases = new Set();
  const list = [];
  (p.images || []).forEach((src, i) => {
    const im = imgOf(src, (p.image_meta || [])[i], name);
    if (!im || seen.has(im.src) || (im.base && seenBases.has(im.base))) return;
    seen.add(im.src);
    if (im.base) seenBases.add(im.base);
    // every gallery image gets a real text alternative: the client's own alt, else product name + position
    if (!im.own || list.some((x) => x.alt === im.alt)) im.alt = `${name}: ${t('image').toLowerCase()} ${list.length + 1}`;
    list.push(im);
  });
  let appended = 0;
  (p.project_images || []).forEach((src, i) => {
    if (appended >= 2) return;
    const meta = (p.project_image_meta || [])[i];
    if (meta?.is_project === false) return;
    const im = imgOf(src, meta, name);
    if (!im || im.kind !== 'photo') return;
    if (seen.has(im.src) || (im.base && seenBases.has(im.base))) return;
    seen.add(im.src);
    if (im.base) seenBases.add(im.base);
    im.kind = 'photo';
    if (!im.own || list.some((x) => x.alt === im.alt)) im.alt = `${name}: ${t('projects').toLowerCase()}, ${t('image').toLowerCase()} ${appended + 1}`;
    list.push(im);
    appended++;
  });
  return list;
}
function codeOf(p) {
  const m = String(p.sku || '').match(/(\d{4,6})/);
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
        ? `<div class="pp-thumbs" role="group" aria-label="${esc(t('gallery'))}" data-thumbs>
        ${imgs
          .map(
            (im, i) => `<button class="pp-thumb" type="button" aria-current="${i === 0 ? 'true' : 'false'}" aria-label="${esc(t('image'))} ${i + 1} ${esc(t('of'))} ${imgs.length}" data-thumb="${i}" data-kind="${kindOf(im)}">
            ${thumbHTML(im)}
          </button>`
          )
          .join('')}
      </div>`
        : ''
    }
    <div class="pp-stage" data-stage data-index="0" data-kind="${kindOf(imgs[0])}">
      <div class="pp-code" aria-hidden="true"><span>${esc(codeOf(p))}</span></div>
      <div class="pp-track" data-track tabindex="0" role="group" aria-roledescription="${esc(t('carouselRole'))}" aria-label="${esc(t('gallery'))}">
        ${imgs
          .map(
            (im, i) => `<figure class="pp-slide" data-slide="${i}" data-kind="${kindOf(im)}">
            <button class="pp-slide__btn" type="button" data-open="${i}" aria-label="${esc(t('zoom'))}: ${esc(t('image').toLowerCase())} ${i + 1} ${esc(t('of'))} ${imgs.length}">
              ${picture(tight(im), { sizes: '(min-width: 900px) 56vw, 100vw', alt: im.alt, eager: i === 0, defer: i >= 2, attrs: kattr(im) })}
            </button>
          </figure>`
          )
          .join('')}
      </div>
      <div class="pp-stage__ui">
        <span class="pp-count" data-count aria-hidden="true">${many ? `${pad2(1)} / ${pad2(imgs.length)}` : ''}</span>
        <span class="pp-zoomhint">${ICON.zoom}<span>${esc(t('zoomHint'))}</span></span>
        <button class="pp-round pp-stage__zoom" type="button" data-stage-zoom aria-label="${esc(t('zoom'))}">${ICON.zoom}</button>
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
const isSolarProduct = (p) => (p.categories || []).includes('solar-furniture') || /solar/i.test(`${p.sku || ''} ${p.slug || ''}`);
function updateJumps() {
  const nav = root.querySelector('[data-jumps]');
  const host = root.querySelector('[data-rest]');
  if (!nav || !host) return;
  const items = [];
  if (host.querySelector('#configurations') && state.configs.length >= 2) {
    items.push({ href: '#configurations', label: `${UI[lang].jump.configs} · ${state.configs.length}` });
  }
  const dlSec = host.querySelector('#downloads');
  if (dlSec) {
    const docCount = dlSec.querySelectorAll('.pp-file:not(.pp-file--3d)').length;
    const cadCount = (state.product.downloads?.files_3d || []).filter((x) => x && x.available !== false).length;
    const total = docCount + cadCount;
    if (total > 0) items.push({ href: '#downloads', label: `${UI[lang].jump.downloads} · ${total}` });
  }
  if (host.querySelector('#palettes')) {
    items.push({ href: '#palettes', label: UI[lang].jump.colours });
  }
  if (host.querySelector('#projects') && state.projects.length > 0) {
    items.push({ href: '#projects', label: `${UI[lang].jump.projects} · ${state.projects.length}` });
  }
  if (!items.length) { nav.hidden = true; nav.textContent = ''; return; }
  nav.innerHTML = items.map((it) => `<a class="pp-jump" href="${it.href}">${esc(it.label)}</a>`).join('');
  nav.hidden = false;
}
function buyHTML(p) {
  const attrs = attrsOf(p);
  const cat = state.category;
  const cfg = configLabelInfo(p);
  const warrantyTxt = isSolarProduct(p) ? UI[lang].trust.warrantySolar : UI[lang].trust.warranty;
  return `
  <div class="pp-buy" data-buy>
    <div class="pp-buy__in">
      <p class="pp-kicker">
        ${cat ? `<a href="${esc(categoryHrefWithFilters(cat))}">${esc(L(cat.name))}</a>` : ''}
        ${cfg.text ? `<span class="pp-kicker__cfg"${cfg.fallbackEn ? ' lang="en"' : ''}>${esc(cfg.text)}</span>` : ''}
      </p>
      <h1 class="pp-title${L(p.name).length > 21 ? ' pp-title--long' : ''}" data-long="${L(p.name).length > 21 ? 1 : 0}">${titleHTML(p)}</h1>
      <div class="pp-meta">
        <p class="pp-sku"><span>${esc(t('sku'))}</span> <b data-sku>${esc(p.sku || '')}</b><button class="pp-copy-sku" type="button" data-copy-sku aria-label="${esc(t('copySku'))}" title="${esc(t('copySku'))}">${ICON.copy}</button></p>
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
      <div class="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-pp-status></div>
      <p class="pp-summary" data-summary></p>
      <nav class="pp-jumps" data-jumps aria-label="${esc(t('jumpNav'))}" hidden></nav>
      <div class="pp-trust">
        <a href="page.html?p=about">${esc(UI[lang].trust.made)}</a>
        <a href="page.html?p=warranty">${esc(warrantyTxt)}</a>
        <a href="page.html?p=delivery">${esc(UI[lang].trust.delivery)}</a>
        <a href="page.html?p=payment">${esc(UI[lang].trust.quote)}</a>
      </div>
    </div>
  </div>`;
}
/* The product code stays on one line. Only when it cannot fit the column or the title wraps past 2 lines
   does the title step down (--long, --tight, --xtight) and, as the last resort, break after a dot. */
let titleRO = null;
let titleRaf = 0;
function queueFitTitle() {
  if (titleRaf) return;
  titleRaf = requestAnimationFrame(() => {
    titleRaf = 0;
    fitTitle();
  });
}
function fitTitle() {
  const h = root.querySelector('.pp-title');
  if (!h) return;
  const c = h.querySelector('.pp-title__code');
  const long = h.dataset.long === '1';
  // Single read phase before any DOM write: 0 writes when title already fits cleanly on <= 2 lines
  const cw = h.clientWidth;
  const ch = h.getBoundingClientRect().height;
  const lh = parseFloat(getComputedStyle(h).lineHeight) || 36;
  const overW = c ? c.getBoundingClientRect().width > cw + 0.5 : false;
  const hasStep = h.classList.contains('pp-title--tight') || h.classList.contains('pp-title--xtight') || h.classList.contains('pp-title--break');
  const matchesBaseLong = h.classList.contains('pp-title--long') === long;
  if (!hasStep && matchesBaseLong && !overW && ch <= lh * 2.15) return;

  const code = c ? c.textContent : '';
  h.classList.toggle('pp-title--long', long);
  h.classList.remove('pp-title--break', 'pp-title--tight', 'pp-title--xtight');
  if (c && c.querySelector('wbr')) c.textContent = code; // no break opportunities inside the code by default
  const over = () => !!c && c.getBoundingClientRect().width > h.clientWidth + 0.5;
  const linesOver = () => h.getBoundingClientRect().height > parseFloat(getComputedStyle(h).lineHeight) * 2.15;
  if (!long && (over() || linesOver())) h.classList.add('pp-title--long');
  if (over() || linesOver()) h.classList.add('pp-title--tight');
  if (linesOver()) h.classList.add('pp-title--xtight');
  if (c && over()) {
    h.classList.add('pp-title--break');
    c.innerHTML = codeHTML(code); // <wbr> after each dot
  }
}
function bindTitle() {
  titleRO?.disconnect();
  if (titleRaf) { cancelAnimationFrame(titleRaf); titleRaf = 0; }
  const h = root.querySelector('.pp-title');
  if (!h) return;
  let lastW = -1;
  titleRO = new ResizeObserver((ents) => {
    const w = Math.round(ents[0].contentRect.width);
    if (w === lastW) return;
    lastW = w;
    queueFitTitle();
  });
  titleRO.observe(h);
  document.fonts?.ready.then(queueFitTitle);
}

/* short designation of a configuration; labels that only repeat the product code are not shown */
function configLabelInfo(p) {
  const raw = p.config_label;
  const fallbackEn = !!(lang === 'lv' && raw && typeof raw === 'object' && !String(raw.lv || '').trim() && String(raw.en || '').trim());
  const label = L(raw).trim();
  if (!label) return { text: '', fallbackEn: false };
  // word designations (Solo, Junior, Wave…) always show; only bare codes that repeat the SKU are dropped
  if (!/\p{L}/u.test(label) || String(p.sku || '').toLowerCase() === label.toLowerCase()) return { text: '', fallbackEn: false };
  return { text: label, fallbackEn };
}
function configLabel(p) {
  return configLabelInfo(p).text;
}
const slashWbr = (s) => esc(s).replace(/(\p{L})\/(\p{L})/gu, '$1/<wbr>$2');
function titleHTML(p) {
  const name = L(p.name);
  const sku = String(p.sku || '');
  // keep the product code unbroken so long names wrap between the words and the code
  if (sku && name.includes(sku)) {
    const i = name.indexOf(sku);
    return `${slashWbr(name.slice(0, i))}<span class="pp-title__code">${esc(sku)}</span>${slashWbr(name.slice(i + sku.length))}`;
  }
  return slashWbr(name);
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
                <span class="pp-val__label"${swatch ? ` title="${esc(L(v.label))}"` : ''}>${esc(L(v.label))}</span>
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
/* a product can belong to several families: one row of configurations for each of them */
function configsHTML() {
  if (!DB.full) return '';
  return [{ family: state.family, configs: state.configs }, ...(state.moreFamilies || [])].filter((x) => x.configs && x.configs.length > 1).map(configsRowHTML).join('');
}
function configsRowHTML({ family, configs }, row) {
  const { product } = state;
  const no = row ? `-${row + 1}` : '';
  const famName = family?.name ? L(family.name) : L(product.name);
  const from = state.category?.slug;
  return `
  <section class="pp-sec pp-configs" id="configurations${no}" data-pp-reveal aria-labelledby="pp-configs-h${no}">
    <header class="pp-sec__head">
      <div>
        <h2 class="pp-h2" id="pp-configs-h${no}">${row ? `${esc(famName)}: ${esc(t('configurations').toLowerCase())}` : esc(t('configurations'))} <sup>${configs.length}</sup></h2>
        <p class="pp-lead">${esc(UI[lang].configsLead(configs.length, famName))}</p>
      </div>
      ${navHTML()}
    </header>
    <div class="pp-rail pp-rail--6" data-rail>
      ${configs
        .map((c) => {
          const cur = c.id === product.id;
          const im = mainImg(c);
          const cfg = configLabelInfo(c);
          const label = cfg.text;
          const ks = c.key_spec || byId(c.id)?.key_spec;
          const sibFrom = (from && Array.isArray(c.categories) && c.categories.includes(from)) ? from : '';
          const inner = `
            <span class="pp-card__img" data-kind="${kindOf(im)}">${im ? picture(im, { sizes: CARD_SIZES, attrs: kattr(im), thumb: true, alt: cur ? L(c.name) : '' }) : ''}</span>
            <span class="pp-card__head"><span class="pp-card__code">${codeHTML(c.sku)}</span>${cur ? `<span class="pp-card__now">${esc(t('current'))}</span>` : ''}</span>
            <span class="pp-card__label"${cfg.fallbackEn ? ' lang="en"' : ''}>${esc(label || L(c.name))}</span>
            ${ks ? `<span class="pp-card__spec">${esc(L(ks))}</span>` : ''}
            ${c.price_from_eur != null ? `<span class="pp-card__price">${esc(t('from'))} <b>${money(c.price_from_eur)}</b></span>` : ''}`;
          return cur
            ? `<div class="pp-card pp-card--config is-current" aria-current="page" data-current>${inner}</div>`
            : `<a class="pp-card pp-card--config" href="${esc(urls.product(c, sibFrom))}">${inner}</a>`;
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
  /* lead 19.12: an item ending with ":" keeps the short items after it as chips inside the same card */
  const flush = () => {
    if (!list.length) return;
    const items = [];
    for (let i = 0; i < list.length; i++) {
      const x = list[i];
      const subs = [];
      if (/:\s*$/.test(x)) while (i + 1 < list.length && subs.length < 6 && list[i + 1].length <= 60 && !/[.:]\s*$/.test(list[i + 1])) subs.push(list[++i]);
      items.push(subs.length ? `<li class="pp-li-group"><span>${esc(x.replace(/:\s*$/, ''))}</span><ul>${subs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></li>` : `<li>${esc(x)}</li>`);
    }
    out.push(`<ul>${items.join('')}</ul>`);
    list = [];
  };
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
  const hasLv = !!(p.specs?.lv?.length);
  const rows = lang === 'lv' && hasLv ? p.specs.lv : p.specs?.en || [];
  const dim = p.downloads?.dimensions;
  const dimSrc = dim?.available !== false ? (dim?.local || '') : '';
  const dimType = String(dim?.type || dimSrc.split(/[?#]/)[0].split('.').pop() || '').toLowerCase();
  const hasBlueprint = !!(dimSrc && /^(png|webp|jpe?g)$/i.test(dimType));
  const dimMeta = (p.image_meta || []).find((m) => m && (m.src === dimSrc || m.local === dimSrc || (dim?.file && m.file === dim.file)));
  const bpW = Number(dim?.w || dim?.width || dim?.dims?.w || dim?.dims?.width || dimMeta?.w || dimMeta?.width) || 0;
  const bpH = Number(dim?.h || dim?.height || dim?.dims?.h || dim?.dims?.height || dimMeta?.h || dimMeta?.height) || 0;
  const bpDims = bpW > 0 && bpH > 0 ? ` width="${bpW}" height="${bpH}"` : '';
  state.blueprint = hasBlueprint ? { src: dimSrc, alt: `${L(p.name)}: ${UI[lang].docs.dimensions}`, kind: 'render' } : null;
  if (!rows.length && !hasBlueprint) return '';
  const fb = lang === 'lv' && !hasLv ? ' lang="en"' : '';
  const cap = (s) => { const x = String(s).toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
  const bpHTML = hasBlueprint
    ? `<button class="pp-blueprint" type="button" data-blueprint aria-label="${esc(`${t('blueprintZoom')}: ${L(p.name)}`)}">
        <img src="${esc(dimSrc)}" alt="${esc(`${L(p.name)}: ${UI[lang].docs.dimensions}`)}"${bpDims} loading="lazy" decoding="async">
        <span class="pp-blueprint__zoom" aria-hidden="true">${ICON.zoom}</span>
      </button>`
    : '';
  /* lead 19.12: spec sheet tiles. Numeric rows (dimensions, weight, volume) get big numbers, the unit moves from the label to the number; text stays verbatim. */
  const specNum = (line) => {
    const [main, ...rest] = String(line).replace(/\s+((?:for\s+)?art\.?\s*n[or]\.?\s.*)$/i, ' – $1').split(/\s+[–—-]\s+/);
    const m = main.split(/\s*[x×]\s*/i).map((s) => s.trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:\(\s*([A-Za-zĀ-žā-ž]{1,2})\s*\))?$/));
    return m.length && m.length <= 4 && m.every(Boolean) ? { nums: m.map((x) => x[1]), axes: m.map((x) => x[2] || '').filter(Boolean), note: rest.join(' – ').replace(/^[–—-]\s*/, '') } : null;
  };
  const LINK_REMNANT_RE = /(?:\(\s*)?(?:uzzināt\s+)?(?:more about|vair[āa]i?k\s+par)\s+m[ae]teri[āa]l[\p{L}]*(?:\s*\))?/giu;
  const numT = [], txtT = [];
  rows
    .filter(([k]) => !/pallet|palet/i.test(String(k)))
    .forEach(([k, v]) => {
      const lines = String(v || '')
        .split(/\n+/)
        .map((s) => {
          const base = s.replace(/^[•\-–]\s*/, '');
          const stripped = base.replace(LINK_REMNANT_RE, '');
          return tidy(stripped !== base ? stripped.replace(/[\s,;:.–—-]+$/g, '') : base);
        })
        .filter((s) => s && !/^(more about|vairāk par)/i.test(s));
      const um = String(k).match(/^(.*?),\s*([^,\s]{1,4})\s*$/);
      const parsed = lines.map(specNum);
      if (um && lines.length && lines.length <= 6 && parsed.every(Boolean)) {
        const unit = um[2].toLowerCase();
        const one = lines.length === 1;
        const dims = parsed.some((x) => x.axes.length > 1);
        const AX = (fb ? 'en' : lang) === 'lv'
          ? { P: 'Platums', G: 'Garums', A: 'Augstums', D: 'Diametrs', d: 'Iekš. diametrs', B: 'Biezums', p: 'Sēdes platums' }
          : { W: 'Width', L: 'Length', H: 'Height', D: 'Diameter', d: 'Inner Ø', B: 'Thickness', p: 'Seat width' };
        const nums = parsed.map((x) => {
          const note = x.note ? `<small class="pp-num__note">${esc(x.note)}</small>` : '';
          if (one && x.axes.length > 1 && x.axes.length === x.nums.length) {
            const cols = x.nums.map((n, i) => `<span class="pp-dim"><b>${esc(n)}</b><small>${esc(AX[x.axes[i]] || x.axes[i])}</small></span>`).join('<i aria-hidden="true">×</i>');
            return `<span class="pp-num pp-num--xl pp-num--dims">${cols}<span class="pp-dim__unit">${esc(unit)}</span>${note}</span>`;
          }
          const cap2 = x.axes.length > 1 ? `${x.axes.map(esc).join(' × ')}, ${esc(unit)}` : '';
          return `<span class="pp-num${one ? ' pp-num--xl' : ''}"><b>${x.nums.map(esc).join('<i>×</i>')}${cap2 ? '' : `<small>${esc(unit)}</small>`}</b>${cap2 ? `<small class="pp-num__axes">${cap2}</small>` : ''}${note}</span>`;
        }).join('');
        numT.push(`<div class="pp-spec pp-spec--num${dims ? ' pp-spec--dims' : ''}"><dt>${esc(cap(um[1]))}</dt><dd>${nums}</dd></div>`);
        return;
      }
      /* options under a sub-label read as chips ("Carbon steel or" -> "Carbon steel"); long lines stay plain text */
      const chips = lines.every((s) => /:\s*$/.test(s) || s.length <= 60);
      const opt = (s) => (chips ? `<span class="pp-chip">${esc(s.replace(/\s+(or|vai)$/i, ''))}</span>` : `<span>${esc(s)}</span>`);
      const parts = [];
      let grp = [];
      const flushG = () => { if (grp.length) { parts.push(chips ? `<span class="pp-chips">${grp.join('')}</span>` : grp.join('')); grp = []; } };
      lines.forEach((s) => { if (/:\s*$/.test(s)) { flushG(); parts.push(`<span class="pp-spec__sub">${esc(s.replace(/:\s*$/, ''))}</span>`); } else grp.push(opt(s)); });
      flushG();
      txtT.push({ h: 2.4 + lines.reduce((s, l) => s + (/:\s*$/.test(l) ? 0.8 : chips ? 1.25 : 1) * Math.ceil(l.length / 34), 0), html: `<div class="pp-spec"><dt>${esc(cap(k))}</dt><dd>${parts.join('')}</dd></div>` });
    });
  const dlHTML = (numT.length ? `<dl class="pp-specs pp-specs--nums"${fb}>${numT.join('')}</dl>` : '') + (() => {
    if (!txtT.length) return '';
    if (txtT.length < 2) return `<dl class="pp-specs pp-specs--tiles"${fb}>${txtT[0].html}</dl>`;
    /* two balanced columns: each tile goes to the shorter column, in order */
    const col = [[], []], hh = [0, 0];
    txtT.forEach((x) => { const i = hh[0] <= hh[1] ? 0 : 1; col[i].push(x.html); hh[i] += x.h; });
    return `<div class="pp-specs-cols">${col.filter((c) => c.length).map((c) => `<dl class="pp-specs pp-specs--tiles"${fb}>${c.join('')}</dl>`).join('')}</div>`;
  })();
  return `<h3>${esc(t('specs'))}</h3>${bpHTML}${dlHTML}`;
}
function descriptionHTML(p) {
  const hasLvBlocks = !!(p.description_blocks?.lv?.length);
  const hasLvDesc = !!(p.description && typeof p.description === 'object' && String(p.description.lv || '').trim());
  const blocks = lang === 'lv' && hasLvBlocks ? p.description_blocks.lv : p.description_blocks?.en;
  const fbDesc = lang === 'lv' && (blocks?.length ? !hasLvBlocks : !hasLvDesc);
  let html = `<div${fbDesc ? ' lang="en"' : ''}>${blocks?.length ? blocksHTML(blocks) : textHTML(L(p.description))}</div>`;
  html += specsHTML(p);
  const hasLvInst = !!(p.installation_text && typeof p.installation_text === 'object' && String(p.installation_text.lv || '').trim());
  const inst = L(p.installation_text);
  if (inst) {
    const body = textHTML(inst);
    const fbInst = lang === 'lv' && !hasLvInst ? ' lang="en"' : '';
    const instTitleRe = new RegExp(`<h3>\\s*${t('installation').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*</h3>`, 'i');
    const skipHead = /^<h3>/.test(body) || instTitleRe.test(body);
    html += `<div${fbInst}>${skipHead ? body : `<h3>${esc(t('installation'))}</h3>${body}`}</div>`;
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
  return { url, view, name: L(x.name) || L(x.label) || x.file || '', hasLocalizedLabel: !!(x.label && typeof x.label === 'object' && x.label[lang]), file: x.file || '', type, size };
}
const extOf = (f) => String(f.type || (f.file || f.url || f.name || '').split(/[?#]/)[0].split('.').pop() || '').toUpperCase().slice(0, 4);
const EN_CAD_NOUN_RE = /^(?:Picnic\s+Table|Table\s+set|Modular\s+Bike\s+Rack|Bike\s+Rack|Tree\s+Guard|Root\s+Guard|Trunk\s+Guard|Info\s+Stand|Trash\s+Bin|Litter\s+Bin|Ash\s*Tray|Cycle\s+Shelter|Bus\s+Shelter|Flower\s+Pot|Tree\s+Grate|Solar\s+Bench|Solar\s+Table|able\s+set|Seating|Bench|Bech|Planter|Table|Bollard|Barrier|Shelter|Lounger|Armchair|Stool|Seat)[.\s_]+/i;
function cadMeta(f) {
  const rawName = String(f.name || f.file || '').trim();
  const rawFile = String(f.file || f.url || '').trim();
  const ext = extOf(f);
  const combined = `${rawName} ${rawFile}`;
  const dim = /\b2D\b|[-_.]2D(?=[-_.\s]|dwg|dxf|sat|ifc|$)/i.test(combined)
    ? '2D'
    : /\b3D\b|[-_.]3D(?=[-_.\s]|dwg|dxf|sat|ifc|$)/i.test(combined)
      ? '3D'
      : '';
  const fmt = ext && ext !== 'FILE' ? ext : /dwg/i.test(rawName) ? 'DWG' : /sat/i.test(rawName) ? 'SAT' : /ifc/i.test(rawName) ? 'IFC' : '';
  const badge = [dim, fmt].filter(Boolean).join(' ') || 'CAD';
  // clean display prefix: strip _r suffix, turn hyphens between words/codes into spaces, strip trailing 2D/3D/ext noise
  let base = rawName
    .replace(/[-_.\s]+(?:(?:2D|3D)[-_.\s]*)?r(?:[-_.\s]*\d+)?(?=\.(?:dwg|sat|ifc|step|stp|dxf)|\s*$)/i, '')
    .replace(/(\b(?:2D|3D))(?:\s*[-_.]?\s*(?:dwg|sat|ifc|step|stp|dxf))?\s*$/i, '')
    .replace(/[-_.\s\u2013\u2014]*(?:2D|3D)\s*[-_.]?\s*(?:dwg|sat|ifc|step|stp|dxf)?\s*$/i, '')
    .replace(/\.(?:dwg|sat|ifc|step|stp|dxf)$/i, '')
    .replace(/[\s\u2013\u2014\-]+$/g, '')
    .replace(/([A-Za-z])-(\d)/g, '$1 $2')
    .replace(/-/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!base) base = rawFile.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const downloadFile = f.file || `${base.replace(/[^\w.-]+/g, '_')}_${badge.replace(/\s+/g, '')}.${(fmt || 'cad').toLowerCase()}`;
  base = base
    .replace(/[_\s]*\.[_\s]*/g, '.')
    .replace(/\.-/g, '.')
    .replace(/[_-]+$/g, '')
    .replace(/\.+$/g, '')
    .trim();
  if (lang === 'lv' && !f.hasLocalizedLabel) {
    base = base.replace(EN_CAD_NOUN_RE, '').trim() || base;
  }
  const label = `${base}, ${badge}`;
  return { base, dim, fmt, badge, label, downloadFile, groupKey: base.toLowerCase().replace(/\s+/g, ' ') };
}
function groupCadFiles(files) {
  const map = new Map();
  const groups = [];
  files.forEach((f, idx) => {
    const meta = cadMeta(f);
    const entry = { f, idx, meta };
    if (!map.has(meta.groupKey)) {
      const g = { key: meta.groupKey, base: meta.base, items: [] };
      map.set(meta.groupKey, g);
      groups.push(g);
    }
    map.get(meta.groupKey).items.push(entry);
  });
  groups.forEach((g) => g.items.sort((a, b) => (a.meta.dim === '2D' ? -1 : b.meta.dim === '2D' ? 1 : 0)));
  return groups;
}
function isEnglishOnlyPdf(f, ext) {
  if (lang !== 'lv' || !/^(PDF|DOCX?)$/.test(ext)) return false;
  return !/([_-])lv([_.-]|$)/i.test(String(f.file || f.url || ''));
}
function docDownloadName(sku, slugLabel, ext) {
  const clean = (s, fb) => String(s || fb).replace(/[^\w.-]+/g, '_').replace(/_+/g, '_').replace(/^[_.-]+|[_.-]+$/g, '') || fb;
  const safeExt = String(ext || 'pdf').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'pdf';
  return `${clean(sku, 'product')}_${clean(slugLabel, 'Document')}.${safeExt}`;
}
function downloadsHTML(p) {
  const d = p.downloads || {};
  const docs = [];
  ['dimensions', 'product_sheet', 'installation', 'maintenance', 'lca'].forEach((k) => {
    const f = fileOf(d[k]);
    if (f && f.url) docs.push({ label: UI[lang].docs[k], slugLabel: UI.en.docs[k], f });
  });
  [].concat(d.other || []).forEach((x) => {
    const f = fileOf(x);
    if (f && f.url) docs.push({ label: f.name || UI[lang].docs.other, slugLabel: f.name || UI.en.docs.other, f });
  });
  const files3d = (d.files_3d || []).map(fileOf).filter(Boolean);
  const cadGroups = groupCadFiles(files3d);
  const signed = !!shop.auth.user(), authed = shop.auth.has3d();
  return `
  <aside class="pp-dl" id="downloads" aria-labelledby="pp-dl-h" data-downloads>
    <h2 class="pp-h2" id="pp-dl-h">${esc(t('downloads'))}</h2>
    ${!docs.length && !cadGroups.length ? `<p class="pp-lead">${esc(t('noFilesHint'))} <a class="link" href="page.html?p=contacts">${esc(t('askQuestion'))}</a></p>` : ''}
    ${
      docs.length
        ? `<p class="pp-lead">${esc(t('downloadsLead'))}</p>
    <ul class="pp-files">
      ${docs
        .map(({ label, slugLabel, f }) => {
          const ext = extOf(f) || 'PDF';
          const enPdf = isEnglishOnlyPdf(f, ext);
          const dlFile = docDownloadName(p.sku, slugLabel, ext);
          return `<li class="pp-file">
          <span class="pp-file__ext">${esc(ext)}</span>
          <span class="pp-file__name">${esc(label)}${f.size || enPdf ? `<small>${f.size ? esc(f.size) : ''}${enPdf ? `<span class="pp-file__lang" lang="en">${f.size ? ' · ' : ''}EN</span>` : ''}</small>` : ''}</span>
          <span class="pp-file__acts">
            ${f.view ? `<a class="pp-file__act" href="${esc(f.view)}" target="_blank" rel="noopener" aria-label="${esc(`${t('view')}: ${label}`)}">${ICON.eye}<span>${esc(t('view'))}</span></a>` : ''}
            <a class="pp-file__act" href="${esc(f.url)}" download="${esc(dlFile)}" aria-label="${esc(`${t('download')}: ${label}`)}">${ICON.down}<span>${esc(t('download'))}</span></a>
          </span>
        </li>`;
        })
        .join('')}
    </ul>`
        : ''
    }
    ${
      cadGroups.length
        ? `<div class="pp-3d${authed ? ' is-unlocked' : ''}" data-3d>
      <h3 class="pp-h3">${esc(t('files3d'))}</h3>
      <p class="pp-lead" data-3d-lead aria-live="polite">${esc(authed ? t('unlocked') : signed ? t('no3d') : t('files3dLead'))}</p>
      <p class="pp-3d__user" data-3d-user ${signed ? '' : 'hidden'}><span>${esc(t('loggedAs'))} <b data-3d-name></b></span><button class="pp-3d__out" type="button" data-3d-logout>${esc(t('logout'))}</button></p>
      <ul class="pp-files">
        ${cadGroups
          .map((g) => {
            const single = g.items.length === 1;
            const extBadge = single ? g.items[0].meta.badge : 'CAD';
            return `<li class="pp-file pp-file--3d">
          <span class="pp-file__ext">${esc(extBadge)}</span>
          <span class="pp-file__name">${esc(single ? g.items[0].meta.label : g.base)}</span>
          <span class="pp-file__acts">
            ${g.items
              .map(({ f, idx, meta }) => {
                const isHosted = !!f.url && !f.url.startsWith('#');
                const btnLabel = single ? t('download') : meta.badge;
                return `${isHosted
                  ? `<a class="pp-file__act" href="${esc(f.url)}" download="${esc(meta.downloadFile)}"`
                  : `<button class="pp-file__act" type="button"`} data-3d-file="${idx}" data-3d-name="${esc(meta.label)}" data-3d-filename="${esc(meta.downloadFile)}" data-3d-hosted="${isHosted ? '1' : '0'}" ${authed ? '' : 'hidden'} aria-label="${esc(`${t('download')}: ${meta.label}`)}">${ICON.down}<span>${esc(btnLabel)}</span>${isHosted ? '</a>' : '</button>'}
            <button class="pp-file__act pp-file__act--lock" type="button" data-3d-login data-3d-label="${esc(meta.label)}" ${authed ? 'hidden' : ''} aria-label="${esc(UI[lang].loginToDownloadFile(meta.label))}">${ICON.lock}<span>${esc(btnLabel)}</span></button>`;
              })
              .join('')}
          </span>
        </li>`;
          })
          .join('')}
      </ul>
    </div>`
        : ''
    }
    <button class="btn btn--ghost btn--sm pp-dl__print" type="button" data-print-sheet>${ic('file-text', 'icon--sm')}<span>${esc(t('printSheet'))}</span></button>
    <p class="pp-print-only pp-print-foot">${esc(t('printMeta'))} · ${esc(p.sku || '')}</p>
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

/* palettes: fixed pictures with real hex swatches, material notes and Corten weathering card */
function cleanPalColorName(name, l = lang) {
  return LAt(name, l)
    .replace(/^RAL\s*RAL\s*\d+\s*/i, '')
    .replace(/^RAL\s*\d+\s*/i, '')
    .replace(/Turkuoise/gi, 'Turquoise')
    .trim();
}
function palGroupLabel(raw) {
  if (raw && typeof raw === 'object') return L(raw);
  const s = String(raw || '').trim();
  const key = s.toLowerCase();
  if (UI[lang].palGroup?.[key]) return UI[lang].palGroup[key];
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '';
}
/* the title and the finishes set in the admin (Colour palettes) come first, then the texts of this page */
function palTitle(mat, l = lang) {
  return LAt(DB?.palettes?.[mat]?.title, l) || UI[l]?.palette[mat] || UI.en.palette[mat] || L(DB?.palettes?.[mat]?.name) || mat;
}
function tropTags(l = lang) {
  const f = DB?.palettes?.tropical?.finishes;
  return Array.isArray(f) ? f.map((x) => LAt(x.name, l)) : UI[l]?.tropicalTags || UI.en.tropicalTags;
}
function resolvePalValue(mat, id, l = lang) {
  if (!hasPalVal(id)) return '';
  if (mat === 'steel') {
    const groups = DB?.palettes?.steel?.groups || [];
    for (const g of groups) {
      const hit = (g.colors || []).find((c) => String(c.code || '') === String(id));
      if (hit) {
        const code = String(hit.code || '').replace(/^RAL\s*/i, 'RAL ');
        const cname = cleanPalColorName(hit.name, l);
        return code + (cname ? ` ${cname}` : '');
      }
    }
    return String(id).replace(/^RAL\s*/i, 'RAL ');
  }
  if (mat === 'pine') {
    const stains = Array.isArray(DB?.palettes?.pine?.stains)
      ? DB.palettes.pine.stains
      : Array.isArray(DB?.palettes?.pine?.codes)
        ? DB.palettes.pine.codes
        : [];
    const hit = stains.find((s) => (typeof s === 'object' ? String(s.code ?? s.id ?? '') : String(s)) === String(id));
    if (hit) return typeof hit === 'object' ? LAt(hit.name || hit.label || hit.code, l) : String(hit);
    return String(id);
  }
  if (mat === 'tropical') {
    const tags = tropTags(l);
    const idx = Number(id);
    if (Number.isInteger(idx) && tags[idx] != null) return tags[idx];
    return String(id);
  }
  return String(id);
}
function paletteCompatibility() {
  const disabled = { steel: false, pine: false, tropical: false, corten: false };
  const attrs = attrsOf(state?.product || {});
  let hasWoodChoice = false;
  let woodPine = false;
  let woodTropical = false;
  let hasMetalChoice = false;
  let metalPaintable = false;
  let metalUnpainted = false;

  attrs.forEach((a, i) => {
    const sel = state.selection?.get(i);
    if (!sel || !sel.size) return;
    const key = String(a.key || '').toLowerCase();
    const nameEn = String(typeof a.name === 'object' ? a.name.en || '' : a.name || '').toLowerCase();
    const ctx = `${key} ${nameEn}`;
    const isWoodAttr = /\b(wood|timber)\b/.test(ctx) && !/slats/.test(ctx);
    const isMetalAttr = /\b(material|finish|frame|seat|steel|metal)\b/.test(ctx) && !isWoodAttr && !/slats/.test(ctx);

    [...sel].forEach((j) => {
      const v = a.values[j];
      if (!v) return;
      const vCtx = `${String(v.value || '')} ${String(v.attr || '')} ${String(typeof v.label === 'object' ? v.label.en || '' : v.label || '')}`.toLowerCase();

      if (isWoodAttr || /\b(pine|tropical|iroko|softwood|hardwood)\b/.test(vCtx)) {
        if (/\bpine\b|softwood/.test(vCtx)) { hasWoodChoice = true; woodPine = true; }
        if (/\btropical\b|iroko|hardwood/.test(vCtx)) { hasWoodChoice = true; woodTropical = true; }
      }
      if (isMetalAttr) {
        const hasPaint = /\bpaint|powder|ral\b/.test(vCtx);
        const isStainless = /\bstainless\b|\binox\b/.test(vCtx);
        const isCorten = /\bcorten\b|\bweathering\b/.test(vCtx);
        const isOnlyGalv = (/\bonly[\s-]*galv|\bhot[\s-]*dip\b|\bhdg\b/.test(vCtx) || (/\bgalv/.test(vCtx) && !hasPaint)) && !hasPaint;
        if (hasPaint || isStainless || isCorten || isOnlyGalv) {
          hasMetalChoice = true;
          if (hasPaint) metalPaintable = true;
          else if (isStainless || isCorten || isOnlyGalv) metalUnpainted = true;
        }
      }
    });
  });

  if (hasWoodChoice) {
    if (woodPine && !woodTropical) disabled.tropical = true;
    if (woodTropical && !woodPine) disabled.pine = true;
  }
  if (hasMetalChoice && metalUnpainted && !metalPaintable) {
    disabled.steel = true;
  }
  return disabled;
}
function syncPalettesUI() {
  const choices = state?.palChoice || {};
  const disabled = paletteCompatibility();
  root.querySelectorAll('.pp-pal__item[data-material]').forEach((card) => {
    const mat = card.dataset.material;
    const isOff = Boolean(disabled[mat]);
    card.classList.toggle('is-disabled', isOff);
    card.setAttribute('aria-disabled', String(isOff));
    card.querySelectorAll('[data-pal-pick], [data-pal-clear], [data-palette]').forEach((btn) => {
      btn.disabled = isOff;
    });
    const reasonEl = card.querySelector('[data-pal-reason]');
    if (reasonEl) {
      const msg = isOff ? UI[lang].palDisabledReason?.[mat] || '' : '';
      reasonEl.textContent = msg;
      reasonEl.hidden = !msg;
    }
  });
  root.querySelectorAll('[data-pal-pick]').forEach((btn) => {
    const mat = btn.dataset.palPick;
    const on = !disabled[mat] && hasPalVal(choices[mat]) && String(choices[mat]) === btn.dataset.palVal;
    btn.setAttribute('aria-pressed', String(on));
  });
  root.querySelectorAll('[data-pal-status]').forEach((line) => {
    const mat = line.dataset.palStatus;
    const id = choices[mat];
    const resolved = !disabled[mat] && hasPalVal(id) ? resolvePalValue(mat, id, lang) : '';
    if (!resolved) {
      line.hidden = true;
      line.querySelector('[data-pal-status-val]').textContent = '';
    } else {
      line.querySelector('[data-pal-status-val]').textContent = resolved;
      line.hidden = false;
    }
  });
}
function palettesHTML(p) {
  const matSet = [...new Set([...(Array.isArray(p.palettes) ? p.palettes : []), ...(p.materials || [])])];
  const imgKeys = (Array.isArray(p.palettes) && p.palettes.length ? p.palettes : p.materials || []).filter((m) => DB.palettes?.[m]?.image);
  const showCorten = matSet.includes('corten') && !imgKeys.includes('corten');
  const totalCards = imgKeys.length + (showCorten ? 1 : 0);
  state.palettes = [];
  if (!totalCards) return '';
  const choices = state.palChoice || {};
  const statusLine = (mat) => {
    const curVal = hasPalVal(choices[mat]) ? resolvePalValue(mat, choices[mat], lang) : '';
    return `<p class="pp-pal__picked" data-pal-status="${esc(mat)}" aria-live="polite"${curVal ? '' : ' hidden'}>
    <span>${esc(t('selectedQuote'))}: <b data-pal-status-val>${esc(curVal)}</b></span>
    <button type="button" class="pp-pal__clear" data-pal-clear="${esc(mat)}">${esc(t('clear'))}</button>
  </p>`;
  };
  const cards = imgKeys.map((m) => {
    const pal = DB.palettes[m];
    const title = palTitle(m);
    const im = imgOf(pal.image, pal.image_meta, title);
    const alt = L(pal.image_meta?.alt) || `${title} ${lang === 'lv' ? 'palete' : 'palette'}`;
    const groups = (pal.groups || []).filter((g) => g.colors?.length);
    const stains = Array.isArray(pal.stains) ? pal.stains : Array.isArray(pal.codes) ? pal.codes : [];
    const noteText = pal.note ? L(pal.note) : '';
    const noteFallbackEn = !!(lang === 'lv' && pal.note && typeof pal.note === 'object' && !String(pal.note.lv || '').trim() && String(pal.note.en || '').trim());
    const idx = state.palettes.push({ ...im, alt, kind: 'render' }) - 1;
    const isSteelSwatches = m === 'steel' && groups.length > 0;
    const swatchesHTML = groups.length
      ? `<div class="pp-pal__groups">${groups
          .map(
            (g) => `<div class="pp-pal__group">
            <p class="pp-pal__gname">${esc(palGroupLabel(g.name))}</p>
            <div class="pp-pal__swatches">${g.colors
              .map((c) => {
                const rawCode = String(c.code || '');
                const code = rawCode.replace(/^RAL\s*/i, 'RAL ');
                const cname = cleanPalColorName(c.name, lang);
                const fullVal = code + (cname ? ` ${cname}` : '');
                const hex = c.hex && /^#[0-9a-f]{3,8}$/i.test(c.hex) ? c.hex : '';
                const on = hasPalVal(choices.steel) && String(choices.steel) === rawCode;
                return `<button type="button" class="pp-pal__sw" data-pal-pick="steel" data-pal-val="${esc(rawCode)}" aria-pressed="${on}" title="${esc(fullVal)}">
                  <span class="pp-pal__chip"${hex ? ` style="background:${hex}"` : ''} aria-hidden="true"><span class="pp-pal__tick">${ICON.check}</span></span>
                  <span class="pp-pal__swtxt"><b>${esc(code)}</b>${cname ? `<span>${esc(cname)}</span>` : ''}</span>
                </button>`;
              })
              .join('')}</div>
          </div>`
          )
          .join('')}</div>`
      : '';
    const stainHTML = stains.length
      ? `<div class="pp-pal__tags">${stains.map((s) => {
          const id = typeof s === 'object' ? String(s.code ?? s.id ?? '') : String(s);
          const lbl = typeof s === 'object' ? L(s.name || s.label || s.code) : String(s);
          const on = hasPalVal(choices.pine) && String(choices.pine) === id;
          return `<button type="button" class="pp-pal__tag" data-pal-pick="pine" data-pal-val="${esc(id)}" aria-pressed="${on}">${esc(lbl)}</button>`;
        }).join('')}</div>`
      : '';
    const tropHTML = m === 'tropical'
      ? `<div class="pp-pal__tags">${tropTags(lang).map((tg, idx) => {
          const on = hasPalVal(choices.tropical) && Number(choices.tropical) === idx;
          return `<button type="button" class="pp-pal__tag" data-pal-pick="tropical" data-pal-val="${idx}" aria-pressed="${on}">${esc(tg)}</button>`;
        }).join('')}</div>`
      : '';
    const imgSizes = m === 'steel' && totalCards > 1
      ? '(min-width: 800px) 42vw, 92vw'
      : totalCards <= 2
        ? '(min-width: 800px) 48vw, 92vw'
        : '(min-width: 1200px) 38vw, 92vw';
    const imgBtn = `<button class="pp-pal__img" type="button" data-palette="${idx}" aria-label="${esc(`${t('zoom')}: ${title}`)}">
            ${picture(im, { sizes: imgSizes, alt })}
          </button>`;
    const mediaHTML = isSteelSwatches
      ? `${noteText ? `<p class="pp-pal__note"${noteFallbackEn ? ' lang="en"' : ''}>${esc(noteText)}</p>` : ''}
         ${statusLine('steel')}
         <details class="pp-pal__chart"><summary>${esc(t('fullChart'))}${ic('caret-down', 'icon--sm')}</summary><div class="pp-pal__chart-body">${imgBtn}</div></details>`
      : `${imgBtn}
         ${noteText ? `<p class="pp-pal__note"${noteFallbackEn ? ' lang="en"' : ''}>${esc(noteText)}</p>` : ''}
         ${tropHTML}
         ${stainHTML}
         ${m === 'pine' || m === 'tropical' ? statusLine(m) : ''}`;
    return `<figure class="pp-pal__item${isSteelSwatches ? ' pp-pal__item--vector' : ''}" data-material="${esc(m)}">
      <div class="pp-pal__head">
        <figcaption class="pp-pal__mat">${esc(title)}</figcaption>
        <button class="pp-pal__zoom" type="button" data-palette="${idx}" aria-label="${esc(`${t('zoom')}: ${title}`)}">${ICON.zoom}</button>
      </div>
      <p class="pp-pal__reason" data-pal-reason="${esc(m)}" hidden></p>
      <div class="pp-pal__body">
        <div class="pp-pal__media">
          ${mediaHTML}
        </div>
        ${swatchesHTML}
      </div>
    </figure>`;
  });
  if (showCorten) {
    const stages = UI[lang].cortenStages;
    cards.push(`<figure class="pp-pal__item" data-material="corten">
      <div class="pp-pal__head">
        <figcaption class="pp-pal__mat">${esc(UI[lang].palette.corten)}</figcaption>
      </div>
      <p class="pp-pal__reason" data-pal-reason="corten" hidden></p>
      <div class="pp-pal__body">
        <div class="pp-pal__media">
          <div class="pp-pal__corten" role="img" aria-label="${esc(`${UI[lang].palette.corten}: ${stages.join(' → ')}`)}">
            <span class="pp-pal__patina pp-pal__patina--1">${esc(stages[0])}</span>
            <span class="pp-pal__patina pp-pal__patina--2">${esc(stages[1])}</span>
            <span class="pp-pal__patina pp-pal__patina--3">${esc(stages[2])}</span>
          </div>
        </div>
        <p class="pp-pal__note">${esc(t('cortenNote'))}</p>
      </div>
    </figure>`);
  }
  return `
  <section class="pp-sec pp-pal" id="palettes" data-pp-reveal aria-labelledby="pp-pal-h">
    <header class="pp-sec__head">
      <div>
        <h2 class="pp-h2" id="pp-pal-h">${esc(t('colours'))}</h2>
        <p class="pp-lead">${esc(UI[lang].coloursLead[totalCards === 1 ? 1 : 'n'])}</p>
      </div>
    </header>
    <div class="pp-pal__grid" data-count="${totalCards}">
      ${cards.join('')}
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
  const fam = new Set([state.configs || [], ...(state.moreFamilies || []).map((x) => x.configs)].flat().map((c) => String(c.id)));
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
          return `<a class="pp-card pp-card--product" href="${esc(urls.product(r, state.category?.slug))}">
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
  const hasVars = (state.product.variations || []).length > 0;
  const priceOf = (selMap) => {
    if (hasVars && !matchVariation(selMap)) {
      const nearest = findNearestVariation(i, j, selMap);
      return nearest && nearest.price_eur != null ? { exact: true, price: Number(nearest.price_eur) } : { exact: false, price: 0 };
    }
    return computed(selMap);
  };
  alt.set(i, on);
  const withIt = priceOf(alt);
  if (!withIt.exact) return 0;
  if (!multi) return base.exact ? withIt.price - base.price : 0;
  alt.set(i, off);
  const without = priceOf(alt);
  return without.exact ? withIt.price - without.price : 0;
}
const isBoolLabel = (s) => /^(yes|no|jā|nē)$/i.test(String(s || '').trim());
const FAM_KEY = (famId) => `mf.fam.${famId}`;
function applyVariationAttrs(product, selection, attrs) {
  const changes = [];
  attrsOf(product).forEach((a, i) => {
    const sel = selection.get(i);
    if (a.select === 'multi') {
      a.values.forEach((v, j) => {
        if (!v.attr || attrs[v.attr] === undefined) return;
        const shouldOn = attrs[v.attr] === (v.on ?? 'yes');
        if (sel.has(j) !== shouldOn) {
          if (shouldOn) sel.add(j); else sel.delete(j);
          changes.push(`${L(a.name)}: ${L(v.label)}`);
        }
      });
    } else if (a.key && attrs[a.key] !== undefined) {
      const idx = a.values.findIndex((v) => v.value === attrs[a.key]);
      if (idx >= 0 && !sel.has(idx)) {
        sel.clear(); sel.add(idx);
        changes.push(`${L(a.name)}: ${L(a.values[idx].label)}`);
      }
    }
  });
  return changes;
}
function findNearestVariation(clickedAttrIdx, clickedValIdx, selMap = state.selection) {
  const p = state.product;
  const vars = p.variations || [];
  if (!vars.length) return null;
  const attrs = attrsOf(p);
  const clickedAttr = attrs[clickedAttrIdx];
  const clickedVal = clickedAttr?.values?.[clickedValIdx];
  if (!clickedAttr || !clickedVal) return null;
  const want = selectedAttrs(selMap);
  const mustKey = clickedAttr.select === 'multi' ? clickedVal.attr : clickedAttr.key;
  const mustVal = clickedAttr.select === 'multi'
    ? (selMap.get(clickedAttrIdx).has(clickedValIdx) ? (clickedVal.on ?? 'yes') : (clickedVal.off ?? 'no'))
    : clickedVal.value;
  if (!mustKey) return null;
  const pool = vars.filter((v) => v.attrs && v.attrs[mustKey] === mustVal);
  if (!pool.length) return null;
  let best = pool[0], bestScore = -1;
  for (const v of pool) {
    let score = 0;
    for (const [k, val] of Object.entries(v.attrs || {})) {
      if (k !== mustKey && want[k] !== undefined && want[k] === val) score++;
    }
    if (score > bestScore) { bestScore = score; best = v; }
  }
  return best;
}
function swapSlide0(overrideImg) {
  const slide0 = root.querySelector('[data-slide="0"]');
  const btn0 = slide0?.querySelector('.pp-slide__btn');
  if (!slide0 || !btn0) return;
  const thumb0 = root.querySelector('[data-thumb="0"]');
  const stage = root.querySelector('[data-stage]');
  if (!state.origSlide0) {
    state.origSlide0 = {
      html: btn0.innerHTML,
      kind: slide0.dataset.kind || 'render',
      imgObj: state.images[0],
      thumbHTML: thumb0?.innerHTML || '',
    };
  }
  if (!overrideImg) {
    if (state.slide0Override) {
      btn0.innerHTML = state.origSlide0.html;
      slide0.dataset.kind = state.origSlide0.kind;
      state.images[0] = state.origSlide0.imgObj;
      if (thumb0 && state.origSlide0.thumbHTML) thumb0.innerHTML = state.origSlide0.thumbHTML;
      if (stage && Number(stage.dataset.index || 0) === 0) stage.dataset.kind = state.origSlide0.kind;
      state.slide0Override = null;
      watchKinds(slide0, onKind);
    }
    return;
  }
  if (state.slide0Override === overrideImg) return;
  const im = imgOf(overrideImg, null, L(state.product.name));
  if (!im) return;
  im.alt = `${L(state.product.name)}: ${t('image').toLowerCase()} 1`;
  btn0.innerHTML = picture(tight(im), { sizes: '(min-width: 900px) 56vw, 100vw', alt: im.alt, eager: true, attrs: kattr(im) });
  slide0.dataset.kind = kindOf(im);
  state.images[0] = im;
  if (thumb0) thumb0.innerHTML = thumbHTML(im);
  if (stage && Number(stage.dataset.index || 0) === 0) stage.dataset.kind = kindOf(im);
  state.slide0Override = overrideImg;
  watchKinds(slide0, onKind);
}
function announceStatus(msg) {
  const el = root.querySelector('[data-pp-status]');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = msg; });
}
function saveFamilySelection() {
  const p = state.product;
  if (!p?.family_id) return;
  try { sessionStorage.setItem(FAM_KEY(p.family_id), JSON.stringify(selectedAttrs())); } catch { /* ignore */ }
}
function updateBuy(userAction = true, extraNotice = '') {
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
  const skuMini = root.querySelector('[data-sku-mini]');
  if (skuMini) skuMini.textContent = c.sku;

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

  const palDisabled = paletteCompatibility();
  if (state.palChoice) {
    Object.keys(state.palChoice).forEach((mat) => {
      if (palDisabled[mat]) delete state.palChoice[mat];
    });
  }
  syncPalettesUI();

  const sum = selectionSummary();
  const palEntries = Object.entries(state.palChoice || {}).filter(([, id]) => hasPalVal(id));
  const sEl = root.querySelector('[data-summary]');
  if (sEl) {
    const parts = sum.map((o) => {
      const labels = o.values.map((v) => L(v.label));
      return labels.map((lbl) => (isBoolLabel(lbl) ? `${L(o.attr.name)}: ${lbl}` : lbl)).join(', ');
    });
    palEntries.forEach(([mat, id]) => {
      const resolved = resolvePalValue(mat, id, lang);
      if (resolved) parts.push(`${palTitle(mat)}: ${resolved}`);
    });
    sEl.innerHTML = parts.length
      ? `<span class="pp-summary__k">${esc(t('summary'))}</span><span class="pp-summary__v">${parts.map((txt) => `<span>${esc(txt)}</span>`).join('')}</span>`
      : '';
  }
  const w = root.querySelector('[data-wish]');
  if (w) {
    const on = shop.wishlist.has(p.id);
    w.setAttribute('aria-pressed', String(on));
    w.setAttribute('aria-label', on ? t('wishRemove') : t('wishAdd'));
  }
  // variation image switch: show gallery match or swap slide 0 cleanly (saving/restoring original)
  if ((userAction || state.initialSkuPreset) && state.goTo) {
    state.initialSkuPreset = false;
    const varImg = c.variation?.image || '';
    const origList = state.origImages || state.images;
    const matchIdx = varImg ? origList.findIndex((im) => im.src === varImg) : -1;
    if (matchIdx >= 0) {
      state.hydrateSlide?.(matchIdx);
      const targetImg = root.querySelector(`[data-slide="${matchIdx}"] img`);
      if (targetImg) targetImg.loading = 'eager';
      swapSlide0(null);
      state.goTo(matchIdx, false);
    } else if (varImg) {
      swapSlide0(varImg);
      state.goTo(0, false);
    } else {
      swapSlide0(null);
    }
  }
  if (userAction) {
    saveFamilySelection();
    const parts = [c.sku, c.hasPrice ? money(c.price) : '', extraNotice].filter(Boolean);
    announceStatus(parts.join(' · '));
  }
}
function currentOptionsForQuote() {
  const both = (fn) => ({ en: fn('en'), lv: fn('lv') });
  const options = selectionSummary().map(({ attr, values }) => ({
    name: attr.name,
    value: both((l) => values.map((v) => (typeof v.label === 'object' ? v.label[l] || v.label.en : v.label)).join(', ')),
  }));
  Object.entries(state.palChoice || {}).forEach(([mat, id]) => {
    if (!hasPalVal(id)) return;
    options.push({
      name: { en: palTitle(mat, 'en'), lv: palTitle(mat, 'lv') },
      value: { en: resolvePalValue(mat, id, 'en'), lv: resolvePalValue(mat, id, 'lv') },
    });
  });
  return options;
}
function copyText(txt) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(txt).catch(() => fallbackCopy(txt));
  }
  fallbackCopy(txt);
  return Promise.resolve();
}
function fallbackCopy(txt) {
  const ta = document.createElement('textarea');
  ta.value = txt;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;left:-9999px;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch { /* ignore */ }
  ta.remove();
}
function bindBuy() {
  const p = state.product;
  root.querySelector('[data-copy-sku]')?.addEventListener('click', () => {
    const sku = computed().sku || p.sku || '';
    if (!sku) return;
    copyText(sku).then(() => shop.toast(UI[lang].skuCopied(sku)));
  });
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
      let notice = '';
      if ((p.variations || []).length && !matchVariation()) {
        const nearest = findNearestVariation(i, j);
        if (nearest?.attrs) {
          const snapped = applyVariationAttrs(p, state.selection, nearest.attrs);
          if (snapped.length) {
            notice = UI[lang].snapped(snapped.join(', '));
            shop.toast(notice);
          }
        }
      }
      updateBuy(true, notice);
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
      const options = currentOptionsForQuote();
      const chosenImg = c.variation?.image || (p.images || [])[0] || '';
      const thumbImg = trimThumbFor(p, chosenImg);
      const item = thumbImg
        ? { ...p, from: state.category?.slug || '', images: [thumbImg, ...(p.images || []).filter((x) => x !== chosenImg)], image: thumbImg }
        : { ...p, from: state.category?.slug || '' };
      shop.cart.add(item, { qty: state.qty, options, sku: c.sku, price: c.hasPrice ? c.price : null, exact: Boolean(c.exact), image: thumbImg, open: true });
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
    const c = computed();
    const chosenImg = c.variation?.image || (p.images || [])[0] || '';
    const thumbImg = trimThumbFor(p, chosenImg);
    const wishItem = {
      ...p,
      sku: c.sku,
      exact: Boolean(c.exact),
      price_from_eur: c.hasPrice ? c.price : p.price_from_eur,
      image: thumbImg,
      images: thumbImg ? [thumbImg, ...(p.images || []).filter((x) => x !== chosenImg)] : p.images,
      options: currentOptionsForQuote(),
      from: state.category?.slug || '',
    };
    shop.wishlist.toggle(wishItem);
    updateBuy(false);
    if (!reduceMotion()) w.querySelector('svg').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.23,1,.32,1)' });
  });
}

/* ---------- gallery ---------- */
let thumbRO = null;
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

  state.origImages = state.images.slice();
  state.origSlide0 = null;
  state.slide0Override = null;
  const hydrateSlide = (i) => {
    const s = slides[i];
    if (!s) return;
    s.querySelectorAll('source[data-srcset]').forEach((el) => {
      el.setAttribute('srcset', el.getAttribute('data-srcset'));
      el.removeAttribute('data-srcset');
    });
    s.querySelectorAll('img[data-src], img[data-srcset]').forEach((el) => {
      if (el.hasAttribute('data-srcset')) {
        el.setAttribute('srcset', el.getAttribute('data-srcset'));
        el.removeAttribute('data-srcset');
      }
      if (el.hasAttribute('data-src')) {
        el.setAttribute('src', el.getAttribute('data-src'));
        el.removeAttribute('data-src');
      }
      el.loading = 'eager';
    });
  };
  state.hydrateSlide = hydrateSlide;
  state.hydrateAllSlides = () => slides.forEach((_, idx) => hydrateSlide(idx));
  const syncThumbMask = () => {
    if (!rail) return;
    const vertical = matchMedia('(min-width: 1100px)').matches;
    const cs = getComputedStyle(rail);
    const padEnd = parseFloat(vertical ? cs.paddingBottom : cs.paddingRight) || 0;
    const extraPad = rail.classList.contains('is-static') ? 0 : Math.max(0, padEnd - 2);
    const scrollDim = (vertical ? rail.scrollHeight : rail.scrollWidth) - extraPad;
    const clientDim = vertical ? rail.clientHeight : rail.clientWidth;
    const isStatic = scrollDim <= clientDim + 4;
    rail.classList.toggle('is-static', isStatic);
    const pos = vertical ? rail.scrollTop : rail.scrollLeft;
    const maxScroll = vertical ? rail.scrollHeight : rail.scrollWidth;
    rail.classList.toggle('is-end', isStatic || pos + clientDim >= maxScroll - 4);
  };
  if (rail) {
    let thumbRaf = 0;
    const queueThumbMask = () => {
      if (thumbRaf) return;
      thumbRaf = requestAnimationFrame(() => {
        thumbRaf = 0;
        syncThumbMask();
      });
    };
    rail.addEventListener('scroll', queueThumbMask, { passive: true });
    if ('ResizeObserver' in window) {
      thumbRO?.disconnect();
      thumbRO = new ResizeObserver(queueThumbMask);
      thumbRO.observe(rail);
    }
    requestAnimationFrame(syncThumbMask);
  }
  const setActive = (i) => {
    hydrateSlide(i);
    if (slides.length > 1) hydrateSlide((i + 1) % slides.length);
    if (i === cur) return;
    cur = i;
    stage.dataset.index = String(i);
    thumbs.forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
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
    hydrateSlide(n);
    if (slides.length > 1) hydrateSlide((n + 1) % slides.length);
    track.scrollTo({ left: slides[n].offsetLeft, behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' });
    setActive(n);
  };
  state.goTo = go;
  g.querySelector('[data-stage-zoom]')?.addEventListener('click', (e) => {
    openLightbox(state.images, cur, e.currentTarget);
  });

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
  thumbs.forEach((b) => {
    const idx = Number(b.dataset.thumb);
    b.addEventListener('pointerenter', () => hydrateSlide(idx), { once: true });
    b.addEventListener('focus', () => hydrateSlide(idx), { once: true });
    b.addEventListener('click', () => go(idx));
  });
  const gprev = g.querySelector('[data-gprev]');
  const gnext = g.querySelector('[data-gnext]');
  gprev?.addEventListener('pointerenter', () => hydrateSlide((cur - 1 + slides.length) % slides.length));
  gnext?.addEventListener('pointerenter', () => hydrateSlide((cur + 1) % slides.length));
  gprev?.addEventListener('click', () => go(cur - 1));
  gnext?.addEventListener('click', () => go(cur + 1));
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
  el.setAttribute('tabindex', '-1');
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
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    el.querySelector('[data-lb-hint]').textContent = z ? t('dragHint') : fine ? '' : t('touchHint');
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
    img.decoding = 'sync';
    try { img.fetchPriority = 'high'; } catch {}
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
        ? list.map((im, k) => `<button type="button" data-lb-thumb="${k}" data-kind="${kindOf(im)}" aria-label="${esc(t('image'))} ${k + 1}"><img src="${esc(small(tight(im)))}" alt="" width="64" height="64" loading="eager" decoding="async"></button>`).join('')
        : '';
      th.querySelectorAll('[data-lb-thumb]').forEach((b) =>
        b.addEventListener('click', () => { const k = Number(b.dataset.lbThumb); if (k !== s.i) show(k, k > s.i ? 1 : -1); })
      );
      document.body.classList.add('is-locked');
      el.showModal();
      el.focus({ preventScroll: true });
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

/* ---------- downloads: 3D files behind the login wall + print datasheet ---------- */
let sync3d = null;
function downloadDemoNotice(label, filename) {
  const cleanName = String(filename || 'CAD_file.dwg').replace(/[^\w.-]+/g, '_');
  const noteName = `DEMO-NOTICE_${cleanName}.txt`;
  const text = [
    'METALFABRIK: DEMO PROTOTYPE NOTICE',
    '===================================',
    '',
    `Requested file: ${label}`,
    `Original filename: ${cleanName}`,
    '',
    'This static front-end prototype does not host restricted CAD / 3D binary files',
    '(.dwg, .sat, .ifc). On the production site (custom-coded, with its own admin),',
    'signed-in users with 3D access download the real CAD file from protected storage.',
    '',
    `Date: ${new Date().toISOString().slice(0, 10)}`,
    'Site: metalfabrik.eu',
  ].join('\n');
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = noteName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}
function bindDownloads() {
  root.querySelector('[data-print-sheet]')?.addEventListener('click', () => window.print());
  sync3d = null;
  const box = root.querySelector('[data-3d]');
  if (!box) return;
  let asked = false;
  sync3d = () => {
    const authed = shop.auth.has3d();
    box.classList.toggle('is-unlocked', authed);
    box.querySelectorAll('[data-3d-login], [data-3d-lock]').forEach((b) => { b.hidden = authed; });
    const links = box.querySelectorAll('[data-3d-file]');
    links.forEach((a) => { a.hidden = !authed; });
    const u = shop.auth.user();
    box.querySelector('[data-3d-lead]').textContent = authed ? t('unlocked') : u ? t('no3d') : t('files3dLead');
    box.querySelector('[data-3d-user]').hidden = !u;
    box.querySelector('[data-3d-name]').textContent = u ? u.name || u.email || '' : '';
    if (authed && asked) { asked = false; links[0]?.focus({ preventScroll: true }); }
  };
  box.querySelectorAll('[data-3d-login]').forEach((b) =>
    b.addEventListener('click', () => {
      if (shop.auth.user()) { shop.toast(t('no3d')); return; }
      asked = true;
      shop.auth.open('login');
    })
  );
  box.querySelector('[data-3d-logout]').addEventListener('click', () => shop.auth.logout());
  sync3d();
  box.querySelectorAll('[data-3d-file]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const label = a.getAttribute('data-3d-name') || a.closest('.pp-file')?.querySelector('.pp-file__name')?.textContent?.trim() || 'CAD';
      if (!shop.auth.user()) {
        e.preventDefault();
        asked = true;
        shop.auth.open('login');
        return;
      }
      if (!shop.auth.has3d()) { e.preventDefault(); sync3d(); shop.toast(t('no3d')); return; }
      const pr = state.product;
      shop.auth.log3d({ id: pr.id, sku: pr.sku, product: pr.name, file: a.getAttribute('data-3d-filename') || label });
      if (a.getAttribute('data-3d-hosted') !== '1' || (a.getAttribute('href') || '').startsWith('#')) {
        // static prototype has no copy of restricted CAD binaries: serve an honest demo-notice text file
        e.preventDefault();
        downloadDemoNotice(label, a.getAttribute('data-3d-filename') || label);
        shop.toast(UI[lang].demoCadToast(label));
      }
    })
  );
}
document.addEventListener('mf:auth', () => sync3d?.());
window.addEventListener('storage', (e) => { if (e.key === window.MFDemo?.KEY) sync3d?.(); });   /* the admin switched 3D access in another tab */
window.addEventListener('beforeprint', () => state?.hydrateAllSlides?.());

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
let footerIO = null;
let footerBound = false;
let barState = { buyOut: false, footerInView: false };
let barSync = null;
function bindBar() {
  const bar = root.querySelector('[data-bar]');
  const main = root.querySelector('[data-add-main]');
  barIO?.disconnect();
  footerIO?.disconnect();
  barState = { buyOut: false, footerInView: false };
  if (!bar || !main || !('IntersectionObserver' in window)) return;
  bar.hidden = false;
  bar.inert = true;
  const apply = () => {
    const show = barState.buyOut && !barState.footerInView;
    bar.classList.toggle('is-show', show);
    bar.inert = !show;
    document.documentElement.classList.toggle('pp-has-bar', show);
  };
  barSync = apply;
  barIO = new IntersectionObserver(([en]) => {
    barState.buyOut = !en.isIntersecting && en.boundingClientRect.top < 0;
    apply();
  }, { threshold: 0 });
  barIO.observe(main);

  const watchFooter = () => {
    footerIO?.disconnect();
    const footer = document.querySelector('.site-footer, [data-mf-footer]');
    if (!footer) {
      barState.footerInView = false;
      apply();
      return false;
    }
    const r = footer.getBoundingClientRect();
    barState.footerInView = r.top < window.innerHeight && r.bottom > 0;
    apply();
    footerIO = new IntersectionObserver(([en]) => {
      barState.footerInView = en.isIntersecting;
      apply();
    }, { threshold: 0 });
    footerIO.observe(footer);
    return true;
  };
  watchFooter();
  bindBar.retryFooter = () => {
    watchFooter();
    barSync?.();
  };
  if (!footerBound) {
    footerBound = true;
    document.addEventListener('mf:layout', () => {
      if (root.querySelector('[data-bar]')) bindBar.retryFooter?.();
    });
    document.addEventListener('mf:lang', () => {
      if (root.querySelector('[data-bar]')) setTimeout(() => bindBar.retryFooter?.(), 60);
    });
  }
}

/* ---------- not found ---------- */
function renderNotFound() {
  lang = currentLang();
  updateSkipLink();
  document.title = `${t('notFoundTitle')} · Metalfabrik`;
  const md = document.querySelector('meta[name="description"]');
  if (md) md.content = t('notFoundText');
  const crumbNav = document.querySelector('nav.pp-crumbs');
  if (crumbNav) crumbNav.setAttribute('aria-label', i18n.t('nav.breadcrumb'));
  let rb = document.querySelector('meta[name="robots"]');
  if (!rb) { rb = document.createElement('meta'); rb.name = 'robots'; document.head.appendChild(rb); }
  rb.content = 'noindex, follow';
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
                return `<a class="pp-card pp-card--product" href="${esc(urls.product(r, state?.category?.slug))}"><span class="pp-card__img" data-kind="${kindOf(im)}">${im ? picture(im, { sizes: CARD_SIZES, attrs: kattr(im), thumb: true }) : ''}</span><span class="pp-card__code">${codeHTML(r.sku)}</span><span class="pp-card__label">${esc(L(r.name))}</span></a>`;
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
  state = { product, family: null, configs: [], selection, palChoice: {}, blueprint: null, qty: 1, images: [], origImages: [], origSlide0: null, slide0Override: null, projects: [], palettes: [], category: null, goTo: null };
  // 1) explicit ?sku= pre-selection (case-insensitive match against product.variations)
  const wantSku = String(qs.get('sku') || '').trim().toLowerCase();
  if (wantSku && Array.isArray(product.variations)) {
    const hit = product.variations.find((v) => String(v.sku || '').toLowerCase() === wantSku)
      || product.variations.find((v) => String(v.sku || '').toLowerCase().startsWith(wantSku));
    if (hit?.attrs) {
      applyVariationAttrs(product, selection, hit.attrs);
      state.initialSkuPreset = true;
      return;
    }
  }
  // 1b) explicit ?mat= pre-selection (e.g. ?mat=corten from filtered category card)
  const wantMat = String(qs.get('mat') || '').trim().toLowerCase();
  if (wantMat) {
    let matched = false;
    attrsOf(product).forEach((a, i) => {
      if (a.select === 'multi') return;
      const idx = a.values.findIndex((v) => {
        const val = String(v.value || '').toLowerCase();
        const en = String(typeof v.label === 'object' ? v.label.en || '' : v.label || '').toLowerCase();
        const lv = String(typeof v.label === 'object' ? v.label.lv || '' : v.label || '').toLowerCase();
        return val.includes(wantMat) || en.includes(wantMat) || lv.includes(wantMat);
      });
      if (idx >= 0) {
        selection.get(i).clear();
        selection.get(i).add(idx);
        matched = true;
      }
    });
    if (matched) {
      state.initialSkuPreset = true;
      return;
    }
  }
  // 2) otherwise carry compatible attrs across sibling configurations of the same family
  if (product.family_id) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(FAM_KEY(product.family_id)) || 'null');
      if (saved && typeof saved === 'object') {
        const snapshot = new Map([...selection].map(([k, s]) => [k, new Set(s)]));
        const changed = applyVariationAttrs(product, selection, saved);
        if ((product.variations || []).length && !matchVariation()) {
          state.selection = snapshot;
        } else if (changed.length || matchVariation()) {
          state.initialSkuPreset = true;
        }
      }
    } catch { /* ignore */ }
  }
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
  state.moreFamilies = DB.families
    .filter((f) => f !== family && (f.configs || []).map(String).includes(String(product.id)))
    .map((f) => ({ family: f, configs: (f.configs || []).map(byId).filter(Boolean) }));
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
  state.initialSkuPreset = true;
  render();
  scrollTo(0, y);
});
document.addEventListener('mf:store', (e) => {
  if (state && (!e.detail || e.detail.type === 'wishlist') && root.querySelector('[data-wish]')) updateBuy(false);
});

boot();

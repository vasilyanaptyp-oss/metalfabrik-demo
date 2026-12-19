/* Metalfabrik demo · catalog.js (owner: builder-catalog-search)
 * category.html  : one card per product family (default configuration + configuration count), material / type
 *                  filters, sort, hover image, breadcrumbs, links carry &from=<category> for "Back to category".
 * categories.html: all categories as in the Street furniture dropdown.
 * Data: data/categories.json, data/families.json, data/catalog.json (light) → products.json → products.sample.json.
 */
import { t, tn, tr, lang, onLang, price, siteUrl, getJSON, getProducts } from './i18n.js';
import { urls, rememberCategory, forCategory, forCategories } from './breadcrumbs.js';
import { known, sync as syncStore, ensureCss } from './store.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, cls) => `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="${siteUrl('assets/img/site/icons.svg')}#${name}"/></svg>`;
const MAT_ORDER = ['steel', 'stainless', 'pine', 'tropical', 'corten', 'wood', 'concrete'];
const matLabel = (m) => { const k = 'mat.' + m; const s = t(k); return s === k ? m.charAt(0).toUpperCase() + m.slice(1) : s; };

// ---------------------------------------------------------------------------- data
async function loadProducts() {
  const light = await getJSON('catalog');
  if (Array.isArray(light) && light.length) return light;
  return getProducts();
}
async function loadAll() {
  const [cats, fams, prods] = await Promise.all([getJSON('categories'), getJSON('families'), loadProducts()]);
  const categories = (Array.isArray(cats) ? cats : (cats && cats.categories) || []).filter((c) => c.published !== false && !c.hidden)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const families = Array.isArray(fams) ? fams : (fams && fams.families) || [];
  const products = (prods || []).filter((p) => p && p.published !== false);
  known(products);
  return { categories, families, products };
}

/** Image markup from an image path + optional meta {base, widths}; webp srcset, no layout shift. */
function imgSrc(path, meta, w) {
  if (meta && meta.base) {
    const ws = meta.widths && meta.widths.length ? meta.widths : [480, 960, 1600];
    const pick = ws.find((x) => x >= w) || ws[ws.length - 1];
    return { src: siteUrl(`${meta.base}-${pick}.webp`), srcset: ws.map((x) => `${siteUrl(`${meta.base}-${x}.webp`)} ${x}w`).join(', ') };
  }
  return { src: path ? siteUrl(path) : '', srcset: '' };
}
function img(path, meta, opts) {
  if (!path && !(meta && meta.base)) return '';
  const { src, srcset } = imgSrc(path, meta, opts.w || 480);
  const alt = opts.alt != null ? opts.alt : tr(meta && meta.alt);
  const photo = meta && meta.kind === 'photo' ? ' stage__img--photo' : '';
  const load = opts.eager === 'high' || opts.eager === true ? ' fetchpriority="high"' : opts.eager ? '' : ' loading="lazy"';
  return `<img class="${opts.cls}${photo}" src="${esc(src)}"${srcset ? ` srcset="${esc(srcset)}" sizes="${esc(opts.sizes || '(max-width: 600px) 50vw, 25vw')}"` : ''} alt="${esc(alt)}" width="${opts.width || 800}" height="${opts.height || 600}"${load} decoding="async">`;
}

function familyCode(fam, prod) {
  const m = tr(fam && fam.name).match(/\d{5}/) || String((prod && prod.sku) || '').match(/\d{5}/);
  return m ? m[0] : String((prod && prod.sku) || '').split('.')[0];
}
function familyTitle(fam, prod, code) {
  const full = tr(fam ? fam.name : prod.name);
  const rest = full.replace(code, '').replace(/\s{2,}/g, ' ').replace(/^[\s.\-–]+|[\s.\-–]+$/g, '');
  return rest || full;
}

/** "from" price of a group: only its main products (an 11210 bench family also holds side tables at €125;
 *  main = same first word as the family's default product, e.g. "Bench"). Falls back to all products. */
const firstWord = (p) => String((p && p.name && (p.name.en || p.name)) || '').trim().split(/\s+/)[0].toLowerCase();
function mainMin(prods, def) {
  const w = firstWord(def);
  const main = w ? prods.filter((p) => firstWord(p) === w) : [];
  const pick = (list) => list.map((p) => Number(p.price_from_eur)).filter((x) => x > 0);
  const a = pick(main.length ? main : prods);
  return a.length ? Math.min(...a) : null;
}
/** Category "from" price: categories.json price_from_eur when builder-data provides it, else the lowest family "from". */
function categoryMin(cat, cards) {
  if (cat && Number(cat.price_from_eur) > 0) return Number(cat.price_from_eur);
  const mins = cards.map((c) => mainMin(c.prods, c.def)).filter((x) => x > 0);
  return mins.length ? Math.min(...mins) : null;
}

/** Group the products of one category into family cards. */
function buildCards(cat, data) {
  const inCat = data.products.filter((p) => (p.categories || []).includes(cat.id));
  const famById = new Map(data.families.map((f) => [f.id, f]));
  const groups = new Map();
  inCat.forEach((p) => {
    const fid = p.family_id && famById.has(p.family_id) ? p.family_id : 'p:' + p.id;
    if (!groups.has(fid)) groups.set(fid, []);
    groups.get(fid).push(p);
  });
  const famOrder = (cat.families || []);
  const cards = [];
  let seq = 0;
  groups.forEach((prods, fid) => {
    const fam = famById.get(fid) || null;
    const order = fam ? fam.configs || [] : [];
    prods.sort((a, b) => {
      const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
    const def = (fam && prods.find((p) => p.id === fam.default_product_id)) || prods.find((p) => p.is_default_config) || prods[0];
    const code = familyCode(fam, def);
    const prices = prods.map((p) => Number(p.price_from_eur)).filter((x) => x > 0);
    const mats = new Set();
    prods.forEach((p) => (p.materials || []).forEach((m) => mats.add(m)));
    const others = new Set();
    prods.forEach((p) => (p.categories || []).forEach((c) => { if (c !== cat.id) others.add(c); }));
    const fi = famOrder.indexOf(fid);
    cards.push({
      id: fid, fam, prods, def, code, title: familyTitle(fam, def, code),
      totalConfigs: fam ? (fam.configs || []).length || prods.length : 1,
      min: prices.length ? Math.min(...prices) : null,
      mats, others, rank: fi === -1 ? 500 + seq : fi,
    });
    seq++;
  });
  return cards;
}

// ---------------------------------------------------------------------------- category page
const state = { cat: null, categories: [], data: null, cards: [], mats: new Set(), types: new Set(), sort: 'featured' };

function readUrlState() {
  const p = new URLSearchParams(location.search);
  state.mats = new Set((p.get('m') || '').split(',').filter(Boolean));
  state.types = new Set((p.get('t') || '').split(',').filter(Boolean));
  state.sort = p.get('sort') || 'featured';
}
function writeUrlState() {
  const u = new URL(location.href);
  const set = (k, v) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
  set('m', [...state.mats].join(','));
  set('t', [...state.types].join(','));
  set('sort', state.sort !== 'featured' ? state.sort : '');
  history.replaceState(history.state, '', u);
}

function matches(p) {
  if (state.mats.size && ![...state.mats].every((m) => (p.materials || []).includes(m))) return false;
  if (state.types.size && ![...state.types].some((c) => (p.categories || []).includes(c))) return false;
  return true;
}

function visibleCards() {
  const out = [];
  state.cards.forEach((c) => {
    const hit = c.prods.filter(matches);
    if (!hit.length) return;
    const lead = hit.includes(c.def) ? c.def : hit[0];
    const shown = mainMin(hit, c.def);
    // the family's default configuration is not in this category (e.g. 11210.SOLAR in Solar furniture): show the product itself
    let code = c.code;
    let title = c.title;
    if (lead !== c.def) {
      const m = String(lead.sku || '').match(/\d{4,6}(?:\.[A-Za-z0-9-]+)*/);
      if (m) { code = m[0]; title = familyTitle(null, lead, code); }
    }
    out.push({ ...c, lead, code, title, hits: hit.length, minShown: shown });
  });
  const by = {
    featured: (a, b) => a.rank - b.rank,
    'price-asc': (a, b) => (a.minShown ?? 1e9) - (b.minShown ?? 1e9),
    'price-desc': (a, b) => (b.minShown ?? -1) - (a.minShown ?? -1),
    code: (a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }),
  }[state.sort] || ((a, b) => a.rank - b.rank);
  return out.sort(by);
}

function cardHtml(c, i, feature) {
  const p = c.lead;
  const metaList = p.image_meta || [];
  const href = urls.product(p, state.cat.slug);
  const hasHover = (p.images || []).length > 1;
  const configs = c.totalConfigs > 1 ? tn('cat.configs', 'cat.config1', c.totalConfigs) : (tr(p.config_label) && !/^\d+$/.test(tr(p.config_label)) && tr(p.config_label) !== c.code ? tr(p.config_label) : '');
  const sizes = feature ? '(max-width: 760px) 100vw, 50vw' : '(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 25vw';
  const eager = i < 2 ? 'eager' : false;
  const mats = [...c.mats].sort((a, b) => MAT_ORDER.indexOf(a) - MAT_ORDER.indexOf(b)).filter((m) => m !== 'concrete' && m !== 'stainless').slice(0, 3);
  return `<li class="cat-grid__item${feature ? ' cat-grid__item--feature' : ''}" style="--i:${Math.min(i, 8)}">
    <article class="cat-card">
      <a class="p-card cat-card__link" href="${esc(href)}">
        <div class="stage p-card__media cat-card__media">
          ${img(p.images && p.images[0], metaList[0], { cls: 'stage__img p-card__main', w: feature ? 960 : 480, sizes, eager, alt: tr(p.name) })}
          ${hasHover ? img(p.images[1], metaList[1], { cls: 'stage__img p-card__hover', w: feature ? 960 : 480, sizes, alt: '' }) : ''}
        </div>
        <div class="p-card__body cat-card__body">
          <span class="code p-card__code cat-card__code">${esc(c.code)}</span>
          <span class="p-card__name cat-card__name">${esc(c.title)}</span>
          ${configs ? `<span class="p-card__meta cat-card__meta">${esc(configs)}${mats.length ? ` <span aria-hidden="true">·</span> ${esc(mats.map(matLabel).join(', '))}` : ''}</span>` : (mats.length ? `<span class="p-card__meta cat-card__meta">${esc(mats.map(matLabel).join(', '))}</span>` : '')}
          ${c.minShown ? `<span class="price">${esc(t('price.from'))} <b>${esc(price(c.minShown))}</b> <span class="price__vat">${esc(t('price.exVat'))}</span></span>` : `<span class="price">${esc(t('price.onRequest'))}</span>`}
        </div>
      </a>
      <button type="button" class="icon-btn p-card__action cat-card__wish" data-mf-wish="${esc(p.id)}" aria-pressed="false" aria-label="${esc(t('wish.add'))}">${icon('heart')}</button>
    </article>
  </li>`;
}

function chip(group, value, label, count, on) {
  return `<button type="button" class="chip chip--sm cat-chip" data-filter="${group}" data-value="${esc(value)}" aria-pressed="${on}">${esc(label)} <span class="chip__delta">${count}</span></button>`;
}

function renderToolbar(root) {
  const all = state.cards.flatMap((c) => c.prods);
  const matCount = {};
  all.forEach((p) => (p.materials || []).forEach((m) => { matCount[m] = (matCount[m] || 0) + 1; }));
  // a material every product has filters nothing: leave it out (unless the visitor already selected it)
  const mats = Object.keys(matCount).filter((m) => matCount[m] < all.length || state.mats.has(m))
    .sort((a, b) => (MAT_ORDER.indexOf(a) + 1 || 99) - (MAT_ORDER.indexOf(b) + 1 || 99));
  const typeCount = {};
  all.forEach((p) => (p.categories || []).forEach((c) => { if (c !== state.cat.id) typeCount[c] = (typeCount[c] || 0) + 1; }));
  const catName = (id) => { const c = state.categories.find((x) => x.id === id); return c ? tr(c.name) : id; };
  const types = Object.keys(typeCount);
  const box = root.querySelector('[data-cat-filters]');
  let html = '';
  if (mats.length) {
    html += `<div class="cat-filter" role="group" aria-labelledby="cat-f-mat"><span class="cat-filter__label t-caps" id="cat-f-mat">${esc(t('cat.material'))}</span><div class="cat-filter__chips no-scrollbar">` +
      mats.map((m) => chip('m', m, matLabel(m), matCount[m], state.mats.has(m))).join('') + '</div></div>';
  }
  if (types.length) {
    html += `<div class="cat-filter" role="group" aria-labelledby="cat-f-type"><span class="cat-filter__label t-caps" id="cat-f-type">${esc(t('cat.type'))}</span><div class="cat-filter__chips no-scrollbar">` +
      types.map((c) => chip('t', c, catName(c), typeCount[c], state.types.has(c))).join('') + '</div></div>';
  }
  box.innerHTML = html;
  box.hidden = !html;
  const sel = root.querySelector('[data-cat-sort]');
  sel.innerHTML = [['featured', 'cat.sort.featured'], ['price-asc', 'cat.sort.priceAsc'], ['price-desc', 'cat.sort.priceDesc'], ['code', 'cat.sort.code']]
    .map(([v, k]) => `<option value="${v}"${state.sort === v ? ' selected' : ''}>${esc(t(k))}</option>`).join('');
}

function renderGrid(root, animate) {
  const list = visibleCards();
  const grid = root.querySelector('[data-cat-grid]');
  const filtered = state.mats.size || state.types.size;
  const featureOn = !filtered && state.sort === 'featured' && list.length >= 4;
  grid.innerHTML = list.map((c, i) => cardHtml(c, i, featureOn && i === 0)).join('');
  grid.classList.toggle('is-animating', !!animate);
  const total = state.cards.length;
  const status = root.querySelector('[data-cat-status]');
  status.textContent = filtered ? t('cat.showing', { n: list.length, total }) : tn('cat.families', 'cat.family1', total);
  const empty = root.querySelector('[data-cat-empty]');
  empty.hidden = list.length > 0;
  root.querySelector('[data-cat-clear]').hidden = !filtered;
  syncStore(grid);
}

/** Hero: title, lead and image render as soon as categories.json is in (LCP); the facts fill in later. */
function renderHero(root) {
  const c = state.cat;
  const idx = state.categories.findIndex((x) => x.id === c.id) + 1;
  const n = state.categories.length;
  const heroEl = root.querySelector('[data-cat-hero]');
  heroEl.removeAttribute('aria-busy');
  // already painted by the inline bootstrap in category.html: keep that DOM (same markup), only the facts update later
  if (heroEl.dataset.slug === c.slug && heroEl.dataset.heroLang === lang() && heroEl.querySelector('.cat-hero__title')) return;
  heroEl.dataset.slug = c.slug;
  heroEl.dataset.heroLang = lang();
  heroEl.innerHTML = `
    <div class="cat-hero__text">
      <p class="cat-hero__index"><span class="cat-hero__kicker t-caps">${esc(t('cat.categoryLabel'))}</span><span class="code">${String(idx).padStart(2, '0')}</span><span class="cat-hero__of">${esc(t('cat.of'))} ${String(n).padStart(2, '0')}</span></p>
      <h1 class="cat-hero__title">${esc(tr(c.name))}</h1>
      ${tr(c.description) ? `<p class="t-lead cat-hero__lead">${esc(tr(c.description))}</p>` : ''}
      <dl class="facts cat-hero__facts" data-cat-facts>${factsHtml()}</dl>
    </div>
    <div class="stage cat-hero__media">
      ${img(c.image, c.image_meta, { cls: 'stage__img', w: 960, sizes: '(max-width: 760px) 100vw, 40vw', eager: true, alt: tr(c.image_meta && c.image_meta.alt) || tr(c.name), width: 1200, height: 900 })}
    </div>`;
}
/** Phones clamp the category text to 4 lines: add "Read more" only when the text is really cut (R3-7). */
function leadToggle(root) {
  const lead = root.querySelector('.cat-hero__lead');
  if (!lead) return;
  let btn = root.querySelector('.cat-hero__more');
  requestAnimationFrame(() => setTimeout(() => {
    const cut = lead.scrollHeight > lead.clientHeight + 2 || lead.classList.contains('is-open');
    if (!cut) { if (btn) btn.hidden = true; return; }
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'link cat-hero__more';
      btn.addEventListener('click', () => {
        const open = lead.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? t('cat.readLess') : t('cat.readMore');
      });
      lead.after(btn);
    }
    btn.hidden = false;
    btn.setAttribute('aria-expanded', String(lead.classList.contains('is-open')));
    btn.textContent = lead.classList.contains('is-open') ? t('cat.readLess') : t('cat.readMore');
  }, 0));
}

function factsHtml() {
  const ready = !!state.data;
  const all = ready ? state.cards.flatMap((x) => x.prods) : [];
  const min = ready ? categoryMin(state.cat, state.cards) : null;
  const v = (x) => (ready ? x : '<span class="skeleton">00</span>');
  return `<div class="facts__item"><dt class="facts__label">${esc(t('cat.products'))}</dt><dd class="facts__value">${v(all.length)}</dd></div>
    <div class="facts__item"><dt class="facts__label">${esc(t('cat.familiesLabel'))}</dt><dd class="facts__value">${v(state.cards.length)}</dd></div>
    ${!ready || min ? `<div class="facts__item"><dt class="facts__label">${esc(t('cat.fromLabel'))}</dt><dd class="facts__value">${ready ? esc(price(min)) : v('')}</dd></div>` : ''}`;
}
function renderFacts(root) {
  const dl = root.querySelector('[data-cat-facts]');
  if (dl) dl.innerHTML = factsHtml();
}

function renderSwitch(root) {
  const nav = root.querySelector('[data-cat-switch]');
  nav.innerHTML = `<ul class="cat-switch__list no-scrollbar">` +
    state.categories.map((c) => `<li><a class="chip chip--sm cat-switch__chip" href="${esc(urls.category(c))}"${c.id === state.cat.id ? ' aria-current="true"' : ''}>${esc(tr(c.name))}</a></li>`).join('') +
    `<li><a class="chip chip--sm cat-switch__chip cat-switch__all" href="${esc(urls.categories())}">${esc(t('nav.allCategories'))}</a></li></ul>`;
  const cur = nav.querySelector('[aria-current="true"]');
  const list = nav.querySelector('.cat-switch__list');
  if (list) {
    const atEnd = () => nav.classList.toggle('is-end', list.scrollLeft + list.clientWidth >= list.scrollWidth - 4);
    list.addEventListener('scroll', atEnd, { passive: true });
    requestAnimationFrame(() => setTimeout(atEnd, 60));
  }
  // read layout after the browser's own layout pass (no forced reflow)
  if (cur && list) requestAnimationFrame(() => setTimeout(() => {
    const lr = list.getBoundingClientRect(), cr = cur.getBoundingClientRect();
    if (cr.right > lr.right || cr.left < lr.left) list.scrollLeft += cr.left - lr.left - 16;
  }));
}

function renderNotFound(root) {
  document.title = t('cat.notFound') + ' · Metalfabrik';
  root.querySelector('[data-cat-hero]').innerHTML = `<div class="cat-hero__text"><h1 class="cat-hero__title">${esc(t('cat.notFound'))}</h1>
    <p><a class="btn" href="${esc(urls.categories())}">${esc(t('nav.allCategories'))} ${icon('arrow-right', 'icon--move')}</a></p></div>`;
  root.querySelector('[data-cat-body]').hidden = true;
  forCategory(null);
}

function setMeta(c) {
  document.title = `${tr(c.name)} · ${t('nav.streetFurniture')} · Metalfabrik`;
  const d = document.querySelector('meta[name="description"]');
  if (d && tr(c.description)) d.setAttribute('content', tr(c.description).slice(0, 160));
}

async function initCategory(root) {
  readUrlState();
  const slug = new URLSearchParams(location.search).get('c') || '';
  // 1) categories.json only → hero (title, lead, image = LCP) without waiting for the product list
  const cats = await getJSON('categories');
  state.categories = (Array.isArray(cats) ? cats : (cats && cats.categories) || []).filter((c) => c.published !== false && !c.hidden)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  state.cat = state.categories.find((c) => c.slug === slug || c.id === slug);
  if (!state.cat) {
    if (!state.categories.length) root.querySelector('[data-cat-hero]').innerHTML = `<p class="t-lead">${esc(t('ui.error'))}</p>`;
    else renderNotFound(root);
    return;
  }
  rememberCategory(state.cat.slug);
  setMeta(state.cat);
  forCategory(state.cat);
  renderHero(root);
  leadToggle(root);
  // catalog.css loads without blocking the first paint (critical hero CSS is inline): wait for it before the rest
  await ensureCss();
  renderSwitch(root);
  // 2) families + light product list → facts, filters, grid
  let data;
  try { data = await loadAll(); } catch (e) { root.querySelector('[data-cat-grid]').innerHTML = `<li class="t-lead">${esc(t('ui.error'))}</li>`; return; }
  state.data = data;
  state.cards = buildCards(state.cat, data);
  renderFacts(root);
  renderToolbar(root);
  renderGrid(root, true);
  root.classList.add('is-ready');

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (b) {
      const set = b.dataset.filter === 'm' ? state.mats : state.types;
      const v = b.dataset.value;
      if (set.has(v)) set.delete(v); else set.add(v);
      b.setAttribute('aria-pressed', set.has(v));
      writeUrlState();
      renderGrid(root, true);
      return;
    }
    if (e.target.closest('[data-cat-clear], [data-cat-clear2]')) {
      state.mats.clear(); state.types.clear();
      writeUrlState(); renderToolbar(root); renderGrid(root, true);
      const first = root.querySelector('[data-filter]');
      if (first) first.focus();
    }
  });
  root.querySelector('[data-cat-sort]').addEventListener('change', (e) => {
    state.sort = e.target.value;
    writeUrlState();
    renderGrid(root, true);
  });
  onLang(() => {
    setMeta(state.cat);
    state.cards = buildCards(state.cat, data);
    renderHero(root); leadToggle(root); renderFacts(root); renderSwitch(root); renderToolbar(root); renderGrid(root, false);
  });
}

// ---------------------------------------------------------------------------- all categories page
async function initCategories(root) {
  forCategories();
  const raw = await getJSON('categories');
  const cats = (Array.isArray(raw) ? raw : (raw && raw.categories) || []).filter((c) => c.published !== false && !c.hidden)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  let data = null;
  const statOf = (c) => {
    if (!data) return null;
    const prods = data.products.filter((p) => (p.categories || []).includes(c.id));
    return { n: prods.length, min: categoryMin(c, buildCards(c, data)) };
  };
  const metaHtml = (c) => {
    const st = statOf(c);
    if (!st) return '<span class="skeleton">00 products · from €000</span>';
    return `${esc(tn('cat.items', 'cat.item1', st.n))}${st.min ? ` · ${esc(t('price.from'))} <b>${esc(price(st.min))}</b>` : ''}`;
  };
  const factsHtml = () => {
    const ids = new Set(cats.map((c) => c.id));
    const total = data ? data.products.filter((p) => (p.categories || []).some((id) => ids.has(id))).length : null;
    return `<div class="facts__item"><dt class="facts__label">${esc(t('cat.categoriesLabel'))}</dt><dd class="facts__value">${cats.length}</dd></div>
      <div class="facts__item"><dt class="facts__label">${esc(t('cat.uniqueLabel'))}</dt><dd class="facts__value">${total == null ? '<span class="skeleton">000</span>' : total}</dd></div>`;
  };
  // the biggest category gets the large tile (count from categories.json, so tiles render before the product list)
  const feature = cats.reduce((b, c) => ((c.product_count || 0) > ((b && b.product_count) || -1) ? c : b), null);
  const ordered = [feature, ...cats.filter((c) => c !== feature)].filter(Boolean);
  const render = () => {
    root.querySelector('[data-cats-facts]').innerHTML = factsHtml();
    root.querySelector('[data-cats-grid]').innerHTML = ordered.map((c, i) => {
      const idx = cats.indexOf(c) + 1;
      const big = i === 0;
      return `<li class="cats-grid__item${big ? ' cats-grid__item--feature' : ''}" style="--i:${Math.min(i, 8)}">
        <a class="cat-tile cats-tile" href="${esc(urls.category(c))}">
          <div class="stage cat-tile__media">${img(c.image, c.image_meta, { cls: 'stage__img', w: big ? 960 : 480, sizes: big ? '(max-width: 1100px) 100vw, 50vw' : '(max-width: 1100px) 50vw, 25vw', eager: i === 0 ? 'high' : i < 3 ? 'eager' : false, alt: '', width: 1200, height: 900 })}</div>
          <span class="code cats-tile__idx" aria-hidden="true">${String(idx).padStart(2, '0')}</span>
          <div class="cat-tile__body">
            <div class="cats-tile__text">
              <h2 class="cat-tile__name">${esc(tr(c.name))}</h2>
              <span class="cats-tile__meta" data-cat-meta="${esc(c.id)}">${metaHtml(c)}</span>
            </div>
            <span class="cat-tile__go" aria-hidden="true">${icon('arrow-right')}</span>
          </div>
        </a></li>`;
    }).join('');
    document.title = `${t('cat.allTitle')} · Metalfabrik`;
  };
  const grid = root.querySelector('[data-cats-grid]');
  if (grid.dataset.booted === lang() && grid.children.length) {
    // tiles already painted by the inline bootstrap in categories.html (same markup): keep them, fill the numbers below
    root.querySelector('[data-cats-facts]').innerHTML = factsHtml();
    document.title = `${t('cat.allTitle')} · Metalfabrik`;
  } else render();
  delete grid.dataset.booted;
  root.classList.add('is-ready');
  onLang(render);
  try { data = await loadAll(); } catch (e) { return; }
  root.querySelector('[data-cats-facts]').innerHTML = factsHtml();
  root.querySelectorAll('[data-cat-meta]').forEach((el) => { const c = cats.find((x) => x.id === el.dataset.catMeta); if (c) el.innerHTML = metaHtml(c); });
}

// ---------------------------------------------------------------------------- boot
function boot() {
  const cat = document.querySelector('[data-mf-category]');
  if (cat) initCategory(cat);
  const all = document.querySelector('[data-mf-categories]');
  if (all) initCategories(all);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

window.MF = window.MF || {};
window.MF.catalog = { buildCards, loadAll };

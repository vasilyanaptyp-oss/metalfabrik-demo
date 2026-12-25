/* Metalfabrik demo · catalog.js (owner: builder-catalog-search)
 * category.html  : one card per product family (default configuration + configuration count), material / type
 *                  filters, sort, hover image, breadcrumbs, links carry &from=<category> for "Back to category".
 * categories.html: all categories as in the Street furniture dropdown.
 * Data: data/categories.json, data/families.json, data/catalog.json (light) → products.json → products.sample.json.
 */
import { t, tn, tr, lang, onLang, price, siteUrl, getJSON, getProducts, socialMeta } from './i18n.js';
import { urls, rememberCategory, forCategory, forCategories } from './breadcrumbs.js';
import { known, sync as syncStore, ensureCss } from './store.js';

const NAT_RE = /(\d+|\D+)/g;
function natCmp(a, b) {
  const sa = String(a == null ? '' : a);
  const sb = String(b == null ? '' : b);
  if (sa === sb) return 0;
  const pa = sa.match(NAT_RE) || [];
  const pb = sb.match(NAT_RE) || [];
  const len = Math.min(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const xa = pa[i], xb = pb[i];
    if (xa === xb) continue;
    const da = xa.charCodeAt(0) >= 48 && xa.charCodeAt(0) <= 57;
    const db = xb.charCodeAt(0) >= 48 && xb.charCodeAt(0) <= 57;
    if (da && db) {
      const za = xa.replace(/^0+(?=\d)/, ''), zb = xb.replace(/^0+(?=\d)/, '');
      if (za.length !== zb.length) return za.length - zb.length;
      if (za !== zb) return za < zb ? -1 : 1;
      return xa.length - xb.length;
    }
    const la = xa.toLowerCase(), lb = xb.toLowerCase();
    if (la !== lb) return la < lb ? -1 : 1;
    if (xa !== xb) return xa < xb ? -1 : 1;
  }
  return pa.length - pb.length;
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, cls) => `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="${siteUrl('assets/img/site/icons.svg')}#${name}"/></svg>`;
const MAT_ORDER = ['steel', 'stainless', 'aluminium', 'pine', 'tropical', 'corten', 'wood', 'concrete'];
const matLabel = (m) => { const k = 'mat.' + m; const s = t(k); return s === k ? m.charAt(0).toUpperCase() + m.slice(1) : s; };
const canHover = () => typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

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
  const sku = String((prod && prod.sku) || '').trim();
  const famName = tr(fam && fam.name);
  if (sku && (!fam || (fam.configs || []).length <= 1 || famName.includes(sku))) {
    const mSku = sku.match(/\d{4,6}(?:\.[A-Za-z0-9-]+)*/);
    if (mSku) return mSku[0];
  }
  const m = famName.match(/\d{4,6}(?:\.[A-Za-z0-9-]+)*/) || sku.match(/\d{4,6}(?:\.[A-Za-z0-9-]+)*/);
  return m ? m[0] : sku.split('.')[0];
}
function familyTitle(fam, prod, code) {
  const full = tr(fam ? fam.name : prod.name);
  let rest = full;
  if (code) {
    const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rest = rest.replace(new RegExp('\\b' + escaped + '(?:\\.[A-Za-z0-9-]+)*\\b', 'gi'), '');
  }
  // strip any stray full code token (prevents "Table .SOLAR" or duplicate ".WORKSTATION")
  rest = rest.replace(/\b\d{4,6}(?:\.[A-Za-z0-9-]+)+\b/g, (tok) => (code && code.toUpperCase().includes(tok.toUpperCase()) ? '' : tok));
  rest = rest.replace(/\s{2,}/g, ' ').replace(/^[\s.\-–·]+|[\s.\-–·]+$/g, '');
  if (!rest) rest = full.replace(/\b\d{4,6}\.?/g, '').replace(/\s{2,}/g, ' ').replace(/^[\s.\-–·]+|[\s.\-–·]+$/g, '');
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
  // a product of several families is also counted in the cards of its other families of this category
  data.families.forEach((f) => {
    const g = groups.get(f.id);
    if (g) inCat.forEach((p) => { if (p.family_id !== f.id && (f.configs || []).includes(p.id) && !g.includes(p)) g.push(p); });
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
    const totalConfigs = fam ? (fam.configs || []).length || prods.length : 1;
    // On solar-furniture, expand partial families so each solar product shows its own name, "Solar" label and exact price
    if (cat.id === 'solar-furniture' && fam && prods.length < totalConfigs) {
      const fi = famOrder.indexOf(fid);
      prods.forEach((p, idx) => {
        const pCode = familyCode(null, p);
        const cfg = tr(p.config_label);
        const baseTitle = familyTitle(null, p, pCode);
        const title = cfg && !/^\d+$/.test(cfg) && !baseTitle.toLowerCase().includes(cfg.toLowerCase())
          ? `${baseTitle} · ${cfg}`
          : baseTitle;
        const pPrice = Number(p.price_from_eur) || null;
        cards.push({
          id: 'p:' + p.id, fam: null, prods: [p], def: p, code: pCode, title,
          totalConfigs: 1, isSubset: true,
          min: pPrice,
          mats: new Set(p.materials || []),
          others: new Set((p.categories || []).filter((c) => c !== cat.id)),
          rank: (fi === -1 ? 500 + seq : fi) + idx * 0.01,
        });
        seq++;
      });
      return;
    }
    const def = (fam && prods.find((p) => p.id === fam.default_product_id)) || prods.find((p) => p.is_default_config) || prods[0];
    const code = familyCode(fam, def);
    const prices = prods.map((p) => Number(p.price_from_eur)).filter((x) => x > 0);
    const mats = new Set();
    prods.forEach((p) => (p.materials || []).forEach((m) => mats.add(m)));
    const others = new Set();
    prods.forEach((p) => (p.categories || []).forEach((c) => { if (c !== cat.id) others.add(c); }));
    let fi = famOrder.indexOf(fid);
    // Prefer standard litter bin 12206 over 12213.PET as lead visual for trash-bins (R01#7)
    if (cat.id === 'trash-bins' && fid === 'trash-bin-12206') fi = -1;
    cards.push({
      id: fid, fam, prods, def, code, title: familyTitle(fam, def, code),
      totalConfigs, isSubset: prods.length < totalConfigs,
      min: prices.length ? Math.min(...prices) : null,
      mats, others, rank: fi === -1 && cat.id !== 'trash-bins' ? 500 + seq : (fi === -1 ? -1 : fi),
    });
    seq++;
  });
  return cards;
}

// ---------------------------------------------------------------------------- category page
const state = { cat: null, categories: [], data: null, cards: [], mats: new Set(), types: new Set(), styles: new Set(), sort: 'featured' };
const cortenImgCache = new Map();
const cortenPriceCache = new Map();

function readUrlState() {
  const p = new URLSearchParams(location.search);
  state.mats = new Set((p.get('m') || '').split(',').filter(Boolean));
  state.types = new Set((p.get('t') || '').split(',').filter(Boolean));
  state.styles = new Set();
  state.sort = p.get('sort') || 'featured';
}
function writeUrlState() {
  const u = new URL(location.href);
  const set = (k, v) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
  set('m', [...state.mats].join(','));
  set('t', [...state.types].join(','));
  set('st', '');
  set('sort', state.sort !== 'featured' ? state.sort : '');
  history.replaceState(history.state, '', u);
  if (state.cat && state.cat.slug) {
    try { sessionStorage.setItem('mf_cat_qs_' + state.cat.slug, u.search); } catch (e) {}
  }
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
    code: (a, b) => natCmp(a.code, b.code),
  }[state.sort] || ((a, b) => a.rank - b.rank);
  return out.sort(by);
}

function findCortenImage(card) {
  const p = card.lead;
  const pools = [p, ...(card.prods || []).filter((x) => x !== p)];
  for (const cand of pools) {
    const imgs = cand.images || [];
    const metas = cand.image_meta || [];
    const idx = imgs.findIndex((src) => /corten/i.test(String(src || '')));
    if (idx !== -1) return { src: imgs[idx], meta: metas[idx] || null };
    const mIdx = metas.findIndex((m) => m && /corten/i.test(String(m.base || '')));
    if (mIdx !== -1) return { src: imgs[mIdx] || '', meta: metas[mIdx] };
  }
  const cached = cortenImgCache.get(card.id);
  if (cached && cached !== 'none') return { src: cached, meta: null };
  return null;
}

async function resolveCortenCardImages(grid, list) {
  if (!state.mats.has('corten')) return;
  for (const c of list) {
    const hasImg = !!findCortenImage(c);
    const needImg = !hasImg && !cortenImgCache.has(c.id);
    const needPrice = !cortenPriceCache.has(c.id);
    if (!needImg && !needPrice) continue;
    const pools = [c.lead, ...(c.prods || []).filter((x) => x !== c.lead)];
    let foundImg = '';
    let minCorten = 0;
    for (const cand of pools) {
      if (!cand || !cand.slug) continue;
      const full = await getJSON('data/p/' + cand.slug);
      if (!full) continue;
      if (needImg && !foundImg) {
        const vHit = (full.variations || []).find((v) => /corten/i.test(String(v.sku || '')) && /corten/i.test(String(v.image || '')));
        if (vHit && vHit.image) foundImg = vHit.image;
        else {
          const iHit = (full.images || []).find((src) => /corten/i.test(String(src || '')));
          if (iHit) foundImg = iHit;
        }
      }
      for (const v of (full.variations || [])) {
        if (/corten/i.test(String(v.sku || '')) && Number(v.price_eur) > 0) {
          const vp = Number(v.price_eur);
          if (!minCorten || vp < minCorten) minCorten = vp;
        }
      }
    }
    if (foundImg || !cortenImgCache.has(c.id)) cortenImgCache.set(c.id, foundImg || 'none');
    cortenPriceCache.set(c.id, minCorten || 0);
    if (state.mats.has('corten')) {
      const li = grid.querySelector(`[data-card-id="${CSS.escape(c.id)}"]`);
      if (!li) continue;
      if (foundImg) {
        const mainImg = li.querySelector('.p-card__main');
        if (mainImg) {
          mainImg.removeAttribute('srcset');
          mainImg.src = siteUrl(foundImg);
          const hov = li.querySelector('.p-card__hover');
          if (hov) hov.remove();
        }
      }
      if (minCorten > 0) {
        const b = li.querySelector('.price b');
        if (b) b.textContent = price(minCorten);
        else {
          const pr = li.querySelector('.price');
          if (pr) pr.innerHTML = `${esc(t('price.from'))} <b>${esc(price(minCorten))}</b> <span class="price__vat">${esc(t('price.exVat'))}</span>`;
        }
      }
    }
  }
}

function cardHtml(c, i, feature) {
  const p = c.lead;
  const metaList = p.image_meta || [];
  let href = urls.product(p, state.cat.slug);
  let mainSrc = p.images && p.images[0];
  let mainMeta = metaList[0];
  let hoverSrc = p.images && p.images[1];
  let hoverMeta = metaList[1];
  if (state.mats.has('corten')) {
    href += (href.includes('?') ? '&' : '?') + 'mat=corten';
    const cortenHit = findCortenImage(c);
    if (cortenHit) {
      mainSrc = cortenHit.src;
      mainMeta = cortenHit.meta;
      hoverSrc = null;
      hoverMeta = null;
    }
  }
  const hasHover = canHover() && !!hoverSrc;
  let configs = '';
  if (c.isSubset && c.prods.length > 1 && c.hits < c.totalConfigs) {
    configs = tn('cat.inCategoryCount', 'cat.inCategoryCount1', c.hits);
  } else if (c.totalConfigs > 1 && !c.isSubset) {
    configs = tn('cat.configs', 'cat.config1', c.totalConfigs);
  } else if (!c.isSubset) {
    const lbl = tr(p.config_label);
    if (lbl && !/^\d+$/.test(lbl) && lbl !== c.code) configs = lbl;
  }
  const spec = p.key_spec ? tr(p.key_spec) : '';
  const shownPrice = (state.mats.has('corten') && cortenPriceCache.get(c.id)) || c.minShown;
  const sizes = feature ? '(max-width: 760px) 100vw, 50vw' : '(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 25vw';
  const eager = i < 2 ? 'eager' : false;
  const mats = [...c.mats].sort((a, b) => (MAT_ORDER.indexOf(a) + 1 || 99) - (MAT_ORDER.indexOf(b) + 1 || 99)).filter((m) => m !== 'concrete').slice(0, 5);
  const matsText = mats.map(matLabel).join(', ');
  const dotsHtml = mats.length
    ? `<span class="cat-dots" role="img" aria-label="${esc(t('cat.material') + ': ' + matsText)}" title="${esc(matsText)}">${mats.map((m) => `<span class="cat-dot cat-dot--${esc(m)}" aria-hidden="true"></span>`).join('')}</span>`
    : '';
  return `<li class="cat-grid__item${feature ? ' cat-grid__item--feature' : ''}" data-card-id="${esc(c.id)}" style="--i:${Math.min(i, 8)}">
    <article class="cat-card">
      <a class="p-card cat-card__link" href="${esc(href)}">
        <div class="stage p-card__media cat-card__media">
          ${img(mainSrc, mainMeta, { cls: 'stage__img p-card__main', w: feature ? 960 : 480, sizes, eager, alt: tr(p.name) })}
          ${hasHover ? img(hoverSrc, hoverMeta, { cls: 'stage__img p-card__hover', w: feature ? 960 : 480, sizes, alt: '' }) : ''}
        </div>
        <div class="p-card__body cat-card__body">
          <span class="code p-card__code cat-card__code">${esc(c.code).replace(/\./g, '.<wbr>')}</span>
          <span class="p-card__name cat-card__name">${esc(c.title)}</span>
          ${configs ? `<span class="p-card__meta cat-card__meta">${esc(configs)}</span>` : ''}
          ${dotsHtml}
          ${spec ? `<span class="p-card__meta cat-card__spec">${esc(spec)}</span>` : ''}
          ${shownPrice ? `<span class="price">${esc(t('price.from'))} <b>${esc(price(shownPrice))}</b> <span class="price__vat">${esc(t('price.exVat'))}</span></span>` : `<span class="price">${esc(t('price.onRequest'))}</span>`}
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
  const totalCards = state.cards.length;
  const matCount = {};
  state.cards.forEach((card) => {
    card.mats.forEach((m) => { matCount[m] = (matCount[m] || 0) + 1; });
  });
  // Keep the material filter row visible whenever at least one material differs across cards (R7-A02 / r6-03#2)
  const anyMatDiff = Object.keys(matCount).some((m) => matCount[m] < totalCards);
  const mats = Object.keys(matCount).filter((m) => anyMatDiff || state.mats.has(m))
    .sort((a, b) => (MAT_ORDER.indexOf(a) + 1 || 99) - (MAT_ORDER.indexOf(b) + 1 || 99));
  const typeCount = {};
  state.cards.forEach((card) => {
    card.others.forEach((c) => { typeCount[c] = (typeCount[c] || 0) + 1; });
  });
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
  box.querySelectorAll('.cat-filter__chips .cat-chip[aria-pressed="true"]').forEach((el) => {
    const p = el.parentElement;
    if (p) p.scrollLeft = Math.max(0, el.offsetLeft - 8);
  });
  const sel = root.querySelector('[data-cat-sort]');
  sel.innerHTML = [['featured', 'cat.sort.featured'], ['price-asc', 'cat.sort.priceAsc'], ['price-desc', 'cat.sort.priceDesc'], ['code', 'cat.sort.code']]
    .map(([v, k]) => `<option value="${v}"${state.sort === v ? ' selected' : ''}>${esc(t(k))}</option>`).join('');
}

function renderGrid(root, animate) {
  const list = visibleCards();
  const grid = root.querySelector('[data-cat-grid]');
  const filtered = state.mats.size || state.types.size;
  // Disable 2x2 feature card when (count - 1) % 4 === 1 (e.g. benches: 10 families) to prevent a lone orphan card (R09#7)
  const featureOn = !filtered && state.sort === 'featured' && list.length >= 4 && ((list.length - 1) % 4 !== 1);
  grid.innerHTML = list.map((c, i) => cardHtml(c, i, featureOn && i === 0)).join('');
  grid.classList.toggle('is-animating', !!animate);
  const total = state.cards.length;
  const allSingle = total > 0 && state.cards.every((c) => c.totalConfigs === 1);
  const status = root.querySelector('[data-cat-status]');
  status.textContent = filtered ? t('cat.showing', { n: list.length, total }) : (allSingle ? tn('cat.items', 'cat.item1', total) : tn('cat.families', 'cat.family1', total));
  const empty = root.querySelector('[data-cat-empty]');
  empty.hidden = list.length > 0;
  root.querySelector('[data-cat-clear]').hidden = !filtered;
  const endEl = root.querySelector('.cat-toolbar__end');
  if (endEl) endEl.classList.toggle('is-filtered', !!filtered);
  syncStore(grid);
  if (state.mats.has('corten')) resolveCortenCardImages(grid, list);
}

/** Hero: title, lead and image render as soon as categories.json is in (LCP); the facts fill in later. */
function renderHero(root) {
  const c = state.cat;
  const heroEl = root.querySelector('[data-cat-hero]');
  heroEl.removeAttribute('aria-busy');
  // already painted by the inline bootstrap in category.html: keep that DOM (same markup), only the facts update later
  if (heroEl.dataset.slug === c.slug && heroEl.dataset.heroLang === lang() && heroEl.querySelector('.cat-hero__title')) return;
  heroEl.dataset.slug = c.slug;
  heroEl.dataset.heroLang = lang();
  const lead = lang() === 'lv' ? ((c.description && c.description.lv) || '') : tr(c.description);
  const showMore = lead && matchMedia('(max-width:760px)').matches && lead.length > 90;
  heroEl.innerHTML = `
    <div class="cat-hero__text">
      <h1 class="cat-hero__title">${esc(tr(c.name))}</h1>
      ${lead ? `<p class="t-lead cat-hero__lead">${esc(lead)}</p><button type="button" class="link cat-hero__more" aria-expanded="false"${showMore ? '' : ' hidden'}>${esc(t('cat.readMore'))}</button>` : ''}
      <dl class="facts cat-hero__facts" data-cat-facts>${factsHtml()}</dl>
    </div>
    <div class="stage cat-hero__media">
      ${img(c.image, c.image_meta, { cls: 'stage__img', w: 960, sizes: '(max-width: 760px) 96px, 32vw', eager: true, alt: tr(c.image_meta && c.image_meta.alt) || tr(c.name), width: 1200, height: 900 })}
    </div>`;
}
/** Phones clamp the category text to 4 lines: add "Read more" only when the text is really cut (R3-7). */
function leadToggle(root) {
  const lead = root.querySelector('.cat-hero__lead');
  if (!lead) return;
  let btn = root.querySelector('.cat-hero__more');
  requestAnimationFrame(() => setTimeout(() => {
    const isOpen = lead.classList.contains('is-open');
    if (!isOpen) {
      const lh = parseFloat(getComputedStyle(lead).lineHeight) || 24;
      const cut = lead.scrollHeight > lead.clientHeight + lh * 1.6;
      if (!cut) {
        lead.classList.add('is-open');
        if (btn) btn.hidden = true;
        return;
      }
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'link cat-hero__more';
      lead.after(btn);
    }
    if (!btn.__mfBound) {
      btn.__mfBound = true;
      btn.addEventListener('click', () => {
        const open = lead.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? t('cat.readLess') : t('cat.readMore');
      });
    }
    btn.hidden = false;
    btn.setAttribute('aria-expanded', String(lead.classList.contains('is-open')));
    btn.textContent = lead.classList.contains('is-open') ? t('cat.readLess') : t('cat.readMore');
  }, 0));
}

function factsHtml() {
  const ready = !!state.data;
  const all = ready ? state.cards.flatMap((x) => x.prods) : [];
  const allSingle = ready && state.cards.length > 0 && state.cards.every((c) => c.totalConfigs === 1);
  const min = ready ? categoryMin(state.cat, state.cards) : null;
  const v = (x) => (ready ? x : '<span class="skeleton">00</span>');
  return `<div class="facts__item"><dt class="facts__label">${esc(t('cat.products'))}</dt><dd class="facts__value">${v(all.length)}</dd></div>
    ${allSingle ? '' : `<div class="facts__item"><dt class="facts__label">${esc(t('cat.familiesLabel'))}</dt><dd class="facts__value">${v(state.cards.length)}</dd></div>`}
    ${!ready || min ? `<div class="facts__item"><dt class="facts__label">${esc(t('cat.fromLabel'))}</dt><dd class="facts__value">${ready ? esc(price(min)) : v('')}</dd></div>` : ''}`;
}
function renderFacts(root) {
  const dl = root.querySelector('[data-cat-facts]');
  if (dl) dl.innerHTML = factsHtml();
}

function renderSwitch(root) {
  const nav = root.querySelector('[data-cat-switch]');
  nav.innerHTML = `<ul class="cat-switch__list no-scrollbar">` +
    state.categories.map((c) => `<li><a class="cat-switch__chip" href="${esc(urls.category(c))}"${c.id === state.cat.id ? ' aria-current="true"' : ''}>${esc(tr(c.name))}</a></li>`).join('') +
    `<li><a class="cat-switch__chip cat-switch__all" href="${esc(urls.categories())}">${esc(t('nav.allCategories'))}</a></li></ul>`;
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
  let rb = document.querySelector('meta[name="robots"]');
  if (!rb) { rb = document.createElement('meta'); rb.name = 'robots'; document.head.appendChild(rb); }
  rb.content = 'noindex, follow';
  root.querySelector('[data-cat-hero]').innerHTML = `<div class="cat-hero__text"><h1 class="cat-hero__title">${esc(t('cat.notFound'))}</h1>
    <p><a class="btn" href="${esc(urls.categories())}">${esc(t('nav.allCategories'))} ${icon('arrow-right', 'icon--move')}</a></p></div>`;
  root.querySelector('[data-cat-body]').hidden = true;
  forCategory(null);
}

function setMeta(c) {
  document.title = `${tr(c.name)} · ${t('nav.streetFurniture')} · Metalfabrik`;
  const d = document.querySelector('meta[name="description"]');
  const raw = (c.description && c.description[lang()]) || t('cat.metaFallback', { name: tr(c.name) });
  if (d && raw) {
    const clean = raw.replace(/\s+/g, ' ').trim();
    d.setAttribute('content', clean.length <= 155 ? clean : clean.slice(0, 155).replace(/\s+\S*$/, '') + '…');
  }
  socialMeta(c.image);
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
  try { sessionStorage.setItem('mf_cat_qs_' + state.cat.slug, location.search); } catch (e) {}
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
      const set = b.dataset.filter === 'm' ? state.mats : b.dataset.filter === 'st' ? state.styles : state.types;
      const v = b.dataset.value;
      if (set.has(v)) set.delete(v); else set.add(v);
      b.setAttribute('aria-pressed', set.has(v));
      writeUrlState();
      renderGrid(root, true);
      return;
    }
    if (e.target.closest('[data-cat-clear], [data-cat-clear2]')) {
      state.mats.clear(); state.types.clear(); state.styles.clear();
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
    return `${esc(tn('cat.items', 'cat.item1', st.n))}${st.min ? ` · ${esc(t('price.from'))} <b>${esc(price(st.min))}</b> <span class="price__vat">${esc(t('price.exVat'))}</span>` : ''}`;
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
  const setAllMeta = () => {
    document.title = `${t('cat.allTitle')} · Metalfabrik`;
    const d = document.querySelector('meta[name="description"]');
    if (d) d.setAttribute('content', t('cat.allMeta'));
  };
  const render = () => {
    root.querySelector('[data-cats-facts]').innerHTML = factsHtml();
    root.querySelector('[data-cats-grid]').innerHTML = ordered.map((c, i) => {
      const big = i === 0;
      return `<li class="cats-grid__item${big ? ' cats-grid__item--feature' : ''}" style="--i:${Math.min(i, 8)}">
        <a class="cat-tile cats-tile" href="${esc(urls.category(c))}">
          <div class="stage cat-tile__media">${img(c.image, c.image_meta, { cls: 'stage__img', w: big ? 960 : 480, sizes: big ? '(max-width: 1100px) 100vw, 50vw' : '(max-width: 1100px) 50vw, 25vw', eager: i === 0 ? 'high' : i < 3 ? 'eager' : false, alt: '', width: 1200, height: 900 })}</div>
          <div class="cat-tile__body">
            <div class="cats-tile__text">
              <h2 class="cat-tile__name">${esc(tr(c.name))}</h2>
              <span class="cats-tile__meta" data-cat-meta="${esc(c.id)}">${metaHtml(c)}</span>
            </div>
            <span class="cat-tile__go" aria-hidden="true">${icon('arrow-right')}</span>
          </div>
        </a></li>`;
    }).join('');
    setAllMeta();
  };
  const grid = root.querySelector('[data-cats-grid]');
  if (grid.dataset.booted === lang() && grid.children.length) {
    // tiles already painted by the inline bootstrap in categories.html (same markup): keep them, fill the numbers below
    root.querySelector('[data-cats-facts]').innerHTML = factsHtml();
    setAllMeta();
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

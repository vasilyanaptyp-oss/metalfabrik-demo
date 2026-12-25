/* Import and export of the catalogue, independent of the screen.
   Import: every row is tried on a copy of the catalogue. A row with an error changes nothing; the others leave their changes in the copy, and
   "apply" writes only the fields that differ. So the preview and the import are the same code. Only the columns of the file are touched,
   an empty cell keeps the current value. Export: the same columns, so an export can be used as an import template. */
import { clone, esc, L, LE, money, round2, slugify, uid, isRef } from './core.js';
import { palettesFor, followCategoryPrices } from './catalog.js';

const PRICE_MAX = 999999.99;
const SEP = ' | ';
const split = (s) => String(s).split('|').map((x) => x.trim()).filter(Boolean);
const low = (s) => String(s ?? '').trim().toLowerCase();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const tidy = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
const priceTxt = (n) => Number(n).toFixed(2);
const two = (n) => (n == null || n === '' ? '' : Number(n).toFixed(2));
export const sysId = (p) => String((p.legacy && p.legacy.old_id) || p.sys_id || '');
/* "Price (from)" -> "price": the hints in brackets are for people; attribute columns keep theirs */
const norm = (h) => (/^attribute:/i.test(String(h).trim()) ? low(h) : low(h).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim());
const DL = [['dimensions', 'Dimensions'], ['product_sheet', 'Product sheet'], ['installation', 'Installation scheme'], ['maintenance', 'Maintenance manual'], ['lca', 'LCA']];
const MATS = ['steel', 'stainless', 'aluminium', 'corten', 'pine', 'tropical'];

/* ------------------------------------------------------------ option names and value names, the way the export writes them */
const slugLabel = (s) => { const t = String(s ?? '').replace(/[-_]/g, ' ').trim(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
function optionNames(prods) {
  const names = new Map(), values = new Map(), keys = new Set();
  const count = (k, n) => { if (!n) return; if (!names.has(k)) names.set(k, new Map()); names.get(k).set(n, (names.get(k).get(n) || 0) + 1); };
  prods.forEach((p) => {
    (p.variations || []).forEach((v) => Object.keys(v.attrs || {}).forEach((k) => keys.add(k)));
    (p.attributes || []).forEach((a) => { if (a.key && !a.derived_from) count(a.key, L(a.name, 'en').trim()); (a.values || []).forEach((v) => { const l = L(v.label, 'en').trim(); if (v.attr) count(v.attr, l); else if (a.key && l && !values.has(a.key + '|' + v.value)) values.set(a.key + '|' + v.value, l); }); });
  });
  const col = new Map(), used = new Set();
  [...keys].sort().forEach((k) => { let n = names.has(k) ? [...names.get(k)].sort((a, b) => b[1] - a[1])[0][0] : slugLabel(k); if (used.has(n)) n = `${n} (${k})`; used.add(n); col.set(k, n); });
  return { col, values };
}
/* the option of a product behind a variation key: a normal option, or one of its on/off extras */
const optOf = (p, k) => { for (const a of p.attributes || []) { if (a.key === k && !a.derived_from) return { a }; const x = (a.values || []).find((v) => v.attr === k); if (x) return { a, x }; } return null; };
function valueLabel(p, k, raw, names) {
  if (raw == null || raw === '') return '';
  const o = optOf(p, k);
  if (o && o.x) return raw === (o.x.on || 'yes') ? 'Yes' : 'No';
  const v = o && o.a.values.find((x) => x.value === raw);
  return (v && L(v.label, 'en')) || names.values.get(k + '|' + raw) || slugLabel(raw);
}
const YES = /^(yes|1|true|on|jā)$/i, NO = /^(no|0|false|off|nē)$/i;

/* ------------------------------------------------------------ plain text <-> description blocks: a line is a paragraph, "•" or "-" starts a list item */
const plainOf = (p, l) => tidy(typeof p.description === 'string' ? (l === 'en' ? p.description : '') : L(p.description, l));
function blocksOf(text, old) {
  const kind = new Map((old || []).filter((b) => b.t === 'h' || b.t === 'h3').map((b) => [String(b.x).trim(), b.t]));
  return text.split(/\n+/).map((s) => s.trim()).filter(Boolean).map((s) => (/^[•\-–]\s+/.test(s) ? { t: 'li', x: s.replace(/^[•\-–]\s+/, '') } : { t: kind.get(s) || 'p', x: s }));
}
const HTML = /<\/?(p|br|b|strong|i|em|u|ul|ol|li|h[1-6]|a|div|span)\b[^>]*>/i;
const noHtml = (s) => { const t = document.createElement('template'); t.innerHTML = s.replace(/<br\s*\/?>/gi, '\n').replace(/<li\b[^>]*>/gi, '\n• ').replace(/<\/(p|div|h[1-6]|ul|ol)>/gi, '\n'); return t.content.textContent; };

/* ------------------------------------------------------------ what a sheet is */
export function sheetKind(head) {
  const h = (head || []).map(norm);
  if (h.includes('language') && (h.includes('seo title') || h.includes('meta description'))) return 'seo';
  if (h.includes('family id') && (h.includes('product sku') || h.includes('product id'))) return 'families';
  if (h.some((x) => x === 'sku' || x === 'variation sku' || x === 'id')) return 'products';
  return null;
}

/* Excel turns an unprotected SKU into a number: 11210.150 becomes 11210.15. It is recognised when only one SKU fits. */
export function skuReader() {
  const all = new Set(), numeric = new Map();
  return {
    learn(s) { all.add(s); if (/^\d+(\.\d+)?$/.test(s)) { const n = Number(s); if (!numeric.has(n)) numeric.set(n, new Set()); numeric.get(n).add(s); } },
    read(raw, isNum) {
      if (!raw) return { sku: '' };
      const set = /^\d+(\.\d+)?$/.test(raw) ? numeric.get(Number(raw)) : null;
      if (set && isNum && set.size > 1) return { sku: raw, err: `SKU ${raw}: Excel stored it as a number, so ${[...set].join(' and ')} look the same. Format the SKU column as Text and enter the SKU again.` };
      if (!all.has(raw) && set && set.size === 1) { const s = [...set][0]; return { sku: s, note: `SKU read as ${s}: Excel had shortened it to ${raw}.` }; }
      return { sku: raw };
    },
  };
}

/* ------------------------------------------------------------ import: try every row
   sheets: [{name, rows, isNum?}], cat: {prods, cats, fams, media}. Returns {rows, ignored, apply(st)} */
export function plan(sheets, cat) {
  const work = new Map(cat.prods.filter((p) => !p._deleted).map((p) => [p.id, p]));     /* id -> product; copied on the first change */
  const base = new Map(work);
  const fams = new Map(cat.fams.map((f) => [f.id, f])), famBase = new Map(fams);
  const wish = new Map();                                                              /* family -> Map(product -> wanted place) */
  const touched = new Map();                                                           /* product -> Set of changed fields; '$price:<sku>' for a variation price */
  const names = optionNames([...work.values()]);
  const keyOfCol = new Map([...names.col].map(([k, n]) => [low(n), k]));
  const catId = new Map(); cat.cats.filter((c) => !c._deleted).forEach((c) => [c.id, c.slug, LE(c.name), L(c.name, 'lv')].filter(Boolean).forEach((n) => catId.set(low(n), c.id)));
  const catName = (id) => LE((cat.cats.find((c) => c.id === id) || {}).name) || id;
  const famByName = (n) => [...fams.values()].find((f) => low(f.id) === low(n) || low(LE(f.name)) === low(n) || (L(f.name, 'lv') && low(L(f.name, 'lv')) === low(n)));
  const ids = new Map(), varIds = new Map(), sku = new Map(), slugs = new Map(), reader = skuReader();
  const learn = (s, hit) => { if (!s) return; if (!sku.has(s)) sku.set(s, hit); reader.learn(s); };
  work.forEach((p) => { if (sysId(p)) ids.set(sysId(p), p.id); slugs.set(p.slug, p.id); learn(p.sku, { p: p.id }); });
  work.forEach((p) => (p.variations || []).forEach((v) => { if (v.old_id) varIds.set(String(v.old_id), { p: p.id, old: v.old_id }); learn(v.sku, { p: p.id, v: v.sku }); }));
  /* files and photos that exist already: by path and by file name */
  const files = new Map(), photos = new Map(), cads = new Map(), photoNames = new Map();
  /* “Park-bench-11209.SEAT_.png”, “park-bench-11209-seat.webp” and “assets/…/park-bench-11209-seat-960.webp” are the same photo */
  const stem = (s) => slugify(String(s).split('/').pop().replace(/\.(png|jpe?g|webp|avif)$/i, '').replace(/-(480|960|1600)$/, ''));
  work.forEach((p) => {
    const d = p.downloads || {};
    DL.forEach(([k]) => { const f = d[k]; if (f) [f.url, f.local, f.file].filter(Boolean).forEach((x) => { if (!files.has(x)) files.set(x, f); }); });
    (d.files_3d || []).forEach((f) => { if (f.file && !cads.has(f.file)) cads.set(f.file, f); });
    [['images', 'image_meta'], ['project_images', 'project_image_meta']].forEach(([a, b]) => (p[a] || []).forEach((s, i) => { if (!photos.has(s)) { photos.set(s, (p[b] || [])[i] || {}); if (!isRef(s) && !photoNames.has(stem(s))) photoNames.set(stem(s), s); } }));
    (p.variations || []).forEach((v) => { if (v.image && !isRef(v.image) && !photoNames.has(stem(v.image))) { photoNames.set(stem(v.image), v.image); if (!photos.has(v.image)) photos.set(v.image, {}); } });
  });
  Object.values(cat.media || {}).filter((m) => !m._deleted).forEach((m) => { const ref = 'mf-media:' + m.id; if (m.kind === 'image') photos.set(m.name, { ref, src: ref, w: m.w, h: m.h, kind: 'photo' }); else files.set(m.name, { url: ref, local: ref, file: m.name, size_kb: Math.round(m.size / 1024) }); });
  const nextId = () => Math.max(0, ...[...ids.keys()].map(Number).filter(isFinite)) + 1;

  const rows = [], ignored = [];
  const seenSku = new Map();

  function edit(id) { if (work.get(id) === base.get(id) && base.has(id)) work.set(id, clone(base.get(id))); return work.get(id); }

  const readSku = reader.read;

  sheets.forEach((sh) => {
    const head = sh.rows[0] || [], H = head.map(norm), kind = sheetKind(head);
    if (!kind) { ignored.push(`Sheet “${sh.name}”: no SKU or ID column, not used.`); return; }
    const at = (...n) => H.findIndex((h) => n.includes(h));
    const known = new Set();
    const I = (...n) => { const i = at(...n); if (i >= 0) known.add(i); return i; };
    seenSku.clear();
    const list = [];
    sh.rows.slice(1).forEach((r, k) => { if (r.some((x) => String(x ?? '').trim() !== '')) list.push({ r, line: k + 2, ri: k + 1 }); });
    const run = kind === 'seo' ? seoRow() : kind === 'families' ? familyRow() : productRow();
    list.forEach(({ r, line, ri }) => {
      const get = (i) => (i >= 0 ? String(r[i] ?? '').trim() : '');
      const row = { sheet: sh.name, line, sku: '', name: '', status: 'same', msgs: [] };
      const err = (m) => row.msgs.push(['err', m]), warn = (m) => row.msgs.push(['warn', m]), info = (m) => row.msgs.push(['info', m]);
      const ops = [];
      /* chg: message for the preview + what to do when the row has no error */
      const chg = (m, fn) => { row.msgs.push(['chg', m]); ops.push(fn); };
      run({ row, get, err, warn, info, chg, isNum: (i) => !!(sh.isNum && i >= 0 && sh.isNum(ri, i)), raw: r });
      if (row.msgs.some((m) => m[0] === 'err')) row.status = 'error';
      else { ops.forEach((fn) => fn()); if (row.status !== 'create') row.status = ops.length ? 'update' : 'same'; if (row.status === 'same') info('Nothing to change.'); }
      rows.push(row);
    });
    const rest = head.filter((h, i) => String(h).trim() && !known.has(i));
    if (rest.length) ignored.push(`${sheets.length > 1 ? `Sheet “${sh.name}”: ` : ''}${rest.length === 1 ? 'column' : 'columns'} not used: ${rest.join(', ')}.`);

    /* -------------------------------------------------------- products, variations, prices, descriptions */
    function productRow() {
      I('product');   /* a name for people in the price list */
      const c = { id: I('id'), vid: I('variation id'), pid: I('parent id'), type: I('type'), vsku: I('variation sku'), sku: I('sku'), parent: I('parent sku'), slug: I('slug', 'url slug'), status: I('status'), nameEn: I('name en', 'name'), nameLv: I('name lv'),
        fam: I('family'), famDef: I('default in family'), famOrd: I('order in family'), fams: I('families'), cfgEn: I('configuration label en'), cfgLv: I('configuration label lv'), cats: I('categories', 'category'), tags: I('tags'), descEn: I('description en', 'description'), descLv: I('description lv'),
        mats: I('materials'), pals: I('colour palettes'), images: I('images'), projects: I('project images'), related: I('related products'), d3: I('download: 3d files'), enabled: I('enabled'), def: I('default selection'), weight: I('weight'), length: I('length'), width: I('width'), height: I('height'), vimg: I('variation image'),
        stEn: I('seo title en'), stLv: I('seo title lv'), sdEn: I('meta description en'), sdLv: I('meta description lv') };
      c.price = H.findIndex((h) => h === 'price' || h.startsWith('regular price')); if (c.price >= 0) known.add(c.price);
      /* “Regular price … (from)” is the price shown for the product; without “(from)” it is the price of exactly this SKU */
      const plainPrice = c.price >= 0 && !/\(from\)/i.test(head[c.price]) && c.nameEn < 0;
      const dl = DL.map(([k, l]) => [k, l, I('download: ' + low(l))]);
      const attrCols = []; H.forEach((h, i) => { const m = /^attribute:\s*(.+)$/.exec(h); if (m) { known.add(i); attrCols.push([i, m[1], String(head[i]).replace(/^attribute:\s*/i, '').trim()]); } });
      const attrs = []; for (let n = 1; at(`attribute ${n} name en`) >= 0; n++) attrs.push(Object.fromEntries(['name EN', 'name LV', 'values EN', 'values LV', 'display', 'select', 'used for variations', 'visible on product page'].map((x) => [x, I(`attribute ${n} ${x.toLowerCase()}`)])));
      const skuCol = c.vsku >= 0 ? c.vsku : c.sku;

      return (x) => {
        const { row, get, err, warn, info, chg, isNum } = x;
        const S = readSku(get(skuCol), isNum(skuCol)), PS = readSku(get(c.parent), isNum(c.parent));
        const id = get(c.id), vid = get(c.vid), pid = get(c.pid), type = low(get(c.type)), name = get(c.nameEn);
        row.sku = S.sku; row.name = name;
        if (S.err) { err(S.err); return; }
        if (S.note) info(S.note);
        const variation = type === 'variation' || c.vsku >= 0 || !!PS.sku || !!pid;
        if (!S.sku && !id && !vid) { err('SKU is missing. Every product and variation needs its own SKU.'); return; }
        if (S.sku) { if (seenSku.has(S.sku)) { err(`SKU ${S.sku} appears twice in this file (lines ${seenSku.get(S.sku)} and ${row.line}).`); return; } seenSku.set(S.sku, row.line); }
        const priceRaw = get(c.price); let price = null;
        if (priceRaw) {
          if (!/^\d+(\.\d{1,2})?$/.test(priceRaw)) err(`Price “${priceRaw}” is not in the 0.00 format (use a dot, no currency sign).`);
          else if (Number(priceRaw) > PRICE_MAX) err(`Price ${priceRaw} is above the highest price, ${money(PRICE_MAX)}.`);
          else price = round2(Number(priceRaw));
        }
        if (variation) variationRow(x, S.sku, PS, price); else mainRow(x, S.sku, id, price);
      };

      /* ---- one variation */
      function variationRow({ row, get, err, warn, chg }, s, PS, price) {
        const own = c.vsku < 0 ? get(c.id) : '', vid = get(c.vid) || (varIds.has(own) ? own : ''), pid = get(c.pid) || (varIds.has(own) ? '' : own);
        if (PS.err) { err(PS.err); return; }
        if (s && PS.sku && s === PS.sku && !(sku.get(s) || {}).v && !vid && !(work.get((sku.get(s) || {}).p) || { variations: [] }).variations.some((v) => v.sku === s)) { err(`Variation SKU ${s} is the same as its parent SKU. A variation needs its own SKU.`); return; }
        let owner = null;
        if (PS.sku) { const h = sku.get(PS.sku); if (!h) { err(`Parent SKU ${PS.sku} does not exist in the catalogue.`); return; } owner = h.p; }
        if (pid && ids.has(pid)) { if (owner && owner !== ids.get(pid)) { err(`Parent ID ${pid} and parent SKU ${PS.sku} are two different products.`); return; } owner = ids.get(pid); } else if (pid && !owner) { err(`No product has the ID ${pid}.`); return; }
        const byId = vid && varIds.get(vid), hit = s && sku.get(s);
        if (vid && !byId) { err(`No variation has the ID ${vid}.`); return; }
        const home = byId ? byId.p : hit ? hit.p : null;
        if (home && owner && home !== owner) { err(`SKU ${s} already belongs to “${LE(work.get(home).name)}”. SKUs must be unique.`); return; }
        const p0 = work.get(home || owner);
        if (!p0) { err('The parent product is missing: fill in Parent SKU or Parent ID.'); return; }
        const find = (p) => (p.variations || []).find((v) => (byId ? String(v.old_id) === vid : v.sku === s));
        const v0 = find(p0);
        row.name = LE(p0.name);
        if (!v0 && hit && !byId) { err(`SKU ${s} already belongs to “${LE(work.get(hit.p).name)}”. SKUs must be unique.`); return; }
        if (byId && s && s !== v0.sku && hit) { err(`SKU ${s} is already used. SKUs must be unique.`); return; }
        /* the values of the option columns */
        const set = {}, made = [];
        attrCols.forEach(([i, key, title]) => {
          const cell = get(i); if (!cell) return;
          const k = keyOfCol.get(key) || ((p0.attributes || []).find((a) => low(LE(a.name)) === key) || {}).key || slugify(key);
          if (v0 && low(valueLabel(p0, k, (v0.attrs || {})[k], names)) === low(cell)) return;
          const o = optOf(p0, k);
          if (o && o.x) { if (YES.test(cell)) set[k] = o.x.on || 'yes'; else if (NO.test(cell)) set[k] = o.x.off || 'no'; else err(`${title}: “${cell}” is not Yes or No.`); return; }
          const known1 = o && o.a.values.find((y) => low(L(y.label, 'en')) === low(cell) || low(L(y.label, 'lv')) === low(cell));
          if (known1) { set[k] = known1.value; return; }
          const g = [...names.values].find(([q, l]) => q.startsWith(k + '|') && low(l) === low(cell));
          const value = g ? g[0].slice(k.length + 1) : YES.test(cell) ? 'yes' : NO.test(cell) ? 'no' : slugify(cell);
          set[k] = value; made.push({ k, title, value, label: cell, newOption: !o });
        });
        const addOptions = (p) => made.forEach((m) => {
          let a = (p.attributes = p.attributes || []).find((y) => y.key === m.k);
          if (!a) { a = { key: m.k, name: { en: m.title, lv: '' }, display: 'text', select: 'single', variation: true, values: [] }; p.attributes.push(a); }
          if (!a.values.some((y) => y.value === m.value)) a.values.push({ value: m.value, label: { en: m.label, lv: '' }, ...(a.values.length ? {} : { default: true }) });
          mark(p.id, 'attributes');
        });
        const sayNew = () => made.forEach((m) => chg(`${m.newOption ? `New option “${esc(m.title)}” with the value` : `New value of ${esc(m.title)}:`} <ins>${esc(m.label)}</ins>`, () => {}));
        const dims = [['length', c.length], ['width', c.width], ['height', c.height]];
        if (!v0) {
          if (!s) { err('SKU is missing. Every product and variation needs its own SKU.'); return; }
          if (price == null && !row.msgs.some((m) => m[0] === 'err')) err('Missing price. A new variation needs a price in the 0.00 format.');
          const like = (p0.variations || [])[0], all = { ...set };
          const missing = like ? Object.keys(like.attrs || {}).filter((k) => all[k] == null) : [];
          /* on/off extras that are not in the file are off; a missing normal option is an error, otherwise the customer could never choose this variation */
          missing.slice().forEach((k) => { const o = optOf(p0, k); if (o && o.x) { all[k] = o.x.off || 'no'; missing.splice(missing.indexOf(k), 1); } });
          if (missing.length) err(`Fill in ${missing.map((k) => `“Attribute: ${names.col.get(k) || k}”`).join(' and ')} for the new variation.`);
          if (!Object.keys(all).length) err('A new variation needs at least one option value (a column “Attribute: …”).');
          const twin = (p0.variations || []).find((v) => same(Object.entries(v.attrs || {}).sort(), Object.entries(all).sort()));
          if (twin) err(`The same option values already belong to ${twin.sku}.`);
          if (row.msgs.some((m) => m[0] === 'err')) return;
          if (made.some((m) => m.newOption) && (p0.variations || []).length) warn(`${made.filter((m) => m.newOption).map((m) => m.title).join(', ')} is a new option of this product: give its other variations a value too.`);
          row.status = 'create';
          sayNew();
          chg(`New variation of ${esc(p0.sku)}, <ins>${money(price)}</ins>`, () => {
            const p = edit(p0.id); addOptions(p);
            p.variations = [...(p.variations || []), { sku: s, price_eur: price, weight: get(c.weight), dimensions: Object.fromEntries(dims.map(([k, i]) => [k, get(i)])), attrs: all, image: '' }];
            if (NO.test(get(c.enabled))) p.variations[p.variations.length - 1].enabled = false;
            if (p.product_type !== 'variable') { p.product_type = 'variable'; mark(p.id, 'product_type'); }
            if (p.price_from_eur == null) { p.price_from_eur = price; mark(p.id, 'price_from_eur'); }
            learn(s, { p: p.id, v: s }); mark(p.id, 'variations');
          });
          return;
        }
        const ed = (fn, field = 'variations') => () => { const p = edit(p0.id); fn(find(p), p); mark(p.id, field); };
        if (byId && s && s !== v0.sku) chg(`SKU <del>${esc(v0.sku || 'none')}</del> → <ins>${esc(s)}</ins>`, () => { const p = edit(p0.id); find(p).sku = s; learn(s, { p: p.id, v: s }); mark(p.id, 'variations'); });
        if (price != null && Number(v0.price_eur) !== price) chg(`Price <del>${money(v0.price_eur)}</del> → <ins>${money(price)}</ins>`, () => { const p = edit(p0.id); find(p).price_eur = price; mark(p.id, '$price:' + v0.sku); });
        sayNew();
        if (Object.keys(set).length) {
          const next = { ...(v0.attrs || {}), ...set };
          const twin = p0.variations.find((v) => v !== v0 && same(Object.entries(v.attrs || {}).sort(), Object.entries(next).sort()));
          if (twin) { err(`The same option values already belong to ${twin.sku}.`); return; }
          chg(Object.keys(set).map((k) => `${esc(names.col.get(k) || k)} <del>${esc(valueLabel(p0, k, (v0.attrs || {})[k], names) || 'none')}</del> → <ins>${esc((made.find((m) => m.k === k) || {}).label || valueLabel(p0, k, set[k], names))}</ins>`).join(', '), ed((v, p) => { addOptions(p); v.attrs = { ...(v.attrs || {}), ...set }; }));
        }
        const en = get(c.enabled) || (['publish', 'disabled'].includes(low(get(c.status))) ? (low(get(c.status)) === 'publish' ? '1' : '0') : '');
        if (en) { if (!YES.test(en) && !NO.test(en)) err(`Enabled: “${en}” is not 1 or 0.`); else if (YES.test(en) !== (v0.enabled !== false)) chg(YES.test(en) ? 'Switched on' : 'Switched off', ed((v) => { if (YES.test(en)) delete v.enabled; else v.enabled = false; })); }
        if (get(c.weight) && get(c.weight) !== String(v0.weight || '')) chg(`Weight <ins>${esc(get(c.weight))} kg</ins>`, ed((v) => { v.weight = get(c.weight); }));
        dims.forEach(([k, i]) => { if (get(i) && get(i) !== String((v0.dimensions || {})[k] || '')) chg(`${slugLabel(k)} <ins>${esc(get(i))} cm</ins>`, ed((v) => { v.dimensions = { ...(v.dimensions || {}), [k]: get(i) }; })); });
        const im = get(c.vimg); if (im && im !== v0.image && im !== nameOf(v0.image)) { const f = photo(im, p0); if (!f) err(noPhoto(im)); else if (f.src !== v0.image) chg(`Variation photo <ins>${esc(im)}</ins>`, ed((v) => { v.image = f.src; })); }
        if (YES.test(get(c.def)) && !isDefault(p0, v0)) chg(`Selected first on the product page: <ins>${esc(v0.sku)}</ins>`, ed((v, p) => { p.attributes.forEach((a) => (a.values || []).forEach((y) => { if (y.attr) { if ((v.attrs || {})[y.attr] === (y.on || 'yes')) y.default_on = true; else y.default_on = false; } else if ((v.attrs || {})[a.key] != null) { if (y.value === v.attrs[a.key]) y.default = true; else delete y.default; } })); }, 'attributes'));
      }

      /* ---- one product */
      function mainRow({ row, get, err, warn, info, chg, raw }, s, id, price) {
        const name = get(c.nameEn), nameLv = get(c.nameLv);
        let p0 = null, onlyVar = null;
        if (id) {
          if (!ids.has(id)) { err(`No product has the ID ${id}.`); return; }
          p0 = work.get(ids.get(id));
          if (s && s !== p0.sku) { const h = sku.get(s); if (h && h.p !== p0.id) { err(`ID ${id} belongs to ${p0.sku}, but SKU ${s} belongs to another product.`); return; } }
        } else if (sku.has(s)) {
          const h = sku.get(s); p0 = work.get(h.p); if ((h.v && h.v !== p0.sku) || (plainPrice && (p0.variations || []).some((v) => v.sku === s))) onlyVar = s;
          if (!onlyVar && name && name !== LE(p0.name)) { err(`SKU ${s} already belongs to “${LE(p0.name)}”. SKUs must be unique: use a new SKU, or the product's ID to rename it.`); return; }
        }
        /* a price list may hold variation SKUs in the SKU column */
        if (onlyVar) {
          const v0 = p0.variations.find((v) => v.sku === s); row.name = LE(p0.name);
          if (price != null && Number(v0.price_eur) !== price) chg(`Price <del>${money(v0.price_eur)}</del> → <ins>${money(price)}</ins>`, () => { const p = edit(p0.id); p.variations.find((v) => v.sku === s).price_eur = price; mark(p.id, '$price:' + s); });
          if (name || get(c.cats) || get(c.descEn)) info(`${s} is a variation of ${p0.sku}: only its price is taken from this row.`);
          return;
        }
        const isNew = !p0, P = p0 || { id: 'p-' + uid('') + rows.length, name: { en: '', lv: '' } };
        row.name = name || LE(P.name);
        const put = (field, fn) => () => { const p = isNew ? fresh() : edit(P.id); fn(p); mark(p.id, field); };
        let made = null;
        const fresh = () => made || (made = work.get(P.id) || (() => {
          const nid = nextId();
          const p = { _new: true, id: P.id, sys_id: nid, sku: s, slug: '', status: 'draft', product_type: 'simple', name: { en: name, lv: nameLv }, config_label: { en: '', lv: '' }, is_default_config: false, price_from_eur: price, categories: [], family_id: '', families: [], images: [], image_meta: [], attributes: [], variations: [],
            description: { en: '', lv: '' }, description_blocks: { en: [], lv: [] }, downloads: {}, project_images: [], project_image_meta: [], related: [], tags: [], seo: {}, materials: [], palettes: [], specs: { en: [], lv: [] }, installation_text: { en: '', lv: '' }, name_note: { en: '', lv: '' }, price_note: 'excl. VAT' };
          work.set(p.id, p); ids.set(String(nid), p.id); learn(s, { p: p.id }); return p;
        })());
        if (isNew) {
          if (!s) { err('SKU is missing. Every product and variation needs its own SKU.'); return; }
          if (!name) err('A new product needs a name.');
          row.status = 'create';
          chg(`New product <ins>${esc(name)}</ins>${price != null ? `, ${money(price)}` : ''}`, put('name', () => {}));
        } else {
          if (s && s !== p0.sku) chg(`SKU <del>${esc(p0.sku)}</del> → <ins>${esc(s)}</ins>`, put('sku', (p) => { (p.variations || []).forEach((v) => { if (v.sku === p.sku) { v.sku = s; mark(p.id, 'variations'); } }); p.sku = s; learn(s, { p: p.id }); }));
          if (price != null && Number(p0.price_from_eur) !== price) {
            /* the variation with the product's own SKU takes this price; a product whose variations all have other SKUs moves them by the same amount, as in the product editor */
            const vs = p0.variations || [], own = vs.some((y) => y.sku === p0.sku), d = p0.price_from_eur == null ? 0 : round2(price - Number(p0.price_from_eur)), move = !own && d ? vs.filter((y) => y.sku && y.price_eur != null) : [];
            if (move.some((y) => Number(y.price_eur) + d < 0)) { err(`Price ${priceTxt(price)}: the variations move by the same amount and one of them would be below zero.`); return; }
            chg(`Price <del>${money(p0.price_from_eur)}</del> → <ins>${money(price)}</ins>${move.length ? `, its ${move.length} variation prices move by ${d > 0 ? '+' : '−'}${money(Math.abs(d))}` : ''}`, put('price_from_eur', (p) => {
              p.price_from_eur = price;
              p.variations.forEach((v) => { if (own ? v.sku === p.sku : move.some((y) => y.sku === v.sku)) { v.price_eur = own ? price : round2(Number(v.price_eur) + d); mark(p.id, '$price:' + v.sku); } });
            }));
          }
          if (name && name !== LE(p0.name)) chg(`Name <del>${esc(LE(p0.name))}</del> → <ins>${esc(name)}</ins>`, put('name', (p) => { p.name = { ...p.name, en: name }; }));
          if (nameLv && nameLv !== L(p0.name, 'lv')) chg(`Name LV → <ins>${esc(nameLv)}</ins>`, put('name', (p) => { p.name = { ...p.name, lv: nameLv }; }));
        }
        /* categories */
        let cats = p0 ? p0.categories || [] : [];
        if (get(c.cats)) {
          const want = []; split(get(c.cats)).forEach((n) => { const i = catId.get(low(n)); if (!i) err(`Category “${n}” does not exist. Create it first or correct the name.`); else if (!want.includes(i)) want.push(i); });
          if (!same(want, cats)) { if (!isNew || want.length) chg(`Categories → <ins>${esc(want.map(catName).join(', '))}</ins>`, put('categories', (p) => { p.categories = want; })); cats = want; }
        }
        /* family, order in it, default */
        let fam = p0 && p0.family_id ? fams.get(p0.family_id) : null;
        /* “Families” lists all of them as ID:order:default, the first is the primary one; “Family” names only the primary one */
        const enc = split(get(c.fams)).map((x) => x.split(':')), named = !enc.length && get(c.fam) ? [[get(c.fam), get(c.famOrd), get(c.famDef)]] : enc;
        if (named.length) {
          const found = named.map(([n, ord, def]) => ({ n, f: famByName(n), ord, def })), miss = found.find((x) => !x.f);
          if (miss) err(`Product family “${miss.n}” does not exist. Create it first or correct the name.`);
          else {
            fam = found[0].f;
            if (enc.length) {
              const now = memberOf(P.id), next = found.map((x) => x.f.id);
              if (!same([...now].sort(), [...next].sort()) || (p0 || {}).family_id !== next[0]) chg(`Families → <ins>${esc(found.map((x) => LE(x.f.name)).join(', '))}</ins>`, put('family_id', (p) => setFamilies(p, next)));
            } else if (!p0 || p0.family_id !== fam.id) chg(`Family → <ins>${esc(LE(fam.name))}</ins>`, put('family_id', (p) => join(p, fam.id)));
            found.forEach((x) => place(P.id, x.f, x.ord, x.def, chg));
          }
        }
        /* visible on the site: only with a category and a family */
        const st = low(get(c.status));
        if (st && !['publish', 'published', 'draft'].includes(st)) err(`Status “${get(c.status)}” is not publish or draft.`);
        const now = p0 ? (p0.status === 'draft' ? 'draft' : 'published') : 'draft', want = st ? (st === 'draft' ? 'draft' : 'published') : now;
        if (want === 'published' && (now === 'draft' || !cats.length) && (!cats.length || !fam)) { warn(`${!cats.length ? 'No category' : 'No product family'}: the product ${isNew ? 'is saved as a draft and ' : ''}stays off the site.`); }
        else if (want !== now) chg(`Status → <ins>${want === 'draft' ? 'Draft' : 'Published'}</ins>`, put('status', (p) => { p.status = want; }));
        if (isNew) {
          if (price == null && !row.msgs.some((m) => /^Price /.test(m[1]))) err('Missing price. A new product needs a price in the 0.00 format.');
          if (!get(c.cats) && !row.msgs.some((m) => /^No category/.test(m[1]))) warn('No category: the product is saved as a draft and stays off the site.');
        }
        /* texts */
        [['en', c.cfgEn], ['lv', c.cfgLv]].forEach(([l, i]) => { const t = get(i); if (t && t !== L((p0 || {}).config_label, l)) chg(`Configuration label ${l.toUpperCase()} → <ins>${esc(t)}</ins>`, put('config_label', (p) => { p.config_label = { ...(p.config_label || {}), [l]: t }; })); });
        [['en', c.descEn], ['lv', c.descLv]].forEach(([l, i]) => {
          let t = tidy(i >= 0 ? raw[i] : ''); if (!t) return;
          if (HTML.test(t)) { t = tidy(noHtml(t)); info(`Description ${l.toUpperCase()}: HTML tags removed, the text is plain text.`); }
          if (p0 && t === plainOf(p0, l)) return;
          chg(`Description ${l.toUpperCase()}: <ins>${t.length.toLocaleString('en-US')} characters</ins>`, put('description', (p) => { p.description = { ...(typeof p.description === 'object' ? p.description : { en: String(p.description || ''), lv: '' }), [l]: t }; p.description_blocks = { ...(p.description_blocks || {}), [l]: blocksOf(t, ((p.description_blocks || {})[l])) }; mark(p.id, 'description_blocks'); }));
        });
        if (get(c.tags)) { const old = (p0 || {}).tags || [], t = split(get(c.tags)).map((x) => (old.includes(x) ? x : low(x).replace(/\s+/g, '-'))); if (!same(t, (p0 || {}).tags || [])) chg(`Tags → <ins>${esc(t.join(', '))}</ins>`, put('tags', (p) => { p.tags = t; })); }
        if (get(c.mats)) {
          const m = split(get(c.mats)).map(low), bad = m.filter((y) => !MATS.includes(y));
          if (bad.length) err(`Material “${bad[0]}” is not known. Use ${MATS.join(', ')}.`);
          else if (!same(m, (p0 || {}).materials || [])) chg(`Materials → <ins>${esc(m.join(', '))}</ins>`, put('materials', (p) => { p.materials = m; p.palettes = palettesFor(m); mark(p.id, 'palettes'); }));
        }
        /* address and SEO */
        const slug = slugify(get(c.slug) || (isNew ? name || s : ''));
        if (slug && slug !== (p0 || {}).slug) {
          if (slugs.has(slug) && slugs.get(slug) !== P.id) { if (get(c.slug)) err(`The URL slug “${slug}” is already used by another product.`); else chg('URL made from the SKU', put('slug', (p) => { p.slug = slugify(`${name}-${s}`); slugs.set(p.slug, p.id); })); }
          else chg(`URL slug → <ins>${esc(slug)}</ins>`, put('slug', (p) => { p.slug = slug; slugs.set(slug, p.id); }));
        }
        [['title', 'en', c.stEn], ['title', 'lv', c.stLv], ['description', 'en', c.sdEn], ['description', 'lv', c.sdLv]].forEach(([f, l, i]) => seo(P, p0, f, l, get(i), chg, put));
        /* options of the product: names and values that are missing are created */
        attrs.forEach((A) => {
          const n = get(A['name EN']); if (!n) return;
          const a0 = ((p0 || {}).attributes || []).find((a) => low(LE(a.name)) === low(n));
          const en = split(get(A['values EN'])), lv = split(get(A['values LV']));
          const disp = get(A.display) ? (/photo|swatch/i.test(get(A.display)) ? 'swatch' : 'text') : '', sel = low(get(A.select));
          if (sel && !['single', 'multi'].includes(sel)) err(`${n}: “${get(A.select)}” is not single or multi.`);
          const target = (p) => (p.attributes = p.attributes || []).find((a) => low(LE(a.name)) === low(n));
          if (!a0) {
            if (en.length < 2) { err(`Option “${n}” needs at least 2 values.`); return; }
            chg(`New option <ins>${esc(n)}</ins>: ${esc(en.join(', '))}`, put('attributes', (p) => { p.attributes = [...(p.attributes || []), { key: slugify(n) || 'option', name: { en: n, lv: get(A['name LV']) }, display: disp || 'text', select: sel || 'single', ...(YES.test(get(A['used for variations'])) ? { variation: true } : {}), values: en.map((v, i) => ({ value: slugify(v), label: { en: v, lv: lv[i] && lv[i] !== v ? lv[i] : '' }, ...(i ? {} : { default: true }) })) }]; }));
            return;
          }
          const add = en.filter((v) => !a0.values.some((y) => low(L(y.label, 'en')) === low(v)));
          if (add.length) chg(`${esc(n)}: new values <ins>${esc(add.join(', '))}</ins>`, put('attributes', (p) => { const a = target(p); add.forEach((v) => a.values.push({ value: slugify(v), label: { en: v, lv: lv[en.indexOf(v)] && lv[en.indexOf(v)] !== v ? lv[en.indexOf(v)] : '' } })); }));
          if (a0.values.length + add.length > 13) err(`${n}: 13 values at most.`);
          const lvNew = en.map((v, i) => [v, lv[i]]).filter(([v, t]) => { const y = a0.values.find((z) => low(L(z.label, 'en')) === low(v)); return y && t && t !== v && t !== L(y.label, 'lv'); });
          if (lvNew.length) chg(`${esc(n)}: LV names <ins>${esc(lvNew.map((y) => y[1]).join(', '))}</ins>`, put('attributes', (p) => lvNew.forEach(([v, t]) => { const y = target(p).values.find((z) => low(L(z.label, 'en')) === low(v)); y.label = { ...y.label, lv: t }; })));
          const nl = get(A['name LV']); if (nl && nl !== L(a0.name, 'lv')) chg(`${esc(n)}: LV name <ins>${esc(nl)}</ins>`, put('attributes', (p) => { target(p).name = { ...target(p).name, lv: nl }; }));
          if (disp && disp !== (a0.display === 'swatch' ? 'swatch' : 'text')) chg(`${esc(n)}: ${disp === 'swatch' ? 'photo + text' : 'text only'}`, put('attributes', (p) => { target(p).display = disp; }));
          if (sel && sel !== (a0.select === 'multi' ? 'multi' : 'single')) chg(`${esc(n)}: ${sel === 'multi' ? 'choose several' : 'choose one'}`, put('attributes', (p) => { target(p).select = sel; }));
          const vis = get(A['visible on product page']); if (vis && YES.test(vis) !== (a0.visible !== false)) chg(`${esc(n)}: ${YES.test(vis) ? 'visible' : 'hidden'} on the product page`, put('attributes', (p) => { if (YES.test(vis)) delete target(p).visible; else target(p).visible = false; }));
        });
        /* photos and files by address */
        [[c.images, 'images', 'image_meta', 'Photos'], [c.projects, 'project_images', 'project_image_meta', 'Project photos']].forEach(([i, li, mi, label]) => {
          const cell = get(i); if (!cell) return;
          const cur = (p0 || {})[li] || [], wanted = split(cell);
          if (same(wanted, cur.map((y) => nameOf(y)))) return;
          const found = wanted.map((w) => photo(w, p0, li, mi)), bad = wanted.find((_, k) => !found[k]);
          if (bad) { err(noPhoto(bad)); return; }
          if (same(found.map((f) => f.src), cur)) return;
          chg(`${label} → <ins>${wanted.length}</ins>`, put(li, (p) => { p[li] = found.map((f) => f.src); p[mi] = found.map((f) => f.meta); mark(p.id, mi); }));
        });
        dl.forEach(([k, label, i]) => {
          const cell = get(i); if (!cell) return;
          const cur = ((p0 || {}).downloads || {})[k]; if (cur && [cur.url, cur.local, cur.file].includes(cell)) return;
          const f = files.get(cell) || (/^https:\/\/\S+\.\w{2,5}([?#]\S*)?$/i.test(cell) ? { url: cell, file: decodeURIComponent(cell.split(/[?#]/)[0].split('/').pop()) } : null);
          if (!f) { err(`${label}: the file “${cell}” was not found. Use a file name from the media library or a full https:// address.`); return; }
          chg(`${label} → <ins>${esc(f.file)}</ins>`, put('downloads', (p) => { p.downloads = { ...(p.downloads || {}), [k]: { ...clone(f), label: (cur && cur.label) || { en: label, lv: '' }, type: String(f.file).split('.').pop().toLowerCase() } }; }));
        });
        if (get(c.d3)) {
          const want3 = split(get(c.d3)), cur = ((p0 || {}).downloads || {}).files_3d || [];
          if (!same(want3, cur.map((f) => f.file || f.name))) {
            const l = want3.map((w) => cur.find((f) => (f.file || f.name) === w) || cads.get(w) || (/^https:\/\/\S+$/i.test(w) || files.has(w) || /\.(dwg|sat|step|stp|ifc|dxf|skp|3ds|zip)$/i.test(w) ? { name: decodeURIComponent(w.split('/').pop()), file: decodeURIComponent(w.split('/').pop()), restricted: true, ...(files.has(w) ? { local: files.get(w).local } : /^https:/i.test(w) ? { local: w } : {}) } : null));
            if (l.includes(null)) err(`3D files: “${want3[l.indexOf(null)]}” is not a 3D file name or an https:// address.`);
            else chg(`3D files → <ins>${esc(l.map((f) => f.file || f.name).join(', '))}</ins>`, put('downloads', (p) => { p.downloads = { ...(p.downloads || {}), files_3d: clone(l) }; }));
          }
        }
        if (get(c.related)) {
          const want4 = split(get(c.related)), l = want4.map((w) => (sku.get(readSku(w).sku) || {}).p), bad = want4.find((_, k) => !l[k]);
          if (bad) err(`Related product ${bad} does not exist in the catalogue.`);
          else if (!same(l, ((p0 || {}).related || []).filter((r) => work.has(r)))) chg(`Related products → <ins>${esc(want4.join(', '))}</ins>`, put('related', (p) => { p.related = l; }));
        }
      }
    }

    /* -------------------------------------------------------- SEO: one row per product and language */
    function seoRow() {
      const c = { id: I('id'), sku: I('sku'), lang: I('language'), slug: I('url slug', 'slug'), title: I('seo title'), desc: I('meta description') };
      I('permalink'); I('focus keyphrase'); I('notes');
      return ({ row, get, err, info, chg, isNum }) => {
        const S = readSku(get(c.sku), isNum(c.sku)); row.sku = S.sku;
        if (S.err && !get(c.id)) { err(S.err); return; }
        const pid = get(c.id) ? ids.get(get(c.id)) : (sku.get(S.sku) || {}).p;
        if (!pid) { err(get(c.id) ? `No product has the ID ${get(c.id)}.` : S.sku ? `SKU ${S.sku} does not exist in the catalogue.` : 'SKU is missing.'); return; }
        const l = low(get(c.lang)); if (!['en', 'lv'].includes(l)) { err(`Language “${get(c.lang)}” is not EN or LV.`); return; }
        const key = `${pid}|${l}`; if (seenSku.has(key)) { err(`${S.sku} ${l.toUpperCase()} appears twice in this file (lines ${seenSku.get(key)} and ${row.line}).`); return; } seenSku.set(key, row.line);
        const p0 = work.get(pid); row.name = `${LE(p0.name)}, ${l.toUpperCase()}`;
        if (S.note) info(S.note);
        const put = (field, fn) => () => { const p = edit(pid); fn(p); mark(pid, field); };
        seo(p0, p0, 'title', l, get(c.title), chg, put); seo(p0, p0, 'description', l, get(c.desc), chg, put);
        const slug = slugify(get(c.slug));
        if (slug && slug !== p0.slug) { if (slugs.has(slug) && slugs.get(slug) !== pid) err(`The URL slug “${slug}” is already used by another product.`); else chg(`URL slug → <ins>${esc(slug)}</ins>`, put('slug', (p) => { p.slug = slug; slugs.set(slug, pid); })); }
      };
    }
    /* -------------------------------------------------------- families: one row per product in a family */
    function familyRow() {
      /* all rows of one product together are its families: a family that is not in the file is left */
      const inFile = new Map();
      const c = { fid: I('family id'), en: I('family name en'), lv: I('family name lv'), id: I('product id'), sku: I('product sku'), ord: I('order in family'), def: I('default in family') };
      return ({ row, get, err, info, chg, isNum }) => {
        const S = readSku(get(c.sku), isNum(c.sku)); row.sku = S.sku; row.name = get(c.en) || get(c.fid);
        if (S.err && !get(c.id)) { err(S.err); return; }
        const pid = get(c.id) ? ids.get(get(c.id)) : (sku.get(S.sku) || {}).p;
        if (!pid) { err(get(c.id) ? `No product has the ID ${get(c.id)}.` : S.sku ? `SKU ${S.sku} does not exist in the catalogue.` : 'Product SKU is missing.'); return; }
        const fid = slugify(get(c.fid) || get(c.en)); if (!fid) { err('Family ID is missing.'); return; }
        if (S.note) info(S.note);
        let f = fams.get(get(c.fid)) || fams.get(fid) || famByName(get(c.en));
        const p0 = work.get(pid);
        if (!f) {
          if (!get(c.en)) { err(`Family “${get(c.fid)}” is new: it needs a name in “Family name EN”.`); return; }
          f = { id: fid, _new: true, name: { en: get(c.en), lv: get(c.lv) }, code: String(p0.sku || '').split('.')[0], category: (p0.categories || [])[0] || '', configs: [] };
          chg(`New family <ins>${esc(get(c.en))}</ins>`, () => { if (!fams.has(fid)) fams.set(fid, f); });
        } else {
          [['en', get(c.en)], ['lv', get(c.lv)]].forEach(([l, t]) => { const cur = L(f.name, l) || (l === 'lv' ? L(f.name, 'en') : ''); if (t && t !== cur) chg(`Family name ${l.toUpperCase()} → <ins>${esc(t)}</ins>`, () => { const g = famEdit(f.id); g.name = { ...(typeof g.name === 'object' ? g.name : { en: String(g.name || '') }), [l]: t }; }); });
        }
        if (!inFile.size) list.forEach(({ r, ri }) => { const g2 = (i) => (i >= 0 ? String(r[i] ?? '').trim() : ''), s2 = readSku(g2(c.sku), !!(sh.isNum && c.sku >= 0 && sh.isNum(ri, c.sku))), q = g2(c.id) ? ids.get(g2(c.id)) : (sku.get(s2.sku) || {}).p, fam2 = g2(c.fid) || slugify(g2(c.en)); if (q) inFile.set(q, [...(inFile.get(q) || []), (fams.get(fam2) || famByName(g2(c.en)) || { id: slugify(fam2) }).id]); });
        const now = memberOf(pid);
        if (!now.includes(f.id)) {
          const leave = now.filter((x) => !(inFile.get(pid) || []).includes(x));
          chg(leave.length ? `Family of ${esc(p0.sku)}: <del>${esc(leave.map((x) => LE((fams.get(x) || {}).name)).join(', '))}</del> → <ins>${esc(LE(f.name))}</ins>` : `${esc(p0.sku)} also in the family <ins>${esc(LE(f.name))}</ins>`,
            () => { const p = edit(pid), l = memberOf(pid).filter((x) => !leave.includes(x)); setFamilies(p, l.includes(p.family_id) ? [p.family_id, ...l.filter((x) => x !== p.family_id), f.id] : [...l, f.id]); mark(pid, 'family_id'); });
        }
        place(pid, f, get(c.ord), get(c.def), chg);
      };
    }
  });

  /* ------------------------------------------------------------ helpers used by the rows */
  function mark(id, field) { if (!touched.has(id)) touched.set(id, new Set()); touched.get(id).add(field); }
  function nameOf(s) { return isRef(s) ? ((cat.media || {})[s.slice(9)] || {}).name || s : s; }
  function noPhoto(x) { return `The photo “${x}” was not found. Use a file name from the media library or a full https:// address of a PNG, JPG or WEBP.`; }
  function photo(x, p, li = 'images', mi = 'image_meta') {
    const bare = !/^https?:/i.test(x) && /\.(png|jpe?g|webp)$/i.test(x) ? stem(x) : null;
    let i = p ? (p[li] || []).findIndex((s) => s === x || nameOf(s) === x) : -1;
    if (i < 0 && p && bare) i = (p[li] || []).findIndex((s) => !isRef(s) && stem(s) === bare);
    if (i >= 0) return { src: p[li][i], meta: clone((p[mi] || [])[i] || {}) };
    if (photos.has(x)) { const m = photos.get(x); return { src: m.ref || x, meta: clone({ ...m, ref: undefined }) }; }
    if (bare && photoNames.has(bare)) { const s = photoNames.get(bare); return { src: s, meta: clone(photos.get(s) || {}) }; }
    if (/^https:\/\/\S+\.(png|jpe?g|webp)([?#]\S*)?$/i.test(x)) return { src: x, meta: { src: x, kind: 'photo' } };
    return null;
  }
  function isDefault(p, v) {
    return (p.attributes || []).every((a) => (a.values || []).every((y) => (y.attr ? (v.attrs || {})[y.attr] == null || ((v.attrs || {})[y.attr] === (y.on || 'yes')) === !!y.default_on : !y.default || (v.attrs || {})[a.key] == null || v.attrs[a.key] === y.value)));
  }
  function seo(P, p0, f, l, t, chg, put) {
    if (!t) return;
    const v = ((p0 || {}).seo || {})[f], cur = v && typeof v === 'object' ? v[l] || '' : l === 'en' ? v || '' : '';
    if (t === cur || (!cur && p0 && t.replace(/ \| Metalfabrik$/, ' · Metalfabrik') === autoSeo(p0, f, l))) return;   /* files of the current site write “|” */
    chg(`${f === 'title' ? 'SEO title' : 'Meta description'} ${l.toUpperCase()} → <ins>${esc(t.length > 80 ? t.slice(0, 80) + '…' : t)}</ins>`, put('seo', (p) => { const old = (p.seo || {})[f]; p.seo = { ...(p.seo || {}), [f]: { ...(old && typeof old === 'object' ? old : { en: old || '', lv: '' }), [l]: t } }; }));
  }
  function famEdit(id) { if (fams.get(id) === famBase.get(id) && famBase.has(id)) fams.set(id, clone(famBase.get(id))); return fams.get(id); }
  function memberOf(pid) { const l = []; fams.forEach((f, id) => { if (!f._deleted && (f.configs || []).includes(pid)) l.push(id); }); const p = work.get(pid), m = p && p.family_id; return m && l.includes(m) ? [m, ...l.filter((x) => x !== m)] : l; }
  /* the product is in exactly these families, the first one is its primary family */
  function setFamilies(p, next) {
    memberOf(p.id).filter((x) => !next.includes(x)).forEach((x) => { const o = famEdit(x); o.configs = (o.configs || []).filter((y) => y !== p.id); if (o.default_product_id === p.id) o.default_product_id = o.configs[0] || ''; });
    next.forEach((x) => { const f = famEdit(x); if (!(f.configs || []).includes(p.id)) f.configs = [...(f.configs || []), p.id]; if (!f.default_product_id) f.default_product_id = p.id; });
    p.family_id = next[0] || '';
  }
  /* a new primary family replaces the old one, the other families stay */
  function join(p, fid) { setFamilies(p, [fid, ...memberOf(p.id).filter((x) => x !== p.family_id && x !== fid)]); }
  function place(pid, f, ord, def, chg) {
    const cur = (f.configs || []).indexOf(pid) + 1;
    const n = Number(ord);
    if (ord && Number.isInteger(n) && n > 0) { const w = () => { if (!wish.has(f.id)) wish.set(f.id, new Map()); wish.get(f.id).set(pid, n); }; if (n !== cur) chg(`Place in the family → <ins>${n}</ins>`, w); else w(); }
    const isDef = f.default_product_id === pid;
    if (def && YES.test(def) && !isDef) chg('Default configuration of the family', () => { famEdit(f.id).default_product_id = pid; });
  }

  /* wanted places: products of the file first go to their number, the others keep their order around them */
  wish.forEach((m, fid) => {
    const f = fams.get(fid), cur = f.configs || [];
    const next = cur.map((id, i) => [m.has(id) ? m.get(id) : i + 1, m.has(id) ? 0 : 1, i, id]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map((y) => y[3]);
    if (!same(next, cur)) famEdit(fid).configs = next;
  });
  /* the family fields of a product follow the family lists */
  const moved = new Set(); fams.forEach((f, fid) => { if (f !== famBase.get(fid)) [...(f.configs || []), ...((famBase.get(fid) || {}).configs || [])].forEach((id) => moved.add(id)); });
  moved.forEach((id) => {
    const p = work.get(id); if (!p) return;
    const want = memberOf(id).map((fid) => { const f = fams.get(fid); return { id: fid, order: f.configs.indexOf(id) + 1, is_default: f.default_product_id === id }; }), def = !!(want[0] || {}).is_default;
    if (!same(p.families || [], want) || !!p.is_default_config !== def) { const q = edit(id); q.families = want; q.is_default_config = def; mark(id, 'families'); mark(id, 'is_default_config'); }
  });
  /* "price from" follows the variation it was taken from, unless the file sets it */
  touched.forEach((set, id) => {
    const p = work.get(id), b = base.get(id); if (!b || set.has('price_from_eur') || ![...set].some((x) => x.startsWith('$price:') || x === 'variations')) return;
    const list = (q) => (q.variations || []).filter((v) => v.enabled !== false && Number(v.price_eur) > 0), src = [p.sku, (b.price_base || {}).sku].map((s) => (b.variations || []).find((v) => v.sku === s && Number(v.price_eur) === Number(b.price_from_eur))).find(Boolean);
    let next = null;
    if (src) next = ((p.variations || []).find((v) => v.sku === src.sku) || {}).price_eur;
    else if (list(b).length && Number(b.price_from_eur) === Math.min(...list(b).map((v) => Number(v.price_eur)))) next = Math.min(...list(p).map((v) => Number(v.price_eur)));
    if (next != null && isFinite(next) && Number(next) !== Number(p.price_from_eur)) { p.price_from_eur = Number(next); mark(id, 'price_from_eur'); }
  });

  const count = (s) => rows.filter((r) => r.status === s).length;
  return {
    rows, ignored, counts: { create: count('create'), update: count('update'), same: count('same'), error: count('error'), warn: rows.filter((r) => r.msgs.some((m) => m[0] === 'warn')).length },
    valid: count('create') + count('update'), products: touched.size,
    created: [...touched.keys()].filter((id) => !base.has(id)).length,
    /* writes the changed fields into the demo store */
    apply(st) {
      st.products = st.products || {}; st.families = st.families || {};
      const prices = new Map();
      touched.forEach((set, id) => {
        const p = work.get(id), b = base.get(id);
        if (!b) { st.products[id] = clone(p); prices.set(id, p.price_from_eur); return; }
        const pt = Object.assign({}, st.products[id] || {}), fields = [...set].filter((f) => f[0] !== '$'), vp = [...set].filter((f) => f.startsWith('$price:')).map((f) => f.slice(7));
        fields.forEach((f) => { pt[f] = clone(p[f]); });
        if (set.has('slug') && !b._new && !pt._orig_slug) pt._orig_slug = b.slug;
        if (set.has('variations')) { delete pt.variation_prices; }
        else if (vp.length) {
          const m = Object.fromEntries(vp.map((s) => [s, (p.variations.find((v) => v.sku === s) || {}).price_eur]));
          pt.variation_prices = Object.assign({}, pt.variation_prices || {}, m);
          if (pt.variations) pt.variations = pt.variations.map((v) => (m[v.sku] != null ? Object.assign({}, v, { price_eur: m[v.sku] }) : v));
        }
        if (set.has('price_from_eur')) prices.set(id, p.price_from_eur);
        st.products[id] = pt;
      });
      fams.forEach((f, id) => { if (f !== famBase.get(id)) st.families[id] = Object.assign({}, st.families[id] || {}, clone(f)); });
      followCategoryPrices(st, cat.cats, cat.prods, prices);
    },
  };
}

/* ------------------------------------------------------------ SEO texts the site makes by itself (the same rule as the product editor) */
export function autoSeo(p, f, l) {
  if (f === 'title') return `${L(p.name, l) || LE(p.name)} · Metalfabrik`;
  const b = ((p.description_blocks || {})[l] || []).find((x) => x.t === 'p'), t = String(b ? b.x : plainOf(p, l)).replace(/\s+/g, ' ').trim();
  return t.length > 155 ? t.slice(0, 155).replace(/\s+\S*$/, '') + '…' : t;
}

/* ------------------------------------------------------------ export */
export function sheetsOf(cat) {
  const live = cat.prods.filter((p) => !p._deleted), names = optionNames(live), byId = new Map(live.map((p) => [p.id, p]));
  const famOf = (p) => cat.fams.find((f) => f.id === p.family_id);
  const famsOf = (p) => [famOf(p), ...cat.fams.filter((f) => f.id !== p.family_id && !f._deleted && (f.configs || []).includes(p.id))].filter(Boolean);
  const file = (s) => (isRef(s) ? ((cat.media || {})[s.slice(9)] || {}).name || '' : s);
  const catN = (id) => LE((cat.cats.find((c) => c.id === id) || {}).name) || id;
  const nA = Math.max(4, ...live.map((p) => (p.attributes || []).length));
  const seoV = (p, f, l) => { const v = (p.seo || {})[f]; return (v && typeof v === 'object' ? v[l] : l === 'en' ? v : '') || ''; };
  const aHead = []; for (let i = 1; i <= nA; i++) ['name EN', 'name LV', 'values EN', 'values LV', 'display', 'select', 'used for variations', 'visible on product page'].forEach((x) => aHead.push(`Attribute ${i} ${x}`));
  const pHead = ['ID (system)', 'Type', 'SKU', 'Slug', 'Status', 'Name EN', 'Name LV', 'Family', 'Default in family', 'Order in family', 'Families (ID:order:default)', 'Configuration label EN', 'Configuration label LV', 'Categories (primary first)', 'Tags', 'Regular price EUR excl. VAT (from)', 'Description EN (plain text)', 'Description LV (plain text)', 'Materials', 'Colour palettes', ...aHead,
    'Images (1 main, 2 hover, 3-10 gallery)', 'Project images', ...DL.map(([, l]) => `Download: ${l}`), 'Download: 3D files (restricted, _r)', 'Related products (SKU)'];
  const products = [pHead, ...live.map((p) => {
    const f = famOf(p), d = p.downloads || {}, used = new Set((p.variations || []).flatMap((v) => Object.keys(v.attrs || {})));
    const a = []; for (let i = 0; i < nA; i++) { const o = (p.attributes || [])[i]; a.push(...(o ? [L(o.name, 'en'), L(o.name, 'lv'), o.values.map((v) => L(v.label, 'en')).join(SEP), o.values.map((v) => L(v.label, 'lv') || L(v.label, 'en')).join(SEP), o.display === 'swatch' ? 'photo + text' : 'text', o.select === 'multi' ? 'multi' : 'single', used.has(o.key) || o.variation || o.values.some((v) => used.has(v.attr)) ? '1' : '0', o.visible === false ? '0' : '1'] : ['', '', '', '', '', '', '', ''])); }
    return [sysId(p), (p.variations || []).length ? 'variable' : 'simple', p.sku, p.slug, p.status === 'draft' ? 'draft' : 'publish', L(p.name, 'en'), L(p.name, 'lv'), f ? LE(f.name) : '', f ? (f.default_product_id === p.id ? '1' : '0') : '', f ? String((f.configs || []).indexOf(p.id) + 1 || '') : '', famsOf(p).map((x) => `${x.id}:${x.configs.indexOf(p.id) + 1}:${x.default_product_id === p.id ? 1 : 0}`).join(SEP), L(p.config_label, 'en'), L(p.config_label, 'lv'), (p.categories || []).map(catN).join(SEP), (p.tags || []).join(SEP), two(p.price_from_eur), plainOf(p, 'en'), plainOf(p, 'lv'), (p.materials || []).join(SEP), palettesFor(p.materials).join(SEP), ...a,
      (p.images || []).map(file).join(SEP), (p.project_images || []).map(file).join(SEP), ...DL.map(([k]) => (d[k] ? (isRef(d[k].url) ? d[k].file : d[k].url || d[k].file || '') : '')), (d.files_3d || []).map((x) => x.file || LE(x.name)).join(SEP), (p.related || []).map((r) => (byId.get(r) || {}).sku).filter(Boolean).join(SEP)];
  })];
  const keys = [...names.col.keys()];
  const variations = [['Variation ID (system)', 'Parent ID (system)', 'Parent SKU', 'Variation SKU', 'Regular price EUR excl. VAT', 'Enabled', 'Weight (kg)', 'Length (cm)', 'Width (cm)', 'Height (cm)', ...keys.map((k) => `Attribute: ${names.col.get(k)}`), 'Variation image'],
    ...live.flatMap((p) => (p.variations || []).map((v) => { const m = v.dimensions || {}; return [String(v.old_id || ''), sysId(p), p.sku, v.sku || '', two(v.price_eur), v.enabled === false ? '0' : '1', String(v.weight || ''), String(m.length || ''), String(m.width || ''), String(m.height || ''), ...keys.map((k) => valueLabel(p, k, (v.attrs || {})[k], names)), file(v.image || '')]; }))];
  const families = [['Family ID', 'Family name EN', 'Family name LV', 'Product ID (system)', 'Product SKU', 'Order in family', 'Default in family'],
    ...cat.fams.flatMap((f) => (f.configs || []).filter((id) => byId.has(id)).map((id, i) => [f.id, L(f.name, 'en'), L(f.name, 'lv') || L(f.name, 'en'), sysId(byId.get(id)), byId.get(id).sku, String(i + 1), f.default_product_id === id ? '1' : '0']))];
  const seo = [['ID (system)', 'SKU', 'Language', 'URL slug', 'SEO title', 'Meta description'], ...live.flatMap((p) => ['en', 'lv'].map((l) => [sysId(p), p.sku, l.toUpperCase(), p.slug, seoV(p, 'title', l) || autoSeo(p, 'title', l), seoV(p, 'description', l) || autoSeo(p, 'description', l)]))];
  const seen = new Set();
  const prices = [['SKU', 'Product (for information)', 'Regular price EUR excl. VAT'], ...live.flatMap((p) => ((p.variations || []).length ? p.variations.map((v) => [v.sku, LE(p.name), two(v.price_eur)]) : [[p.sku, LE(p.name), two(p.price_from_eur)]])).filter((r) => r[0] && !seen.has(r[0]) && seen.add(r[0]))];
  const descriptions = [['ID (system)', 'SKU', 'Description EN (plain text)', 'Description LV (plain text)'], ...live.map((p) => [sysId(p), p.sku, plainOf(p, 'en'), plainOf(p, 'lv')])];
  const fresh = [pHead.filter((h) => !/^(ID \(system\)|Colour palettes|Slug|Families \(ID:order:default\))$/.test(h) && !/^Attribute [3-9]/.test(h))];
  const howto = [['Column', 'How to fill it in'], ['SKU', 'Required, unique. Keep the column formatted as Text.'], ['Name EN', 'Required.'], ['Status', 'draft or publish. A product needs a category, a family and a price to be published.'], ['Family', 'Name of an existing product family, for example ' + LE((cat.fams[0] || {}).name) + '.'], ['Categories (primary first)', 'Names separated by |, for example ' + cat.cats.slice(0, 2).map((c) => LE(c.name)).join(' | ')], ['Regular price EUR excl. VAT (from)', 'Format 0.00'], ['Description EN (plain text)', 'A line break starts a new paragraph, a line that starts with • or - becomes a list item. No HTML.'], ['Materials', MATS.join(' | ') + '. The colour palettes follow from them.'], ['Attribute 1 values EN', '2 to 13 values separated by |'], ['Images', 'Full https:// addresses or file names from the media library, separated by |'], ['Download: …', 'A full https:// address or a file name from the media library']];
  return { products, variations, families, seo, prices, descriptions, fresh, howto };
}

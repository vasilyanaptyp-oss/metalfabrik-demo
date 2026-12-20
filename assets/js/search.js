/* Metalfabrik demo · search.js (owner: builder-catalog-search)
 * One index across products (SKU incl. every configuration / variation code, name, category names and
 * descriptions, description, options, tags), categories, blog posts, footer pages and landing pages.
 * Instant, accent-insensitive (ā = a), EN and LV at once, matches highlighted.
 *
 * Index: site/data/search-index.json ({v, docs:[…]}, see REQUESTS.md); if missing it is built at runtime
 * from data/products.json (+ products.sample.json), data/categories.json, content/pages.json, content/blog.json.
 *
 * Header: <form data-mf-search action="search.html"><input type="search" name="q"></form> gets an ARIA
 * combobox with grouped suggestions (↑ ↓ Enter Esc). Results page: <div data-mf-search-page> (search.html).
 * API (exports, also window.MF.search): load(), query(q, {type}), highlight(text, q), attach(form)
 */
import { t, tn, tr, lang, onLang, price, siteUrl, getJSON, getProducts } from './i18n.js';
import { urls } from './breadcrumbs.js';

// ---------------------------------------------------------------------------- text utils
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
const ASCII_RE = /^[\x00-\x7f]*$/;
const strip = (s) => { const str = String(s == null ? '' : s); return ASCII_RE.test(str) ? str.toLowerCase() : str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
const normSku = (s) => strip(s).replace(/[\s.\-_/]+/g, '');
const both = (f) => (f == null ? '' : typeof f === 'string' ? f : [f.en, f.lv].filter(Boolean).join('   '));
const plain = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const isWordChar = (ch) => /[\p{L}\p{N}]/u.test(ch || '');
const fmtCodeWbr = (html) => String(html || '').replace(/\.(?=[^.]{2,})/g, '.<wbr>');
const isCarbonCode = (s) => String(s || '').toLowerCase().includes('.carbon.');
const preferCode = (cand, cur, curLen) => {
  const cCar = isCarbonCode(cand), curCar = isCarbonCode(cur);
  if (cCar !== curCar) return cCar;
  return cand.length < curLen;
};

export function tokens(q) {
  const t = strip(q).replace(/[“”"'«»,;:!?()[\]{}]/g, ' ').split(/\s+/).map((x) => x.replace(/^[.\-_/]+|[.\-_/]+$/g, '')).filter(Boolean);
  // "RAL 7016" is written "RAL7016" in the colour data; "50 L" / "80 litres" normalize to "50l" / "80l"
  for (let i = 0; i < t.length - 1; i++) {
    if (t[i] === 'ral' && /^\d{4}$/.test(t[i + 1])) { t.splice(i, 2, 'ral' + t[i + 1]); i--; continue; }
    if (/^\d{2,4}$/.test(t[i]) && /^(l|litres?|liters?|litri|litrs|litru)$/.test(t[i + 1])) { t.splice(i, 2, t[i] + 'l'); i--; }
  }
  return t.slice(0, 8);
}

/** Wrap matches of the query tokens in <mark>, accent-insensitive; returns safe HTML. */
export function highlight(text, q) {
  text = String(text == null ? '' : text);
  const toks = Array.isArray(q) ? q : tokens(q);
  if (!toks.length || !text) return esc(text);
  let n = '';
  const map = [];
  for (let i = 0; i < text.length; i++) {
    const s = strip(text[i]);
    for (let k = 0; k < s.length; k++) { n += s[k]; map.push(i); }
  }
  const ranges = [];
  for (const tk of toks) {
    const shortTk = tk.length <= 2;
    let from = 0;
    let at;
    while ((at = n.indexOf(tk, from)) !== -1) {
      let a = map[at];
      let b = map[at + tk.length - 1] + 1;
      if (shortTk) {
        // enforce word-boundary matching for short tokens (e.g. "en", "c4")
        if ((a > 0 && isWordChar(text[a - 1])) || (b < text.length && isWordChar(text[b]))) {
          from = at + 1;
          continue;
        }
      } else {
        // tint whole words ("Benches", not "Bench|es"); codes stop at the dot ("11221" in 11221.00)
        while (a > 0 && isWordChar(text[a - 1])) a--;
        while (b < text.length && isWordChar(text[b])) b++;
      }
      ranges.push([a, b]);
      from = at + tk.length;
    }
  }
  if (!ranges.length) return esc(text);
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [ranges[0]];
  for (const r of ranges.slice(1)) {
    const last = merged[merged.length - 1];
    if (r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push(r);
  }
  let out = '';
  let pos = 0;
  for (const [a, b] of merged) { out += esc(text.slice(pos, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; pos = b; }
  return out + esc(text.slice(pos));
}

function findTokenPos(hay, tk) {
  if (!tk) return -1;
  if (tk.length > 2) return hay.indexOf(tk);
  let from = 0;
  let at;
  while ((at = hay.indexOf(tk, from)) !== -1) {
    const prevOk = at === 0 || !isWordChar(hay[at - 1]);
    const nextOk = at + tk.length >= hay.length || !isWordChar(hay[at + tk.length]);
    if (prevOk && nextOk) return at;
    from = at + 1;
  }
  return -1;
}

function snippet(text, toks, len) {
  text = String(text || '');
  len = len || 150;
  if (text.length <= len) return text;
  const n = strip(text);
  // anchor on the rarest / longest / numeric query token (e.g. "1090") instead of the earliest offset
  let bestAt = -1;
  let bestRank = -1;
  for (const tk of toks) {
    const i = findTokenPos(n, tk);
    if (i === -1) continue;
    const rank = (/\d/.test(tk) ? 1000 : 0) + tk.length;
    if (rank > bestRank || (rank === bestRank && (bestAt === -1 || i < bestAt))) {
      bestRank = rank;
      bestAt = i;
    }
  }
  if (bestAt < 40) return text.slice(0, len).replace(/\s+\S*$/, '') + '…';
  let start = Math.max(0, bestAt - 50);
  start = text.indexOf(' ', start) + 1 || start;
  const s = text.slice(start, start + len).replace(/\s+\S*$/, '');
  return '…' + s + (start + len < text.length ? '…' : '');
}

// ---------------------------------------------------------------------------- index
let indexPromise = null;
let DOCS = [];

function prepare(d) {
  d._t = strip(both(d.title));
  d._c = (d.codes || [d.sku]).filter(Boolean).map(strip);
  d._cn = d._c.map(normSku);
  d._cat = strip(both(d.cat));
  d._tags = strip((d.tags || []).join(' '));
  d._o = strip(both(d.opts));
  d._x = strip(both(d.text) + ' ' + both(d.catText || d.catdesc));
  d._s = strip(both(d.sub));
  return d;
}

async function buildRuntime() {
  const [products, categories, pages, blog] = await Promise.all([
    getProducts(), getJSON('categories'), getJSON('content/pages'), getJSON('content/blog'),
  ]);
  const cats = Array.isArray(categories) ? categories : [];
  const catById = new Map(cats.map((c) => [c.id, c]));
  const docs = [];
  for (const c of cats) {
    if (c.hidden === true || c.published === false) continue;
    docs.push({ id: 'c:' + c.slug, type: 'category', url: 'category.html?c=' + encodeURIComponent(c.slug), title: c.name, text: c.description, img: c.image, slug: c.slug, tags: [] });
  }
  for (const p of products || []) {
    const pc = (p.categories || []).map((id) => catById.get(id)).filter(Boolean);
    const codes = new Set([p.sku]);
    const opts = { en: [], lv: [] };
    for (const a of p.attributes || []) {
      const vals = a.values || [];
      for (const v of vals) if (v.sku_suffix) codes.add((p.sku || '') + (String(v.sku_suffix).startsWith('.') ? '' : '.') + v.sku_suffix);
      for (const l of ['en', 'lv']) {
        const name = (a.name && (a.name[l] || a.name.en)) || '';
        opts[l].push(name + ': ' + vals.map((v) => (v.label && (v.label[l] || v.label.en)) || '').filter(Boolean).join(', '));
      }
    }
    (p.skus || p.variation_skus || []).forEach((s) => codes.add(s));
    docs.push({
      id: 'p:' + p.id, type: 'product', url: 'product.html?p=' + encodeURIComponent(p.slug || p.id),
      title: p.name, sku: p.sku, codes: [...codes].filter(Boolean),
      cat: { en: pc.map((c) => (c.name && c.name.en) || '').join(' · '), lv: pc.map((c) => (c.name && (c.name.lv || c.name.en)) || '').join(' · ') },
      catText: { en: pc.map((c) => (c.description && c.description.en) || '').join(' '), lv: pc.map((c) => (c.description && (c.description.lv || c.description.en)) || '').join(' ') },
      text: p.description ? { en: plain(p.description.en), lv: plain(p.description.lv || p.description.en) } : null,
      opts: { en: opts.en.join(' · '), lv: opts.lv.join(' · ') },
      tags: [...(p.tags || []), ...(p.materials || [])], img: (p.images || [])[0], price: p.price_from_eur,
      family: p.family_id, def: !!p.is_default_config, config: p.config_label,
    });
  }
  for (const pg of Array.isArray(pages) ? pages : []) {
    docs.push({ id: 'pg:' + pg.slug, type: pg.type === 'landing' ? 'landing' : 'page', url: 'page.html?p=' + encodeURIComponent(pg.slug), title: pg.title, text: { en: pg.text_en || plain(pg.body && pg.body.en), lv: pg.text_lv || plain(pg.body && pg.body.lv) }, tags: pg.tags || [] });
  }
  for (const b of Array.isArray(blog) ? blog : []) {
    const bTags = Array.isArray(b.tags) ? b.tags : [...((b.tags && b.tags.en) || []), ...((b.tags && b.tags.lv) || [])];
    const bCats = b.categories ? [...((b.categories.en) || []), ...((b.categories.lv) || [])] : [];
    docs.push({ id: 'b:' + b.slug, type: 'blog', url: 'blog.html?p=' + encodeURIComponent(b.slug), title: b.title, text: { en: b.text_en || plain(b.body && b.body.en), lv: b.text_lv || plain(b.body && b.body.lv) }, excerpt: b.excerpt, tags: [...bTags, ...bCats], img: b.image, date: b.date });
  }
  return docs;
}

export function load() {
  if (!indexPromise) {
    indexPromise = (async () => {
      const pre = await getJSON('search-index');
      TERMS_FILE = (pre && pre.terms) || 'search-full.json'; // builder-data's full-text companion (word lists per doc)
      let docs = pre && Array.isArray(pre.docs) && pre.docs.length ? pre.docs : null;
      if (!docs) docs = await buildRuntime();
      // content may be newer than the pre-built index: add pages/blog that are missing
      if (pre && docs === pre.docs && !docs.some((d) => d.type === 'blog' || d.type === 'page')) {
        const extra = (await buildRuntime()).filter((d) => d.type === 'blog' || d.type === 'page' || d.type === 'landing');
        docs = docs.concat(extra);
      }
      // product docs without their own category text get it from the category docs (keeps the index small)
      const catText = new Map(docs.filter((d) => d.type === 'category').map((d) => [strip((d.title && d.title.en) || ''), d.text]));
      docs.forEach((d) => {
        if (d.type !== 'product' || d.catText || d.catdesc || !d.cat) return;
        const names = String(d.cat.en || '').split(' · ');
        const en = names.map((n) => (catText.get(strip(n)) || {}).en || '').join(' ');
        const lv = names.map((n) => { const x = catText.get(strip(n)) || {}; return x.lv || x.en || ''; }).join(' ');
        if (en.trim()) d.catText = { en, lv };
      });
      DOCS = docs.map(prepare);
      return DOCS;
    })().catch((e) => { console.warn('search index', e); DOCS = []; return DOCS; });
  }
  return indexPromise;
}

// ---------------------------------------------------------------------------- scoring
function wordStart(hay, tk) {
  const i = hay.indexOf(tk);
  if (i === -1) return -1;
  if (i === 0 || /[\s.\-/(·]/.test(hay[i - 1])) return 2;
  const j = hay.indexOf(' ' + tk);
  return j !== -1 ? 2 : 1;
}

/** Spelling variants of one query token: galvanised ↔ galvanized, colour ↔ color, plural → singular. */
function variants(tk) {
  const v = new Set([tk]);
  if (/is(e|ed|es|ing|ation|ations)$/.test(tk)) v.add(tk.replace(/is(e|ed|es|ing|ation|ations)$/, 'iz$1'));
  if (/iz(e|ed|es|ing|ation|ations)$/.test(tk)) v.add(tk.replace(/iz(e|ed|es|ing|ation|ations)$/, 'is$1'));
  if (tk.includes('colour')) v.add(tk.replace('colour', 'color'));
  else if (tk.includes('color')) v.add(tk.replace('color', 'colour'));
  if (tk.length >= 5 && !/\d/.test(tk)) {
    if (tk.endsWith('ies')) v.add(tk.slice(0, -3) + 'y');
    else if (tk.endsWith('es')) v.add(tk.slice(0, -2));
    else if (tk.endsWith('s') && !tk.endsWith('ss')) v.add(tk.slice(0, -1));
  }
  const cap = tk.match(/^(\d{2,4})l$/);
  if (cap) {
    const n = cap[1];
    v.add(n + ' l');
    v.add(n + ' litres');
    v.add(n + ' liters');
    v.add(n + ' litre');
    v.add(n + ' liter');
    v.add(n + ' litri');
    v.add(n + ' litrs');
    v.add(n + ' litru');
  }
  return [...v];
}

// ---------------------------------------------------------------------------- full-text term index (lazy)
// data/search-full.json {docs:[{id, w:{en, lv}}]} (builder-data): every word of full descriptions, options,
// specs, page and blog bodies. Loaded after the base index; results refresh when it arrives.
let termsPromise = null;
let TERMS_FILE = null;
let TERMS = null; // {keys: string[], map: Map(term → Set(docId))}
let termsSettled = false; // true once the full-text file has loaded or failed
export const termsReady = () => termsSettled;
/** run fn when the browser is idle (after first paint), so the 0.5 MB full-text file never competes with LCP */
export function whenIdle(fn) {
  if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 1500 });
  else setTimeout(fn, 300);
}
const termListeners = new Set();
export function loadTerms() {
  if (!termsPromise) {
    if (!indexPromise) return Promise.resolve(null);
    termsPromise = indexPromise.then(() => (TERMS_FILE ? getJSON(String(TERMS_FILE).replace(/\.json$/, '')) : null)).then(async (j) => {
      if (!j || !j.docs) return null;
      const map = new Map();
      const put = (term, id) => { let set = map.get(term); if (!set) map.set(term, (set = new Set())); set.add(id); };
      if (j.terms) {
        // term index: {docs:[id…], terms:{term:[docIndex…]}}
        for (const k of Object.keys(j.terms)) map.set(k, new Set(j.terms[k].map((i) => j.docs[i])));
      } else {
        // word lists: {docs:[{id, w:{en, lv}}]} (search-full.json): fold case + diacritics like the query.
        // Built in small slices with a yield between them, so no long task blocks the page (TBT).
        const ascii = /^[\x00-\x7f]*$/;
        const yieldNow = () => new Promise((r) => setTimeout(r, 0));
        let t0 = performance.now();
        for (const d of j.docs) {
          if (!d || !d.id || !d.w) continue;
          for (const raw of Object.values(d.w).join(' ').split(/\s+/)) {
            if (!raw) continue;
            const w = ascii.test(raw) ? raw.toLowerCase() : strip(raw);
            put(w, d.id);
            if (/[a-z][0-9]|[0-9][a-z]/.test(w)) w.split(/(?<=[a-z])(?=[0-9])|(?<=[0-9])(?=[a-z])/).forEach((x) => x.length > 1 && put(x, d.id));
          }
          if (performance.now() - t0 > 12) { await yieldNow(); t0 = performance.now(); }
        }
      }
      // colour palettes by material (spec 1.3): "RAL 7016", "anthracite" find every product made in that material
      try {
        const pal = await getJSON('palettes');
        if (pal) {
          for (const key of Object.keys(pal)) {
            const g = pal[key] || {};
            const words = new Set();
            const add = (txt) => strip(typeof txt === 'object' && txt ? Object.values(txt).join(' ') : txt || '').split(/[^a-z0-9]+/).forEach((w) => { if (w.length > 1) words.add(w); });
            (g.ral || []).forEach((c) => { add(c); const m = String(c).match(/\d{4}/); if (m) words.add(m[0]); });
            (g.groups || []).forEach((gr) => (gr.colors || []).forEach((c) => { add(c.code); add(c.name); const m = String(c.code || '').match(/\d{4}/); if (m) words.add(m[0]); }));
            if (!words.size) continue;
            const ids = DOCS.filter((d) => d.type === 'product' && (d.tags || []).includes(key)).map((d) => d.id);
            words.forEach((w) => ids.forEach((id) => put(w, id)));
          }
        }
      } catch (e) {}
      TERMS = { keys: [...map.keys()], map };
      termsSettled = true;
      termListeners.forEach((fn) => { try { fn(); } catch (e) {} });
      return TERMS;
    }).catch(() => null).then((r) => { if (!r) { termsSettled = true; termListeners.forEach((fn) => { try { fn(); } catch (e) {} }); } return r; });
  }
  return termsPromise;
}
export function onTerms(fn) { termListeners.add(fn); return () => termListeners.delete(fn); }

/** docId → score for one query token from the term index (exact word 10, word prefix 6). */
function termHits(tk) {
  const hits = new Map();
  if (!TERMS) return hits;
  const add = (term, sc) => { const set = TERMS.map.get(term); if (set) set.forEach((id) => { if ((hits.get(id) || 0) < sc) hits.set(id, sc); }); };
  for (const v of variants(tk)) {
    add(v, 10);
    if (v.length >= 3) for (const k of TERMS.keys) if (k.length > v.length && k.startsWith(v)) add(k, 6);
  }
  // "80l" / "50 L" metric capacity: match docs containing BOTH "<n>" and a litre word (without matching "80 cm")
  const cap = tk.match(/^(\d{2,4})l$/);
  if (cap) {
    const numSet = TERMS.map.get(cap[1]);
    if (numSet) {
      const litIds = new Set();
      for (const w of ['litre', 'litres', 'liter', 'liters', 'litri', 'litrs', 'litru', 'tilpums', 'volume']) {
        const s = TERMS.map.get(w);
        if (s) s.forEach((id) => litIds.add(id));
      }
      numSet.forEach((id) => { if (litIds.has(id) && (hits.get(id) || 0) < 10) hits.set(id, 10); });
    }
  }
  // "pick-up" typed as one token but stored as parts: every part must hit the same doc
  if (!hits.size && /[.\-']/.test(tk)) {
    const parts = tk.split(/[.\-']/).filter((x) => x.length >= 2 || /\d/.test(x));
    if (parts.length > 1) {
      const sets = parts.map((pt) => termHits(pt));
      sets[0].forEach((sc, id) => { if (sets.every((m) => m.has(id))) hits.set(id, 6); });
    }
  }
  return hits;
}

function scoreDoc(d, toks, phrase, full) {
  let total = 0;
  let code = null;
  let codeScore = 0;
  const codesRaw = d.codes || [d.sku];
  // check combined separator-normalized SKU query (e.g. "11221 05" -> "1122105" matching "11221.05")
  let comboMatched = false;
  if (toks.length >= 2 && toks.every((x) => /^[a-z0-9.\-_/]+$/i.test(x)) && /\d/.test(toks[0])) {
    const qNorm = toks.map(normSku).join('');
    if (qNorm.length >= 5) {
      let bestCombo = 0;
      let bestLen = Infinity;
      let bestCode = null;
      let bestCodeLower = '';
      for (let ci = 0; ci < d._cn.length; ci++) {
        const cn = d._cn[ci];
        let s = 0;
        if (cn === qNorm) s = 145;
        else if (cn.startsWith(qNorm)) s = 110;
        if (s > bestCombo || (s === bestCombo && s > 0 && preferCode(d._c[ci], bestCodeLower, bestLen))) {
          bestCombo = s;
          bestLen = cn.length;
          bestCode = codesRaw[ci];
          bestCodeLower = d._c[ci];
        }
      }
      if (bestCombo > 0) {
        comboMatched = true;
        code = bestCode;
        codeScore = bestCombo;
        total += bestCombo;
      }
    }
  }
  if (!comboMatched) {
    for (let ti = 0; ti < toks.length; ti++) {
      const tk = toks[ti];
      const tkNorm = normSku(tk);
      const isSkuLike = /[\d.\-_]/.test(tk) && tkNorm.length >= 3;
      let best = 0;
      let bestCodeLen = Infinity;
      let bestCodeLower = '';
      for (let ci = 0; ci < d._c.length; ci++) {
        const c = d._c[ci];
        const cn = d._cn[ci];
        let s = 0;
        if (c === tk || (isSkuLike && cn === tkNorm)) s = 140;
        else if (c.startsWith(tk) || (isSkuLike && cn.startsWith(tkNorm))) s = tkNorm.length >= 3 ? 90 : 30;
        else if (tkNorm.length >= 3 && (c.includes(tk) || (isSkuLike && cn.includes(tkNorm)))) s = 45;
        if (s > best || (s > 0 && s === best && preferCode(c, bestCodeLower, bestCodeLen))) {
          best = s;
          bestCodeLen = c.length;
          bestCodeLower = c;
          if ((s > codeScore || (s === codeScore && preferCode(c, code || '', (code || '').length || Infinity))) && (ci > 0 || s >= 90)) {
            code = codesRaw[ci];
            codeScore = s;
          }
        }
      }
      const short = tk.length < 2;
      for (const v of variants(tk)) {
        const ws = (hay, a, b) => { const m = wordStart(hay, v); return m === 2 ? a : m === 1 && !short ? b : 0; };
        best = Math.max(best, ws(d._t, 60, 30), ws(d._s || '', 34, 16));
        if (!short) best = Math.max(best, ws(d._cat, 26, 12), ws(d._tags, 22, 10), ws(d._o, 14, 7), ws(d._x, 7, 3));
      }
      if (!best && full) best = full[ti].get(d.id) || 0; // full description / options / page body
      if (!best) return null; // every token must match somewhere
      total += best;
    }
  }
  if (phrase.length > 2 && d._t.includes(phrase)) total += 40;
  if (d.type === 'category' && d._t === phrase) total += 80;
  if (d.type === 'product') {
    const skuLow = strip(d.sku || '');
    const pLow = strip(phrase);
    if (/\d/.test(pLow) && skuLow) {
      if (skuLow === pLow || skuLow.startsWith(pLow + '.')) total += 8;
      if (/\.solar$/.test(skuLow)) total += 6;
      else if (/\.solar\./.test(skuLow)) total += 4;
    }
    if (d.def) total += 4;
    total += 2;
  }
  return { score: total, code };
}

export async function query(q, opts) {
  opts = opts || {};
  await load();
  if (opts.full) await loadTerms(); // otherwise callers start it on idle and re-run on onTerms()
  const toks = tokens(q);
  if (!toks.length) return [];
  const phrase = toks.join(' ');
  const full = TERMS ? toks.map(termHits) : null;
  const out = [];
  for (const d of DOCS) {
    if (opts.type && opts.type !== 'all' && typeOf(d) !== opts.type) continue;
    const r = scoreDoc(d, toks, phrase, full);
    if (r) out.push({ doc: d, score: r.score, code: r.code });
  }
  out.sort((a, b) => b.score - a.score || natCmp(a.doc.sku || tr(a.doc.title), b.doc.sku || tr(b.doc.title)));
  return out;
}
const typeOf = (d) => (d.type === 'landing' ? 'page' : d.type);

// ---------------------------------------------------------------------------- shared result markup
const mfIcon = (name, cls) => (window.MF && typeof window.MF.icon === 'function'
  ? window.MF.icon(name, cls || '')
  : `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="${siteUrl('assets/img/site/icons.svg')}#${name}"/></svg>`);
const ICON = {
  get arrow() { return mfIcon('arrow-right', 'icon--sm icon--move'); },
  get search() { return mfIcon('magnifying-glass'); },
  get doc() { return mfIcon('file-text'); },
  get grid() { return mfIcon('squares-four'); },
};
const href = (d) => siteUrl(d.url);
function productHref(r) {
  const d = r.doc;
  const base = href(d);
  if (d.type === 'product' && r.code && d.sku && String(r.code).toUpperCase() !== String(d.sku).toUpperCase()) {
    return base + (base.includes('?') ? '&' : '?') + 'sku=' + encodeURIComponent(r.code);
  }
  return base;
}
function isVariationMatch(r) {
  const d = r.doc;
  return d.type === 'product' && !!r.code && !!d.sku && String(r.code).toUpperCase() !== String(d.sku).toUpperCase();
}
const imgTag = (src, cls, w, h, eager, isFirst) => {
  if (!src) return `<span class="${cls.split(' ')[0]} ${cls.split(' ')[0]}--none" aria-hidden="true">${ICON.grid}</span>`;
  const load = isFirst ? ' fetchpriority="high"' : (eager ? '' : ' loading="lazy"');
  const img = `<img class="${cls}" src="${esc(siteUrl(src))}" alt="" width="${w}" height="${h}"${load} decoding="async">`;
  if (/-480\.webp$/i.test(src) && src.includes('assets/img/products/')) {
    return `<picture><source type="image/avif" srcset="${esc(siteUrl(src.replace(/\.webp$/i, '.avif')))}">${img}</picture>`;
  }
  return img;
};
function typeLabel(d) {
  const map = {
    product: 'search.type.productOne',
    page: 'search.type.pageOne',
    landing: 'search.type.pageOne',
    category: 'search.type.categoryOne',
    blog: 'search.type.blogOne',
  };
  return t(map[d.type] || ('search.type.' + d.type));
}
/** product code for display: "Bench 11209" (data glitch) → "11209"; "11210.SOLAR.BENCH" stays */
function codeOf(r) {
  const raw = String((r && r.doc && r.doc.sku) || (r && r.code) || '');
  const m = raw.match(/\d{4,6}(?:\.[A-Za-z0-9-]+)*/);
  return m ? m[0] : raw;
}
/** a config label worth showing: not a bare number, not already part of the code */
function goodSub(d) {
  const sub = tr(d.sub);
  return !!sub && !/^\d+$/.test(sub) && !String(d.sku || '').toLowerCase().includes(sub.toLowerCase());
}
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "Bench 11221.01" + config label "With backrest" → "Bench · With backrest" (the code is already shown big). */
function shortName(d, code) {
  const title = tr(d.title);
  let base = title;
  const candidates = [...new Set([String(code || '').trim(), String(d.sku || '').trim()].filter(Boolean))];
  for (const tok of candidates) {
    const re = new RegExp('(?:^|\\s)' + escRe(tok) + '(?:\\.[A-Z0-9-]+)*(?=\\s|$|[.,;:)])', 'gi');
    if (re.test(base)) {
      base = base.replace(re, ' ');
      break;
    }
  }
  base = base.replace(/(?:\s*\.\s*){2,}/g, ' ').replace(/^\s*[.,·\-–]+\s*|\s*[.,·\-–]+\s*$/g, '').replace(/\s{2,}/g, ' ').trim();
  if (!base) base = title;
  const sub = tr(d.sub);
  return goodSub(d) && !base.includes(sub) ? `${base} · ${sub}` : base;
}
const niceTitle = (s) => (s && s.length > 4 && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s);
function metaLine(r) {
  const d = r.doc;
  if (d.type === 'product') {
    const bits = [];
    if (d.cat) bits.push(esc(tr(d.cat).split(' · ')[0]));
    if (d.price) bits.push(`${esc(t('price.from'))} ${esc(price(d.price))}`);
    return bits.join(' · ');
  }
  return esc(typeLabel(d));
}

// ---------------------------------------------------------------------------- header combobox
const SUGGEST = {
  en: ['11210.SOLAR', 'Benches', 'Corten', 'Bike racks', '14202'],
  lv: ['11210.SOLAR', 'Soli', 'Corten', 'Velonovietnes', '14202'],
};
const getSuggest = () => SUGGEST[lang()] || SUGGEST.en;
let uid = 0;

export function attach(form) {
  if (!form || form.__mfSearch) return;
  form.__mfSearch = true;
  const input = form.querySelector('input[name="q"], input[type="search"]');
  if (!input) return;
  if (!form.getAttribute('action')) form.setAttribute('action', siteUrl('search.html'));
  form.setAttribute('role', 'search');
  if (!input.getAttribute('aria-label') && !form.querySelector('label')) input.setAttribute('aria-label', t('search.label'));
  if (!input.getAttribute('placeholder')) input.setAttribute('placeholder', t('search.placeholder'));
  const noSuggest = form.hasAttribute('data-no-suggest');
  // A11y (R07#7): skip combobox ARIA wiring when live suggestions are disabled
  if (noSuggest) {
    form.addEventListener('submit', (e) => {
      if (!input.value.trim() && !form.hasAttribute('data-live')) {
        e.preventDefault();
        location.href = siteUrl('search.html');
      }
    });
    return;
  }
  const id = 'mf-sg-' + (++uid);
  const box = document.createElement('div');
  box.className = 'mf-suggest';
  box.id = id;
  box.setAttribute('role', 'listbox');
  box.setAttribute('aria-label', t('search.suggestions'));
  box.hidden = true;
  form.appendChild(box);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', id);
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  let active = -1;
  let cssOk = false;
  let seq = 0;
  let timer = null;

  const options = () => [...box.querySelectorAll('[role="option"]')];
  function setActive(i) {
    const opts = options();
    if (!opts.length) { active = -1; input.removeAttribute('aria-activedescendant'); return; }
    active = (i + opts.length) % opts.length;
    opts.forEach((o, k) => o.setAttribute('aria-selected', k === active ? 'true' : 'false'));
    input.setAttribute('aria-activedescendant', opts[active].id);
    opts[active].scrollIntoView({ block: 'nearest' });
  }
  function show(on) {
    if (on && !cssOk) { ensureCss().then(() => { cssOk = true; if (document.activeElement === input) show(true); }); return; }
    box.hidden = !on;
    input.setAttribute('aria-expanded', on ? 'true' : 'false');
    form.classList.toggle('is-suggesting', on);
    if (!on) { active = -1; input.removeAttribute('aria-activedescendant'); }
  }
  async function update() {
    const q = input.value.trim();
    const my = ++seq;
    box.setAttribute('aria-label', t('search.suggestions'));
    if (!q) {
      const sug = getSuggest();
      box.innerHTML = `<div role="group" aria-labelledby="${id}-gh-s"><p id="${id}-gh-s" class="mf-suggest__head" role="presentation">${esc(t('search.suggestions'))}</p><div class="mf-suggest__chips" role="presentation">` +
        sug.map((s, i) => `<a role="option" id="${id}-o${i}" class="mf-chip" href="${esc(urls.search(s))}" data-fill="${esc(s)}" aria-selected="false">${esc(s)}</a>`).join('') + '</div></div>';
      await ensureCss();
      cssOk = true;
      if (my !== seq) return;
      show(document.activeElement === input || form.contains(document.activeElement));
      return;
    }
    const [res] = await Promise.all([query(q), ensureCss()]);
    cssOk = true;
    if (my !== seq) return;
    const toks = tokens(q);
    const prods = res.filter((r) => r.doc.type === 'product').slice(0, 5);
    const cats = res.filter((r) => r.doc.type === 'category').slice(0, 3);
    const other = res.filter((r) => r.doc.type !== 'product' && r.doc.type !== 'category').slice(0, 3);
    const shownCount = prods.length + cats.length + other.length;
    let k = 0;
    const opt = (r, body) => `<a role="option" id="${id}-o${k++}" class="mf-suggest__opt mf-suggest__opt--${r.doc.type}" href="${esc(productHref(r))}" aria-selected="false">${body}</a>`;
    let html = '';
    if (prods.length) {
      html += `<div role="group" aria-labelledby="${id}-gh-p"><p id="${id}-gh-p" class="mf-suggest__head" role="presentation">${esc(t('search.type.product'))}</p>` + prods.map((r) => {
        const varMatch = isVariationMatch(r);
        const titleTxt = tr(r.doc.title);
        const codeTxt = codeOf(r);
        const showCode = !varMatch && codeTxt && !titleTxt.includes(codeTxt);
        const metaParts = [];
        if (showCode) metaParts.push(`<span class="code">${highlight(codeTxt, toks)}</span>`);
        if (varMatch) metaParts.push(esc(t('search.matchedCode', { code: r.code })));
        if (goodSub(r.doc)) metaParts.push(esc(tr(r.doc.sub)));
        if (r.doc.cat) metaParts.push(esc(tr(r.doc.cat).split(' · ')[0]));
        const priceTxt = r.doc.price ? `${t(varMatch ? 'search.modelFrom' : 'price.from')} ${price(r.doc.price)}` : '';
        return opt(r,
          `<span class="mf-suggest__thumb">${imgTag(r.doc.img, 'mf-suggest__img', 112, 112, true)}</span><span class="mf-suggest__txt"><span class="mf-suggest__title">${highlight(titleTxt, toks)}</span>` +
          `<span class="mf-suggest__meta">${metaParts.join(' · ')}</span></span><span class="mf-suggest__price">${esc(priceTxt)}</span>`);
      }).join('') + '</div>';
    }
    if (cats.length) {
      html += `<div role="group" aria-labelledby="${id}-gh-c"><p id="${id}-gh-c" class="mf-suggest__head" role="presentation">${esc(t('search.type.category'))}</p>` + cats.map((r) => opt(r,
        `<span class="mf-suggest__thumb">${imgTag(r.doc.img, 'mf-suggest__img', 112, 112, true)}</span><span class="mf-suggest__txt"><span class="mf-suggest__title">${highlight(tr(r.doc.title), toks)}</span></span>`)).join('') + '</div>';
    }
    if (other.length) {
      html += `<div role="group" aria-labelledby="${id}-gh-o"><p id="${id}-gh-o" class="mf-suggest__head" role="presentation">${esc(t('search.type.page'))} · ${esc(t('search.type.blog'))}</p>` + other.map((r) => {
        const rawT = tr(r.doc.title);
        const dispT = (r.doc.type === 'blog' || r.doc.type === 'landing') ? niceTitle(rawT) : rawT;
        return opt(r,
          `<span class="mf-suggest__thumb"><span class="mf-suggest__img mf-suggest__img--none" aria-hidden="true">${ICON.doc}</span></span><span class="mf-suggest__txt"><span class="mf-suggest__title">${highlight(dispT, toks)}</span><span class="mf-suggest__meta">${esc(typeLabel(r.doc))}</span></span>`);
      }).join('') + '</div>';
    }
    if (!res.length) {
      html = `<div role="presentation"><p class="mf-suggest__none">${esc(t('search.none', { q }))}</p><p class="mf-suggest__hint">${esc(t('search.noneHint'))}</p></div>`;
    } else if (res.length > shownCount) {
      html += `<a role="option" id="${id}-o${k++}" class="mf-suggest__all" href="${esc(urls.search(q))}" aria-selected="false">${esc(tn('search.seeAll', 'search.seeAll1', res.length))} ${ICON.arrow}</a>`;
    }
    box.innerHTML = html;
    if (!termsSettled) whenIdle(loadTerms);
    active = -1;
    show(document.activeElement === input || form.contains(document.activeElement));
  }

  input.addEventListener('focus', () => { ensureCss(); load(); update(); });
  // imported lazily on the first focus/keystroke (layout.js): catch up with the focus that already happened
  if (document.activeElement === input || input.value.trim()) { ensureCss(); load(); update(); }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 90); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (box.hidden) { update(); return; } setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (!box.hidden) setActive(active - 1); }
    else if (e.key === 'Escape') {
      if (!box.hidden) { e.preventDefault(); e.stopPropagation(); show(false); }
      else if (input.value && !form.closest('[data-search-sheet]')) { e.preventDefault(); input.value = ''; }
    } else if (e.key === 'Enter') {
      const o = options()[active];
      if (!box.hidden && o) { e.preventDefault(); go(o); }
    }
  });
  function go(o) {
    if (o.dataset.fill) { input.value = o.dataset.fill; input.focus(); update(); return; }
    location.href = o.href;
  }
  box.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the input
  box.addEventListener('click', (e) => {
    const o = e.target.closest('[role="option"]');
    if (o && o.dataset.fill) { e.preventDefault(); go(o); }
  });
  box.addEventListener('mousemove', (e) => {
    const o = e.target.closest('[role="option"]');
    if (o) { const i = options().indexOf(o); if (i !== active) setActive(i); }
  });
  input.addEventListener('blur', () => setTimeout(() => { if (!form.contains(document.activeElement)) show(false); }, 120));
  form.addEventListener('submit', (e) => {
    if (!input.value.trim()) {
      if (form.hasAttribute('data-live')) { e.preventDefault(); input.focus(); return; }
      e.preventDefault();
      location.href = siteUrl('search.html');
      return;
    }
    if (form.hasAttribute('data-live')) { e.preventDefault(); show(false); }
  });
  onLang(() => { if (!box.hidden) update(); });
  onTerms(() => { if (!box.hidden && input.value.trim()) update(); });
}

function ensureCss() {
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

// ---------------------------------------------------------------------------- results page
const PAGE = 24;
async function initPage(root) {
  const form = root.querySelector('form[data-mf-search]') || document.querySelector('form[data-mf-search-main]');
  const input = form && form.querySelector('input[name="q"]');
  const tabs = root.querySelector('[data-sr-tabs]');
  const barEl = root.querySelector('.sr-bar');
  const list = root.querySelector('[data-sr-results]');
  const status = root.querySelector('[data-sr-status]');
  const heading = root.querySelector('[data-sr-heading]');
  const setSearchMeta = () => {
    const d = document.querySelector('meta[name="description"]');
    if (d) d.setAttribute('content', t('search.meta'));
  };
  setSearchMeta();
  const params = new URLSearchParams(location.search);
  let q = params.get('q') || '';
  let type = params.get('type') || 'all';
  let shown = PAGE;
  let timer = null;
  if (input) { input.value = q; if (!q) input.focus({ preventScroll: true }); }

  let order = null; // ids in the order first shown for this query: never moved when the full text arrives
  let orderQ = null;
  let lastSig = '';
  let lastSlice = '';
  async function run(push, fromTerms) {
    // the results page always searches the full text too, so the same query gives the same count and order
    // on a fresh load, after typing and after a language switch (the header suggestions stay instant on the base index)
    const res = q.trim() ? await query(q, { full: true }) : [];
    if (q.trim()) {
      if (orderQ === q && order) {
        const pos = new Map(order.map((id, i) => [id, i]));
        const known = res.filter((r) => pos.has(r.doc.id)).sort((a, b) => pos.get(a.doc.id) - pos.get(b.doc.id));
        const added = res.filter((r) => !pos.has(r.doc.id));
        res.length = 0; res.push(...known, ...added); // new hits only ever join at the end
      }
      order = res.map((r) => r.doc.id);
      orderQ = q;
    }
    const sig = q + '|' + type + '|' + shown + '|' + lang() + '|' + res.map((r) => r.doc.id).join(',') + '|' + (termsSettled ? '1' : '0');
    if (fromTerms && sig === lastSig) return; // the full text found nothing new: leave the page as it is
    const toks = tokens(q);
    const counts = { all: res.length, product: 0, category: 0, blog: 0, page: 0 };
    res.forEach((r) => { counts[typeOf(r.doc)]++; });
    if (type !== 'all' && !counts[type]) type = 'all';
    const filtered = type === 'all' ? res : res.filter((r) => typeOf(r.doc) === type);
    // URL state
    const u = new URL(location.href);
    if (q) u.searchParams.set('q', q); else u.searchParams.delete('q');
    if (type !== 'all') u.searchParams.set('type', type); else u.searchParams.delete('type');
    history[push ? 'pushState' : 'replaceState'](null, '', u);
    document.title = (q ? `${q} · ` : '') + t('search.title') + ' · Metalfabrik';
    if (heading) heading.textContent = q ? t('search.resultsFor', { q }) : t('search.title');
    // tabs
    if (tabs) {
      const order = ['all', 'product', 'category', 'page', 'blog'];
      tabs.innerHTML = (q && res.length) ? order.filter((k) => k === 'all' || counts[k]).map((k) => `<button type="button" class="mf-tab" data-type="${k}" aria-pressed="${k === type}">${esc(k === 'all' ? t('search.all') : t('search.type.' + k))}<span class="mf-tab__n">${counts[k]}</span></button>`).join('') : '';
    }
    if (status) status.textContent = q ? (res.length ? tn('search.count', 'search.count1', filtered.length) : '') : '';
    const sugChips = () => `<div class="sr-chips">${getSuggest().map((s) => `<a class="mf-chip" href="${esc(urls.search(s))}" data-q="${esc(s)}">${esc(s)}</a>`).join('')}</div>`;
    if (!q.trim()) {
      lastSig = sig;
      if (barEl) barEl.hidden = true;
      list.innerHTML = `<div class="sr-empty"><p class="sr-empty__lead">${esc(t('search.startHint'))}</p>${sugChips()}</div>`;
      return;
    }
    if (!res.length && !termsSettled) {
      // Do NOT set lastSig before returning so settled 0-result queries ALWAYS render .sr-empty
      if (barEl) barEl.hidden = false;
      if (status) status.textContent = t('search.loading');
      list.innerHTML = `<section class="sr-group" aria-hidden="true"><ul class="sr-grid sr-grid--wait">${'<li class="sr-grid__item"><div class="p-card sr-card"><div class="stage p-card__media skeleton"></div><div class="p-card__body"><span class="skeleton">00000</span><span class="skeleton">Bench 00000</span></div></div></li>'.repeat(4)}</ul></section>`;
      loadTerms();
      return;
    }
    lastSig = sig;
    if (barEl) barEl.hidden = !res.length;
    if (!res.length) {
      list.innerHTML = `<div class="sr-empty">
        <p class="sr-empty__lead">${esc(t('search.none', { q }))}</p>
        <p class="t-muted">${esc(t('search.noneHint'))}</p>
        ${sugChips()}
        <div class="sr-empty__actions">
          <a class="btn btn--ghost" href="${esc(urls.categories())}">${esc(t('search.browseCategories'))}</a>
          <a class="btn btn--ghost" href="${esc(urls.page('contacts'))}">${esc(t('search.contactUs'))}</a>
        </div>
      </div>`;
      return;
    }
    const slice = filtered.slice(0, shown);
    const sliceSig = slice.map((r) => r.doc.id).join(',') + '|' + lang() + '|' + (termsSettled ? '1' : '0');
    if (fromTerms && sliceSig === lastSlice && list.querySelector('.sr-group')) {
      // visible cards unchanged (new hits are further down): only the counts and the "see all" button change
      const more = list.querySelector('.sr-more');
      if (filtered.length > shown) {
        const html = `<button type="button" class="btn btn--ghost btn--lg" data-more>${esc(tn('search.seeAll', 'search.seeAll1', filtered.length))}</button>`;
        if (more) more.innerHTML = html; else list.insertAdjacentHTML('beforeend', `<div class="sr-more">${html}</div>`);
      }
      return;
    }
    lastSlice = sliceSig;
    const prods = slice.filter((r) => r.doc.type === 'product');
    const rest = slice.filter((r) => r.doc.type !== 'product');
    const phraseNorm = strip(q.trim()).replace(/\s+/g, ' ');
    const isExactOrPrefixDoc = (r) => {
      const d = r.doc;
      if (d.type !== 'page' && d.type !== 'landing' && d.type !== 'category') return false;
      const titles = [d.title && d.title.en, d.title && d.title.lv].filter(Boolean).map((s) => strip(s).trim());
      return titles.some((ti) => ti === phraseNorm || (phraseNorm.length >= 3 && ti.startsWith(phraseNorm)));
    };
    const restFirst = rest.some(isExactOrPrefixDoc);
    const prodsItems = prods.map((r, i) => {
      const d = r.doc;
      const varMatch = isVariationMatch(r);
      const why = d.opts && toks.some((tk) => strip(tr(d.opts)).includes(tk)) && !toks.every((tk) => d._t.includes(tk) || d._c.some((c) => c.includes(tk)));
      return `<li class="sr-grid__item" style="--i:${Math.min(i, 8)}"><a class="p-card sr-card" href="${esc(productHref(r))}">
        <div class="stage p-card__media">${imgTag(d.img, 'stage__img p-card__main', 480, 360, i < 4, i === 0)}</div>
        <div class="p-card__body">
          <span class="code p-card__code">${fmtCodeWbr(highlight(codeOf(r), toks))}</span>
          ${varMatch ? `<span class="p-card__meta sr-card__match">${fmtCodeWbr(highlight(t('search.matchedCode', { code: r.code }), toks))}</span>` : ''}
          <span class="p-card__name">${highlight(shortName(d, codeOf(r)), toks)}</span>
          <span class="p-card__meta">${d.cat ? highlight(tr(d.cat).split(' · ')[0], toks) : ''}</span>
          ${why ? `<span class="p-card__meta sr-card__why">${highlight(snippet(tr(d.opts), toks, 90), toks)}</span>` : ''}
          ${d.price ? `<span class="price">${esc(varMatch ? t('search.modelFrom') : t('price.from'))} <b>${esc(price(d.price))}</b> <span class="price__vat">${esc(t('price.exVat'))}</span></span>` : ''}
        </div>
      </a></li>`;
    });
    const deferTail = prodsItems.length > 4;
    const prodsHtml = prods.length
      ? `<section class="sr-group" aria-labelledby="sr-h-p"><h2 class="sr-group__h t-caps" id="sr-h-p">${esc(t('search.type.product'))}</h2><ul class="sr-grid">` +
        (deferTail ? prodsItems.slice(0, 4).join('') : prodsItems.join('')) + '</ul></section>'
      : '';
    const restHtml = rest.length
      ? `<section class="sr-group" aria-labelledby="sr-h-o"><h2 class="sr-group__h t-caps" id="sr-h-o">${esc(t('search.type.category'))} · ${esc(t('search.type.page'))} · ${esc(t('search.type.blog'))}</h2><ul class="sr-list">` +
        rest.map((r) => {
          const d = r.doc;
          const useExcerpt = !!tr(d.excerpt);
          const txt = useExcerpt ? tr(d.excerpt) : (tr(d.text) || '');
          const fbEn = lang() === 'lv' && !!txt && (useExcerpt ? !(d.excerpt && d.excerpt.lv) : !(d.text && d.text.lv));
          const rawTitle = tr(d.title);
          const dispTitle = (d.type === 'blog' || d.type === 'landing') ? niceTitle(rawTitle) : rawTitle;
          return `<li class="sr-row"><a class="sr-row__link" href="${esc(href(d))}">
            <span class="sr-row__thumb">${d.type === 'category' ? imgTag(d.img, 'sr-row__img', 240, 180) : `<span class="sr-row__img sr-row__img--none" aria-hidden="true">${ICON.doc}</span>`}</span>
            <span class="sr-row__body"><span class="sr-row__type t-caps">${esc(typeLabel(d))}</span>
            <span class="sr-row__title">${highlight(dispTitle, toks)}</span>
            ${txt ? `<span class="sr-row__snip"${fbEn ? ' lang="en"' : ''}>${highlight(snippet(txt, toks), toks)}</span>` : ''}</span>
            <span class="sr-row__go" aria-hidden="true">${ICON.arrow}</span></a></li>`;
        }).join('') + '</ul></section>'
      : '';
    let html = restFirst ? restHtml + prodsHtml : prodsHtml + restHtml;
    if (filtered.length > shown) html += `<div class="sr-more"><button type="button" class="btn btn--ghost btn--lg" data-more>${esc(tn('search.seeAll', 'search.seeAll1', filtered.length))}</button></div>`;
    list.innerHTML = html;
    if (deferTail) {
      const mySig = lastSig;
      const tailChunks = [];
      for (let k = 4; k < prodsItems.length; k += 4) tailChunks.push(prodsItems.slice(k, k + 4).join(''));
      const pump = () => {
        if (lastSig !== mySig || !tailChunks.length) return;
        const grid = list.querySelector('.sr-grid');
        if (!grid) return;
        grid.insertAdjacentHTML('beforeend', tailChunks.shift());
        if (tailChunks.length) setTimeout(pump, 16);
      };
      setTimeout(pump, 40);
    }
  }

  if (form) {
    form.setAttribute('data-live', '');
    form.addEventListener('submit', (e) => { e.preventDefault(); q = input.value.trim(); shown = PAGE; run(true); });
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { q = input.value; shown = PAGE; run(false); }, 140); });
  }
  root.addEventListener('click', (e) => {
    const tb = e.target.closest('[data-type]');
    if (tb && tabs && tabs.contains(tb)) { type = tb.dataset.type; shown = PAGE; run(false); return; }
    const more = e.target.closest('[data-more]');
    if (more) { shown += 1000; run(false); return; }
    const chip = e.target.closest('[data-q]');
    if (chip) { e.preventDefault(); q = chip.dataset.q; if (input) input.value = q; shown = PAGE; run(true); }
  });
  window.addEventListener('popstate', () => { const p = new URLSearchParams(location.search); q = p.get('q') || ''; type = p.get('type') || 'all'; if (input) input.value = q; run(false); });
  onLang(() => { setSearchMeta(); run(false); });
  onTerms(() => { if (q.trim()) run(false, true); });
  if (status) status.textContent = q ? t('search.loading') : '';
  await run(false);
  if (!termsSettled) whenIdle(loadTerms); // no query yet: have the full text ready before the first one is typed
}

// ---------------------------------------------------------------------------- boot
function boot() {
  document.querySelectorAll('form[data-mf-search]').forEach(attach);
  const page = document.querySelector('[data-mf-search-page]');
  if (page) initPage(page);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
new MutationObserver((muts) => {
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.matches('form[data-mf-search]')) attach(n);
    n.querySelectorAll && n.querySelectorAll('form[data-mf-search]').forEach(attach);
  }
}).observe(document.documentElement, { childList: true, subtree: true });

const api = { load, loadTerms, onTerms, termsReady, query, highlight, tokens, attach };
window.MF = window.MF || {};
window.MF.search = api;
export default api;

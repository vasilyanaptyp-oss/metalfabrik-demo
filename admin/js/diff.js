/* What changed between two versions of a product: [{key, label, was, now}] or {key, label, both} (html), only fields that differ. */
import { esc, img, L, LE, money, thumbOf, isRef, mediaMeta } from './core.js';
import { blocksToText } from './ui.js';

const NONE = '<span class="muted">Empty</span>';
const txt = (s) => (String(s ?? '').trim() ? esc(s) : NONE);
const SLOTS = { dimensions: 'Dimensions', product_sheet: 'Product sheet', installation: 'Installation scheme', maintenance: 'Maintenance manual', lca: 'LCA certificate' };
const MATERIAL = { steel: 'Steel', pine: 'Pine wood', tropical: 'Tropical wood', corten: 'Corten steel', stainless: 'Stainless steel', aluminium: 'Aluminium' };
export const materialName = (m) => MATERIAL[m] || m;

/* the longest common subsequence of two lists, as [' '|'-'|'+', item] */
function lcs(a, b) {
  const n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { out.push([' ', a[i]]); i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) out.push(['-', a[i++]]); else out.push(['+', b[j++]]); }
  while (i < n) out.push(['-', a[i++]]);
  while (j < m) out.push(['+', b[j++]]);
  return out;
}
const words = (a, b) => {
  const run = []; lcs(a.split(/(\s+)/), b.split(/(\s+)/)).forEach(([k, w]) => { const l = run[run.length - 1]; if (l && l[0] === k) l[1] += w; else run.push([k, w]); });
  return run.map(([k, w]) => (k === '-' ? `<del>${esc(w)}</del>` : k === '+' ? `<ins>${esc(w)}</ins>` : esc(w))).join('');
};
/* texts of several paragraphs: unchanged paragraphs are counted, changed ones are shown with the changed words marked */
function longText(a, b) {
  const A = a.split(/\n+/).map((s) => s.trim()).filter(Boolean), B = b.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const ops = lcs(A, B), out = []; let same = 0;
  const flush = () => { if (same) out.push(`<p class="muted small">${same} unchanged paragraph${same > 1 ? 's' : ''}</p>`); same = 0; };
  for (let i = 0; i < ops.length; i++) {
    if (ops[i][0] === ' ') { same++; continue; }
    flush();
    const del = [], ins = [];
    while (i < ops.length && ops[i][0] !== ' ') { (ops[i][0] === '-' ? del : ins).push(ops[i][1]); i++; }
    i--;
    for (let k = 0; k < Math.max(del.length, ins.length); k++) out.push(`<p>${del[k] != null && ins[k] != null ? words(del[k], ins[k]) : del[k] != null ? `<del>${esc(del[k])}</del>` : `<ins>${esc(ins[k])}</ins>`}</p>`);
  }
  flush();
  return `<div class="vtext">${out.join('')}</div>`;
}
const descOf = (p, l) => {
  const b = (p.description_blocks || {})[l] || [];
  if (b.length) return blocksToText(b);
  return typeof p.description === 'string' ? (l === 'en' ? p.description : '') : String((p.description || {})[l] || '');
};
const plain = (s) => String(s).replace(/[•\-–]\s+/g, '').replace(/\s+/g, ' ').trim();
const fileOf = (s) => (isRef(s) ? (mediaMeta(s) || {}).name || 'uploaded photo' : String(s || '').split('/').pop().replace(/-(480|960|1600)\.webp$/, '.webp'));

export function diffProduct(a, b, ctx) {
  const out = [];
  const add = (key, label, was, now) => out.push({ key, label, was, now });
  const text = (key, label, x, y) => { if (String(x ?? '').trim() !== String(y ?? '').trim()) add(key, label, txt(x), txt(y)); };
  const list = (key, label, x, y) => { if (JSON.stringify(x) !== JSON.stringify(y)) add(key, label, x.length ? x.map(esc).join(', ') : NONE, y.length ? y.map(esc).join(', ') : NONE); };
  /* maps id -> one line of text: only the lines that differ */
  const lines = (key, label, X, Y) => {
    const ids = [...new Set([...X.keys(), ...Y.keys()])].filter((k) => X.get(k) !== Y.get(k));
    const order = !ids.length && [...X.keys()].join('\n') !== [...Y.keys()].join('\n');
    if (order) { add(key, label + ': order', [...X.values()].map(esc).join('<br>'), [...Y.values()].map(esc).join('<br>')); return; }
    if (!ids.length) return;
    const cell = (M) => { const l = ids.map((k) => (M.has(k) ? esc(M.get(k)) : '<span class="muted">not there</span>')); return l.length > 12 ? l.slice(0, 10).join('<br>') + `<details><summary>${l.length - 10} more</summary>${l.slice(10).join('<br>')}</details>` : l.join('<br>'); };
    add(key, `${label} (${ids.length} changed)`, cell(X), cell(Y));
  };
  const st = (p) => (p.status === 'draft' ? 'Draft' : 'Published');
  text('name.en', 'Product name EN', L(a.name, 'en'), L(b.name, 'en'));
  text('name.lv', 'Product name LV', L(a.name, 'lv'), L(b.name, 'lv'));
  text('sku', 'SKU', a.sku, b.sku);
  text('status', 'Status', st(a), st(b));
  if (Number(a.price_from_eur ?? -1) !== Number(b.price_from_eur ?? -1)) add('price', 'Price from', money(a.price_from_eur), money(b.price_from_eur));
  /* the photo of a variation is named only where it is another one in the other version */
  const pic = (p) => new Map((p.variations || []).map((v) => [v.sku, v.image || ''])), pics = [pic(a), pic(b)], newPic = (v) => pics.some((m) => m.has(v.sku) && m.get(v.sku) !== (v.image || ''));
  const vars = (p) => { const M = new Map(); (p.variations || []).forEach((v, i) => { let k = v.sku || `#${i + 1}`; while (M.has(k)) k += ' '; M.set(k, `${v.sku || 'no SKU'}: ${money(v.price_eur)}${v.enabled === false ? ', not available' : ''}${v.image && newPic(v) ? `, photo ${fileOf(v.image)}` : ''}`); }); return M; };
  lines('variations', 'Variations', vars(a), vars(b));
  list('categories', 'Categories', (a.categories || []).map(ctx.cat), (b.categories || []).map(ctx.cat));
  text('family', 'Product family', a.family_id ? ctx.fam(a.family_id) : '', b.family_id ? ctx.fam(b.family_id) : '');
  const others = (p) => (p.families || []).filter((f) => f.id !== p.family_id).map((f) => ctx.fam(f.id) + (f.is_default ? ' (default)' : ''));
  list('families', 'Other families', others(a), others(b));
  text('cfg.en', 'Configuration label EN', L(a.config_label, 'en'), L(b.config_label, 'en'));
  text('cfg.lv', 'Configuration label LV', L(a.config_label, 'lv'), L(b.config_label, 'lv'));
  text('default', 'Default configuration', a.is_default_config ? 'Yes' : 'No', b.is_default_config ? 'Yes' : 'No');
  list('materials', 'Materials', (a.materials || []).map(materialName), (b.materials || []).map(materialName));
  const photos = (key, label, li, mi) => {
    const x = a[li] || [], y = b[li] || [];
    if (JSON.stringify(x) !== JSON.stringify(y)) {
      const strip = (p, other, cls) => (p[li] || []).map((s, i) => `<span class="vph${other.includes(s) ? '' : ' ' + cls}" title="${esc(fileOf(s))}">${img(thumbOf(s, (p[mi] || [])[i]), { w: 96, h: 96, alt: `${i + 1}: ${fileOf(s)}` })}</span>`).join('') || NONE;
      add(key, label, `<div class="vphs">${strip(a, y, 'is-del')}</div>`, `<div class="vphs">${strip(b, x, 'is-ins')}</div>`);
    }
    const alt = (p) => { const M = new Map(); (p[li] || []).forEach((s, i) => { const m = (p[mi] || [])[i] || {}; if (x.includes(s) && y.includes(s)) ['en', 'lv'].forEach((l) => { const v = L(m.alt_text, l) || L(m.alt, l); if (v) M.set(s + l, `${fileOf(s)} ${l.toUpperCase()}: ${v}`); }); }); return M; };
    const A = alt(a), B = alt(b);
    if ([...new Set([...A.keys(), ...B.keys()])].some((k) => A.get(k) !== B.get(k))) lines(key + '.alt', label + ', alt text', A, B);
  };
  photos('images', 'Photos', 'images', 'image_meta');
  photos('projects', 'Project photos', 'project_images', 'project_image_meta');
  const opts = (p) => { const M = new Map(); (p.attributes || []).forEach((o) => { const k = o.key || LE(o.name), n = LE(o.name); M.set(k, `${n}${L(o.name, 'lv') ? ` / ${L(o.name, 'lv')}` : ''}: ${o.display === 'swatch' ? 'photo + text' : 'text only'}, ${o.select === 'multi' ? 'choose several' : 'choose one'}${o.visible === false ? ', hidden' : ''}`);
    (o.values || []).forEach((v) => M.set(k + '|' + (v.value || LE(v.label)), `${n}: ${LE(v.label)}${L(v.label, 'lv') ? ` / ${L(v.label, 'lv')}` : ''}${v.sku_suffix ? `, SKU suffix ${v.sku_suffix}` : ''}${v.price_delta ? `, ${v.price_delta > 0 ? '+' : '−'}${money(Math.abs(v.price_delta))}` : ''}${v.default ? ', default' : ''}${v.image ? `, photo ${fileOf(v.image)}` : ''}`)); }); return M; };
  lines('options', 'Options', opts(a), opts(b));
  ['en', 'lv'].forEach((l) => { const x = descOf(a, l), y = descOf(b, l); if (plain(x) !== plain(y)) out.push({ key: 'desc.' + l, label: `Description ${l.toUpperCase()}`, both: longText(x, y) }); });
  const dls = (p) => { const M = new Map(), d = p.downloads || {}; Object.keys(SLOTS).forEach((k) => { if (d[k]) M.set(k, `${SLOTS[k]}: ${d[k].file || 'file'}`); }); (d.files_3d || []).forEach((f) => M.set('3d' + f.file, `3D file ${f.file || ''}: ${LE(f.name) || ''}${f.restricted === false ? ', open to everyone' : ', restricted'}`)); return M; };
  lines('downloads', 'Downloads', dls(a), dls(b));
  list('related', 'Related products', (a.related || []).map(ctx.prod), (b.related || []).map(ctx.prod));
  list('tags', 'Tags', a.tags || [], b.tags || []);
  text('slug', 'URL slug', a.slug, b.slug);
  const seo = (p, f, l) => { const v = (p.seo || {})[f]; return v && typeof v === 'object' ? v[l] : l === 'en' ? v : ''; };
  [['title', 'SEO title'], ['description', 'Meta description']].forEach(([f, n]) => ['en', 'lv'].forEach((l) => text(`seo.${f}.${l}`, `${n} ${l.toUpperCase()}`, seo(a, f, l), seo(b, f, l))));
  const soc = (p) => { const s = (p.seo || {}).image; return s ? fileOf(s) : ''; }, hid = (p) => ((p.seo || {}).noindex ? 'Yes' : 'No');
  text('seo.image', 'Picture for social networks', soc(a), soc(b)); if (hid(a) !== hid(b)) text('seo.noindex', 'Hidden from search engines', hid(a), hid(b));
  return out;
}

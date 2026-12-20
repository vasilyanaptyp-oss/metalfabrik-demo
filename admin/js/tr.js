/* Translation status of a product: per language, which fields are filled, missing or synced (shared by all languages). */
import { esc, icon } from './core.js';

export const LANGS = [['en', 'English'], ['lv', 'Latvian']];
const has = (f, l) => !!(f && typeof f === 'object' && String(f[l] || '').trim());
const hasDesc = (P, l) => !!(((P.description_blocks || {})[l] || []).length || String((P.description || {})[l] || '').trim());

/** Rows of translatable fields: {key, label, sec, en:{n,of}, lv:{n,of}, auto?} and synced fields: {key, label, sec, synced:true} */
export function trRows(P) {
  const attrs = P.attributes || [];
  const vals = attrs.flatMap((a) => a.values || []);
  const metas = (P.images || []).map((_, i) => (P.image_meta || [])[i] || {});
  const alt = (m, l) => has(m.alt_text, l) || has(m.alt, l);
  const cnt = (list, fn) => ({ en: { n: list.filter((x) => fn(x, 'en')).length, of: list.length }, lv: { n: list.filter((x) => fn(x, 'lv')).length, of: list.length } });
  const one = (fn) => ({ en: { n: fn('en') ? 1 : 0, of: 1 }, lv: { n: fn('lv') ? 1 : 0, of: 1 } });
  const seo = P.seo || {};
  const rows = [
    { key: 'name', label: 'Product name', sec: 'basics', ...one((l) => has(P.name, l)) },
    { key: 'cfg', label: 'Configuration label', sec: 'placement', ...one((l) => has(P.config_label, l)), optional: !has(P.config_label, 'en') && !has(P.config_label, 'lv') },
    { key: 'desc', label: 'Description', sec: 'description', ...one((l) => hasDesc(P, l)) },
    { key: 'opt', label: 'Option names', sec: 'options', ...cnt(attrs, (a, l) => has(a.name, l)) },
    { key: 'val', label: 'Option values', sec: 'options', ...cnt(vals, (v, l) => has(v.label, l)) },
    { key: 'alt', label: 'Photo alt texts', sec: 'photos', ...cnt(metas, alt) },
    { key: 'seo-t', label: 'SEO title', sec: 'seo', ...one((l) => has(seo.title, l)), auto: true },
    { key: 'seo-d', label: 'Meta description', sec: 'seo', ...one((l) => has(seo.description, l)), auto: true },
  ];
  const synced = [
    { key: 'sku', label: 'SKU, prices and variations', sec: 'price' },
    { key: 'place', label: 'Categories and family', sec: 'placement' },
    { key: 'photos', label: 'Photos and their order', sec: 'photos' },
    { key: 'dl', label: 'Downloads and 3D files', sec: 'downloads' },
    { key: 'rel', label: 'Related products and tags', sec: 'related' },
    { key: 'slug', label: 'URL slug', sec: 'seo' },
  ].map((r) => ({ ...r, synced: true }));
  return { rows, synced };
}
/** state of one cell: 'filled' | 'partial' | 'missing' | 'auto' | 'none' */
export function cellState(r, l) {
  const c = r[l];
  if (!c || !c.of) return 'none';
  if (r.optional) return 'none';
  if (c.n >= c.of) return 'filled';
  if (r.auto && !c.n) return 'auto';
  return c.n ? 'partial' : 'missing';
}
export function summary(P, l = 'lv') {
  const { rows } = trRows(P);
  const real = rows.filter((r) => cellState(r, l) !== 'none');
  const missing = real.filter((r) => ['missing', 'partial'].includes(cellState(r, l)));
  return { total: real.length, filled: real.length - missing.length, missing };
}
export function badge(state, r, l, draft = false) {
  const c = r[l] || {};
  const frac = c.of > 1 ? ` ${c.n} of ${c.of}` : '';
  if (draft) return `<span class="badge badge--accent" title="Filled by machine translation: review it">${icon('translate', 'icon--sm')} Machine draft</span>`;
  if (state === 'filled') return `<span class="badge badge--ok">${icon('check', 'icon--sm')} ${c.of > 1 ? `${c.n} of ${c.of}` : 'Filled'}</span>`;
  if (state === 'partial') return `<span class="badge badge--warn">Missing${frac.replace(/^ (\d+) of/, (m, n) => ` ${c.of - Number(n)} of`)}</span>`;
  if (state === 'missing') return '<span class="badge badge--warn">Missing</span>';
  if (state === 'auto') return '<span class="badge" title="Generated from the name and description">Automatic</span>';
  return '<span class="muted small">Not used</span>';
}
export const syncedBadge = () => `<span class="badge">${icon('link', 'icon--sm')} Synced: same in all languages</span>`;
export { esc };

/* Variations from options: every combination of the values of the options that are "used for variations".
   SKU = product SKU + the suffixes of the chosen values, price = price from + their price differences. Pure functions, no screen. */
import { L, LE, round2, slugify } from './core.js';

export const MAX_COMBOS = 300;
export const cleanSuffix = (s) => String(s || '').trim().replace(/\s+/g, '').replace(/^\.+|\.+$/g, '').toUpperCase();
export const suffixIssue = (s) => (/^[A-Z0-9.\-]*$/.test(cleanSuffix(s)) ? '' : 'Use letters, digits, dots and hyphens.');
const unique = (base, taken) => { let k = base; for (let n = 2; taken.has(k); n++) k = `${base}-${n}`; return k; };
/** the id of a value inside its option: the slug of its EN name, never the same twice */
export const valueKey = (a, v) => unique(slugify(L(v.label, 'en')) || 'value', new Set((a.values || []).filter((x) => x !== v).map((x) => x.value)));

/* does an option take part in variations: ticked, or existing variations refer to it */
const keysOf = (vars) => { const s = new Set(); (vars || []).forEach((v) => Object.keys(v.attrs || {}).forEach((k) => s.add(k))); return s; };
export const inVariations = (p, a, used = keysOf(p.variations)) => !!a.variation || (!!a.key && used.has(a.key)) || (a.values || []).some((v) => v.attr && used.has(v.attr));

/* one dimension per single-choice option; for "choose several" one yes / no dimension per value */
function dimensions(p) {
  const used = keysOf(p.variations), out = [];
  (p.attributes || []).forEach((a, ai) => {
    if (!inVariations(p, a, used)) return;
    const vals = (a.values || []).filter((v) => L(v.label, 'en').trim());
    if (a.select === 'multi') vals.forEach((v) => out.push({ key: v.attr || `new:${ai}:${a.values.indexOf(v)}`, name: LE(v.label), a, v, def: v.default ? v.on || 'yes' : v.off || 'no', opts: [{ val: v.off || 'no', label: '', suffix: '', delta: 0 }, { val: v.on || 'yes', label: LE(v.label), suffix: cleanSuffix(v.sku_suffix), delta: Number(v.price_delta) || 0, image: v.image }] }));
    else if (vals.length) { const d = vals.find((v) => v.default) || vals[0]; out.push({ key: a.key || `new:${ai}`, name: LE(a.name), a, def: d.value, opts: vals.map((v) => ({ val: v.value, label: valueName(LE(a.name), LE(v.label)), suffix: cleanSuffix(v.sku_suffix), delta: Number(v.price_delta) || 0, image: v.image })) }); }
  });
  return out;
}

/* "Yes" alone says nothing: "Armrest: Yes" */
export const valueName = (option, value) => (/^(yes|no|jā|nē)$/i.test(String(value).trim()) ? `${option}: ${value}` : value);

/** What "Create variations" would do. fill: {key: value} for options that the existing variations do not have yet. Changes nothing. */
export function comboPlan(p, fill = {}) {
  const dims = dimensions(p), vars = p.variations || [];
  const total = dims.length ? dims.reduce((n, d) => n * d.opts.length, 1) : 0;
  const parts = []; dims.forEach((d) => { const n = LE(d.a.name); const x = parts.find((y) => y.a === d.a); if (x) x.n *= d.opts.length; else parts.push({ a: d.a, name: n || 'Option', n: d.opts.length }); });
  /* options that are new for the variations that exist already */
  const missing = vars.length ? dims.filter((d) => vars.some((v) => (v.attrs || {})[d.key] == null || (v.attrs || {})[d.key] === '')) : [];
  const res = { dims, parts, total, missing, existing: vars.length, rows: [], tooMany: total > MAX_COMBOS };
  if (!total || res.tooMany) return res;
  const id = (o) => dims.map((d) => o[d.key]).join('|');
  const have = new Set(vars.map((v) => id(Object.fromEntries(dims.map((d) => { const x = (v.attrs || {})[d.key]; return [d.key, x == null || x === '' ? fill[d.key] ?? d.def : x]; })))));
  const base = p.price_from_eur == null ? null : Number(p.price_from_eur) - dims.reduce((s, d) => s + (d.opts.find((o) => o.val === d.def) || { delta: 0 }).delta, 0);
  let combos = [[]];
  dims.forEach((d) => { combos = combos.flatMap((c) => d.opts.map((o) => [...c, o])); });
  combos.forEach((c) => {
    const attrs = Object.fromEntries(c.map((o, i) => [dims[i].key, o.val]));
    if (have.has(id(attrs))) return;
    res.rows.push({ attrs, label: c.map((o) => o.label).filter(Boolean).join(' · ') || 'Without extras', sku: [p.sku, ...c.map((o) => o.suffix)].filter(Boolean).join('.'), price: base == null ? null : Math.max(0, round2(base + c.reduce((s, o) => s + o.delta, 0))), image: (c.find((o) => o.image) || {}).image || '' });
  });
  res.exist = total - res.rows.length;
  return res;
}

/** SKUs that cannot stay: used twice here, by another product (taken: Set), or by the product itself (parent: its SKU, '' when an old variation has it already). Returns Map(sku -> message). */
export function skuClashes(skus, taken, parent = '') {
  const seen = new Map(), out = new Map();
  skus.forEach((s) => { if (s) seen.set(s, (seen.get(s) || 0) + 1); });
  seen.forEach((n, s) => { if (n > 1) out.set(s, `${n} variations have the SKU ${s}.`); else if (taken.has(s)) out.set(s, `SKU ${s} belongs to another product.`); else if (parent && s === parent) out.set(s, `${s} is the SKU of the product itself. A variation needs its own.`); });
  return out;
}

/** Adds the rows to the product. rows: from comboPlan, SKU and price may have been edited. */
export function createVariations(p, rows, fill, { keyFor }) {
  const { dims, missing } = comboPlan(p, fill), rename = new Map();
  dims.forEach((d) => {
    if (d.v && !d.v.attr) {   /* "choose several": every value becomes a yes / no part of the variation */
      const taken = keysOf(p.variations); p.attributes.forEach((a) => { if (a.key) taken.add(a.key); (a.values || []).forEach((v) => v.attr && taken.add(v.attr)); });
      d.v.attr = unique(slugify(L(d.v.label, 'en')) || 'extra', taken); d.v.on = 'yes'; d.v.off = 'no'; rename.set(d.key, d.v.attr);
      d.a.derived_from = d.a.values.map((v) => v.attr).filter(Boolean);
    } else if (!d.v) { const k = keyFor(d.a); if (k !== d.key) rename.set(d.key, k); d.a.key = k; }
    d.a.variation = true;
  });
  const real = (k) => rename.get(k) || k;
  (p.variations || []).forEach((v) => missing.forEach((d) => { v.attrs = v.attrs || {}; if (v.attrs[real(d.key)] == null || v.attrs[real(d.key)] === '') v.attrs[real(d.key)] = fill[d.key] ?? d.def; }));
  p.variations = [...(p.variations || []), ...rows.map((r) => ({ sku: r.sku, price_eur: r.price, weight: '', dimensions: { length: '', width: '', height: '' }, attrs: Object.fromEntries(Object.entries(r.attrs).map(([k, x]) => [real(k), x])), image: r.image || '' }))];
  p.product_type = 'variable';
}

/** the variations that use one value (vi) or any value of an option */
export function usersOf(p, a, vi = null) {
  const v = vi == null ? null : a.values[vi];
  return (p.variations || []).filter((x) => { const t = x.attrs || {}; if (!v) return (a.key && t[a.key] != null) || (a.values || []).some((y) => y.attr && t[y.attr] != null); return v.attr ? t[v.attr] === (v.on || 'yes') : !!a.key && t[a.key] === v.value; });
}

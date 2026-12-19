/* Metalfabrik demo · breadcrumbs.js (owner: builder-catalog-search)
 * Breadcrumbs on every internal page, generated from the page hierarchy:
 *   Home / Street furniture / <Category> / <Product>
 * A product can sit in several categories: the trail and "Back to category" use the category the
 * visitor came from (?from=<slug>, then the last category viewed in this tab, then the primary one).
 *
 * API (exports, also window.MF.crumbs and window.MF.urls):
 *   urls.home() .categories() .category(catOrSlug) .product(prodOrSlug, fromSlug?) .search(q) .page(slug) .blog(slug?)
 *   fromParam()                         → ?from= slug or ''
 *   originCategory(product, categories) → category object
 *   backToCategory(product, categories) → {href, label, category}
 *   rememberCategory(slug)              → used by the category page
 *   set(items)                          → items [{label: 'text' | {en,lv} | {key:'nav.home'}, href?}], last = current page
 *   forCategory(cat) / forProduct(product, categories) / forSearch(q) / forPage(title, parent?)
 * Auto mode: any <nav data-mf-crumbs> is filled automatically on category/categories/product/search pages;
 * static pages may add data-crumbs-title="…" (+ data-crumbs-title-lv, data-crumbs-parent="blog").
 */
import { t, tr, onLang, siteUrl, getJSON, getProducts } from './i18n.js';

const FROM_KEY = 'mf_from_cat';
const enc = encodeURIComponent;
const slugOf = (x) => (x && typeof x === 'object' ? (x.slug || x.id) : x) || '';

export const urls = {
  home: () => siteUrl('index.html'),
  categories: () => siteUrl('categories.html'),
  category: (c) => siteUrl('category.html?c=' + enc(slugOf(c))),
  product: (p, from) => siteUrl('product.html?p=' + enc(slugOf(p)) + (from ? '&from=' + enc(slugOf(from)) : '')),
  search: (q) => siteUrl('search.html' + (q ? '?q=' + enc(q) : '')),
  page: (slug) => siteUrl('page.html?p=' + enc(slug)),
  blog: (slug) => siteUrl(slug ? 'blog.html?p=' + enc(slug) : 'blog.html'),
};

const params = () => new URLSearchParams(location.search);
export function fromParam() { return params().get('from') || ''; }

export function rememberCategory(slug) {
  try { sessionStorage.setItem(FROM_KEY, slug); } catch (e) {}
}
function lastCategory() {
  try { return sessionStorage.getItem(FROM_KEY) || ''; } catch (e) { return ''; }
}

function catById(categories, idOrSlug) {
  return (categories || []).find((c) => c.id === idOrSlug || c.slug === idOrSlug);
}

export function originCategory(product, categories) {
  if (!product) return null;
  const own = (product.categories || []).map((id) => catById(categories, id)).filter(Boolean);
  if (!own.length) return null;
  for (const slug of [fromParam(), lastCategory()]) {
    if (!slug) continue;
    const hit = own.find((c) => c.slug === slug || c.id === slug);
    if (hit) return hit;
  }
  return own[0];
}

function categoryUrlWithState(cat) {
  const slug = slugOf(cat);
  const base = urls.category(cat);
  if (fromParam() !== slug) return base;
  try {
    const saved = sessionStorage.getItem('mf_cat_qs_' + slug) || '';
    if (!saved) return base;
    const sp = new URLSearchParams(saved);
    sp.delete('c');
    sp.delete('lang');
    const extra = sp.toString();
    return extra ? base + '&' + extra : base;
  } catch (e) {
    return base;
  }
}

export function backToCategory(product, categories) {
  const cat = originCategory(product, categories);
  if (!cat) return { href: urls.categories(), label: t('nav.allCategories'), category: null };
  return { href: categoryUrlWithState(cat), label: t('nav.backToCategory', { name: tr(cat.name) }), category: cat };
}

// ---------------------------------------------------------------------------
let currentItems = null;
let manual = false;

function labelOf(l) {
  if (l == null) return '';
  if (typeof l === 'object' && l.key) return t(l.key, l.vars);
  return tr(l);
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function ensureHost() {
  const hosts = [...document.querySelectorAll('[data-mf-crumbs]')];
  if (hosts.length) return hosts;
  // a page that renders its own breadcrumbs (e.g. product.js) keeps them: never add a second trail
  if (document.querySelector('[data-breadcrumbs], nav.breadcrumbs, nav[aria-label="Breadcrumb"]')) return [];
  const main = document.querySelector('main');
  if (!main) return [];
  const wrap = document.createElement('div');
  wrap.className = 'container page-top mf-crumbs-wrap';
  wrap.innerHTML = '<nav class="breadcrumbs" data-mf-crumbs></nav>';
  main.prepend(wrap);
  return [wrap.firstElementChild];
}

function trailHtml(items) {
  return '<ol>' + items.map((it, i) => {
    const last = i === items.length - 1;
    const label = esc(labelOf(it.label));
    if (last || !it.href) return `<li${last ? ' aria-current="page"' : ''}>${label}</li>`;
    return `<li><a href="${esc(it.href)}">${label}</a></li>`;
  }).join('') + '</ol>';
}

function canonicalItemUrl(raw) {
  try {
    const u = new URL(raw || location.href, location.href);
    u.searchParams.delete('from');
    u.searchParams.delete('sku');
    return u.href;
  } catch (e) {
    return raw || location.href;
  }
}

function writeLd(items) {
  let ld = document.getElementById('mf-crumbs-ld');
  if (!ld) {
    ld = document.createElement('script');
    ld.type = 'application/ld+json';
    ld.id = 'mf-crumbs-ld';
    document.head.appendChild(ld);
  }
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: labelOf(it.label), item: canonicalItemUrl(it.href) })),
  });
}

function render() {
  if (!currentItems) return;
  const html = trailHtml(currentItems);
  ensureHost().forEach((nav) => {
    nav.classList.add('breadcrumbs');
    nav.setAttribute('aria-label', t('nav.breadcrumb'));
    nav.innerHTML = html;
  });
  writeLd(currentItems);
}

/** Render a trail into a given element (used by product.js). Adds the "Street furniture" level after Home
 *  when the next item is a category, so every page shows the same hierarchy. */
const externalTargets = new Map();
export function renderInto(el, items) {
  if (!el || !Array.isArray(items)) return;
  items = items.slice();
  const isCat = (it) => it && it.href && /category\.html/.test(it.href);
  const hasStreet = items.some((it) => it && it.href && /categories\.html/.test(it.href));
  if (!hasStreet && items.length > 1 && isCat(items[1])) items.splice(1, 0, STREET());
  externalTargets.set(el, items);
  el.classList.add('breadcrumbs');
  if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', t('nav.breadcrumb'));
  el.innerHTML = trailHtml(items);
  writeLd(items);
}

export function set(items, opts) {
  if (!opts || !opts.auto) manual = true;
  currentItems = items;
  render();
}

const HOME = () => ({ label: { key: 'nav.home' }, href: urls.home() });
const STREET = () => ({ label: { key: 'nav.streetFurniture' }, href: urls.categories() });

export function forCategories(opts) { set([HOME(), { label: { key: 'nav.streetFurniture' } }], opts); }
export function forCategory(cat, opts) {
  set([HOME(), STREET(), { label: cat ? cat.name : { key: 'cat.notFound' } }], opts);
}
export function forProduct(product, categories, opts) {
  const cat = originCategory(product, categories);
  const items = [HOME(), STREET()];
  if (cat) items.push({ label: cat.name, href: categoryUrlWithState(cat) });
  items.push({ label: product ? product.name : '' });
  set(items, opts);
}
export function forSearch(q, opts) { set([HOME(), { label: { key: 'search.title' } }], opts); }
export function forPage(title, parent, opts) {
  const items = [HOME()];
  if (parent) items.push(parent);
  items.push({ label: title });
  set(items, opts);
}

// --- auto mode ----------------------------------------------------------------
async function auto() {
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const p = params();
  const A = { auto: true };
  if (page === '' || page === 'index.html') return;
  const host = document.querySelector('[data-mf-crumbs]');
  if (host && host.hasAttribute('data-crumbs-title')) {
    const title = { en: host.getAttribute('data-crumbs-title'), lv: host.getAttribute('data-crumbs-title-lv') || host.getAttribute('data-crumbs-title') };
    const parentKey = host.getAttribute('data-crumbs-parent');
    const parent = parentKey === 'blog' ? { label: { en: 'Blog', lv: 'Blogs' }, href: urls.blog() }
      : parentKey === 'street' ? STREET() : null;
    return forPage(title, parent, A);
  }
  if (page === 'categories.html') return forCategories(A);
  if (page === 'search.html') return forSearch(p.get('q'), A);
  if (page === 'category.html') {
    const cats = (await getJSON('categories')) || [];
    if (manual) return;
    return forCategory(catById(cats, p.get('c')), A);
  }
  if (page === 'product.html') {
    // product.js renders its own trail (MF.breadcrumbs.render / forProduct): never load product data here for it
    if (!document.querySelector('[data-mf-crumbs]') || document.querySelector('[data-crumbs-manual]') || window.MF.productPage) return;
    const key = p.get('p') || p.get('id') || p.get('slug') || p.get('product');
    const [cats, light] = await Promise.all([getJSON('categories'), getJSON('catalog')]);
    const prods = Array.isArray(light) && light.length ? light : await getProducts();
    if (manual) return;
    const prod = (prods || []).find((x) => x.slug === key || String(x.id) === key || x.sku === key);
    if (prod) return forProduct(prod, cats || [], A);
  }
}

onLang(() => {
  render();
  externalTargets.forEach((items, el) => {
    if (el.isConnected) {
      el.innerHTML = trailHtml(items);
      writeLd(items);
    }
  });
});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
else auto();

const api = { urls, fromParam, originCategory, backToCategory, rememberCategory, set, render: renderInto, forCategories, forCategory, forProduct, forSearch, forPage };
window.MF = window.MF || {};
window.MF.crumbs = api;
window.MF.breadcrumbs = api;
window.MF.urls = urls;
export default api;

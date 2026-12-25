/* Metalfabrik admin (demo) · core.js: helpers, data access, demo store, media. */
import { SAMPLE_USERS } from './samples.js';
export const MF = window.MFDemo;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const L = (f, l = 'en') => (f == null ? '' : typeof f === 'string' ? f : f[l] || '');
export const LE = (f, l = 'en') => (f == null ? '' : typeof f === 'string' ? f : f[l] || f.en || '');
export const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
export const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export const money = (n) => {
  if (n == null || n === '' || isNaN(Number(n))) return 'No price';
  const v = Number(n);
  return '€' + v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
};
export const price2 = (n) => (n == null || n === '' || !isFinite(Number(n)) ? '' : Number(n).toFixed(2));
export const round2 = (n) => Math.round(Number(n) * 100) / 100;
export const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
export const uid = (p = 'm') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const today = () => new Date().toISOString().slice(0, 10);
export const debounce = (fn, ms = 160) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many || one + 's'}`;
export function ago(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export const fmtDate = (iso) => (iso ? new Date(iso + (iso.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const kb = (b) => (b == null ? '' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

/* ------------------------------------------------------------ icons (stroke, 24 grid) */
const I = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  arrow: '<path d="M4 12h16M13.5 5.5 20 12l-6.5 6.5"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-1.4-1-1.6-1-2.7 0-.8.7-1.3 1.5-1.3H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11.5" r="1" fill="currentColor"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor"/><circle cx="15" cy="8" r="1" fill="currentColor"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7.5V12l3 2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  euro: '<path d="M18 7a7 7 0 1 0 0 10"/><path d="M4 10h10M4 14h10"/>',
  upload: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  images: '<rect x="7" y="7" width="14" height="14" rx="2"/><path d="M3 15V5a2 2 0 0 1 2-2h10"/><path d="m21 17-4-4-6 6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 1.7-2.5 2-2.5 4"/><path d="M12 17h.01"/>',
  grip: '<circle cx="9" cy="6" r="1.1" fill="currentColor"/><circle cx="15" cy="6" r="1.1" fill="currentColor"/><circle cx="9" cy="12" r="1.1" fill="currentColor"/><circle cx="15" cy="12" r="1.1" fill="currentColor"/><circle cx="9" cy="18" r="1.1" fill="currentColor"/><circle cx="15" cy="18" r="1.1" fill="currentColor"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.8 8.3 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  warn: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  left: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  chevl: '<path d="m15 18-6-6 6-6"/>',
  chevr: '<path d="m9 18 6-6-6-6"/>',
  chevd: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  translate: '<path d="M4 5h8M8 3v2M10.5 5C9.6 9 7 12 4 13.5"/><path d="M6 8.5c1 2 3 3.6 5 4.5"/><path d="m13 21 4-9 4 9M14.5 18h5"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/>',
  cube: '<path d="M21 7.5 12 3 3 7.5v9L12 21l9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  dots: '<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>',
  save: '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8M7 21v-7h10v7"/>',
};
export const icon = (n, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;

/* ------------------------------------------------------------ images */
export const isRef = (s) => typeof s === 'string' && s.startsWith('mf-media:');
export function site(path) {
  if (!path) return '';
  if (/^(data:|blob:|https?:)/.test(path)) return path;
  if (isRef(path)) return '';
  return '../' + String(path).replace(/^\/+/, '');
}
export function thumbOf(src, meta) {
  if (isRef(src)) return src;
  const m = meta || {};
  const base = (m.trim && (m.trim.base || (m.base && m.base + '-trim'))) || m.base;
  if (base) return base + '-480.webp';
  const mm = String(src || '').match(/^(.*)-(960|1600|900|800)\.webp$/);
  if (mm && /assets\/img\/products\//.test(src)) return mm[1] + '-480.webp';
  return src || '';
}
/* <img> markup for a site path or a demo media ref (resolved later by hydrate()) */
export function img(src, { cls = 'thumbimg', alt = '', w = 120, h = 120, lazy = true } = {}) {
  if (!src) return `<span class="${cls} noimg">${icon('image')}</span>`;
  const a = `class="${cls}" alt="${esc(alt)}" width="${w}" height="${h}" ${lazy ? 'loading="lazy"' : ''} decoding="async"`;
  if (isRef(src)) return `<img ${a} src="${BLANK}" data-media="${esc(src)}">`;
  return `<img ${a} src="${esc(site(src))}">`;
}
export async function hydrate(root = document) {
  const list = $$('img[data-media]', root);
  await Promise.all(list.map(async (el) => { try { el.src = await MF.mediaURL(el.dataset.media); el.removeAttribute('data-media'); } catch { /* keep blank */ } }));
}
export async function srcFor(ref) { return isRef(ref) ? MF.mediaURL(ref) : site(ref); }

/* ------------------------------------------------------------ data (merged with the demo store, drafts included) */
const FILES = {
  products: 'data/products.json', catalog: 'data/catalog.json', families: 'data/families.json', categories: 'data/categories.json',
  slides: 'data/slides.json', blog: 'content/blog.json', pages: 'content/pages.json', palettes: 'data/palettes.json',
};
const cache = new Map();
export function load(name) {
  if (!cache.has(name)) {
    const rel = FILES[name] || name;
    const p = MF.load(rel, { all: true }).then((j) => {
      if (j == null) return [];
      if (Array.isArray(j)) return j;
      return j.products || j.categories || j.families || j.slides || j.posts || j.pages || j;
    });
    cache.set(name, p);
  }
  return cache.get(name);
}
export function invalidate() { cache.clear(); }
export const productBySlug = (slug) => MF.load(`data/p/${slug}.json`, { all: true });
export async function postBody(slug) { const j = await MF.load(`content/blog/${slug}.json`, { all: true }); return (j && j.body) || { en: '', lv: '' }; }
export async function pageBody(slug) { const j = await MF.load(`content/pages/${slug}.json`, { all: true }); return (j && j.body) || { en: '', lv: '' }; }
let homeOrig = null;
export async function homeData() {
  if (!homeOrig) {
    homeOrig = fetch('../index.html', { cache: 'no-store' }).then((r) => r.text()).then((t) => {
      const m = t.match(/<script type="application\/json" id="home-data">([\s\S]*?)<\/script>/);
      return m ? JSON.parse(m[1]) : { hero: { slides: [] }, gallery: [], blog: { enabled: true } };
    });
  }
  const orig = await homeOrig;
  return { orig, cur: MF.home(clone(orig)) };
}

/* the address follows the filters of a screen, but only while that screen is the one asked for: a list that finishes loading late must not take the person back to it */
const screenOf = (h) => String(h || '#/products').split('?')[0];
export const keepHash = (h) => { if (location.hash !== h && screenOf(location.hash) === screenOf(h)) history.replaceState(null, '', h); };

/* ------------------------------------------------------------ people and roles (demo: three sample people, one is "you") */
const ME_KEY = 'mfdemo.me';
export const ROLES = {
  admin: { label: 'Admin', text: 'Opens every screen.' },
  editor: { label: 'Editor', text: 'Products, texts, photos and customer requests.' },
};
/* the screens an Editor does not open; an Admin opens all of them */
const ADMIN_ONLY = ['prices', 'import', 'access', 'users', 'log'];
export const roleCan = (role, screen) => role === 'admin' || !ADMIN_ONLY.includes(screen);
export const users = () => store.get().users || SAMPLE_USERS;
export function me() {
  const list = users();
  let id = null; try { id = localStorage.getItem(ME_KEY); } catch { /* ignore */ }
  return list.find((u) => u.id === id) || list.find((u) => u.role === 'admin') || list[0];
}
export const setMe = (id) => { try { localStorage.setItem(ME_KEY, id); } catch { /* ignore */ } };
export const can = (screen) => roleCan(me().role, screen);
export const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

/* ------------------------------------------------------------ versions of a product
   Every save that changes a product keeps a version of it: {n, t, by, text, patch}. patch = the saved changes of this
   product after that save (null = the original catalogue), so a version is brought back by putting its patch in place.
   Version 1 is the original catalogue (or, for a product made here, its first save). */
export const VER_KEY = 'mfdemo.versions';
const VER_MAX = 20;   /* per product */
export function allVersions() { try { return JSON.parse(localStorage.getItem(VER_KEY) || 'null') || {}; } catch { return {}; } }
export function versionsOf(id) {
  const patch = (store.get().products || {})[id];
  const kept = allVersions()[id] || [];
  const first = { n: 1, t: '', by: '', text: 'Original catalogue', patch: null };
  if (kept.length) return kept[0].n === 1 || kept.some((v) => v.patch && v.patch._new) ? kept : [first, ...kept];
  /* changes saved by an earlier build of this demo, before versions were kept */
  return patch ? [...(patch._new ? [] : [first]), { n: patch._new ? 1 : 2, t: '', by: '', text: 'Saved before version history was kept', patch }] : [first];
}
function versionsAfter(was, st, info) {
  const a = was.products || {}, b = st.products || {}, all = allVersions();
  const ids = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((id) => JSON.stringify(a[id] ?? null) !== JSON.stringify(b[id] ?? null));
  let one = null;
  ids.forEach((id) => {
    const list = all[id] || (a[id] ? [{ n: a[id]._new ? 1 : 2, t: '', by: '', text: 'Saved before version history was kept', patch: a[id] }] : []);
    const n = list.length ? list[list.length - 1].n + 1 : (b[id] && b[id]._new) ? 1 : 2;
    all[id] = [...list, { n, ...info, patch: b[id] ?? null }].slice(-VER_MAX);
    if (ids.length === 1) one = { id, n };
  });
  return { all, changed: ids.length > 0, one };
}
/* the browser storage is small: when it is full, the oldest versions go first (never the latest one of a product) */
function makeRoom(all, write) {
  for (;;) {
    try { return write(); } catch (e) {
      const old = Object.entries(all).filter(([, l]) => l.length > 1).map(([id, l]) => [l[0].t, id]).sort().slice(0, 10);
      if (!old.length) throw e;
      old.forEach(([, id]) => all[id].shift());
      try { localStorage.setItem(VER_KEY, JSON.stringify(all)); } catch { localStorage.removeItem(VER_KEY); }
    }
  }
}

/* ------------------------------------------------------------ demo store */
const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const store = {
  get() { return MF.read() || { v: 1, rev: 0 }; },
  save(label, mutate, opts = {}) {
    const before = localStorage.getItem(MF.KEY), verBefore = localStorage.getItem(VER_KEY);
    const st = this.get();
    const was = before ? JSON.parse(before) : {};
    mutate(st);
    st.v = 1; st.rev = (st.rev || 0) + 1;
    const t = new Date().toISOString(), who = me();
    const vers = versionsAfter(was, st, { t, by: who.name, text: label || '' });
    if (label) st.log = [{ t, by: who.name, uid: who.id, text: label, href: opts.href || '', site: opts.site || '', ...(vers.one ? { pid: vers.one.id, n: vers.one.n } : {}) }].concat(st.log || []).slice(0, 200);
    try { makeRoom(vers.all, () => MF.write(st)); } catch (e) {
      throw new Error('The browser storage for this demo is full. Remove some uploaded photos or use Reset demo.');
    }
    if (vers.changed) { try { makeRoom(vers.all, () => localStorage.setItem(VER_KEY, JSON.stringify(vers.all))); } catch { /* no room for older versions: the save itself is stored */ } }
    invalidate();
    listeners.forEach((fn) => { try { fn(st); } catch { /* ignore */ } });
    const put = (k, v) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); };
    return { undo: () => { put(MF.KEY, before); put(VER_KEY, verBefore); invalidate(); listeners.forEach((fn) => fn(this.get())); } };
  },
};
/* ------------------------------------------------------------ two tabs
   The store lives in localStorage, so a second admin tab writes to the same data. When another tab saves, this tab drops
   its cached lists and tells the open screen (onExternal). An editor keeps a tabGuard on its own record and asks before
   it replaces a version that was saved elsewhere after the editor was opened. */
const external = new Set();
/* what a visitor leaves on the demo site in this browser: quote requests, wishlist, 3D downloads, sign-ins (assets/js/store.js) */
export const SITE_KEYS = ['mf.quotes', 'mf.wishlist', 'mf.downloads', 'mf.accounts'];
export const siteList = (key) => { try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
export const onExternal = (fn) => { external.add(fn); return () => external.delete(fn); };
window.addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== MF.KEY && !SITE_KEYS.includes(e.key)) return;      /* key null = storage cleared */
  invalidate();
  external.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
});
export function tabGuard(read) {
  let seen = read();
  return { stale: () => read() !== seen, mark: () => { seen = read(); } };
}
export const storeEntry = (group, id) => JSON.stringify([((store.get()[group] || {})[id]) ?? null, !!((store.get().deleted || {})[id])]);

export const session = {
  on: () => { try { return localStorage.getItem('mfdemo.session') === '1'; } catch { return false; } },
  login: () => localStorage.setItem('mfdemo.session', '1'),
  logout: () => localStorage.removeItem('mfdemo.session'),
};

/* ------------------------------------------------------------ media */
const IMG_RE = /\.(png|jpe?g|webp)$/i;
export const isImageFile = (f) => /^image\/(png|jpe?g|webp)$/i.test(f.type) || IMG_RE.test(f.name || '');
let knownNames = null;
async function existingNames() {
  if (!knownNames) {
    const prods = await load('catalog');
    knownNames = new Set();
    prods.forEach((p) => (p.images || []).forEach((s) => { if (typeof s === 'string' && !isRef(s)) knownNames.add(s.split('/').pop().replace(/-(480|960|1600)\.webp$/, '.webp').toLowerCase()); }));
  }
  const st = store.get();
  const names = new Set(knownNames);
  Object.values(st.media || {}).forEach((m) => names.add(String(m.name).toLowerCase()));
  return names;
}
export function uniqueName(name, names) {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
  let out = name, i = 1;
  while (names.has(out.toLowerCase())) out = `${base}-${i++}${ext}`;
  return out;
}
function loadImage(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => res({ im, u }); im.onerror = () => { URL.revokeObjectURL(u); rej(new Error(`${file.name} is not a readable image.`)); };
    im.src = u;
  });
}
function toBlob(canvas, type, q) { return new Promise((res) => canvas.toBlob((b) => res(b), type, q)); }
/** Store a file from the computer: images are converted to WebP (max 2400 px; files over 500 KB compressed), names made unique. */
export async function ingest(file, { usedFor = '' } = {}) {
  const names = await existingNames();
  const isImg = isImageFile(file);
  let blob = file, w = null, h = null, converted = false;
  if (isImg) {
    const { im, u } = await loadImage(file);
    /* WebP, longest side at most 2000 px; anything over 500 KB is compressed until it is (lower quality first, then 1600 px) */
    const LIMIT = 500 * 1024;
    const encode = async (max, q) => {
      const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      return { b: await toBlob(c, 'image/webp', q), w: c.width, h: c.height };
    };
    let r = await encode(2000, 0.86);
    for (const [max, q] of [[2000, 0.76], [2000, 0.66], [1600, 0.7], [1600, 0.6]]) { if (!r.b || r.b.size <= LIMIT) break; r = await encode(max, q); }
    URL.revokeObjectURL(u);
    if (r.b) { blob = r.b; w = r.w; h = r.h; converted = true; }
  }
  const baseName = (file.name || 'file').replace(/\s+/g, '-');
  const name = uniqueName(isImg ? baseName.replace(/\.[^.]+$/, '') + '.webp' : baseName, names);
  const id = uid('m');
  /* nothing is recorded for a file the browser did not store; the reason goes to the person in plain words */
  try { await MF.putBlob(id, blob); } catch (e) { throw new Error(`could not be saved, ${(e && e.message) || 'this browser refused to store the file.'}`); }
  /* the original photo is kept next to the WebP copy; when the browser has no room for it, the WebP alone is enough to go on */
  let hasOrig = false;
  if (converted) { try { await MF.putBlob(id + '-orig', file); hasOrig = true; } catch { /* no room for the original */ } }
  const meta = { id, name, hasOrig, type: blob.type || file.type || 'application/octet-stream', size: blob.size, kind: isImg ? 'image' : 'file', w, h,
    orig: { name: file.name, size: file.size, type: file.type }, converted, created: new Date().toISOString(), usedFor };
  store.save(null, (st) => { st.media = st.media || {}; st.media[id] = meta; });
  return { ref: 'mf-media:' + id, ...meta };
}
export const mediaMeta = (ref) => (isRef(ref) ? (store.get().media || {})[ref.slice(9)] || null : null);
/** A small data-URL copy for the home page, which renders synchronously (hero slides, gallery). */
export async function homeCopy(ref) {
  if (!isRef(ref)) return true;
  const id = ref.slice(9), key = MF.HM + id;
  if (localStorage.getItem(key)) return true;
  const b = await MF.getBlob(id);
  if (!b) return false;
  const { im, u } = await loadImage(b);
  const s = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  URL.revokeObjectURL(u);
  const data = c.toDataURL('image/webp', 0.78);
  try { localStorage.setItem(key, data); return true; } catch { return false; }
}
export async function imageSize(ref) {
  const m = mediaMeta(ref);
  if (m && m.w) return { w: m.w, h: m.h };
  const url = await srcFor(ref);
  return new Promise((res) => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => res({ w: 1600, h: 900 }); im.src = url; });
}

/* ------------------------------------------------------------ site links */
export const siteUrl = (path) => '../' + path;
export const productUrl = (p, preview) => `../product.html?p=${encodeURIComponent(p.slug)}${(p.categories || [])[0] ? '&from=' + encodeURIComponent(p.categories[0]) : ''}${preview ? '&mfpreview=1' : ''}`;
export const PREVIEW_KEY = 'mfdemo.preview';

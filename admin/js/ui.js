/* Metalfabrik admin (demo) · ui.js: toasts, dialogs, drag sorting, media picker, rich text, tags, product search. */
import { $, $$, esc, icon, img, hydrate, load, ingest, isImageFile, kb, L, LE, thumbOf, store, isRef } from './core.js';

/* ------------------------------------------------------------ toasts */
const PHONE = window.matchMedia('(max-width: 640px)');   /* the phone layout of admin.css */
export function toast(msg, { type = 'ok', action = null, link = null, ms = 6000 } = {}) {
  const host = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'err' ? ' toast--err' : '');
  el.setAttribute('role', type === 'err' ? 'alert' : 'status');
  el.innerHTML = `${icon(type === 'err' ? 'warn' : 'checkc')}<span class="toast__msg">${esc(msg)}</span>` +
    (link ? `<a href="${esc(link.href)}" target="${link.target || '_blank'}" rel="noopener" data-t-link>${esc(link.label)} ${icon('ext', 'icon--sm')}</a>` : '') +
    (action ? `<button type="button" data-t-act>${esc(action.label)}</button>` : '') +
    `<button type="button" data-t-x aria-label="Close">${icon('x', 'icon--sm')}</button>`;
  /* the same message twice (pressing Save again on the same error) replaces the first one instead of stacking */
  [...host.children].forEach((o) => { if (o.dataset.msg === String(msg)) o.remove(); });
  el.dataset.msg = String(msg);
  /* One confirmation and one error at a time, the newest: stacked "Saved", "uploaded", "uploaded" took a quarter of a phone
     screen and lay over the buttons above the save bar. A message with Undo is never replaced by a newer message: it stays
     until it closes, or until it is the oldest of more than the screen holds (2 on a phone, 3 on a desktop). */
  const kind = type === 'err' ? 'err' : action ? 'undo' : 'ok';
  el.dataset.kind = kind;
  if (kind !== 'undo') [...host.children].forEach((o) => { if (o.dataset.kind === kind) o.remove(); });
  host.appendChild(el);
  const close = () => { el.classList.add('is-out'); setTimeout(() => el.remove(), 220); };
  el.querySelector('[data-t-x]').onclick = close;
  if (action) el.querySelector('[data-t-act]').onclick = () => { close(); action.fn(); };
  let t = setTimeout(close, action ? Math.max(ms, 9000) : ms);
  el.addEventListener('pointerenter', () => clearTimeout(t));
  el.addEventListener('pointerleave', () => { t = setTimeout(close, 2500); });
  /* the "Processing" message is not counted and never pushed out */
  const open = () => [...host.children].filter((o) => o.dataset.kind);
  while (open().length > (PHONE.matches ? 2 : 3)) open()[0].remove();
  return close;
}

/** A toast that stays while something is being processed: returns {set(msg), close()}. */
export function busyToast(msg) {
  const host = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast toast--busy';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span class="spin" aria-hidden="true"></span><span class="toast__msg"></span>';
  el.querySelector('.toast__msg').textContent = msg;
  host.appendChild(el);
  return { set(m) { el.querySelector('.toast__msg').textContent = m; }, close() { el.remove(); } };
}

/* ------------------------------------------------------------ field messages (a refused save)
   markInvalid(root, items): every control named in items [{field: selector, msg}] gets the invalid style, aria-invalid="true" and its
   message right under it (linked with aria-describedby); controls that are no longer named lose all of it.
   Safe to call again and again: it changes nothing when everything is already in place. */
let feSeq = 0;
export function markInvalid(root, items) {
  const want = new Map();
  (items || []).forEach((x) => { const el = x.field && $(x.field, root); if (el) want.set(el, [...(want.get(el) || []), x.msg]); });
  $$('[data-ferr]', root).forEach((s) => { const o = document.getElementById(s.dataset.ferr); if (!o || !want.has(o)) s.remove(); });
  $$('[data-finv]', root).forEach((el) => {
    if (want.has(el)) return;
    el.removeAttribute('data-finv'); el.classList.remove('is-invalid'); el.removeAttribute('aria-invalid');
    const d = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter((t) => t && t !== el.id + '-msg');
    if (d.length) el.setAttribute('aria-describedby', d.join(' ')); else el.removeAttribute('aria-describedby');
  });
  want.forEach((msgs, el) => {
    if (!el.id) el.id = 'fe-' + (++feSeq);
    const id = el.id + '-msg', text = [...new Set(msgs)].join(' ');
    if (!el.classList.contains('is-invalid')) el.classList.add('is-invalid');
    if (!el.matches('button') && el.getAttribute('aria-invalid') !== 'true') el.setAttribute('aria-invalid', 'true');
    if (!el.hasAttribute('data-finv')) el.setAttribute('data-finv', '');
    const d = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (!d.includes(id)) el.setAttribute('aria-describedby', [...d, id].join(' '));
    let s = document.getElementById(id);
    if (!s) {
      s = document.createElement('span'); s.className = 'field__err'; s.id = id; s.dataset.ferr = el.id;
      let host = el; while (host.parentElement && !host.parentElement.matches('.field, td, .palrow, .sec__body')) host = host.parentElement;
      host.after(s);
    }
    if (s.textContent !== text) s.textContent = text;
  });
}
/* the message after a refused save names the fields to look at */
export function notSavedText(labels) {
  const names = [...new Set((labels || []).filter(Boolean))];
  if (!names.length) return 'Not saved: fix the highlighted fields first.';
  if (names.length === 1) return `Not saved. Check the field “${names[0]}”.`;
  return `Not saved. Check ${names.length} fields: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}.`;
}
/* moves the focus to the first named field and brings it into view */
export function focusField(root, items) {
  const el = (items || []).map((x) => x.field && $(x.field, root)).find(Boolean);
  if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  return el || null;
}

/* ------------------------------------------------------------ modal */
let openModals = 0;
export function modal({ title = '', body = '', foot = '', size = '', onClose = null, label = '' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${size ? 'modal--' + size : ''}" role="dialog" aria-modal="true" aria-label="${esc(label || title)}">
    <div class="modal__head"><h2 class="modal__title">${esc(title)}</h2><button class="btn btn--ghost btn--icon modal__x" type="button" data-close aria-label="Close">${icon('x')}</button></div>
    <div class="modal__body"></div>${foot !== null ? '<div class="modal__foot"></div>' : ''}</div>`;
  const m = wrap.querySelector('.modal');
  const b = wrap.querySelector('.modal__body'), f = wrap.querySelector('.modal__foot');
  if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
  if (f) { if (typeof foot === 'string') f.innerHTML = foot; else if (foot) f.appendChild(foot); if (!f.innerHTML) f.remove(); }
  const prev = document.activeElement;
  document.body.appendChild(wrap);
  openModals++;
  document.documentElement.style.overflow = 'hidden';
  const page = document.getElementById('app'); if (page) page.inert = true;   /* nothing behind the dialog can be reached */
  let closed = false;
  const close = (v) => {
    if (closed) return; closed = true;
    wrap.remove(); openModals--;
    if (!openModals) { document.documentElement.style.overflow = ''; if (page) page.inert = false; }
    document.removeEventListener('keydown', onKey, true);
    if (prev && prev.focus) prev.focus();
    if (onClose) onClose(v);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(null); }
    if (e.key === 'Tab') {
      const f2 = $$('button:not([disabled]), [href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]', m).filter((x) => x.offsetParent !== null);
      if (!f2.length) return;
      if (e.shiftKey && document.activeElement === f2[0]) { e.preventDefault(); f2[f2.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f2[f2.length - 1]) { e.preventDefault(); f2[0].focus(); }
    }
  };
  document.addEventListener('keydown', onKey, true);
  wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) close(null); });
  wrap.querySelector('[data-close]').onclick = () => close(null);
  setTimeout(() => { if (m.contains(document.activeElement)) return; /* the user is already typing in the dialog */ const first = m.querySelector('[autofocus], .modal__body input, .modal__body select, .modal__body textarea, .modal__foot .btn--primary, .modal__foot .btn--solid'); (first || m.querySelector('[data-close]')).focus(); }, 30);
  return { el: m, body: b, foot: f, close };
}
export function confirmDialog({ title, body = '', ok = 'Confirm', cancel = 'Cancel', danger = false }) {
  return new Promise((res) => {
    const md = modal({ title, body: `<p>${body}</p>`, foot: `<button class="btn" type="button" data-no>${esc(cancel)}</button><button class="btn ${danger ? 'btn--solid btn--danger' : 'btn--primary'}" type="button" data-yes>${esc(ok)}</button>`, onClose: (v) => res(!!v) });
    md.foot.querySelector('[data-no]').onclick = () => md.close(false);
    md.foot.querySelector('[data-yes]').onclick = () => md.close(true);
    setTimeout(() => md.foot.querySelector('[data-yes]').focus(), 40);
  });
}

/* ------------------------------------------------------------ drag sorting (pointer events: mouse anywhere on the item, touch on the handle) */
export function sortable(container, { items, handle = '.handle', onSort }) {
  let d = null;
  const direct = () => $$(':scope > ' + items, container);
  /* place the dragged item next to whatever is under the pointer, and keep it under the pointer */
  const follow = (x, y) => {
    d.item.style.pointerEvents = 'none';
    const under = document.elementFromPoint(x, y);
    d.item.style.pointerEvents = '';
    const target = under && under.closest(items);
    if (target && target !== d.item && target.parentNode === container) {
      const list = direct(), ti = list.indexOf(target), ii = list.indexOf(d.item);
      if (ii < ti) target.after(d.item); else target.before(d.item);
    }
    d.item.style.transform = 'none';
    const r = d.item.getBoundingClientRect();
    d.item.style.transform = `translate(${x - d.ox - r.left}px, ${y - d.oy - r.top}px)`;
  };
  /* long lists: holding the item near the top or bottom edge scrolls the page */
  const autoScroll = () => {
    if (!d || !d.on) return;
    const edge = 80, top = 64;
    let v = 0;
    if (d.y < top + edge) v = -Math.ceil((top + edge - d.y) / 6);
    else if (d.y > innerHeight - edge) v = Math.ceil((d.y - (innerHeight - edge)) / 6);
    if (v) { const before = scrollY; scrollBy(0, v); if (scrollY !== before) follow(d.x, d.y); }
    d.raf = requestAnimationFrame(autoScroll);
  };
  container.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const item = e.target.closest(items);
    if (!item || item.parentNode !== container) return;
    const onHandle = !!e.target.closest(handle);
    if (e.pointerType !== 'mouse' && !onHandle) return;
    if (!onHandle && e.target.closest('button, input, select, textarea, a, [contenteditable], label')) return;
    d = { item, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, from: direct().indexOf(item) };
    /* window-level listeners: moving the item in the DOM releases pointer capture, so the container may miss the release */
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
  const move = (e) => {
    if (!d || e.pointerId !== d.id) return;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.on) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
      d.on = true;
      const r = d.item.getBoundingClientRect();
      d.ox = d.sx - r.left; d.oy = d.sy - r.top;
      d.item.classList.add('is-dragging');
      document.body.style.userSelect = 'none';
      d.raf = requestAnimationFrame(autoScroll);
    }
    e.preventDefault();
    follow(e.clientX, e.clientY);
  };
  const end = (e) => {
    if (!d || (e && e.pointerId !== d.id)) return;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    if (d.on && e && e.type === 'pointerup') follow(e.clientX, e.clientY);   /* the drop point decides the final place */
    const was = d; d = null;
    cancelAnimationFrame(was.raf);
    document.body.style.userSelect = '';
    if (!was.on) return;
    was.item.classList.remove('is-dragging');
    was.item.style.transform = '';
    const to = direct().indexOf(was.item);
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 50);
    if (to !== was.from && onSort) onSort(direct(), was.from, to);
  };
  /* a native image/link drag would cancel the pointer drag: block it inside sortable lists */
  container.addEventListener('dragstart', (e) => { if (d || (e.target.closest && e.target.closest(items))) e.preventDefault(); });
}
/* keyboard / button reorder helper */
export function moveInArray(a, from, to) { const x = a.splice(from, 1)[0]; a.splice(Math.max(0, Math.min(a.length, to)), 0, x); return a; }

/* ------------------------------------------------------------ file input */
export function pickFiles({ accept = 'image/png,image/jpeg,image/webp', multiple = true } = {}) {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept; inp.multiple = multiple; inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.addEventListener('change', () => { const f = Array.from(inp.files || []); inp.remove(); res(f); }, { once: true });
    inp.addEventListener('cancel', () => { inp.remove(); res([]); }, { once: true });
    inp.click();
  });
}
/** Upload files with a progress toast; returns the stored media items. */
export const MAX_UPLOAD = 25 * 1024 * 1024;   /* per file, checked before anything is read or converted */
export async function uploadFiles(files, { imagesOnly = true } = {}) {
  const ok = [], bad = [];
  const todo = [];
  for (const f of files) {
    if (imagesOnly && !isImageFile(f)) bad.push(`${f.name}: only PNG, JPG, JPEG or WEBP`);
    else if (f.size > MAX_UPLOAD) bad.push(`${f.name} is ${kb(f.size)}. The limit is ${kb(MAX_UPLOAD)} per file: save a smaller copy and upload it again.`);
    else todo.push(f);
  }
  /* visible from the first moment: large photos take a few seconds to convert */
  const busy = todo.length ? busyToast('') : null;
  try {
    for (let i = 0; i < todo.length; i++) {
      const f = todo[i];
      busy.set(`${isImageFile(f) ? 'Processing' : 'Uploading'} ${todo.length > 1 ? `${i + 1} of ${todo.length}: ` : ''}${f.name} (${kb(f.size)})`);
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));   /* let the message paint before the conversion starts */
      /* whatever goes wrong with one file (also a rejection without an error object), the loop goes on and the message names the file */
      try { ok.push(await ingest(f)); } catch (e) { bad.push(`${f.name}: ${(e && e.message) || (typeof e === 'string' && e) || 'could not be saved in this browser.'}`); }
    }
  } finally { if (busy) busy.close(); }   /* the "Processing" message never outlives the work */
  if (ok.length) {
    const conv = ok.filter((m) => m.converted);
    const saved = conv.reduce((s, m) => s + (m.orig.size - m.size), 0);
    toast(conv.length ? `${ok.length === 1 ? ok[0].name : ok.length + ' files'} uploaded · converted to WebP${saved > 0 ? `, ${kb(conv.reduce((s, m) => s + m.orig.size, 0))} → ${kb(conv.reduce((s, m) => s + m.size, 0))}` : ''}` : `${ok.length} file${ok.length > 1 ? 's' : ''} uploaded`);
  }
  if (bad.length) toast(bad.join(' · '), { type: 'err' });
  return ok;
}
/* drag & drop zone */
export function dropzone(el, onFiles) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('is-over'); });
  el.addEventListener('dragleave', () => el.classList.remove('is-over'));
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('is-over'); const f = Array.from(e.dataTransfer.files || []); if (f.length) onFiles(f); });
}

/* ------------------------------------------------------------ library of the client's images (from the real data) */
let libCache = null;
export async function clientLibrary() {
  if (libCache) return libCache;
  const [prods, blog] = await Promise.all([load('products'), load('blog')]);
  const out = new Map();
  const add = (src, meta, used, group) => {
    if (!src || isRef(src)) return;
    const key = (meta && meta.base) || src;
    if (!out.has(key)) out.set(key, { src, thumb: thumbOf(src, meta && meta.base ? { base: meta.base } : null), w: meta && meta.w, h: meta && meta.h, kind: (meta && meta.kind) || 'photo', group, used: new Set(), name: String(key).split('/').pop().replace(/-(480|960|1600)\.webp$/, '') + '.webp' });
    if (used) out.get(key).used.add(used);
  };
  ['ph-bench-laptop', 'ph-benches-yard', 'ph-bike-stands', 'ph-library', 'ph-solar-6', 'ph-street', 'ph-orange-wall', 'ph-modular-bench', 'ph-solar-4', 'ph-corten-riga'].forEach((n) => {
    const w = n === 'ph-corten-riga' ? 1800 : 1600;
    out.set('site:' + n, { src: `assets/img/site/${n}-${w}.webp`, thumb: `assets/img/site/${n}-${n === 'ph-corten-riga' ? 900 : 800}.webp`, w, h: 900, kind: 'photo', group: 'site', used: new Set(['Home page']), name: n + '.webp' });
  });
  blog.forEach((b) => { if (b.image && !isRef(b.image)) { out.set('blog:' + b.image, { src: b.image, thumb: b.image_sm || b.image, w: 1600, h: 900, kind: 'photo', group: 'blog', used: new Set(['Blog: ' + LE(b.title)]), name: b.image.split('/').pop() }); } });
  prods.forEach((p) => {
    const nm = LE(p.name);
    (p.images || []).forEach((s, i) => add(s, (p.image_meta || [])[i], nm, 'product'));
    (p.project_images || []).forEach((s, i) => add(s, (p.project_image_meta || [])[i], nm, 'project'));
  });
  libCache = [...out.values()];
  return libCache;
}
export function resetLibrary() { libCache = null; }
/* the files of the catalogue: documents and 3D files of all products, each file once, with the products that use it */
export async function clientFiles() {
  const out = new Map();
  const add = (f, kind, p) => {
    if (!f || !f.file || isRef(f.local || f.url || '')) return;
    const key = kind + '|' + f.file;
    if (!out.has(key)) out.set(key, { src: `file:${key}`, name: f.file, kind: 'file', group: kind, size: f.size_kb ? f.size_kb * 1024 : null, entry: f, used: new Set() });
    out.get(key).used.add(LE(p.name));
  };
  (await load('products')).filter((p) => !p._deleted).forEach((p) => { const d = p.downloads || {}; ['dimensions', 'product_sheet', 'installation', 'maintenance', 'lca'].forEach((k) => add(d[k], 'doc', p)); (d.files_3d || []).forEach((f) => add(f, '3d', p)); });
  /* files that serve many products (the maintenance manual) come first */
  return [...out.values()].sort((a, b) => b.used.size - a.used.size || a.name.localeCompare(b.name, 'en', { numeric: true }));
}
const IS_3D = /\.(dwg|sat|step|stp|ifc|dxf|igs|skp)$/i;

/* ------------------------------------------------------------ media picker */
/* kind: 'image', 'file' (documents) or '3d'; a chosen catalogue file comes back with its original record in .entry */
export function mediaPicker({ title = 'Choose a photo', multiple = false, kind = 'image', note = '' } = {}) {
  return new Promise(async (res) => {
    const lib = kind === 'image' ? await clientLibrary() : (await clientFiles()).filter((x) => x.group === (kind === '3d' ? '3d' : 'doc'));
    const st = store.get();
    const own = Object.values(st.media || {}).filter((m) => !m._deleted && (kind === 'image' ? m.kind === 'image' : kind === '3d' ? IS_3D.test(m.name) : !IS_3D.test(m.name))).sort((a, b) => b.created.localeCompare(a.created));
    const picked = new Map();
    const body = document.createElement('div');
    body.className = 'stack';
    body.innerHTML = `
      <div class="drop" data-drop><span class="drop__ic">${icon('upload')}</span><span class="drop__txt"><b>Upload from your computer</b>${kind === 'image' ? 'PNG, JPG, JPEG or WEBP · converted to WebP automatically · over 500 KB compressed' : 'Any file (PDF, PNG, DWG, SAT …)'}</span><button class="btn" type="button" data-up>${icon('upload')} Choose files</button></div>
      ${note ? `<p class="small muted">${esc(note)}</p>` : ''}
      <div class="row"><div class="search-in grow">${icon('search')}<input class="input" type="search" placeholder="Search by file or product name" aria-label="Search by file or product name" data-q></div>
        ${kind === 'image' ? `<select class="select" data-g style="width:auto"><option value="">All client photos</option><option value="own">Uploaded in this demo</option><option value="site">Site photos</option><option value="project">Project photos</option><option value="product">Product photos</option><option value="blog">Blog images</option></select>` : '<select class="select" data-g aria-label="Source" style="width:auto"><option value="">All files</option><option value="own">Uploaded in this demo</option></select>'}</div>
      <div class="mgrid ${kind === 'image' ? '' : 'mgrid--files'}" data-grid style="padding:0"></div>
      <div class="more" data-more style="border:0"><button class="btn" type="button">Show more</button></div>`;
    const md = modal({ title, body, size: 'wide', foot: `<span class="muted small grow" data-sel>Nothing selected</span><button class="btn" type="button" data-cancel>Cancel</button><button class="btn btn--primary" type="button" data-ok disabled>${multiple ? 'Add selected' : kind === 'image' ? 'Use this photo' : 'Use this file'}</button>`, onClose: (v) => res(v || null) });
    const grid = body.querySelector('[data-grid]');
    let limit = 48;
    const items = () => {
      const q = body.querySelector('[data-q]').value.trim().toLowerCase();
      const g = body.querySelector('[data-g]') ? body.querySelector('[data-g]').value : '';
      let list = [...own.map((m) => ({ src: 'mf-media:' + m.id, thumb: 'mf-media:' + m.id, w: m.w, h: m.h, kind: m.kind === 'image' ? 'photo' : 'file', group: 'own', used: new Set(), name: m.name, size: m.size })), ...lib];
      if (g) list = list.filter((x) => x.group === g);
      if (q) list = list.filter((x) => x.name.toLowerCase().includes(q) || [...x.used].some((u) => u.toLowerCase().includes(q)));
      return list;
    };
    const draw = () => {
      const list = items();
      grid.innerHTML = list.slice(0, limit).map((x) => `<button class="mtile is-pick${x.group === 'own' ? ' is-new' : ''}" type="button" data-src="${esc(x.src)}" aria-pressed="${picked.has(x.src)}">
        <span class="mtile__img">${x.kind === 'file' ? `<span class="dl__ext">${esc(x.name.split('.').pop())}</span>` : img(x.thumb, { cls: '', w: 240, h: 180 })}</span>
        <span class="mtile__body"><span class="mtile__name" title="${esc(x.name)}">${esc(x.name)}</span><span class="mtile__used">${x.group === 'own' ? 'Uploaded in this demo' : kind === 'image' ? esc([...x.used].slice(0, 2).join(', ') || 'Not used yet') : `Used by ${x.used.size > 1 ? `${x.used.size} products` : esc([...x.used][0])}`}</span></span></button>`).join('') || `<div class="empty" style="grid-column:1/-1"><b>No files match</b>Try another word or upload a file.</div>`;
      body.querySelector('[data-more]').hidden = list.length <= limit;
      hydrate(grid);
    };
    const sync = () => {
      const n = picked.size;
      md.foot.querySelector('[data-sel]').textContent = n ? `${n} selected` : 'Nothing selected';
      md.foot.querySelector('[data-ok]').disabled = !n;
    };
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-src]'); if (!b) return;
      const src = b.dataset.src;
      const x = items().find((i) => i.src === src) || { src };
      if (!multiple) { picked.clear(); $$('[aria-pressed="true"]', grid).forEach((n) => n.setAttribute('aria-pressed', 'false')); }
      if (picked.has(src)) picked.delete(src); else picked.set(src, x);
      b.setAttribute('aria-pressed', String(picked.has(src)));
      sync();
    });
    grid.addEventListener('dblclick', (e) => { const b = e.target.closest('[data-src]'); if (b && !multiple) md.foot.querySelector('[data-ok]').click(); });
    body.querySelector('[data-q]').addEventListener('input', () => { limit = 48; draw(); });
    if (body.querySelector('[data-g]')) body.querySelector('[data-g]').addEventListener('change', () => { limit = 48; draw(); });
    body.querySelector('[data-more] button').onclick = () => { limit += 48; draw(); };
    const onFiles = async (files) => {
      const up = await uploadFiles(files, { imagesOnly: kind === 'image' });
      if (!up.length) return;
      const list = up.map((m) => ({ src: m.ref, w: m.w, h: m.h, kind: m.kind === 'image' ? 'photo' : 'file', name: m.name, size: m.size }));
      md.close(multiple ? list : [list[0]]);
    };
    body.querySelector('[data-up]').onclick = async () => { const f = await pickFiles({ accept: kind === 'image' ? 'image/png,image/jpeg,image/webp' : '', multiple }); if (f.length) onFiles(f); };
    dropzone(body.querySelector('[data-drop]'), onFiles);
    md.foot.querySelector('[data-cancel]').onclick = () => md.close(null);
    md.foot.querySelector('[data-ok]').onclick = () => md.close([...picked.values()]);
    draw();
  });
}

/* ------------------------------------------------------------ rich text
   mode 'blocks': paragraph / subheading / list, saved as the site's description blocks.
   mode 'html' : + bold, italic, links (open in a new tab by default, search for product URLs), HTML source view. */
export function rte(host, { html = '', mode = 'html', placeholder = 'Start writing…', onInput = null, label = 'Text' } = {}) {
  const full = mode === 'html';
  host.classList.add('rte');
  host.innerHTML = `<div class="rte__bar" role="toolbar" aria-label="Formatting">
      <button type="button" data-cmd="p" title="Paragraph">¶</button>
      <button type="button" data-cmd="${full ? 'h2' : 'h3'}" title="Subheading">H</button>
      ${full ? '<button type="button" data-cmd="bold" title="Bold (Ctrl+B)"><b>B</b></button><button type="button" data-cmd="italic" title="Italic (Ctrl+I)"><i style="font-family:serif">I</i></button>' : ''}
      <button type="button" data-cmd="ul" title="Bulleted list">${icon('list', 'icon--sm')}</button>
      ${full ? `<button type="button" data-cmd="link" title="Insert link">${icon('link', 'icon--sm')}</button>` : ''}
      ${full ? `<span class="sep"></span><button type="button" data-cmd="src" class="right" title="HTML source" aria-pressed="false">${icon('code', 'icon--sm')} HTML</button>` : ''}
    </div>
    <div class="rte__ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(label)}" data-placeholder="${esc(placeholder)}"></div>
    <textarea class="rte__src" hidden aria-label="${esc(label)} (HTML)"></textarea>`;
  const ed = host.querySelector('.rte__ed'), src = host.querySelector('.rte__src');
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* old browsers */ }
  const show = (h) => { ed.innerHTML = mapAssets(clean(h, full), true); };
  const read = () => mapAssets(clean(ed.innerHTML, full), false);
  show(html);
  let inSrc = false;
  const fire = () => onInput && onInput();
  ed.addEventListener('input', fire);
  src.addEventListener('input', fire);
  ed.addEventListener('paste', (e) => {
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, t);
  });
  ed.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i') && !full) e.preventDefault();
  });
  host.querySelector('.rte__bar').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  host.querySelector('.rte__bar').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cmd]'); if (!b) return;
    const c = b.dataset.cmd;
    if (c === 'src') {
      inSrc = !inSrc;
      if (inSrc) { src.value = pretty(read()); src.hidden = false; ed.hidden = true; } else { show(src.value); src.hidden = true; ed.hidden = false; }
      b.setAttribute('aria-pressed', String(inSrc));
      $$('[data-cmd]:not([data-cmd="src"])', host).forEach((x) => { x.disabled = inSrc; });
      return;
    }
    ed.focus();
    if (c === 'p' || c === 'h2' || c === 'h3') document.execCommand('formatBlock', false, c.toUpperCase());
    else if (c === 'bold' || c === 'italic') document.execCommand(c);
    else if (c === 'ul') document.execCommand('insertUnorderedList');
    else if (c === 'link') {
      const sel = window.getSelection();
      const range = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
      const text = sel.toString();
      const r = await linkDialog(text);
      if (!r) return;
      ed.focus();
      if (range) { sel.removeAllRanges(); sel.addRange(range); }
      const a = `<a href="${esc(r.href)}"${r.blank ? ' target="_blank" rel="noopener"' : ''}>${esc(text || r.text || r.href)}</a>`;
      document.execCommand('insertHTML', false, a);
    }
    fire();
  });
  return {
    el: host,
    get() { return inSrc ? clean(src.value, full) : read(); },
    set(h) { show(h); if (inSrc) src.value = pretty(read()); },
    text() { return (inSrc ? src.value.replace(/<[^>]+>/g, ' ') : ed.innerText).replace(/\s+/g, ' ').trim(); },
  };
}
/* Texts of the site use paths relative to the site root (assets/img/...). Inside the admin, which lives one folder
   deeper, the editor shows them through ../ and gives the original path back when the text is read. */
const SITE_REL = /^(?![a-z][a-z0-9+.-]*:|\/|#|\.\.\/)/i;
function mapAssets(html, toEditor) {
  if (!/<(img|source)\b/i.test(html)) return html;
  const t = document.createElement('template');
  t.innerHTML = html;
  const one = (u) => (toEditor ? (SITE_REL.test(u) ? '../' + u : u) : u.replace(/^\.\.\//, ''));
  t.content.querySelectorAll('img, source').forEach((el) => {
    if (el.hasAttribute('src')) el.setAttribute('src', one(el.getAttribute('src').trim()));
    if (el.hasAttribute('srcset')) el.setAttribute('srcset', el.getAttribute('srcset').split(',').map((part) => { const [u, ...d] = part.trim().split(/\s+/); return [one(u), ...d].join(' '); }).join(', '));
  });
  return t.innerHTML;
}
function pretty(h) { return h.replace(/(<\/(p|h2|h3|ul|ol|li)>)/g, '$1\n').replace(/\n+/g, '\n').trim(); }
const ALLOWED = { P: 1, H2: 1, H3: 1, UL: 1, OL: 1, LI: 1, B: 1, STRONG: 1, I: 1, EM: 1, A: 1, BR: 1, IMG: 1, FIGURE: 1, FIGCAPTION: 1, DIV: 1, SPAN: 1, DETAILS: 1, SUMMARY: 1, DL: 1, DT: 1, DD: 1 };
export function clean(html, full = true) {
  const t = document.createElement('template');
  t.innerHTML = String(html || '');
  const walk = (node) => {
    $$('*', node).forEach((el) => {
      if (!el.parentNode) return;
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT') { el.remove(); return; }
      if (tag === 'DIV' && !full) { const p = document.createElement('p'); p.innerHTML = el.innerHTML; el.replaceWith(p); return; }
      if (tag === 'H1' || tag === 'H4' || tag === 'H5' || tag === 'H6') { const h = document.createElement(full ? 'h2' : 'h3'); h.innerHTML = el.innerHTML; el.replaceWith(h); return; }
      if (!ALLOWED[tag] || (!full && /^(B|STRONG|I|EM|A|IMG|FIGURE|FIGCAPTION|SPAN|DETAILS|SUMMARY|DL|DT|DD)$/.test(tag))) { el.replaceWith(...el.childNodes); return; }
      [...el.attributes].forEach((a) => {
        const n = a.name.toLowerCase();
        const keep = (tag === 'A' && (n === 'href' || n === 'target' || n === 'rel')) || (tag === 'IMG' && /^(src|alt|width|height|srcset|sizes|loading|decoding)$/.test(n)) || n === 'data-t' || (full && (n === 'class' || n === 'open' || n === 'id'));
        if (!keep || /^javascript:/i.test(a.value)) el.removeAttribute(a.name);
      });
    });
  };
  walk(t.content);
  /* loose text and inline elements at the top level go into paragraphs */
  if (full) {
    const INLINE = /^(B|STRONG|I|EM|A|BR|SPAN|IMG)$/;
    let p = null;
    [...t.content.childNodes].forEach((n) => {
      const inline = n.nodeType === 3 ? !!n.textContent.trim() || !!p : n.nodeType === 1 && INLINE.test(n.tagName);
      if (inline) { if (!p) { p = document.createElement('p'); n.before(p); } p.appendChild(n); }
      else { if (p && n.nodeType === 3) n.remove(); p = null; }
    });
    t.content.querySelectorAll('p').forEach((x) => { if (!x.textContent.trim() && !x.querySelector('img')) x.remove(); });
  }
  return t.innerHTML.trim();
}
/* product description: editor HTML <-> site blocks [{t:'h'|'h3'|'p'|'li', x}] */
export function blocksToHtml(blocks) {
  let out = '', ul = false;
  (blocks || []).forEach((b) => {
    const x = esc(String(b.x || '').trim());
    if (!x) return;
    if (b.t === 'li') { if (!ul) { out += '<ul>'; ul = true; } out += `<li>${x.replace(/^[•\-–]\s*/, '')}</li>`; return; }
    if (ul) { out += '</ul>'; ul = false; }
    out += b.t === 'h' ? `<h3 data-t="h">${x}</h3>` : b.t === 'h3' ? `<h3>${x}</h3>` : `<p>${x}</p>`;
  });
  if (ul) out += '</ul>';
  return out;
}
export function htmlToBlocks(html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  const out = [];
  const txt = (el) => el.textContent.replace(/\s+/g, ' ').trim();
  [...t.content.childNodes].forEach((n) => {
    if (n.nodeType === 3) { const x = n.textContent.trim(); if (x) out.push({ t: 'p', x }); return; }
    if (n.nodeType !== 1) return;
    if (n.tagName === 'UL' || n.tagName === 'OL') { $$('li', n).forEach((li) => { const x = txt(li); if (x) out.push({ t: 'li', x }); }); return; }
    const x = txt(n); if (!x) return;
    if (/^H[1-6]$/.test(n.tagName)) out.push({ t: n.getAttribute('data-t') === 'h' ? 'h' : 'h3', x });
    else out.push({ t: 'p', x });
  });
  return out;
}
export const blocksToText = (blocks) => (blocks || []).map((b) => (b.t === 'li' ? '• ' : '') + b.x).join('\n\n');

/* link dialog: URL or search existing products / pages, open in a new tab by default */
async function linkDialog(text) {
  const [prods, pages] = await Promise.all([load('catalog'), load('pages')]);
  return new Promise((res) => {
    const body = document.createElement('div');
    body.className = 'stack';
    body.innerHTML = `<div class="field"><label for="lk-url">Link to</label><input class="input" id="lk-url" placeholder="Paste a URL or search products and pages" autocomplete="off"></div>
      <div class="olist" data-res style="max-height:15rem;overflow:auto"></div>
      <label class="check"><input type="checkbox" data-blank checked> Open in a new tab</label>`;
    const md = modal({ title: 'Insert link', body, foot: `<button class="btn" type="button" data-c>Cancel</button><button class="btn btn--primary" type="button" data-ok>Insert link</button>`, onClose: (v) => res(v) });
    const inp = body.querySelector('#lk-url'), out = body.querySelector('[data-res]');
    let picked = null;
    const draw = () => {
      const q = inp.value.trim().toLowerCase();
      if (!q || /^(https?:|mailto:|\/|#)/.test(q)) { out.innerHTML = ''; return; }
      const hits = [
        ...prods.filter((p) => (p.sku || '').toLowerCase().includes(q) || LE(p.name).toLowerCase().includes(q)).slice(0, 6).map((p) => ({ href: `product.html?p=${p.slug}`, label: LE(p.name), sub: p.sku })),
        ...pages.filter((p) => LE(p.title).toLowerCase().includes(q)).slice(0, 4).map((p) => ({ href: `page.html?p=${p.slug}`, label: LE(p.title), sub: 'Page' })),
      ];
      out.innerHTML = hits.map((h, i) => `<button type="button" class="pop__item" data-i="${i}"><span class="grow"><b>${esc(h.label)}</b> <span class="psku">${esc(h.sub)}</span></span></button>`).join('') || '<p class="small muted">No products or pages found. You can paste a full URL.</p>';
      out._hits = hits;
    };
    inp.addEventListener('input', () => { picked = null; draw(); });
    out.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; picked = out._hits[Number(b.dataset.i)]; inp.value = picked.href; out.innerHTML = `<p class="small muted">Linking to <b>${esc(picked.label)}</b></p>`; });
    md.foot.querySelector('[data-c]').onclick = () => md.close(null);
    md.foot.querySelector('[data-ok]').onclick = () => { const href = inp.value.trim(); if (!href) { inp.classList.add('is-invalid'); inp.focus(); return; } md.close({ href, blank: body.querySelector('[data-blank]').checked, text: picked ? picked.label : text }); };
  });
}

/* ------------------------------------------------------------ tag input */
export function tagInput(host, { value = [], suggestions = [], onChange, placeholder = 'Add a tag and press Enter' }) {
  let tags = [...value];
  const id = 'dl' + Math.random().toString(36).slice(2, 7);
  host.innerHTML = `<div class="row" data-chips></div><input class="input" list="${id}" placeholder="${esc(placeholder)}" data-in><datalist id="${id}">${suggestions.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>`;
  const chips = host.querySelector('[data-chips]'), inp = host.querySelector('[data-in]');
  const draw = () => { chips.innerHTML = tags.map((t, i) => `<span class="chip">${esc(t)}<button type="button" data-rm="${i}" aria-label="Remove tag ${esc(t)}">${icon('x', 'icon--sm')}</button></span>`).join('') || '<span class="small muted">No tags yet</span>'; };
  const add = (t) => { t = t.trim().toLowerCase().replace(/\s+/g, '-'); if (t && !tags.includes(t)) { tags.push(t); draw(); onChange && onChange(tags); } };
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(inp.value); inp.value = ''; }
    else if (e.key === 'Backspace' && !inp.value && tags.length) { tags.pop(); draw(); onChange && onChange(tags); }
  });
  inp.addEventListener('change', () => { if (suggestions.includes(inp.value.trim())) { add(inp.value); inp.value = ''; } });
  chips.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; tags.splice(Number(b.dataset.rm), 1); draw(); onChange && onChange(tags); });
  draw();
  return { get: () => tags };
}

/* ------------------------------------------------------------ product search (SKU or name) */
export function productSearch(input, { onPick, exclude = () => false }) {
  const wrap = input.parentNode;
  wrap.style.position = 'relative';
  const pop = document.createElement('div');
  pop.className = 'pop'; pop.hidden = true;
  pop.setAttribute('role', 'listbox');
  wrap.appendChild(pop);
  let hits = [], sel = 0;
  const draw = async () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { pop.hidden = true; return; }
    const all = await load('catalog');
    /* exact SKU first, then SKUs starting with the query, then the rest */
    const rank = (p) => { const k = (p.sku || '').toLowerCase(); return k === q ? 0 : k.startsWith(q) ? 1 : 2; };
    hits = all.filter((p) => !exclude(p) && ((p.sku || '').toLowerCase().includes(q) || LE(p.name).toLowerCase().includes(q))).sort((a, b) => rank(a) - rank(b)).slice(0, 8);
    sel = 0;
    pop.innerHTML = hits.map((p, i) => `<button type="button" class="pop__item" role="option" data-i="${i}" aria-selected="${i === 0}">${img(thumbOf((p.images || [])[0], (p.image_meta || [])[0]), { cls: '', w: 72, h: 72 })}<span class="grow"><b>${esc(LE(p.name))}</b><br><span class="psku">${esc(p.sku)}</span></span></button>`).join('') || '<div class="pop__empty">No product with this SKU or name</div>';
    pop.hidden = false;
    hydrate(pop);
  };
  input.addEventListener('input', draw);
  input.addEventListener('keydown', (e) => {
    if (pop.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(hits.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); $$('[data-i]', pop).forEach((b, i) => b.setAttribute('aria-selected', String(i === sel))); }
    if (e.key === 'Enter') { e.preventDefault(); if (hits[sel]) { onPick(hits[sel]); input.value = ''; pop.hidden = true; } }
    if (e.key === 'Escape') { pop.hidden = true; }
  });
  pop.addEventListener('mousedown', (e) => e.preventDefault());
  pop.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; onPick(hits[Number(b.dataset.i)]); input.value = ''; pop.hidden = true; });
  input.addEventListener('blur', () => setTimeout(() => { pop.hidden = true; }, 150));
}

/* ------------------------------------------------------------ misc */
export const statusBadge = (s) => (s === 'draft' ? '<span class="badge badge--warn badge--dot">Draft</span>' : s === 'hidden' ? '<span class="badge badge--dot">Hidden</span>' : '<span class="badge badge--ok badge--dot">Published</span>');
export function segmented(name, opts, value) {
  return `<div class="seg" role="group" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === value}">${esc(l)}</button>`).join('')}</div>`;
}
export function bindSeg(el, onPick) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    $$('[data-v]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onPick(b.dataset.v);
  });
}
export { L, LE };

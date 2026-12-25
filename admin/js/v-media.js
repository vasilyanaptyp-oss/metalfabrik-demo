/* Media library: the client's photos and files plus uploads; filter by type and by the product a file is used by. */
import { $, $$, esc, icon, img, hydrate, load, LE, store, kb, srcFor, isRef, fmtDate, allVersions } from './core.js';
import { toast, modal, confirmDialog, pickFiles, uploadFiles, dropzone, clientLibrary, resetLibrary, productSearch } from './ui.js';

const DL = { dimensions: 'Dimensions', product_sheet: 'Product sheet', installation: 'Installation scheme', maintenance: 'Maintenance manual', lca: 'LCA certificate' };
export async function render(view) {
  const draw = async () => {
    const [lib, prods, posts] = await Promise.all([clientLibrary(), load('products'), load('blog')]);
    const st = store.get();
    /* downloadable files of the real catalogue, grouped by file */
    const files = new Map();
    prods.forEach((p) => {
      const d = p.downloads || {};
      Object.keys(DL).forEach((k) => { const f = d[k]; if (f && f.file && !isRef(f.local || f.url)) { const e = files.get(f.file) || { name: f.file, src: f.local || f.url, kind: 'doc', type: f.type || f.file.split('.').pop(), size: f.size_kb ? f.size_kb * 1024 : null, used: new Set(), slot: DL[k] }; e.used.add(LE(p.name)); files.set(f.file, e); } });
      (d.files_3d || []).forEach((f) => { if (f.file && !isRef(f.local || '')) { const e = files.get(f.file) || { name: f.file, src: f.local || '', kind: '3d', type: f.file.split('.').pop(), used: new Set(), restricted: f.restricted !== false }; e.used.add(LE(p.name)); files.set(f.file, e); } });
    });
    /* where uploaded files are used */
    const usedBy = new Map();
    const mark = (ref, where) => { if (!isRef(ref)) return; if (!usedBy.has(ref)) usedBy.set(ref, new Set()); usedBy.get(ref).add(where); };
    prods.filter((p) => !p._deleted).forEach((p) => {
      const n = LE(p.name);
      [...(p.images || []), ...(p.project_images || [])].forEach((s) => mark(s, n));
      Object.values(p.downloads || {}).forEach((f) => { if (Array.isArray(f)) f.forEach((x) => mark(x.local, n)); else if (f) mark(f.local || f.url, n); });
      (p.attributes || []).forEach((a) => (a.values || []).forEach((v) => mark(v.image, n)));
    });
    posts.forEach((b) => mark(b.image, 'Blog: ' + LE(b.title)));
    Object.values(st.slides || {}).forEach((s) => mark(s.image, 'Home: hero slide'));
    (st.gallery || []).forEach((g) => mark(g.src, 'Home: gallery'));
    Object.values(st.categories || {}).forEach((c) => mark(c.image, 'Category: ' + LE(c.name)));
    Object.values(st.palettes || {}).forEach((p) => mark(p.image, 'Colour palette: ' + LE(p.title)));
    /* an earlier version that can be restored still needs its photos and files */
    Object.values(allVersions()).forEach((l) => l.slice(0, -1).forEach((v) => (JSON.stringify(v.patch || {}).match(/mf-media:[A-Za-z0-9_-]+/g) || []).forEach((ref) => { if (!usedBy.has(ref)) mark(ref, `an earlier version of ${LE((v.patch || {}).name) || 'a product'}`); })));
    const own = Object.values(st.media || {}).filter((m) => !m._deleted).sort((a, b) => b.created.localeCompare(a.created)).map((m) => ({ id: m.id, name: m.name, src: 'mf-media:' + m.id, thumb: 'mf-media:' + m.id, kind: m.kind === 'image' ? 'image' : /dwg|sat|step|stp|igs|skp/i.test(m.name) ? '3d' : 'doc', type: m.name.split('.').pop(), size: m.size, w: m.w, h: m.h, own: true, meta: m, used: usedBy.get('mf-media:' + m.id) || new Set() }));
    const all = [...own, ...lib.map((x) => ({ ...x, kind: 'image', own: false })), ...files.values()];
    view.innerHTML = `
      <div class="ph"><div><h1 class="ph__title">Media library<span class="ph__count">${all.length.toLocaleString('en-US')}</span></h1><p class="ph__sub">Photos and files of the catalogue. One file can serve many products (the maintenance manual, for example). Uploads are converted to WebP; duplicate names get a number.</p></div>
        <div class="ph__actions"><button class="btn btn--primary" type="button" data-up>${icon('upload')} Upload files</button></div></div>
      <section class="panel"><div class="drop" data-drop style="margin:.75rem;"><span class="drop__ic">${icon('upload')}</span><span class="drop__txt"><b>Drop photos or files here</b>PNG, JPG, JPEG and WEBP become WebP (files over 500 KB are compressed). PDF, DWG and SAT files are kept as they are.</span></div>
        <div class="toolbar"><div class="search">${icon('search')}<input class="input" type="search" placeholder="Search by file name" data-q aria-label="Search files"></div>
          <select class="select" data-type aria-label="File type"><option value="">All types</option><option value="image">Photos</option><option value="doc">Documents</option><option value="3d">3D files</option></select>
          <select class="select" data-src aria-label="Source"><option value="">All files</option><option value="own">Uploaded in this demo</option><option value="server">Already on the site</option></select>
          <div class="search-in"><input class="input" placeholder="Used by product: SKU or name" data-used aria-label="Filter by product" style="padding-left:1.125rem"></div></div>
        <div class="filters-note" data-note hidden></div>
        <div class="mgrid" data-grid></div>
        <div class="more" data-more hidden><button class="btn" type="button">Show more</button></div></section>`;
    const f = { q: '', type: '', src: '', used: null, limit: 48 };
    const list = () => all.filter((x) => (!f.q || x.name.toLowerCase().includes(f.q)) && (!f.type || x.kind === f.type) && (!f.src || (f.src === 'own') === !!x.own) && (!f.used || x.used.has(f.used)));
    const grid = $('[data-grid]', view);
    const drawGrid = () => {
      const l = list();
      grid.innerHTML = l.slice(0, f.limit).map((x, i) => `<button class="mtile is-pick ${x.own ? 'is-new' : ''}" type="button" data-i="${all.indexOf(x)}">
        <span class="mtile__img">${x.kind === 'image' ? img(x.thumb || x.src, { cls: '', w: 240, h: 180 }) : `<span class="dl__ext">${esc(x.type)}</span>`}</span>
        <span class="mtile__body"><span class="mtile__name" title="${esc(x.name)}">${esc(x.name)}</span>
          <span class="mtile__used">${x.used.size ? `Used by ${esc([...x.used][0])}${x.used.size > 1 ? ` +${x.used.size - 1}` : ''}` : x.own ? 'Not used yet' : 'In the catalogue'}</span>
          <span class="row small">${x.own ? '<span class="badge badge--accent">Uploaded</span>' : ''}${x.meta && x.meta.converted ? '<span class="badge badge--ok">WebP</span>' : ''}${x.kind === '3d' ? `<span class="badge">${icon('lock', 'icon--sm')} _r</span>` : ''}</span></span></button>`).join('') || '<div class="empty" style="grid-column:1/-1"><b>No files match</b>Change the filters.</div>';
      $('[data-more]', view).hidden = l.length <= f.limit;
      const n = $('[data-note]', view);
      n.hidden = !(f.q || f.type || f.src || f.used);
      n.innerHTML = `${l.length.toLocaleString('en-US')} files${f.used ? ` used by <b>${esc(f.used)}</b>` : ''} <button class="link" type="button" data-clear>Clear filters</button>`;
      hydrate(grid);
    };
    $('[data-q]', view).oninput = (e) => { f.q = e.target.value.trim().toLowerCase(); f.limit = 48; drawGrid(); };
    $('[data-type]', view).onchange = (e) => { f.type = e.target.value; f.limit = 48; drawGrid(); };
    $('[data-src]', view).onchange = (e) => { f.src = e.target.value; f.limit = 48; drawGrid(); };
    productSearch($('[data-used]', view), { onPick: (p) => { f.used = LE(p.name); const u = $('[data-used]', view); u.placeholder = `Used by: ${LE(p.name)}`; u.classList.add('is-set'); f.limit = 48; drawGrid(); } });
    $('[data-more] button', view).onclick = () => { f.limit += 48; drawGrid(); };
    view.onclick = (e) => {
      if (e.target.closest('[data-clear]')) { Object.assign(f, { q: '', type: '', src: '', used: null, limit: 48 }); $('[data-q]', view).value = ''; $('[data-type]', view).value = ''; $('[data-src]', view).value = ''; $('[data-used]', view).placeholder = 'Used by product: SKU or name'; $('[data-used]', view).classList.remove('is-set'); drawGrid(); return; }
      const t = e.target.closest('[data-i]'); if (t) details(all[Number(t.dataset.i)]);
    };
    const up = async (fl) => { const r = await uploadFiles(fl, { imagesOnly: false }); if (r.length) { resetLibrary(); await draw(); $('[data-src]', view).value = 'own'; $('[data-src]', view).dispatchEvent(new Event('change')); } };
    $('[data-up]', view).onclick = async () => { const fl = await pickFiles({ accept: 'image/png,image/jpeg,image/webp,.pdf,.dwg,.sat,.step,.stp', multiple: true }); if (fl.length) up(fl); };
    dropzone($('[data-drop]', view), up);
    drawGrid();

    async function details(x) {
      const url = x.own ? await srcFor(x.src) : x.src && !/^https?:/.test(x.src) ? '../' + x.src : x.src;
      const used = [...x.used];
      const body = `<div class="grid2" style="align-items:start"><div class="mtile__img" style="border-radius:var(--a-r-in);overflow:hidden">${x.kind === 'image' ? `<img src="${esc(url)}" alt="" style="width:100%;height:100%;object-fit:contain">` : `<span class="dl__ext" style="font-size:var(--t-h4)">${esc(x.type)}</span>`}</div>
        <dl class="stack" style="margin:0;gap:.625rem;font-size:var(--t-small)"><div><dt class="muted small">File name</dt><dd style="margin:0;overflow-wrap:anywhere"><b>${esc(x.name)}</b></dd></div>
          ${x.w ? `<div><dt class="muted small">Size</dt><dd style="margin:0">${x.w} × ${x.h} px${x.size ? ' · ' + kb(x.size) : ''}</dd></div>` : x.size ? `<div><dt class="muted small">Size</dt><dd style="margin:0">${kb(x.size)}</dd></div>` : ''}
          ${x.meta && x.meta.converted ? `<div><dt class="muted small">Converted</dt><dd style="margin:0">${esc(x.meta.orig.name)} (${kb(x.meta.orig.size)}) → WebP ${kb(x.meta.size)}${x.meta.hasOrig ? '<br><button class="link" type="button" data-orig>Download the original</button>' : ''}</dd></div>` : ''}
          ${x.meta ? `<div><dt class="muted small">Uploaded</dt><dd style="margin:0">${esc(fmtDate(x.meta.created.slice(0, 10)))}</dd></div>` : ''}
          ${x.kind === '3d' ? `<div><dt class="muted small">Access</dt><dd style="margin:0">${icon('lock', 'icon--sm')} Restricted: registered users with 3D access</dd></div>` : ''}
          <div><dt class="muted small">Used by ${used.length ? `(${used.length})` : ''}</dt><dd style="margin:0">${used.length ? `<div class="usedl" ${used.length > 12 ? 'tabindex="0" role="region" aria-label="Used by"' : ''}>${used.map((u) => esc(u)).join('<br>')}</div>` : 'Not used yet'}</dd></div></dl></div>`;
      const md = modal({ title: x.name, body, size: 'mid', foot: `${x.own ? `<button class="btn btn--danger" type="button" data-del style="margin-right:auto">${icon('trash')} Delete</button>` : ''}${url && x.kind !== '3d' ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${icon('ext')} Open</a>` : ''}<button class="btn btn--primary" type="button" data-ok>Done</button>` });
      md.foot.querySelector('[data-ok]').onclick = () => md.close();
      const og = $('[data-orig]', md.body);
      if (og) og.onclick = async () => { const a = document.createElement('a'); a.href = await srcFor(x.src + '-orig'); a.download = x.meta.orig.name; document.body.appendChild(a); a.click(); a.remove(); };
      const del = md.foot.querySelector('[data-del]');
      if (del) del.onclick = async () => {
        if (used.length) { toast(`This file is used by ${used[0]}${used.length > 1 ? ` and ${used.length - 1} more` : ''}. Remove it there first.`, { type: 'err' }); return; }
        md.close();
        if (!(await confirmDialog({ title: `Delete ${x.name}?`, body: 'The file is not used anywhere. You can undo right after.', ok: 'Delete file', danger: true }))) return;
        const r = store.save(`Deleted the file ${x.name}`, (s) => { s.media[x.id] = Object.assign({}, s.media[x.id], { _deleted: true }); });
        resetLibrary(); draw();
        toast(`${x.name} deleted`, { action: { label: 'Undo', fn: () => { r.undo(); resetLibrary(); draw(); } } });
      };
    }
  };
  await draw();
  return null;
}

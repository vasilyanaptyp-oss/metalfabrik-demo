/* Footer pages: list, edit title and content EN/LV, draft / publish. */
import { $, $$, esc, icon, load, LE, L, clone, store, today, fmtDate, pageBody, PREVIEW_KEY, tabGuard, storeEntry, slugify } from './core.js';
import { seoSection, seoFields, seoClean, entryKey, slugIssue, slugPatch, cutDesc } from './seo.js';
import { toast, rte, segmented, bindSeg, confirmDialog, clean, markInvalid, notSavedText, focusField } from './ui.js';

export async function render(view, { parts, go }) {
  const pages = await load('pages');
  if (parts[1]) return editor(view, pages.find((p) => p.slug === parts[1]), go);
  const st = store.get();
  view.innerHTML = `<div class="ph"><div><h1 class="ph__title">Footer pages<span class="ph__count">${pages.length}</span></h1><p class="ph__sub">About, delivery, warranty, terms and the other pages linked from the footer.</p></div></div>
    <section class="panel"><div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th>Page</th><th>Type</th><th>LV</th><th>Last change</th><th>Status</th></tr></thead><tbody>
      ${pages.map((p) => `<tr class="is-link" data-href="#/pages/${encodeURIComponent(p.slug)}"><td><a class="pname" href="#/pages/${encodeURIComponent(p.slug)}">${esc(LE(p.title))}</a><span class="small muted">${esc(L(p.title, 'lv'))}</span></td>
        <td>${p.type === 'landing' ? 'Landing page' : 'Footer'}</td><td>${p.lv_fallback_en ? '<span class="badge badge--warn">EN only</span>' : '<span class="badge badge--ok">LV</span>'}</td>
        <td class="nowrap">${esc(fmtDate(p.modified))}${(st.pages || {})[p.slug] ? ' <span class="badge badge--accent">Edited</span>' : ''}</td><td>${p.published === false ? '<span class="badge badge--warn badge--dot">Draft</span>' : '<span class="badge badge--ok badge--dot">Published</span>'}</td></tr>`).join('')}</tbody></table></div>
      <div class="cards">${pages.map((p) => `<a class="pcard" href="#/pages/${encodeURIComponent(p.slug)}"><span class="pcard__main"><b>${esc(LE(p.title))}</b><span class="small muted">${esc(fmtDate(p.modified))}</span></span><span class="pcard__side">${p.published === false ? '<span class="badge badge--warn badge--dot">Draft</span>' : '<span class="badge badge--ok badge--dot">Published</span>'}</span></a>`).join('')}</div></section>`;
  view.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a')) location.hash = tr.dataset.href; });
  return null;
}

async function editor(view, page, go) {
  if (!page) { view.innerHTML = '<div class="panel"><div class="empty"><b>Page not found</b><a class="btn" href="#/pages">Back to pages</a></div></div>'; return null; }
  const body = await pageBody(page.slug);
  const P = { title: clone(page.title), body: { en: body.en || '', lv: body.lv || '' }, published: page.published !== false, slug: page.slug, seo: seoFields(page.seo) };
  const key = entryKey('pages', page.slug);   /* the store keeps a page under its first address */
  let was = page.slug, seo = null;
  let baseline = JSON.stringify(P);
  let lang = 'en';
  const url = () => `../page.html?p=${encodeURIComponent(P.slug)}`;
  view.innerHTML = `<a class="crumb" href="#/pages">${icon('left', 'icon--sm')} Footer pages</a>
    <div class="ed-head"><div class="grow"><h1 class="ed-head__title" data-ttl>${esc(LE(P.title))}</h1><div class="ed-head__meta"><span class="small muted" data-addr>metalfabrik.eu/${esc(page.slug)}/</span><span data-st></span></div></div>
      <div class="ed-head__actions"><button class="btn" type="button" data-prev>${icon('eye')} Preview</button><a class="btn" href="${url()}" target="_blank" rel="noopener" data-viewsite>${icon('ext')} View on site</a></div></div>
    <div data-errs></div>
    <section class="sec"><div class="sec__head"><h2 class="sec__title">Page</h2><span class="grow"></span>${segmented('Status', [['draft', 'Draft'], ['published', 'Published']], P.published ? 'published' : 'draft')}</div><div class="sec__body">
      <div class="grid2"><div class="field"><label for="g-en">Title EN</label><input class="input" id="g-en" value="${esc(L(P.title, 'en'))}"></div><div class="field"><label for="g-lv">Title LV</label><input class="input" id="g-lv" value="${esc(L(P.title, 'lv'))}"></div></div></div></section>
    <section class="sec"><div class="sec__head"><h2 class="sec__title">Content</h2><span class="grow"></span>${segmented('Language', [['en', 'EN'], ['lv', 'LV']], 'en')}</div><p class="sec__desc">Headings, lists, bold text and links. Links open in a new tab by default.</p><div class="sec__body"><div data-rte></div><p class="field__hint" data-lvnote hidden>No LV text: the LV site shows the EN text with a note.</p></div></section>
    <section class="sec" data-seobox></section>
    <div class="savebar" data-savebar><div class="savebar__state" role="status"><span class="dot"></span><span data-state>No unsaved changes</span><span class="hint muted small">· <span class="kbd">Ctrl</span> <span class="kbd">S</span> saves</span></div>
      <div class="savebar__actions"><button class="btn btn--primary" type="button" data-save>${icon('save')} Save</button></div></div>`;
  const bar = $('[data-savebar]', view);
  const dirty = () => JSON.stringify(P) !== baseline;
  const stBadge = () => { $('[data-st]', view).innerHTML = P.published ? '<span class="badge badge--ok badge--dot">Published</span>' : '<span class="badge badge--warn badge--dot">Draft</span>'; };
  const changed = () => { const d = dirty(); bar.classList.toggle('is-dirty', d); $('[data-state]', view).textContent = d ? 'Unsaved changes' : 'No unsaved changes'; $('[data-ttl]', view).textContent = LE(P.title); if (seo) seo.refresh(); };
  stBadge();
  const ed = rte($('[data-rte]', view), { html: P.body.en, mode: 'html', label: 'Page content', onInput: () => { P.body[lang] = ed.get(); changed(); } });
  const nice = (t) => (t.length > 4 && t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t), titleOf = (l) => nice(L(P.title, l).trim() || LE(P.title).trim());
  const segs = $$('.seg', view);
  seo = seoSection({ host: $('[data-seobox]', view), pre: 'g', s: P.seo, what: { name: 'page', auto: 'the standard photo of the site' }, onChange: () => changed(),
    auto: { title: (l) => `${titleOf(l)} · Metalfabrik`, image: () => '', desc: (l) => (l === 'lv' && !String(P.body.lv || '').trim() ? `${titleOf(l)}: lapa pašlaik pieejama angļu valodā.` : cutDesc(L(P.body, l) || P.body.en)) },
    slug: { get: () => P.slug, set: (v) => { P.slug = v; }, gen: () => slugify(L(P.title, 'en')), full: () => `metalfabrik.eu/${P.slug || '…'}/`, was }, trail: () => [P.slug || '…'] });
  bindSeg(segs[0], (v) => { P.published = v === 'published'; stBadge(); changed(); });
  bindSeg(segs[1], (v) => { P.body[lang] = ed.get(); lang = v; ed.set(P.body[lang] || ''); $('[data-lvnote]', view).hidden = !(lang === 'lv' && !P.body.lv); });
  const titleErr = () => (L(P.title, 'en').trim() ? [] : [{ msg: 'The EN title is required.', field: '#g-en', label: 'Title EN' }]);
  $('#g-en', view).addEventListener('input', (e) => { P.title.en = e.target.value; changed(); if ($('[data-finv]', view)) { markInvalid(view, titleErr()); if (!titleErr().length) $('[data-errs]', view).innerHTML = ''; } });
  $('#g-lv', view).addEventListener('input', (e) => { P.title.lv = e.target.value; changed(); });
  const out = () => ({ title: clone(P.title), body: { en: clean(P.body.en), lv: clean(P.body.lv) }, published: P.published, modified: today(), lv_fallback_en: !P.body.lv, seo: seoClean(P.seo) });
  const guard = tabGuard(() => storeEntry('pages', key));
  async function save() {
    P.body[lang] = ed.get();
    if (titleErr().length) {
      $('[data-errs]', view).innerHTML = `<div class="alert alert--err" role="alert" style="margin-bottom:1rem">${icon('warn')}<span>The EN title is required.</span></div>`;
      markInvalid(view, titleErr()); focusField(view, titleErr());
      toast(notSavedText(['Title EN']), { type: 'err' });
      return false;
    }
    const bad = await slugIssue('page', P.slug, was);
    if (bad) {
      const e = [{ msg: bad, field: '#g-slug', label: 'URL slug' }];
      $('[data-errs]', view).innerHTML = `<div class="alert alert--err" role="alert" style="margin-bottom:1rem">${icon('warn')}<span>${esc(bad)}</span></div>`;
      markInvalid(view, e); focusField(view, e); toast(notSavedText(['URL slug']), { type: 'err' });
      return false;
    }
    markInvalid(view, []);
    if (!P.published && !(await confirmDialog({ title: 'Save as draft?', body: 'A draft page is not shown on the site; its footer link leads to “page not found” until you publish it again.', ok: 'Save as draft' }))) return false;
    $('[data-errs]', view).innerHTML = '';
    if (guard.stale() && !(await confirmDialog({ title: 'This page was changed in another tab', body: 'It was saved in another tab or window after you opened it here. If you save now, your version replaces that one.', ok: 'Replace with my version', cancel: 'Cancel', danger: true }))) return false;
    try { store.save(`Edited the page “${LE(P.title)}”${P.published ? '' : ' (draft)'}`, (st) => { st.pages = st.pages || {}; st.pages[key] = Object.assign({}, st.pages[key] || {}, out(), slugPatch(st.pages[key], was, P.slug)); }, { href: `#/pages/${P.slug}`, site: url() }); } catch (e) { toast(e.message, { type: 'err' }); return false; }
    if (P.slug !== was) { was = P.slug; history.replaceState(null, '', `#/pages/${encodeURIComponent(was)}`); $('[data-viewsite]', view).href = url(); $('[data-addr]', view).textContent = `metalfabrik.eu/${was}/`; }
    baseline = JSON.stringify(P); guard.mark(); changed();
    toast(P.published ? 'Saved · the page shows the change now' : 'Saved as draft', { link: { label: P.published ? 'View on site' : 'Preview', href: P.published ? url() : url() + '&mfpreview=1' } });
    return true;
  }
  $('[data-save]', view).onclick = save;
  $('[data-prev]', view).onclick = () => { P.body[lang] = ed.get(); const o = out(); o.published = true; localStorage.setItem(PREVIEW_KEY, JSON.stringify({ kind: 'page', key, slug: P.slug, page: { ...o, slug: P.slug } })); window.open(url() + '&mfpreview=1', '_blank', 'noopener'); };
  const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } };
  document.addEventListener('keydown', onKey);
  void go;
  return { dirty, external: () => { if (guard.stale() && !dirty()) { go(location.hash); toast('This page was saved in another tab: showing the latest version'); } }, leave: async () => (!dirty() ? true : confirmDialog({ title: 'Leave without saving?', body: 'The page has unsaved changes.', ok: 'Leave without saving', cancel: 'Stay', danger: true })), destroy: () => document.removeEventListener('keydown', onKey) };
}

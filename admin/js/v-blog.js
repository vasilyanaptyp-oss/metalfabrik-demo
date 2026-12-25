/* Blog: list, post editor (title, date, thumbnail, category, text EN/LV), draft / publish, preview. */
import { $, $$, esc, icon, img, hydrate, load, LE, L, clone, slugify, store, today, fmtDate, postBody, PREVIEW_KEY, tabGuard, storeEntry } from './core.js';
import { seoSection, seoFields, seoClean, entryKey, slugPatch, cutDesc } from './seo.js';
import { toast, confirmDialog, mediaPicker, rte, segmented, bindSeg, clean, markInvalid, notSavedText, focusField } from './ui.js';

const nice = (t) => (t && t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t || '');
export async function render(view, { parts, go }) {
  if (parts[1]) return editor(view, parts[1], go);
  const posts = (await load('blog')).filter((p) => !p._deleted);
  const st = store.get();
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Blog<span class="ph__count">${posts.length}</span></h1><p class="ph__sub">Write a post, pick a cover photo, publish. The newest posts also appear on the home page when the blog block is on.</p></div>
      <div class="ph__actions"><a class="btn" href="../blog.html" target="_blank" rel="noopener">${icon('ext')} View blog</a><a class="btn btn--primary" href="#/blog/new">${icon('plus')} New post</a></div></div>
    <section class="panel"><div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th class="thumb"><span class="sr">Cover</span></th><th>Title</th><th>Date</th><th>LV</th><th>Status</th></tr></thead>
      <tbody>${posts.map((p) => `<tr class="is-link" data-href="#/blog/${encodeURIComponent(p.slug)}"><td class="thumb">${img(p.image_sm || p.image, { cls: 'thumbimg thumbimg--cover', w: 88, h: 88 })}</td>
        <td><a class="pname" href="#/blog/${encodeURIComponent(p.slug)}">${esc(nice(LE(p.title)))}</a><span class="small muted">${esc(((p.categories || {}).en || [])[0] || '')}</span></td>
        <td class="nowrap">${esc(fmtDate(p.date))}</td><td>${p.has_lv || L(p.title, 'lv') ? '<span class="badge badge--ok">LV</span>' : '<span class="badge badge--warn">EN only</span>'}</td>
        <td>${p.published === false ? '<span class="badge badge--warn badge--dot">Draft</span>' : '<span class="badge badge--ok badge--dot">Published</span>'}${(st.posts || {})[p.slug] && (st.posts || {})[p.slug]._new ? ' <span class="badge badge--accent">New</span>' : ''}</td></tr>`).join('')}</tbody></table></div>
      <div class="cards">${posts.map((p) => `<a class="pcard" href="#/blog/${encodeURIComponent(p.slug)}">${img(p.image_sm || p.image, { cls: 'thumbimg thumbimg--cover', w: 96, h: 96 })}<span class="pcard__main"><b>${esc(nice(LE(p.title)))}</b><span class="small muted">${esc(fmtDate(p.date))}</span></span><span class="pcard__side">${p.published === false ? '<span class="badge badge--warn badge--dot">Draft</span>' : '<span class="badge badge--ok badge--dot">Published</span>'}</span></a>`).join('')}</div>
      ${posts.length ? '' : '<div class="empty"><b>No posts yet</b><a class="btn btn--primary" href="#/blog/new">Write the first post</a></div>'}</section>`;
  hydrate(view);
  view.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a')) location.hash = tr.dataset.href; });
  return null;
}

async function editor(view, slugParam, go) {
  const isNew = slugParam === 'new';
  const all = await load('blog');
  const catsEn = [...new Set(all.flatMap((p) => (p.categories && p.categories.en) || []))];
  const catLv = {}; all.forEach((p) => ((p.categories && p.categories.en) || []).forEach((c, i) => { const lv = ((p.categories && p.categories.lv) || [])[i]; if (lv && !catLv[c]) catLv[c] = lv; }));
  let orig;
  if (isNew) orig = { slug: '', date: today(), title: { en: '', lv: '' }, excerpt: { en: '', lv: '' }, image: '', categories: { en: [catsEn[0] || 'Materials'], lv: [catLv[catsEn[0]] || ''] }, published: false, body: { en: '', lv: '' } };
  else {
    const p = all.find((x) => x.slug === slugParam);
    if (!p) { view.innerHTML = '<div class="panel"><div class="empty"><b>Post not found</b><a class="btn" href="#/blog">Back to blog</a></div></div>'; return null; }
    orig = clone(p); orig.body = await postBody(p.slug); orig.published = p.published !== false;
  }
  const P = clone(orig);
  P.body = P.body || { en: '', lv: '' }; P.excerpt = P.excerpt || { en: '', lv: '' }; P.seo = seoFields(P.seo);
  /* the store keeps a post under its first address; a new post gets a free key */
  const key = () => (isNew ? ((store.get().posts || {})[P.slug] ? `${P.slug}-new` : P.slug) : entryKey('posts', orig.slug));
  let slugTouched = !isNew;
  let lang = 'en';
  let baseline = JSON.stringify(P);
  view.innerHTML = `<a class="crumb" href="#/blog">${icon('left', 'icon--sm')} Blog</a>
    <div class="ed-head"><span data-cov>${img(P.image, { cls: 'ed-head__img', w: 120, h: 120 })}</span><div class="grow"><h1 class="ed-head__title" data-ttl>${esc(nice(LE(P.title)) || 'New post')}</h1>
      <div class="ed-head__meta"><span data-st>${P.published ? '<span class="badge badge--ok badge--dot">Published</span>' : '<span class="badge badge--warn badge--dot">Draft</span>'}</span><span class="small muted" data-dt>${esc(fmtDate(P.date))}</span></div></div>
      <div class="ed-head__actions"><button class="btn" type="button" data-prev>${icon('eye')} Preview</button>${isNew ? '' : `<a class="btn" href="../blog.html?p=${encodeURIComponent(P.slug)}" target="_blank" rel="noopener" data-viewsite>${icon('ext')} View on site</a>`}</div></div>
    <div data-errs></div>
    <div class="split split--post">
      <div class="stack" style="gap:1rem">
        <section class="sec"><div class="sec__head"><h2 class="sec__title">Title & summary</h2></div><div class="sec__body">
          <div class="grid2"><div class="field"><label for="b-ten">Title EN</label><input class="input" id="b-ten" value="${esc(L(P.title, 'en'))}" placeholder="What is the post about?"></div><div class="field"><label for="b-tlv">Title LV</label><input class="input" id="b-tlv" value="${esc(L(P.title, 'lv'))}" placeholder="Virsraksts latviski"></div></div>
          <div class="grid2"><div class="field"><label for="b-xen">Summary EN <span class="muted small">(optional)</span></label><textarea class="textarea" id="b-xen" rows="2" placeholder="Taken from the first lines of the text if empty">${esc(L(P.excerpt, 'en'))}</textarea></div><div class="field"><label for="b-xlv">Summary LV</label><textarea class="textarea" id="b-xlv" rows="2">${esc(L(P.excerpt, 'lv'))}</textarea></div></div></div></section>
        <section class="sec"><div class="sec__head"><h2 class="sec__title">Text</h2><span class="grow"></span>${segmented('Language', [['en', 'EN'], ['lv', 'LV']], 'en')}</div><p class="sec__desc">Subheadings, bold text, lists and links. Links open in a new tab by default.</p><div class="sec__body"><div data-rte></div><p class="field__hint" data-lvnote hidden>No LV text: the LV blog shows this post in English with a note.</p></div></section>
        <section class="sec" data-seobox></section>
      </div>
      <div class="stack" style="gap:1rem">
        <section class="sec"><div class="sec__head"><h2 class="sec__title">Publish</h2></div><div class="sec__body">
          ${segmented('Status', [['draft', 'Draft'], ['published', 'Published']], P.published ? 'published' : 'draft')}
          <div class="field"><label for="b-date">Date</label><input class="input" type="date" id="b-date" value="${esc(P.date)}"></div>
          <div class="field"><label for="b-cat">Category</label><select class="select" id="b-cat">${catsEn.map((c) => `<option ${((P.categories || {}).en || [])[0] === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
          </div></section>
        <section class="sec"><div class="sec__head"><h2 class="sec__title">Cover photo</h2></div><div class="sec__body">
          <div data-coverbig>${P.image ? img(P.image, { cls: 'cover-img', w: 480, h: 270 }) : '<div class="drop" style="justify-content:center"><span class="muted small">No cover yet</span></div>'}</div>
          <button class="btn" type="button" data-cover>${icon('image')} ${P.image ? 'Change cover' : 'Choose cover photo'}</button>
          <span class="field__hint">Pick one of your photos or upload one. Used as the thumbnail in the blog list and on the home page.</span></div></section>
      </div></div>
    <div class="savebar" data-savebar><div class="savebar__state" role="status"><span class="dot"></span><span data-state>No unsaved changes</span><span class="hint muted small">· <span class="kbd">Ctrl</span> <span class="kbd">S</span> saves</span></div>
      <div class="savebar__actions"><button class="btn btn--ghost" type="button" data-del ${isNew ? 'hidden' : ''} aria-label="Delete post">${icon('trash')}<span class="lbl">Delete</span></button><button class="btn btn--primary" type="button" data-save>${icon('save')} Save</button></div></div>`;
  hydrate(view);
  const bar = $('[data-savebar]', view);
  const dirty = () => JSON.stringify(P) !== baseline;
  let seo = null;
  let refused = false;   /* true after a refused save: the messages then follow the typing */
  const changed = () => { const d = dirty(); bar.classList.toggle('is-dirty', d); $('[data-state]', view).textContent = d ? 'Unsaved changes' : 'No unsaved changes'; $('[data-ttl]', view).textContent = nice(LE(P.title)) || 'New post'; if (seo) seo.refresh(); if (refused) showErrs(validate()); };
  const ed = rte($('[data-rte]', view), { html: P.body.en, mode: 'html', label: 'Post text', placeholder: 'Write the post…', onInput: () => { P.body[lang] = ed.get(); changed(); } });
  bindSeg($('.sec__head .seg', view), (v) => { P.body[lang] = ed.get(); lang = v; ed.set(P.body[lang] || ''); $('[data-lvnote]', view).hidden = !(lang === 'lv' && !P.body.lv); });
  const statusSeg = $('.seg[aria-label="Status"]', view);
  bindSeg(statusSeg, (v) => { P.published = v === 'published'; $('[data-st]', view).innerHTML = P.published ? '<span class="badge badge--ok badge--dot">Published</span>' : '<span class="badge badge--warn badge--dot">Draft</span>'; changed(); });
  const bindIn = (sel, fn) => $(sel, view).addEventListener('input', (e) => { fn(e.target.value); changed(); });
  bindIn('#b-ten', (v) => { P.title.en = v; if (!slugTouched) P.slug = slugify(v); });
  bindIn('#b-tlv', (v) => { P.title.lv = v; });
  bindIn('#b-xen', (v) => { P.excerpt.en = v; });
  bindIn('#b-xlv', (v) => { P.excerpt.lv = v; });
  bindIn('#b-date', (v) => { P.date = v; $('[data-dt]', view).textContent = fmtDate(v); });
  $('#b-cat', view).addEventListener('change', (e) => { P.categories = { en: [e.target.value], lv: [catLv[e.target.value] || ''] }; changed(); });
  $('[data-cover]', view).onclick = async () => {
    const r = await mediaPicker({ title: 'Cover photo', note: 'Wide photos (16:9 or 3:2) look best.' });
    if (!r || !r[0]) return;
    P.image = r[0].src; delete P.image_sm;
    $('[data-coverbig]', view).innerHTML = img(P.image, { cls: 'cover-img', w: 480, h: 270 });
    $('[data-cov]', view).innerHTML = img(P.image, { cls: 'ed-head__img', w: 120, h: 120 });
    $('[data-cover]', view).innerHTML = `${icon('image')} Change cover`;
    hydrate(view); changed();
  };
  const excerptOf = (html) => { const t = document.createElement('div'); t.innerHTML = clean(html); const s = t.textContent.replace(/\s+/g, ' ').trim(); return s.length > 180 ? s.slice(0, 180).replace(/\s+\S*$/, '') + '…' : s; };
  const hasLv = () => !!(L(P.title, 'lv').trim() && String(P.body.lv || '').trim());
  const titleOf = (l) => nice(L(P.title, l).trim() || LE(P.title).trim()) || 'Title of the post';
  seo = seoSection({ host: $('[data-seobox]', view), pre: 'b', s: P.seo, what: { name: 'post', auto: 'the cover photo' }, onChange: () => changed(),
    auto: { title: (l) => `${titleOf(l)} · Metalfabrik`, image: () => P.image,
      desc: (l) => cutDesc(l === 'lv' && !hasLv() ? `${titleOf(l)}: raksts pašlaik pieejams angļu valodā.` : L(P.excerpt, l).trim() || (l === 'lv' && excerptOf(P.body.lv || '')) || L(P.excerpt, 'en').trim() || excerptOf(P.body.en || '')) },
    slug: { get: () => P.slug, set: (v) => { P.slug = v; slugTouched = true; }, gen: () => slugify(L(P.title, 'en')), full: () => `metalfabrik.eu/blog/${P.slug || '…'}/`, was: isNew ? '' : orig.slug }, trail: () => ['blog', P.slug || '…'] });
  const record = () => {
    P.body[lang] = ed.get();
    const out = { slug: P.slug, date: P.date, title: clone(P.title), excerpt: { en: P.excerpt.en || excerptOf(P.body.en), lv: P.excerpt.lv || (P.body.lv ? excerptOf(P.body.lv) : '') }, image: P.image,
      categories: clone(P.categories), tags: P.tags || { en: [], lv: [] }, published: P.published, has_lv: !!(L(P.title, 'lv') && P.body.lv), lv_fallback_en: !P.body.lv, body: { en: clean(P.body.en), lv: clean(P.body.lv || '') }, seo: seoClean(P.seo) };
    if (P.image_sm) out.image_sm = P.image_sm;
    return out;
  };
  const validate = () => {
    const e = [];
    const add = (msg, field, label) => e.push({ msg, field, label });   /* every problem names its field */
    if (!L(P.title, 'en').trim()) add('The post needs an EN title.', '#b-ten', 'Title EN');
    if (!P.slug) add('The URL slug is empty.', '#b-slug', 'URL slug');
    else if (all.some((x) => x.slug === P.slug && (isNew || x.slug !== orig.slug))) add(`The address “${P.slug}” is already used by another post.`, '#b-slug', 'URL slug');
    if (!P.date) add('Choose a date.', '#b-date', 'Date');
    if (P.published && !P.image) add('A published post needs a cover photo.', '[data-cover]', 'Cover photo');
    if (P.published && !ed.text() && !P.body.en) add('The post has no text yet.', '[data-rte] .rte__ed', 'Text');
    return e;
  };
  const showErrs = (errs) => {
    const html = errs.length ? `<div class="alert alert--err" role="alert" style="margin-bottom:1rem">${icon('warn')}<div><b>Not saved yet.</b><ul>${errs.map((m) => `<li>${esc(m.msg)}</li>`).join('')}</ul></div></div>` : '';
    const box = $('[data-errs]', view);
    if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; }
    markInvalid(view, errs);
    refused = errs.length > 0;
  };
  const guard = tabGuard(() => storeEntry('posts', key()));
  async function save() {
    P.body[lang] = ed.get();
    const errs = validate();
    showErrs(errs);
    if (errs.length) { toast(notSavedText(errs.map((x) => x.label)), { type: 'err' }); if (!focusField(view, errs)) window.scrollTo({ top: 0, behavior: 'smooth' }); return false; }
    if (guard.stale() && !(await confirmDialog({ title: 'This post was changed in another tab', body: 'It was saved in another tab or window after you opened it here. If you save now, your version replaces that one.', ok: 'Replace with my version', cancel: 'Cancel', danger: true }))) return false;
    const out = record(), k = key(), moved = !isNew && P.slug !== orig.slug;
    const url = `../blog.html?p=${encodeURIComponent(P.slug)}`;
    try {
      store.save(`${isNew ? 'Wrote' : 'Edited'} blog post “${nice(LE(P.title))}”${P.published ? '' : ' (draft)'}`, (st) => {
        st.posts = st.posts || {};
        st.posts[k] = Object.assign({}, st.posts[k] || {}, out, isNew ? { _new: true } : slugPatch(st.posts[k], orig.slug, P.slug));
      }, { href: `#/blog/${encodeURIComponent(P.slug)}`, site: url });
    } catch (e) { toast(e.message, { type: 'err' }); return false; }
    orig.slug = P.slug; guard.mark();
    baseline = JSON.stringify(P); changed();
    if (moved) { history.replaceState(null, '', `#/blog/${encodeURIComponent(P.slug)}`); const v = $('[data-viewsite]', view); if (v) v.href = url; }
    toast(P.published ? 'Published · the post is on the blog' : 'Saved as draft', { link: P.published ? { label: 'View on site', href: url } : { label: 'Preview', href: url + '&mfpreview=1' } });
    if (isNew) { baseline = ''; setTimeout(() => go(`#/blog/${encodeURIComponent(P.slug)}`), 0); }
    return true;
  }
  $('[data-save]', view).onclick = save;
  $('[data-prev]', view).onclick = () => {
    if (!P.slug) { toast('Give the post a title first.', { type: 'err' }); return; }
    const out = record(); out.published = true; if (isNew) out._new = true;
    localStorage.setItem(PREVIEW_KEY, JSON.stringify({ kind: 'post', key: key(), slug: P.slug, post: out }));
    window.open(`../blog.html?p=${encodeURIComponent(P.slug)}&mfpreview=1`, '_blank', 'noopener');
  };
  $('[data-del]', view).onclick = async () => {
    if (!(await confirmDialog({ title: 'Delete this post?', body: 'It disappears from the blog and the home page. You can undo right after.', ok: 'Delete post', danger: true }))) return;
    const r = store.save(`Deleted blog post “${nice(LE(P.title))}”`, (st) => { st.posts = st.posts || {}; const k = key(); st.posts[k] = Object.assign({}, st.posts[k] || {}, { slug: orig.slug, _deleted: true }); });
    baseline = JSON.stringify(P);
    go('#/blog');
    setTimeout(() => toast('Post deleted', { action: { label: 'Undo', fn: () => { r.undo(); go(`#/blog/${encodeURIComponent(orig.slug)}`); } } }), 50);
  };
  const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } };
  document.addEventListener('keydown', onKey);
  if (isNew) setTimeout(() => $('#b-ten', view).focus(), 40);
  return {
    dirty,
    external: () => { if (guard.stale() && !dirty()) { go(location.hash); toast('This post was saved in another tab: showing the latest version'); } },
    leave: async () => (!dirty() || baseline === '' ? true : confirmDialog({ title: 'Leave without saving?', body: 'The post has unsaved changes.', ok: 'Leave without saving', cancel: 'Stay', danger: true })),
    destroy: () => document.removeEventListener('keydown', onKey),
  };
}

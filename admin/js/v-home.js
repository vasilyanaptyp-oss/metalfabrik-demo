/* Home page: hero slides (image, title, description, CTA, publish/hide, order), gallery images, blog block on/off. */
import { $, $$, esc, icon, img, hydrate, load, LE, L, clone, store, homeData, homeCopy, imageSize, uid, isRef } from './core.js';
import { toast, modal, confirmDialog, sortable, moveInArray, mediaPicker } from './ui.js';

const SITE_IMG = 'assets/img/site/';
function slideImg(s) {
  if (s.photo_src) return s.photo_src;
  if (s.photo) return `${SITE_IMG}${s.photo}-${(s.photo_w || [800])[0]}.webp`;
  if (s.photo_base) return `${s.photo_base}-960.webp`;
  if (s.image_base) return `${s.image_base}-960.webp`;
  if (s.image) return `${SITE_IMG}${s.image}-900.webp`;
  return '';
}
const galImg = (g) => g.src || `${SITE_IMG}${g.image}-${g.w >= 1600 ? 800 : 480}.webp`;

export async function render(view) {
  const draw = async () => {
    const { cur } = await homeData();
    const st = store.get();
    const S = st.slides || {};
    const slides = cur.hero.slides;
    /* the admin shows the stored ref (mf-media:…), not the data-URL copy the site uses */
    slides.forEach((s) => { const p = S[s.id]; if (p && p.image) s._img = p.image; });
    const gallery = Array.isArray(st.gallery) ? clone(st.gallery) : clone(cur.gallery);
    const blogOn = cur.blog ? cur.blog.enabled !== false : true;
    const cats = await load('categories');
    const hl = cats.filter((c) => c.highlighted && c.published !== false && !c._deleted).sort((a, b) => (a.highlight_order ?? 99) - (b.highlight_order ?? 99));
    view.innerHTML = `
      <div class="ph"><div><h1 class="ph__title">Home page</h1><p class="ph__sub">Hero slides, the photo gallery and the blog block. Changes appear on the site as soon as you save.</p></div>
        <div class="ph__actions"><a class="btn" href="../index.html" target="_blank" rel="noopener">${icon('ext')} View home page</a></div></div>
      <section class="panel"><div class="panel__head"><h2 class="panel__title">Hero slides</h2><span class="muted small">${slides.filter((s) => s.published !== false).length} published · drag to reorder</span><span class="grow"></span><button class="btn btn--primary btn--sm" type="button" data-add-slide>${icon('plus', 'icon--sm')} Add slide</button></div>
        <div class="panel__body"><div class="slides" data-slides>${slides.map((s, i) => `<div class="slide ${s.published === false ? 'is-off' : ''}" data-sid="${esc(s.id)}">
          <button class="handle" type="button" aria-label="Drag slide ${i + 1}">${icon('grip', 'icon--sm')}</button>
          ${img(s._img || slideImg(s), { cls: 'slide__img', w: 240, h: 135 })}
          <div style="min-width:0"><div class="slide__title">${esc(LE(s.title))}</div><div class="small muted">${esc(LE(s.text)) || 'No description'}${s.cta ? ` · Button: ${esc(LE(s.cta.label))}` : ''}</div>
            <div class="row" style="margin-top:.3rem">${s.published === false ? '<span class="badge">Hidden</span>' : '<span class="badge badge--ok badge--dot">Published</span>'}<span class="small muted">Slide ${i + 1}</span></div></div>
          <div class="row slide__actions"><label class="switch"><input type="checkbox" data-spub ${s.published === false ? '' : 'checked'}><span class="switch__ui"></span><span class="sr">Publish slide ${esc(LE(s.title))}</span><span class="small">${s.published === false ? 'Hidden' : 'Shown'}</span></label>
            <button class="btn btn--sm" type="button" data-sedit>${icon('pencil', 'icon--sm')} Edit</button>
            <a class="btn btn--sm btn--ghost btn--icon" href="../index.html?preview=${encodeURIComponent(s.id)}" target="_blank" rel="noopener" aria-label="Preview slide">${icon('eye', 'icon--sm')}</a></div></div>`).join('')}</div></div></section>
      <section class="panel"><div class="panel__head"><h2 class="panel__title">Gallery</h2><span class="muted small">${gallery.filter((g) => g.published !== false).length} shown · horizontal and vertical photos · drag to reorder</span><span class="grow"></span><button class="btn btn--sm" type="button" data-gadd>${icon('plus', 'icon--sm')} Add photos</button></div>
        <div class="panel__body"><div class="gal" data-gal>${gallery.map((g, i) => `<div class="ph-tile ${g.published === false ? 'is-off' : ''}" data-gi="${i}">
          ${g.published === false ? '<span class="ph-tile__tag">Hidden</span>' : `<span class="ph-tile__tag">${g.h > g.w ? 'Vertical' : 'Horizontal'}</span>`}
          <div class="ph-tile__img is-photo">${img(galImg(g), { cls: '', w: 240, h: 180, alt: LE(g.alt) })}</div>
          <div class="ph-tile__bar"><button class="handle" type="button" aria-label="Drag photo ${i + 1}">${icon('grip', 'icon--sm')}</button><span class="ph-tile__n">${i + 1}</span>
            <button class="btn btn--sm btn--ghost btn--icon" type="button" data-gvis aria-label="${g.published === false ? 'Show' : 'Hide'} photo ${i + 1}" title="${g.published === false ? 'Show' : 'Hide'}">${icon(g.published === false ? 'eye' : 'eyeoff', 'icon--sm')}</button>
            <button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-grm aria-label="Remove photo ${i + 1}" title="Remove">${icon('trash', 'icon--sm')}</button></div></div>`).join('')}</div></div></section>
      <div class="grid2" style="margin-top:1rem">
        <section class="panel"><div class="panel__head"><h2 class="panel__title">Blog block</h2></div><div class="panel__body stack">
          <label class="switch"><input type="checkbox" data-blog ${blogOn ? 'checked' : ''}><span class="switch__ui"></span>Show the 3 latest blog posts on the home page</label>
          <p class="field__hint">Posts come from the <a href="#/blog">Blog</a>. Turn the block off when there is nothing new to show.</p></div></section>
        <section class="panel"><div class="panel__head"><h2 class="panel__title">Highlighted categories</h2><span class="grow"></span><a class="btn btn--sm" href="#/categories">Change</a></div><div class="panel__body">
          <div class="row">${hl.map((c, i) => `<span class="chip" style="padding-right:.65rem">${i + 1}. ${esc(LE(c.name))}</span>`).join('') || '<span class="muted">Default six</span>'}</div></div></section>
      </div>`;
    hydrate(view);

    const save = (label, fn, msg, undo = false) => {
      let r = null;
      try { r = store.save(label, fn, { href: '#/home', site: '../index.html' }); } catch (e) { toast(e.message, { type: 'err' }); return null; }
      toast(msg, undo && r ? { action: { label: 'Undo', fn: () => { r.undo(); draw(); } } } : { link: { label: 'View home page', href: '../index.html' } });
      draw();
      return r;
    };
    /* slides */
    const ids = slides.map((s) => s.id);
    sortable($('[data-slides]', view), { items: '.slide', onSort: (rows) => {
      const order = rows.map((r) => r.dataset.sid);
      save('Changed the order of hero slides', (st2) => { st2.slides = st2.slides || {}; order.forEach((id, i) => { const x = slides.find((y) => y.id === id); st2.slides[id] = Object.assign({}, st2.slides[id] || {}, { order: i + 1, published: x ? x.published !== false : true }); }); }, 'Slide order saved');
    } });
    view.onchange = (e) => {
      const row = e.target.closest('[data-sid]');
      if (row && e.target.matches('[data-spub]')) {
        const s = slides.find((x) => x.id === row.dataset.sid), on = e.target.checked;
        if (!on && slides.filter((x) => x.published !== false).length <= 1) { e.target.checked = true; toast('Keep at least one slide published.', { type: 'err' }); return; }
        save(`${on ? 'Published' : 'Hid'} hero slide “${LE(s.title)}”`, (st2) => { st2.slides = st2.slides || {}; st2.slides[s.id] = Object.assign({}, st2.slides[s.id] || {}, { published: on }); ids.forEach((id, i) => { const x = slides.find((y) => y.id === id); st2.slides[id] = Object.assign({ published: x ? x.published !== false : true }, st2.slides[id] || {}); if (st2.slides[id].order == null) st2.slides[id].order = i + 1; }); },
          on ? `Slide “${LE(s.title)}” is shown on the home page` : `Slide “${LE(s.title)}” is hidden from the home page`, !on);
      }
      if (e.target.matches('[data-blog]')) {
        const on = e.target.checked;
        save(`Turned the home page blog block ${on ? 'on' : 'off'}`, (st2) => { st2.blogEnabled = on; }, on ? 'Blog block is on' : 'Blog block is off');
      }
    };
    view.onclick = async (e) => {
      if (e.target.closest('[data-add-slide]')) return editSlide(null);
      const row = e.target.closest('[data-sid]');
      if (row && e.target.closest('[data-sedit]')) return editSlide(slides.find((x) => x.id === row.dataset.sid));
      const t = e.target.closest('[data-gi]');
      if (t) {
        const i = Number(t.dataset.gi);
        if (e.target.closest('[data-gvis]')) { const g = gallery[i]; g.published = g.published === false; saveGallery(g.published ? 'Showed a gallery photo' : 'Hid a gallery photo', g.published ? 'Photo shown in the gallery' : 'Photo hidden from the gallery'); }
        if (e.target.closest('[data-grm]')) { gallery.splice(i, 1); saveGallery('Removed a gallery photo', 'Photo removed from the gallery', true); }
      }
      if (e.target.closest('[data-gadd]')) {
        const r = await mediaPicker({ title: 'Add photos to the home gallery', multiple: true, note: 'Photos of real places work best. Vertical and horizontal photos can be mixed.' });
        if (!r || !r.length) return;
        for (const m of r) {
          const sz = m.w && m.h ? { w: m.w, h: m.h } : await imageSize(m.src);
          if (isRef(m.src) && !(await homeCopy(m.src))) { toast('The browser storage is full: remove a photo first.', { type: 'err' }); return; }
          gallery.unshift({ src: m.src, w: sz.w, h: sz.h, alt: { en: 'Metalfabrik street furniture', lv: 'Metalfabrik ielu mēbeles' }, published: true });
        }
        saveGallery(`Added ${r.length} photo${r.length > 1 ? 's' : ''} to the home gallery`, `${r.length} photo${r.length > 1 ? 's' : ''} added at the start of the gallery`);
      }
    };
    sortable($('[data-gal]', view), { items: '.ph-tile', onSort: (_, from, to) => { moveInArray(gallery, from, to); saveGallery('Changed the gallery order', 'Gallery order saved'); } });
    function saveGallery(label, msg, undo = false) { save(label, (st2) => { st2.gallery = clone(gallery); }, msg, undo); }

    async function editSlide(s) {
      const isNew = !s;
      const p = s ? Object.assign({}, (store.get().slides || {})[s.id] || {}) : {};
      const cur = {
        headline: clone(p.headline || (s ? s.title : { en: '', lv: '' })),
        text: clone(p.text || (s ? s.text : { en: '', lv: '' })) || { en: '', lv: '' },
        cta: clone(p.cta || (s && s.cta ? { label: s.cta.label, href: s.cta.href } : { label: { en: '', lv: '' }, href: '' })),
        link: clone(p.link || (s && s.link ? { label: s.link.label, href: s.link.href } : { label: { en: '', lv: '' }, href: '' })),
        image: p.image || (s ? slideImg(s) : ''),
        published: s ? s.published !== false : true,
      };
      const body = document.createElement('div');
      body.className = 'stack';
      const linkOpts = cats.filter((c) => !c._deleted).map((c) => `<option value="category.html?c=${esc(c.slug)}">Category: ${esc(LE(c.name))}</option>`).join('');
      body.innerHTML = `<div class="field"><span class="field__label">Image</span><div class="row"><span data-simg>${img(cur.image, { cls: 'cover-img', w: 480, h: 270 })}</span><button class="btn" type="button" data-spick>${icon('image')} ${cur.image ? 'Change image' : 'Choose image'}</button></div><span class="field__hint">A wide photo of a real place, at least 1600 px. ${s && s.kind === 'cutout' ? 'The product cut-out of this slide stays in front of the photo.' : ''}</span></div>
        <div class="grid2"><div class="field"><label for="s-ten">Title EN</label><input class="input" id="s-ten" value="${esc(L(cur.headline, 'en'))}"></div><div class="field"><label for="s-tlv">Title LV</label><input class="input" id="s-tlv" value="${esc(L(cur.headline, 'lv'))}"></div></div>
        <div class="grid2"><div class="field"><label for="s-den">Description EN</label><textarea class="textarea" id="s-den" rows="2">${esc(L(cur.text, 'en'))}</textarea></div><div class="field"><label for="s-dlv">Description LV</label><textarea class="textarea" id="s-dlv" rows="2">${esc(L(cur.text, 'lv'))}</textarea></div></div>
        <div class="grid3"><div class="field"><label for="s-cen">Button text EN</label><input class="input" id="s-cen" value="${esc(L(cur.cta.label, 'en'))}" placeholder="Explore now"></div><div class="field"><label for="s-clv">Button text LV</label><input class="input" id="s-clv" value="${esc(L(cur.cta.label, 'lv'))}" placeholder="Apskatīt"></div>
          <div class="field"><label for="s-chref">Button link</label><input class="input" id="s-chref" list="s-links" value="${esc(cur.cta.href || '')}" placeholder="category.html?c=benches"><datalist id="s-links">${linkOpts}<option value="blog.html">Blog</option></datalist></div></div>
        <div class="grid3"><div class="field"><label for="s-len">Second link EN <span class="muted small">(optional)</span></label><input class="input" id="s-len" value="${esc(L(cur.link.label, 'en'))}" placeholder="Read more"></div><div class="field"><label for="s-llv">Second link LV</label><input class="input" id="s-llv" value="${esc(L(cur.link.label, 'lv'))}"></div>
          <div class="field"><label for="s-lhref">Second link URL</label><input class="input" id="s-lhref" list="s-links" value="${esc(cur.link.href || '')}"></div></div>
        <label class="switch"><input type="checkbox" data-spub2 ${cur.published ? 'checked' : ''}><span class="switch__ui"></span>Published on the home page</label>
        <p class="field__err" data-serr></p>`;
      const md = modal({ title: isNew ? 'New hero slide' : `Edit slide: ${LE(cur.headline)}`, body, size: 'wide', foot: `${isNew || !(p._new) ? '' : `<button class="btn btn--danger" type="button" data-sdel style="margin-right:auto">${icon('trash')} Delete slide</button>`}<button class="btn" type="button" data-sc>Cancel</button><button class="btn btn--primary" type="button" data-sok>${isNew ? 'Add slide' : 'Save slide'}</button>` });
      hydrate(body);
      $('[data-spick]', body).onclick = async () => {
        const r = await mediaPicker({ title: 'Slide image' });
        if (r && r[0]) { cur.image = r[0].src; $('[data-simg]', body).innerHTML = img(cur.image, { cls: 'cover-img', w: 480, h: 270 }); hydrate(body); }
      };
      md.foot.querySelector('[data-sc]').onclick = () => md.close();
      const del = md.foot.querySelector('[data-sdel]');
      if (del) del.onclick = async () => { md.close(); if (!(await confirmDialog({ title: 'Delete this slide?', body: 'It disappears from the home page. You can undo right after.', ok: 'Delete slide', danger: true }))) return; save(`Deleted hero slide “${LE(cur.headline)}”`, (st2) => { st2.slides[s.id] = Object.assign({}, st2.slides[s.id], { _deleted: true }); }, 'Slide deleted', true); };
      md.foot.querySelector('[data-sok]').onclick = async () => {
        const v = (id) => $(id, body).value.trim();
        const out = { headline: { en: v('#s-ten'), lv: v('#s-tlv') }, text: { en: v('#s-den'), lv: v('#s-dlv') }, cta: { label: { en: v('#s-cen'), lv: v('#s-clv') }, href: v('#s-chref') }, link: { label: { en: v('#s-len'), lv: v('#s-llv') }, href: v('#s-lhref') }, published: $('[data-spub2]', body).checked };
        if (!out.headline.en) { $('[data-serr]', body).textContent = 'The EN title is required.'; $('#s-ten', body).focus(); return; }
        if (out.cta.label.en && !out.cta.href) { $('[data-serr]', body).textContent = 'The button needs a link.'; $('#s-chref', body).focus(); return; }
        if (!cur.image) { $('[data-serr]', body).textContent = 'Choose an image for the slide.'; return; }
        const origImg = s ? slideImg(s) : '';
        if (cur.image !== origImg || isNew) {
          if (isRef(cur.image) && !(await homeCopy(cur.image))) { $('[data-serr]', body).textContent = 'The browser storage is full: remove an uploaded photo first.'; return; }
          out.image = cur.image;
        }
        if (!out.link.label.en) out.link = { label: { en: '', lv: '' }, href: '' };
        md.close();
        const id = isNew ? 'slide-' + uid('').slice(-6) : s.id;
        save(isNew ? `Added hero slide “${out.headline.en}”` : `Edited hero slide “${out.headline.en}”`, (st2) => {
          st2.slides = st2.slides || {};
          const prev = st2.slides[id] || {};
          st2.slides[id] = Object.assign({}, prev, out, isNew ? { _new: true, order: 0 } : {});
          if (isNew) slides.forEach((x, i) => { st2.slides[x.id] = Object.assign({ published: x.published !== false }, st2.slides[x.id] || {}, { order: i + 1 }); });
        }, isNew ? 'New slide added as the first slide' : 'Slide saved');
      };
    }
  };
  await draw();
  return null;
}

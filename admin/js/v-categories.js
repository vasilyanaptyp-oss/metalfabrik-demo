/* Categories: add, rename EN/LV, reorder (drag), highlight on home (max 6), hide / publish. */
import { $, $$, esc, icon, img, hydrate, load, LE, L, clone, slugify, store, thumbOf, plural, keepHash } from './core.js';
import { toast, modal, confirmDialog, sortable, moveInArray, mediaPicker } from './ui.js';
import { seoSection, seoFields, seoClean, slugIssue, slugPatch, autoSeo } from './seo.js';

const MAX_HL = 6;
const MAX_NAME = 60;   /* same limit as a product name: longer names break the menu, the cards and the messages */
export async function render(view, { q }) {
  let order = [], seq = 0;
  const draw = async () => {
    const mine = ++seq;
    const [cats, prods] = await Promise.all([load('categories'), load('catalog')]);
    if (mine !== seq) return;   /* a newer change is already being drawn */
    const live = cats.filter((c) => !c._deleted).sort((a, b) => (a.order || 0) - (b.order || 0));
    order = live.map((c) => c.id);
    const count = (id) => prods.filter((p) => !p._deleted && (p.categories || []).includes(id)).length;
    const hl = live.filter((c) => c.highlighted && c.published !== false).sort((a, b) => (a.highlight_order ?? a.order ?? 0) - (b.highlight_order ?? b.order ?? 0));
    view.innerHTML = `
      <div class="ph"><div><h1 class="ph__title">Categories<span class="ph__count">${live.length}</span></h1><p class="ph__sub">Drag to change the order of the Street furniture menu. Up to ${MAX_HL} categories can be highlighted on the home page.</p></div>
        <div class="ph__actions"><a class="btn" href="../categories.html" target="_blank" rel="noopener">${icon('ext')} View on site</a><button class="btn btn--primary" type="button" data-add>${icon('plus')} Add category</button></div></div>
      <section class="panel"><div class="panel__head"><h2 class="panel__title">Highlighted on the home page</h2><span class="badge ${hl.length === MAX_HL ? 'badge--accent' : ''}">${hl.length} of ${MAX_HL}</span><span class="muted small">Drag to set their order on the home page.</span></div>
        <div class="panel__body"><div class="row" data-hl>${hl.map((c) => `<span class="chip" data-hid="${esc(c.id)}" style="cursor:grab"><button class="handle" type="button" aria-label="Drag ${esc(LE(c.name))}" style="width:1.4rem;height:1.4rem">${icon('grip', 'icon--sm')}</button>${esc(LE(c.name))}<button type="button" data-unhl="${esc(c.id)}" aria-label="Stop highlighting ${esc(LE(c.name))}">${icon('x', 'icon--sm')}</button></span>`).join('') || '<span class="muted">None highlighted: the home page shows its default six.</span>'}</div></div></section>
      <section class="panel"><div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th style="width:2.5rem"><span class="sr">Order</span></th><th class="thumb"><span class="sr">Image</span></th><th>Name EN / LV</th><th class="th-num">Products</th><th>On home</th><th>Visible</th><th><span class="sr">Actions</span></th></tr></thead>
        <tbody data-rows>${live.map((c) => `<tr data-id="${esc(c.id)}" class="${c.published === false ? 'is-off' : ''}">
          <td><button class="handle" type="button" aria-label="Drag ${esc(LE(c.name))}">${icon('grip', 'icon--sm')}</button></td>
          <td class="thumb">${img(thumbOf(c.image, c.image_meta), { w: 88, h: 88 })}</td>
          <td><button class="link pname" type="button" data-edit style="text-decoration:none">${esc(LE(c.name))}</button><span class="small muted">${esc(L(c.name, 'lv')) || '<span class="badge badge--warn">LV missing</span>'}</span></td>
          <td class="num">${count(c.id)}</td>
          <td><label class="switch"><input type="checkbox" data-hlsw ${c.highlighted ? 'checked' : ''} ${c.published === false ? 'disabled' : ''}><span class="switch__ui"></span><span class="sr">Highlight ${esc(LE(c.name))} on home</span></label></td>
          <td><label class="switch"><input type="checkbox" data-pub ${c.published === false ? '' : 'checked'}><span class="switch__ui"></span><span class="sr">${esc(LE(c.name))} visible</span></label></td>
          <td class="nowrap"><button class="btn btn--sm" type="button" data-edit>${icon('pencil', 'icon--sm')} Edit</button> <a class="btn btn--sm btn--ghost btn--icon" href="../category.html?c=${encodeURIComponent(c.slug)}" target="_blank" rel="noopener" aria-label="View ${esc(LE(c.name))} on site">${icon('ext', 'icon--sm')}</a></td></tr>`).join('')}</tbody></table></div>
        <div class="cards" data-cards>${live.map((c, i) => `<div class="pcard" data-id="${esc(c.id)}">${img(thumbOf(c.image, c.image_meta), { w: 96, h: 96 })}<span class="pcard__main"><b>${esc(LE(c.name))}</b><span class="small muted">${esc(L(c.name, 'lv'))} · ${plural(count(c.id), 'product')}</span>
          <span class="row"><label class="switch small"><input type="checkbox" data-hlsw ${c.highlighted ? 'checked' : ''} ${c.published === false ? 'disabled' : ''}><span class="switch__ui"></span>Home</label><label class="switch small"><input type="checkbox" data-pub ${c.published === false ? '' : 'checked'}><span class="switch__ui"></span>Visible</label></span></span>
          <span class="pcard__side"><button class="btn btn--sm" type="button" data-edit>Edit</button><span class="row"><button class="btn btn--sm btn--ghost btn--icon" type="button" data-up aria-label="Move ${esc(LE(c.name))} up" ${i === 0 ? 'disabled title="Already first"' : ''}>${icon('up', 'icon--sm')}</button><button class="btn btn--sm btn--ghost btn--icon" type="button" data-down aria-label="Move ${esc(LE(c.name))} down" ${i === live.length - 1 ? 'disabled title="Already last"' : ''}>${icon('down', 'icon--sm')}</button></span></span></div>`).join('')}</div></section>`;
    hydrate(view);

    const patch = (label, fn, site = '../categories.html') => {
      try { const r = store.save(label, fn, { href: '#/categories', site }); return r; } catch (e) { toast(e.message, { type: 'err' }); return null; }
    };
    const setOrder = (ids) => patch('Changed the category order', (st) => {
      st.categories = st.categories || {};
      ids.forEach((id, i) => { st.categories[id] = Object.assign({}, st.categories[id] || {}, { order: i + 1 }); });
    });
    sortable($('[data-rows]', view), { items: 'tr', onSort: (rows) => { setOrder(rows.map((r) => r.dataset.id)); toast('Order saved · the menu on the site follows it', { link: { label: 'View on site', href: '../categories.html' } }); draw(); } });
    sortable($('[data-hl]', view), { items: '.chip', onSort: (chips) => {
      patch('Changed the order of home page categories', (st) => { st.categories = st.categories || {}; chips.forEach((c, i) => { st.categories[c.dataset.hid] = Object.assign({}, st.categories[c.dataset.hid] || {}, { highlight_order: i + 1 }); }); }, '../index.html#categories');
      toast('Home page order saved', { link: { label: 'View home page', href: '../index.html#categories' } }); draw();
    } });
    view.onchange = onChangeEv;
    view.onclick = async (e) => {
      const row = e.target.closest('[data-id]');
      if (e.target.closest('[data-add]')) return editCat(null);
      const un = e.target.closest('[data-unhl]');
      if (un) { toggleHl(un.dataset.unhl, false); return; }
      if (!row) return;
      const id = row.dataset.id;
      if (e.target.closest('[data-edit]')) return editCat(live.find((c) => c.id === id));
      const up = e.target.closest('[data-up]'), dn = e.target.closest('[data-down]');
      if (up || dn) { const ids = order; const i = ids.indexOf(id); const j = up ? i - 1 : i + 1; if (j < 0 || j >= ids.length) return; moveInArray(ids, i, j); setOrder(ids); draw(); }
    };
    function onChangeEv(e) {
      const row = e.target.closest('[data-id]'); if (!row) return;
      const c = live.find((x) => x.id === row.dataset.id);
      if (e.target.matches('[data-hlsw]')) toggleHl(c.id, e.target.checked, e.target);
      if (e.target.matches('[data-pub]')) {
        const on = e.target.checked;
        const r = patch(`${on ? 'Published' : 'Hid'} the category ${LE(c.name)}`, (st) => { st.categories = st.categories || {}; st.categories[c.id] = Object.assign({}, st.categories[c.id] || {}, { published: on }); });
        if (r) toast(on ? `${LE(c.name)} is visible on the site` : `${LE(c.name)} is hidden from the site`, { action: { label: 'Undo', fn: () => { r.undo(); draw(); } } });
        draw();
      }
    }
    function toggleHl(id, on, input) {
      const c = live.find((x) => x.id === id);
      if (on && hl.length >= MAX_HL) {
        if (input) input.checked = false;
        toast(`Up to ${MAX_HL} categories can be highlighted. Turn one off first.`, { type: 'err' });
        return;
      }
      const r = patch(`${on ? 'Highlighted' : 'Stopped highlighting'} ${LE(c.name)} on the home page`, (st) => {
        st.categories = st.categories || {};
        st.categories[id] = Object.assign({}, st.categories[id] || {}, { highlighted: on }, on ? { highlight_order: hl.length + 1 } : {});
      }, '../index.html#categories');
      if (r) toast(on ? `${LE(c.name)} is now on the home page` : `${LE(c.name)} removed from the home page`, { link: { label: 'View home page', href: '../index.html#categories' } });
      draw();
    }
    async function editCat(c) {
      const isNew = !c;
      const cur = c ? clone(c) : { id: '', slug: '', name: { en: '', lv: '' }, description: { en: '', lv: '' }, image: '', published: true, highlighted: false };
      const body = document.createElement('div');
      body.className = 'stack';
      body.innerHTML = `<div class="grid2"><div class="field"><label for="c-en">Name EN <span class="counter" data-cnt="c-en"></span></label><input class="input" id="c-en" value="${esc(L(cur.name, 'en'))}" placeholder="For example Tree grates" aria-describedby="c-name-hint"></div>
          <div class="field"><label for="c-lv">Name LV <span class="counter" data-cnt="c-lv"></span></label><input class="input" id="c-lv" value="${esc(L(cur.name, 'lv'))}" placeholder="Piemēram, Koku restes" aria-describedby="c-name-hint"></div></div>
        <span class="field__hint" id="c-name-hint">Up to ${MAX_NAME} characters, so the name fits the menu and the category cards.</span>
        <div class="grid2"><div class="field"><label for="c-den">Description EN</label><textarea class="textarea" id="c-den" rows="4">${esc(L(cur.description, 'en'))}</textarea></div>
          <div class="field"><label for="c-dlv">Description LV</label><textarea class="textarea" id="c-dlv" rows="4">${esc(L(cur.description, 'lv'))}</textarea></div></div>
        <div class="field"><span class="field__label">Image</span><div class="row"><span data-cimg>${img(thumbOf(cur.image, cur.image_meta), { cls: 'thumbimg', w: 120, h: 120 })}</span><button class="btn" type="button" data-cpick>${icon('image')} ${cur.image ? 'Change image' : 'Choose image'}</button></div></div>
        <div class="row"><label class="switch"><input type="checkbox" data-cpub ${cur.published === false ? '' : 'checked'}><span class="switch__ui"></span>Visible on the site</label></div>
        <section class="seo-in" data-seobox></section>
        <p class="field__err" data-cerr role="alert"></p>`;
      const md = modal({ title: isNew ? 'Add category' : `Edit ${LE(cur.name)}`, body, size: 'wide', foot: `${!isNew && count(cur.id) === 0 ? `<button class="btn btn--danger" type="button" data-cdel style="margin-right:auto">${icon('trash')} Delete</button>` : ''}<button class="btn" type="button" data-cc>Cancel</button><button class="btn btn--primary" type="button" data-cok>${isNew ? 'Add category' : 'Save'}</button>` });
      hydrate(body);
      const en = $('#c-en', body), lvIn = $('#c-lv', body);
      const S = seoFields(cur.seo), names = () => ({ en: en.value.trim(), lv: lvIn.value.trim() });
      let slugNow = cur.slug, touched = !isNew;
      const seo = seoSection({ host: $('[data-seobox]', body), pre: 'c', s: S, what: { name: 'category', auto: 'the image of the category' }, onChange: () => { $('[data-cerr]', body).textContent = ''; },
        auto: { ...autoSeo.category(names, () => ({ en: $('#c-den', body).value.trim(), lv: $('#c-dlv', body).value.trim() })), image: () => cur.image },
        slug: { get: () => slugNow, set: (v) => { slugNow = v; touched = true; }, gen: () => slugify(en.value), full: () => `metalfabrik.eu/${slugNow || '…'}/`, was: isNew ? '' : cur.slug }, trail: () => [slugNow || '…'] });
      $$('#c-en, #c-lv, #c-den, #c-dlv', body).forEach((x) => x.addEventListener('input', () => { if (!touched) slugNow = slugify(en.value); seo.refresh(); }));
      const nameCount = (inp) => { const c = $(`[data-cnt="${inp.id}"]`, body), n = inp.value.trim().length; c.textContent = `${n} / ${MAX_NAME}`; c.classList.toggle('is-over', n > MAX_NAME); inp.classList.toggle('is-invalid', n > MAX_NAME); };
      [en, lvIn].forEach((inp) => { nameCount(inp); inp.addEventListener('input', () => nameCount(inp)); });
      $('[data-cpick]', body).onclick = async () => { const r = await mediaPicker({ title: 'Category image' }); if (r && r[0]) { cur.image = r[0].src; cur.image_meta = r[0].src.startsWith('mf-media:') ? { kind: 'photo' } : null; $('[data-cimg]', body).innerHTML = img(thumbOf(cur.image, null), { cls: 'thumbimg', w: 120, h: 120 }); hydrate(body); seo.refresh(); } };
      md.foot.querySelector('[data-cc]').onclick = () => md.close();
      const del = md.foot.querySelector('[data-cdel]');
      if (del) del.onclick = async () => {
        md.close();
        if (!(await confirmDialog({ title: `Delete ${LE(cur.name)}?`, body: 'The category has no products. It disappears from the menu and the site.', ok: 'Delete category', danger: true }))) return;
        const r = patch(`Deleted the category ${LE(cur.name)}`, (st) => { st.categories = st.categories || {}; st.categories[cur.id] = Object.assign({}, st.categories[cur.id] || {}, { _deleted: true }); });
        draw();
        if (r) toast(`${LE(cur.name)} deleted`, { action: { label: 'Undo', fn: () => { r.undo(); draw(); } } });
      };
      md.foot.querySelector('[data-cok]').onclick = async () => {
        const name = { en: en.value.trim(), lv: $('#c-lv', body).value.trim() };
        const s = slugNow || slugify(name.en);
        const tooLong = name.en.length > MAX_NAME ? ['EN', name.en.length, en] : name.lv.length > MAX_NAME ? ['LV', name.lv.length, lvIn] : null;
        const err = !name.en ? 'The EN name is required.' : tooLong ? `The ${tooLong[0]} name is ${tooLong[1]} characters long. Keep it within ${MAX_NAME}.` : await slugIssue('category', s, isNew ? '' : cur.slug);
        if (err) { $('[data-cerr]', body).textContent = err; (tooLong ? tooLong[2] : !name.en ? en : $('#c-slug', body)).focus(); return; }
        if (!md.body.isConnected) return;   /* closed, or saved by a second click, while the address was checked */
        const fields = { name, description: { en: $('#c-den', body).value.trim(), lv: $('#c-dlv', body).value.trim() }, image: cur.image || '', published: $('[data-cpub]', body).checked, seo: seoClean(S) };
        if (cur.image_meta !== undefined) fields.image_meta = cur.image_meta;
        const r = patch(isNew ? `Added the category ${name.en}` : `Edited the category ${name.en}`, (st) => {
          st.categories = st.categories || {};
          if (isNew) st.categories[s] = Object.assign({ _new: true, id: s, slug: s, order: live.length + 1, highlighted: false, families: [], product_count: 0 }, fields);
          else st.categories[cur.id] = Object.assign({}, st.categories[cur.id] || {}, fields, slugPatch(st.categories[cur.id], cur.slug, s));
        }, `../category.html?c=${s}`);
        md.close();
        if (r) toast(isNew ? `${name.en} added · assign products to it in the product editor` : `${name.en} saved`, { link: { label: 'View on site', href: `../category.html?c=${s}` } });
        draw();
      };
    }
    const qe = q.get('edit');
    if (qe && live.find((c) => c.id === qe)) { q.delete('edit');   /* once: saving draws the list again and must not open the category again */ keepHash('#/categories'); editCat(live.find((c) => c.id === qe)); }
  };
  await draw();
  return null;
}

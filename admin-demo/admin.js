/* Metalfabrik demo · admin-demo/admin.js (owner: builder-integration-qa)
 * Fills the admin demo from the real demo catalogue (../data/*.json) and runs the import preview in the browser.
 * Nothing is uploaded, saved or sent.
 */
import { getJSON, getProducts, siteUrl } from '../assets/js/i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (n) => `<svg class="icon icon--sm" aria-hidden="true"><use href="${siteUrl('assets/img/site/icons.svg')}#${n}"/></svg>`;
const img = (p) => (p ? siteUrl(String(p).replace(/^\/+/, '')) : '');
const fmt = (n) => new Intl.NumberFormat('en-IE').format(n);
const money = (n) => (n == null || n === '' ? '' : '€' + Number(n).toFixed(2));

const fetchJSON = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const [catalog, categories, families, palettes, manifest, AD] = await Promise.all([
  getJSON('catalog'), getJSON('categories'), getJSON('families'), getJSON('palettes'), fetchJSON('templates/manifest.json'), fetchJSON('templates/admin-data.json'),
]);
// light catalogue (148 KB) for the page; the full products.json (3.7 MB) is loaded only when the import preview runs
const P = (Array.isArray(catalog) ? catalog : (catalog && catalog.products)) || [], C = categories || [], F = families || [];
let FULL = null;
const fullProducts = async () => (FULL = FULL || (await getProducts()) || []);
const byId = new Map(P.map((p) => [p.id, p]));
const catName = (id) => { const c = C.find((x) => x.id === id || x.slug === id); return c ? c.name.en : id; };
const productUrl = (p, from) => siteUrl('product.html?p=' + encodeURIComponent(p.slug) + '&from=' + encodeURIComponent(from || (p.categories || [])[0] || ''));

/* ---------------- stats */
const set = (k, v) => { const el = $(`[data-stat="${k}"]`); if (el) el.textContent = v; };
set('products', fmt((AD && AD.stats.products) || P.length)); set('variations', fmt((AD && AD.stats.variations) || 0)); set('families', fmt(F.length));

/* ---------------- product screen */
(async function productScreen() {
  const host = $('[data-product-screen] .adm-panel__body');
  if (!host) return;
  const p = (await getJSON('data/p/bench-11221-00')) || (await fullProducts()).find((x) => x.sku === '11221.00');
  if (!p) return;
  const fam = F.find((f) => f.id === p.family_id);
  const field = (label, value, hint = '', area = false) => `<div class="adm-field"><span class="adm-field__label">${label}</span><div class="adm-field__value${area ? ' adm-field__value--area' : ''}"${area ? ` tabindex="0" role="region" aria-label="${label}"` : ''}>${value || '<span class="t-muted">—</span>'}</div>${hint ? `<span class="adm-field__hint">${hint}</span>` : ''}</div>`;
  const metas = p.image_meta || [];
  const thumbs = (list, metaList, roles) => `<div class="adm-thumbs">${(list || []).slice(0, 10).map((src, i) => {
    const m = (metaList || [])[i] || {};
    const photo = m.kind === 'photo';
    return `<div class="adm-thumb${photo ? ' adm-thumb--photo' : ''}"><img src="${img(src)}" alt="${esc((m.alt && m.alt.en) || `Image ${i + 1}`)}" width="${m.w || 160}" height="${m.h || 160}" loading="lazy" decoding="async"><span class="adm-thumb__n">${i + 1}</span>${roles ? `<span class="adm-thumb__role">${i === 0 ? 'main' : i === 1 ? 'hover' : 'gallery'}${m.orientation === 'vertical' ? ' · vertical' : ''}</span>` : ''}</div>`;
  }).join('')}</div>`;
  const dls = p.downloads || {};
  const dlRow = (k, label) => { const d = dls[k]; const f = d && (d.file || d.url); return `<li>${label}: ${f ? `<span class="code">${esc(String(f).split('/').pop())}</span>` : '<span class="t-muted">empty</span>'}</li>`; };
  const d3 = (dls.files_3d || []).map((x) => `<span class="adm-tag">${icon('lock-simple')}${esc(x.file || x.name)}</span>`).join('');
  const attrs = (p.attributes || []).map((a) => `<li><strong>${esc(a.name.en)}</strong> · ${a.display === 'swatch' ? 'photo + text' : 'text'} · ${a.select === 'multi' ? 'multiple choice' : 'single choice'} · ${a.values.map((v) => esc(v.label.en) + (v.default ? ' (default)' : '')).join(', ')}</li>`).join('');
  host.innerHTML = `
    <div class="adm-grid2">
      ${field('Product name (EN)', esc(p.name.en), 'H1 wraps to two lines when long')}
      ${field('Product name (LV)', esc(p.name.lv))}
      ${field('SKU', `<span class="code">${esc(p.sku)}</span>`, 'Unique; checked against every product and variation')}
      ${field('Regular price, EUR excl. VAT', p.variations && p.variations.length ? `from ${money(p.price_from_eur)} · set per variation (${p.variations.length})` : money(p.price_from_eur))}
      ${field('Family', fam ? `${esc(fam.name.en)} · ${(fam.configs || []).length} configurations` : '', 'See "Families and configurations" below')}
      ${field('Configuration label', esc((p.config_label || {}).en), 'Short name in the configurations carousel')}
      ${field('Categories', (p.categories || []).map((c, i) => `<span class="adm-tag${i ? '' : ' adm-tag--primary'}">${esc(catName(c))}${i ? '' : ' · primary'}</span>`).join(' '), 'Primary first; more than one allowed')}
      ${field('Tags', (p.tags || []).map((t) => `<span class="adm-tag">${esc(t)}</span>`).join(' '))}
    </div>
    ${field('Description (EN)', esc((p.description || {}).en || ''), 'One plain description field; links open in a new tab', true)}
    ${field('Attributes and options', `<ul class="adm-list">${attrs}</ul>`)}
    ${field('Images · drag to reorder', thumbs(p.images, metas, true), '1 = main, 2 = hover image on category cards, 3-10 = gallery. Horizontal and vertical allowed.')}
    ${(p.project_images || []).length ? field('Project gallery', thumbs(p.project_images, p.project_image_meta, false)) : ''}
    ${field('Colour palettes', (p.palettes || []).map((x) => `<span class="adm-tag">${esc(x)}</span>`).join(' '), 'Set by material')}
    ${field('Downloads', `<ul class="adm-list">${dlRow('dimensions', 'Dimensions')}${dlRow('product_sheet', 'Product sheet')}${dlRow('installation', 'Installation scheme')}${dlRow('maintenance', 'Maintenance manual')}${dlRow('lca', 'LCA certificate')}</ul>`)}
    ${field('3D files (restricted)', `<div class="adm-tags">${d3}</div>`, 'Files with "_r" in the name: login required')}
    ${field('Related products', (p.related || []).map((id) => byId.get(id)).filter(Boolean).map((r) => `<span class="adm-tag">${esc(r.sku)}</span>`).join(' '), 'Search by SKU or name; no limit')}
    <div class="adm-grid2">
      ${field('SEO title', esc(p.name.en + ' | Metalfabrik'))}
      ${field('URL slug / permalink', `metalfabrik.eu/${esc((p.categories || [])[0] || '')}/${esc(p.slug)}/`)}
    </div>
    <p class="t-small"><a class="link-arrow" href="${productUrl(p)}">See this product on the demo site ${icon('arrow-right')}</a></p>`;
})();

/* ---------------- families editor */
(function familyEditor() {
  const list = $('[data-fam-list]');
  if (!list) return;
  const fam = F.find((f) => f.id === 'bench-11221') || F.find((f) => (f.configs || []).length > 3) || F[0];
  if (!fam) return;
  let order = (fam.configs || []).filter((id) => byId.has(id));
  let def = fam.default_product_id;
  $('[data-fam-title]').textContent = `Family · ${fam.name.en}`;
  const open = $('[data-fam-open]');
  const draw = () => {
    list.innerHTML = order.map((id, i) => {
      const p = byId.get(id);
      return `<li class="fam-row" data-id="${esc(id)}">
        <span class="fam-row__n">${i + 1}</span>
        <span class="fam-row__img">${p.images && p.images[0] ? `<img src="${img(p.images[0])}" alt="${esc(p.name.en)}" width="112" height="88" loading="lazy" decoding="async">` : ''}</span>
        <span class="fam-row__name"><span class="code">${esc(p.sku)}</span><span>${esc((p.config_label || {}).en || p.name.en)}</span></span>
        <span class="fam-row__tools">
          <label class="fam-default"><input type="radio" name="fam-default" value="${esc(id)}"${id === def ? ' checked' : ''}> Default</label>
          <button class="icon-btn icon-btn--line" type="button" data-up aria-label="Move ${esc(p.sku)} up"${i === 0 ? ' disabled' : ''}><span aria-hidden=\"true\" class=\"adm-arrow\">↑</span></button>
          <button class="icon-btn icon-btn--line" type="button" data-down aria-label="Move ${esc(p.sku)} down"${i === order.length - 1 ? ' disabled' : ''}><span aria-hidden="true" class="adm-arrow">↓</span></button>
        </span></li>`;
    }).join('');
    $('[data-fam-preview]').innerHTML = order.map((id) => { const p = byId.get(id); return `<span class="chip chip--sm${id === def ? ' is-selected' : ''}">${esc((p.config_label || {}).en || p.sku)}</span>`; }).join('');
    const dp = byId.get(def);
    if (open && dp) open.href = productUrl(dp) + '#configurations';
  };
  list.addEventListener('click', (e) => {
    const li = e.target.closest('.fam-row'); if (!li) return;
    const i = order.indexOf(li.dataset.id);
    if (e.target.closest('[data-up]') && i > 0) { [order[i - 1], order[i]] = [order[i], order[i - 1]]; draw(); $(`.fam-row[data-id="${CSS.escape(li.dataset.id)}"] [data-up]`)?.focus(); }
    if (e.target.closest('[data-down]') && i < order.length - 1) { [order[i + 1], order[i]] = [order[i], order[i + 1]]; draw(); $(`.fam-row[data-id="${CSS.escape(li.dataset.id)}"] [data-down]`)?.focus(); }
  });
  list.addEventListener('change', (e) => { if (e.target.name === 'fam-default') { def = e.target.value; draw(); } });
  draw();
})();

/* ---------------- attributes table */
(function attributes() {
  const tb = $('[data-attr-table] tbody');
  if (!tb || !AD) return;
  tb.innerHTML = AD.attributes.map((r) => {
    const vals = r.values;
    return `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(vals.slice(0, 6).join(', '))}${vals.length > 6 ? ` <span class="t-muted">+${vals.length - 6}</span>` : ''}</td><td>${r.swatch ? 'photo + text' : 'text'}</td><td>${r.multi ? 'multiple' : 'single'}</td><td class="t-num">${r.n}</td></tr>`;
  }).join('');
})();

/* ---------------- 13-value option control (UI capability demo, placeholder values) */
(function capability() {
  const host = $('[data-cap-vals]');
  if (!host) return;
  const vals = Array.from({ length: 13 }, (_, i) => `Value ${String(i + 1).padStart(2, '0')}`);
  let multi = false, sel = new Set([0]);
  const draw = () => {
    host.setAttribute('role', multi ? 'group' : 'radiogroup');
    host.innerHTML = vals.map((v, i) => `<button class="chip" type="button" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${sel.has(i)}" data-v="${i}">${v}</button>`).join('');
    $('[data-cap-state]').textContent = `${multi ? 'Multiple choice' : 'Single choice'} · selected: ${[...sel].sort((a, b) => a - b).map((i) => vals[i]).join(', ') || 'none'}`;
  };
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    const i = Number(b.dataset.v);
    if (multi) { sel.has(i) ? sel.delete(i) : sel.add(i); } else sel = new Set([i]);
    draw();
  });
  $('[data-cap-multi]').addEventListener('change', (e) => { multi = e.target.checked; if (!multi) sel = new Set([[...sel][0] ?? 0]); draw(); });
  draw();
})();

/* ---------------- palettes */
(function pals() {
  const host = $('[data-palettes]');
  if (!host || !palettes) return;
  const label = { steel: 'Steel', pine: 'Pine wood', tropical: 'Tropical wood' };
  const rule = { steel: 'Shown for every steel product.', pine: 'Shown when the product has pine boards.', tropical: 'Shown when the product has tropical wood.' };
  host.innerHTML = ['steel', 'pine', 'tropical'].filter((k) => palettes[k]).map((k) => {
    const pl = palettes[k];
    const { n, nMat, missing } = (AD && AD.palettes[k]) || { n: 0, nMat: 0, missing: [] };
    const ral = (pl.ral || []).map((r) => (typeof r === 'string' ? r : r.code || r.name)).filter(Boolean);
    return `<article class="pal-card"><div class="pal-card__img"><img width="960" height="547" src="${img(pl.image)}" alt="${esc((pl.image_meta && pl.image_meta.alt && pl.image_meta.alt.en) || label[k] + ' palette')}" loading="lazy"></div>
      <h3>${label[k]}</h3><p class="t-small">${rule[k]} Shown on ${n} product pages${missing.length ? ` (of ${nMat} ${label[k].toLowerCase()} products; ${esc(missing.join(', '))} ${missing.length === 1 ? 'has' : 'have'} no palette in the current data)` : ''}.</p>${ral.length ? `<p class="t-small t-muted">${esc(ral.slice(0, 12).join(' · '))}${ral.length > 12 ? ' …' : ''}</p>` : ''}</article>`;
  }).join('');
})();

/* ---------------- downloads stats */
(function dl() {
  const host = $('[data-dl-stats]');
  if (!host) return;
  if (!AD) return;
  const cnt = (k) => AD.downloads[k];
  const files3d = AD.downloads.files3d, r3 = AD.downloads.r3;
  host.innerHTML = `<dl class="facts">
    <div class="facts__item"><dt class="facts__label">Products with dimensions</dt><dd class="facts__value t-num">${cnt('dimensions')}</dd></div>
    <div class="facts__item"><dt class="facts__label">With installation scheme</dt><dd class="facts__value t-num">${cnt('installation')}</dd></div>
    <div class="facts__item"><dt class="facts__label">With maintenance manual</dt><dd class="facts__value t-num">${cnt('maintenance')}</dd></div>
    <div class="facts__item"><dt class="facts__label">3D / DWG files, ${r3} already named "_r"</dt><dd class="facts__value t-num">${files3d}</dd></div></dl>
    <p class="t-small t-muted">Counted from the files linked on your current product pages.</p>`;
})();

/* ---------------- templates meta + media stats */
(function tpl() {
  if (!manifest) return;
  Object.entries(manifest).forEach(([k, v]) => {
    const el = $(`[data-tpl-meta="${k}"]`);
    if (el && v.rows != null) el.insertAdjacentHTML('beforeend', ` <span class="t-muted">${fmt(v.rows)} rows · ${v.cols} columns.</span>`);
  });
  const ms = manifest.media;
  const host = $('[data-media-stats]');
  if (host && ms) {
    host.innerHTML = `<dl class="facts">
      <div class="facts__item"><dt class="facts__label">Image files</dt><dd class="facts__value t-num">${fmt(ms.files)}</dd></div>
      <div class="facts__item"><dt class="facts__label">WebP or AVIF</dt><dd class="facts__value t-num">${ms.modern_pct}%</dd></div>
      <div class="facts__item"><dt class="facts__label">Median size</dt><dd class="facts__value t-num">${ms.median_kb} KB</dd></div>
      <div class="facts__item"><dt class="facts__label">Files over 500 KB</dt><dd class="facts__value t-num">${ms.over_500kb}</dd></div></dl>
      <p class="t-small t-muted">Every photo and render is served in 2-3 widths so phones never load the desktop size.</p>`;
  }
})();

/* ---------------- hero slides + blog switch (mock admin, nothing saved) */
(async function hero() {
  const tb = $('[data-hero-table] tbody');
  if (!tb) return;
  const t = (x) => (x && typeof x === 'object' ? x.en : x) || '';
  let slides = [], blogOn = true;
  try {
    const html = await fetch(siteUrl('index.html')).then((r) => r.text());
    const m = html.match(/<script type="application\/json" id="home-data">([\s\S]*?)<\/script>/);
    const data = JSON.parse(m[1]);
    slides = ((data.hero && data.hero.slides) || []).map((s) => ({ ...s }));
    blogOn = !(data.blog && data.blog.enabled === false);
    const over = await getJSON('slides');   // builder-data: published flag + order per slide
    const list = over && (Array.isArray(over) ? over : over.slides);
    if (list) slides.forEach((s) => { const o = list.find((x) => x.id === s.id); if (o) { if (o.published != null) s.published = o.published; if (o.order != null) s.order = o.order; } });
    slides.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  } catch (e) {
    tb.innerHTML = '<tr><td colspan="5">Hero data not available.</td></tr>';
    return;
  }
  const draw = () => {
    tb.innerHTML = slides.map((s, i) => {
      const pub = s.published !== false;
      const cta = s.cta || {};
      const ext = /^https?:/.test(cta.href || '');
      return `<tr data-i="${i}"><td><span class="adm-order"><span class="t-num">${i + 1}</span>
          <button class="icon-btn icon-btn--line" type="button" data-up aria-label="Move slide ${esc(t(s.tab))} up"${i === 0 ? ' disabled' : ''}><span aria-hidden=\"true\" class=\"adm-arrow\">↑</span></button>
          <button class="icon-btn icon-btn--line" type="button" data-down aria-label="Move slide ${esc(t(s.tab))} down"${i === slides.length - 1 ? ' disabled' : ''}><span aria-hidden="true" class="adm-arrow">↓</span></button></span></td>
        <td><strong>${esc(t(s.tab) || s.id)}</strong><br><span class="t-small t-muted">${esc(t(s.title))}</span></td>
        <td>${esc(t(cta.label)) || '<span class="t-muted">no button</span>'}${cta.href ? `<br><span class="t-micro t-muted">${esc(cta.href)} · ${ext ? 'external, new tab' : 'internal'}</span>` : ''}</td>
        <td><label class="adm-switch"><input type="checkbox" data-pub${pub ? ' checked' : ''}><span class="adm-switch__track" aria-hidden="true"></span><span>${pub ? 'Published' : 'Hidden'}</span></label></td>
        <td><a class="link" href="${siteUrl('index.html' + (pub ? '' : '?preview=' + encodeURIComponent(s.id)) + '#hero')}">${pub ? 'View' : 'Preview'}</a></td></tr>`;
    }).join('');
    const live = slides.filter((s) => s.published !== false);
    $('[data-hero-preview]').innerHTML = live.length
      ? live.map((s, i) => `<span class="chip chip--sm${i === 0 ? ' is-selected' : ''}">${i + 1} · ${esc(t(s.tab) || s.id)}</span>`).join('')
      : '<span class="t-small t-muted">No published slide: the home page starts with the categories.</span>';
    const hid = slides.find((s) => s.published === false);
    const hl = $('[data-hero-hidden-link]');
    if (hl) { hl.hidden = !hid; if (hid) hl.href = siteUrl('index.html?preview=' + encodeURIComponent(hid.id) + '#hero'); }
  };
  tb.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-i]'); if (!tr) return;
    const i = Number(tr.dataset.i);
    if (e.target.closest('[data-up]') && i > 0) { [slides[i - 1], slides[i]] = [slides[i], slides[i - 1]]; draw(); }
    if (e.target.closest('[data-down]') && i < slides.length - 1) { [slides[i + 1], slides[i]] = [slides[i], slides[i + 1]]; draw(); }
  });
  tb.addEventListener('change', (e) => {
    const tr = e.target.closest('tr[data-i]'); if (!tr || !e.target.matches('[data-pub]')) return;
    slides[Number(tr.dataset.i)].published = e.target.checked; draw();
  });
  const bs = $('[data-blog-switch]'), st = $('[data-blog-state]');
  const drawBlog = () => { bs.checked = blogOn; st.textContent = blogOn ? 'Shown: the 3 latest posts, and "Blog" in the footer.' : 'Hidden: the home page skips the blog block.'; };
  bs.addEventListener('change', () => { blogOn = bs.checked; drawBlog(); });
  drawBlog();
  draw();
})();

/* ---------------- categories manager (mock admin, nothing saved) */
(function cats() {
  const tb = $('[data-cat-table] tbody');
  if (!tb) return;
  const rows = C.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((c) => ({
    id: c.id, slug: c.slug, en: c.name.en, lv: c.name.lv || '', menu: c.hidden !== true && c.published !== false,
    home: !!c.highlighted, n: P.filter((p) => (p.categories || []).includes(c.id)).length, editing: false, isNew: false,
  }));
  const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const draw = () => {
    tb.innerHTML = rows.map((r, i) => `<tr data-i="${i}"${!r.menu ? ' class="adm-row-draft"' : ''}>
      <td><span class="adm-order"><span class="t-num">${i + 1}</span>
        <button class="icon-btn icon-btn--line" type="button" data-up aria-label="Move ${esc(r.en)} up"${i === 0 ? ' disabled' : ''}><span aria-hidden=\"true\" class=\"adm-arrow\">↑</span></button>
        <button class="icon-btn icon-btn--line" type="button" data-down aria-label="Move ${esc(r.en)} down"${i === rows.length - 1 ? ' disabled' : ''}><span aria-hidden="true" class="adm-arrow">↓</span></button></span></td>
      <td>${r.editing
        ? `<input class="input" data-edit="en" value="${esc(r.en)}" aria-label="Name EN"> <input class="input" data-edit="lv" value="${esc(r.lv)}" aria-label="Name LV">`
        : `${r.isNew ? esc(r.en) : `<a class="link" href="${siteUrl('category.html?c=' + encodeURIComponent(r.slug))}">${esc(r.en)}</a>`} <span class="t-small t-muted">/ ${esc(r.lv)}</span><br><span class="t-micro t-muted">/${esc(r.slug)}/${r.isNew ? ' · draft' : ''}</span>`}</td>
      <td><label class="adm-switch"><input type="checkbox" data-sw="menu"${r.menu ? ' checked' : ''}${r.isNew && !r.n ? ' disabled' : ''}><span class="adm-switch__track" aria-hidden="true"></span><span>${esc(r.en)} in menu</span></label></td>
      <td><label class="adm-switch"><input type="checkbox" data-sw="home"${r.home ? ' checked' : ''}${!r.menu ? ' disabled' : ''}><span class="adm-switch__track" aria-hidden="true"></span><span>${esc(r.en)} on home</span></label></td>
      <td class="t-num">${r.n}</td>
      <td><button class="btn btn--sm btn--ghost" type="button" data-edit-btn>${r.editing ? 'Save' : 'Edit'}</button></td></tr>`).join('');
    const live = rows.filter((r) => r.menu);
    const home = live.filter((r) => r.home);
    $('[data-menu-preview]').innerHTML = live.map((r) => `<li>${esc(r.en)}</li>`).join('');
    $('[data-home-preview]').innerHTML = home.slice(0, 6).map((r) => `<li>${esc(r.en)}</li>`).join('') + Array.from({ length: Math.max(0, 6 - home.length) }, () => '<li class="is-empty">empty slot</li>').join('');
    const warn = $('[data-cat-warn]');
    warn.hidden = home.length === 6;
    warn.textContent = home.length > 6 ? `${home.length} categories are highlighted; the home block shows the first six in this order.` : `${home.length} of 6 highlighted: the home block has ${6 - home.length} empty slot${6 - home.length === 1 ? '' : 's'}.`;
    $('[data-cat-count]').textContent = `${live.length} published · ${rows.length - live.length} hidden`;
  };
  tb.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-i]'); if (!tr) return;
    const i = Number(tr.dataset.i), r = rows[i];
    if (e.target.closest('[data-up]') && i > 0) { [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; draw(); return; }
    if (e.target.closest('[data-down]') && i < rows.length - 1) { [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]]; draw(); return; }
    if (e.target.closest('[data-edit-btn]')) {
      if (r.editing) { r.en = $('[data-edit="en"]', tr).value.trim() || r.en; r.lv = $('[data-edit="lv"]', tr).value.trim(); }
      r.editing = !r.editing; draw();
      if (r.editing) $(`tr[data-i="${i}"] [data-edit="en"]`)?.focus();
    }
  });
  tb.addEventListener('change', (e) => {
    const tr = e.target.closest('tr[data-i]'); if (!tr || !e.target.dataset.sw) return;
    const r = rows[Number(tr.dataset.i)];
    r[e.target.dataset.sw] = e.target.checked;
    if (!r.menu) r.home = false;
    draw();
  });
  $('[data-cat-add]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.currentTarget, en = f.en.value.trim(), lv = f.lv.value.trim();
    if (!en) return;
    rows.push({ id: 'new-' + slugify(en), slug: slugify(en), en, lv, menu: false, home: false, n: 0, editing: false, isNew: true });
    f.reset(); draw();
    if (window.MF && window.MF.toast) window.MF.toast(`Demo: "${esc(en)}" added as a draft (not saved).`);
  });
  draw();
})();

/* ---------------- consent banner mock (Consent Mode v2 states) */
(function consent() {
  const host = $('[data-consent-state]');
  if (!host) return;
  let analytics = null;   // null = no choice yet
  const sw = $('[data-consent="analytics"]');
  const draw = () => {
    const g = analytics === true;
    const rows = [['ad_storage', false], ['ad_user_data', false], ['ad_personalization', false], ['analytics_storage', g]];
    host.innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd class="${v ? 'is-granted' : 'is-denied'}">${v ? 'granted' : 'denied'}</dd>`).join('');
    $('[data-consent-note]').textContent = analytics === null ? 'Default before any choice: nothing is measured.'
      : g ? 'Statistics accepted: GA4 may set its cookies and measure visits.' : 'Only necessary cookies: GA4 receives no data.';
  };
  document.querySelectorAll('[data-consent-act]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.consentAct;
    if (a === 'accept') { analytics = true; sw.checked = true; }
    if (a === 'reject') { analytics = false; sw.checked = false; }
    if (a === 'save') analytics = sw.checked;
    draw();
  }));
  draw();
})();

/* ================= import preview ================= */
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const delim = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += ch;
  }
  if (f !== '' || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

const skuIndex = new Map();      // sku -> {kind, product}; built on first use from the full products.json
let idIndex = new Map(), knownAttrValues = new Set();
const catNames = new Set(C.flatMap((c) => [c.name.en, c.name.lv, c.slug, c.id].filter(Boolean).map((x) => x.toLowerCase())));
async function ensureIndex() {
  if (skuIndex.size) return;
  const FP = await fullProducts();
  FP.forEach((p) => {
    skuIndex.set(p.sku, { kind: 'product', p });
    (p.variations || []).forEach((v) => { if (v.sku && !skuIndex.has(v.sku)) skuIndex.set(v.sku, { kind: 'variation', p, v }); });
  });
  idIndex = new Map(FP.filter((p) => p.source && p.source.wc_id).map((p) => [String(p.source.wc_id), p]));
  knownAttrValues = new Set(FP.flatMap((p) => (p.attributes || []).flatMap((a) => a.values.map((v) => (a.name.en + '=' + v.label.en).toLowerCase()))));
}

function col(head, ...names) {
  const h = head.map((x) => x.trim().toLowerCase());
  for (const n of names) { const i = h.findIndex((x) => x === n || x.startsWith(n)); if (i >= 0) return i; }
  return -1;
}

function validate(rows, fileLabel) {
  const head = rows[0] || [];
  const iID = col(head, 'id (system)', 'id', 'parent id (system)');
  const iVarId = col(head, 'variation id');
  const iSKU = col(head, 'variation sku', 'sku');
  const iParent = col(head, 'parent sku');
  const iType = col(head, 'type');
  const iName = col(head, 'name en', 'name');
  const iCats = col(head, 'categories');
  const iPrice = col(head, 'regular price');
  const attrCols = head.map((h, i) => [h, i]).filter(([h]) => /^attribute: /i.test(h));
  const seen = new Map();
  const out = [];
  const isVariationFile = iParent >= 0 && col(head, 'variation sku') >= 0;
  rows.slice(1).forEach((r, k) => {
    const line = k + 2;
    const get = (i) => (i >= 0 ? (r[i] || '').trim() : '');
    const sku = get(iSKU), parent = get(iParent), id = isVariationFile ? '' : get(iID), type = get(iType).toLowerCase();
    const name = get(iName), cats = get(iCats), price = get(iPrice);
    const msgs = [];
    let status = 'create', target = null;
    const variation = isVariationFile || type === 'variation' || (!!parent && parent !== '');
    if (!sku && !id) msgs.push(['err', 'SKU is missing. Every product and variation needs its own SKU.']);
    if (sku) {
      if (seen.has(sku)) msgs.push(['err', `SKU ${sku} appears twice in this file (rows ${seen.get(sku)} and ${line}).`]);
      else seen.set(sku, line);
    }
    if (variation && sku && parent && sku === parent) msgs.push(['err', `Variation SKU ${sku} is the same as its parent SKU. A variation needs its own SKU.`]);
    if (variation && parent && !skuIndex.has(parent)) msgs.push(['err', `Parent SKU ${parent} does not exist in the catalogue.`]);
    // matching
    if (id && idIndex.has(id)) { target = idIndex.get(id); status = 'update'; if (sku && sku !== target.sku && skuIndex.has(sku)) msgs.push(['err', `ID ${id} belongs to ${target.sku}, but SKU ${sku} belongs to another product.`]); }
    else if (sku && skuIndex.has(sku)) {
      const hit = skuIndex.get(sku);
      if (!variation && name && hit.kind === 'product' && name !== hit.p.name.en && !id) msgs.push(['err', `SKU ${sku} already belongs to "${hit.p.name.en}". SKUs must be unique; use a new SKU or the product's ID to update it.`]);
      target = hit.kind === 'product' ? hit.p : hit.p; status = 'update';
      if (hit.kind === 'variation' || isVariationFile) status = 'update';
    }
    if (price && !/^\d+(\.\d{1,2})?$/.test(price)) msgs.push(['err', `Price "${price}" is not in the 0.00 format (use a dot, no currency sign).`]);
    if (cats) cats.split('|').map((x) => x.trim()).filter(Boolean).forEach((c) => { if (!catNames.has(c.toLowerCase())) msgs.push(['err', `Category "${c}" does not exist. Create it first or correct the name.`]); });
    if (status === 'create' && !price && sku) msgs.push(['warn', 'No price: the product is saved but not shown on the site until it has one.']);
    if (status === 'create' && !cats && !variation && sku) msgs.push(['warn', 'No category: the product is saved as a draft and stays off the site.']);
    // diffs for updates
    if (status === 'update' && target) {
      const hit = skuIndex.get(sku);
      const oldPrice = hit && hit.kind === 'variation' ? hit.v.price_eur : target.price_from_eur;
      if (price && oldPrice != null && Number(price) !== Number(oldPrice)) msgs.push(['chg', `Price <del>${money(oldPrice)}</del> → <ins>${money(price)}</ins>`]);
      if (name && !isVariationFile && name !== target.name.en) msgs.push(['chg', `Name <del>${esc(target.name.en)}</del> → <ins>${esc(name)}</ins>`]);
      const empty = r.filter((x) => (x || '').trim() === '').length;
      if (empty) msgs.push(['chg', `${empty} empty cell${empty > 1 ? 's' : ''}: current values kept.`]);
    }
    attrCols.forEach(([h, i]) => { const v = get(i); if (v && !knownAttrValues.has((h.replace(/^attribute: /i, '') + '=' + v).toLowerCase())) msgs.push(['chg', `New attribute value "${esc(v)}" for ${esc(h.replace(/^attribute: /i, ''))} will be created.`]); });
    if (msgs.some((m) => m[0] === 'err')) status = 'error';
    out.push({ line, sku, name: name || (target && target.name.en) || '', status, msgs });
  });
  return { rows: out, fileLabel, head };
}

function renderResult(res) {
  const host = $('[data-imp-result]');
  const c = { update: 0, create: 0, error: 0, warn: 0 };
  res.rows.forEach((r) => { c[r.status]++; if (r.msgs.some((m) => m[0] === 'warn')) c.warn++; });
  const shown = res.rows.filter((r) => r.status === 'error' || r.msgs.some((m) => m[0] !== 'chg' || !/empty cell/.test(m[1]))).slice(0, 60);
  const rest = res.rows.length - shown.length;
  $('[data-imp-file]').textContent = res.fileLabel;
  host.innerHTML = `
    <div class="imp-summary">
      <div><b class="t-num">${fmt(res.rows.length)}</b><span>rows read</span></div>
      <div><b class="t-num">${fmt(c.update)}</b><span>will update</span></div>
      <div><b class="t-num">${fmt(c.create)}</b><span>will be created</span></div>
      <div class="is-err"><b class="t-num">${fmt(c.error)}</b><span>errors, row skipped</span></div>
      <div class="is-warn"><b class="t-num">${fmt(c.warn)}</b><span>warnings</span></div>
    </div>
    ${shown.length ? `<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Row</th><th>SKU</th><th>Result</th><th>Details</th></tr></thead><tbody>
      ${shown.map((r) => `<tr><td class="t-num">${r.line}</td><td><span class="code">${esc(r.sku) || '<span class="t-muted">—</span>'}</span><br><span class="t-micro t-muted">${esc(r.name)}</span></td>
        <td><span class="imp-row-status imp-row-status--${r.status}">${r.status === 'error' ? 'Error' : r.status === 'update' ? 'Update' : 'Create'}</span></td>
        <td><ul class="imp-msgs">${r.msgs.map((m) => `<li class="${m[0]}">${m[0] === 'chg' ? m[1] : esc(m[1])}</li>`).join('') || '<li class="chg">No changes</li>'}</ul></td></tr>`).join('')}
    </tbody></table></div>` : ''}
    ${rest > 0 ? `<p class="t-small t-muted">${fmt(rest)} more rows without remarks.</p>` : ''}
    <div class="imp-foot">
      <button class="btn btn--accent" type="button" data-imp-run${c.error ? ' aria-disabled="true"' : ''}>${c.error ? `Fix ${c.error} error${c.error > 1 ? 's' : ''} to import` : `Import ${fmt(c.update + c.create)} rows`}</button>
      <span class="t-small t-muted">${c.error ? 'Rows with errors are never written. Download the report, fix the file, upload again.' : 'In WordPress this button runs the import. In the demo nothing changes.'}</span>
    </div>`;
  const run = $('[data-imp-run]');
  if (run) run.addEventListener('click', () => {
    if (run.getAttribute('aria-disabled') === 'true') return;
    if (window.MF && window.MF.toast) window.MF.toast('Demo: the import would run now. Nothing was changed.');
  });
}

async function loadText(url) { const r = await fetch(url); return r.ok ? r.text() : ''; }
$('[data-imp-example]')?.addEventListener('click', async () => {
  const t = await loadText('templates/import-example-with-errors.csv');
  await ensureIndex();
  $('[data-imp-paste]').value = t;
  renderResult(validate(parseCSV(t), 'import-example-with-errors.csv'));
});
$('[data-imp-catalog]')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget; btn.setAttribute('aria-busy', 'true');
  const t = await loadText('templates/variations.csv');
  await ensureIndex();
  const res = validate(parseCSV(t), 'variations.csv · today\'s catalogue');
  btn.removeAttribute('aria-busy');
  renderResult(res);
});
$('[data-imp-input]')?.addEventListener('change', async (e) => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const t = await f.text();
  await ensureIndex();
  renderResult(validate(parseCSV(t), f.name));
});
let pasteTimer;
$('[data-imp-paste]')?.addEventListener('input', (e) => {
  clearTimeout(pasteTimer);
  pasteTimer = setTimeout(async () => { const t = e.target.value; if (t.trim()) { await ensureIndex(); renderResult(validate(parseCSV(t), 'pasted text')); } }, 400);
});
if (location.hash === '#import') $('[data-imp-example]')?.click();

/* breadcrumbs: auto mode skips files named index.html, so set them here */
import('../assets/js/breadcrumbs.js').then((m) => {
  const c = (m && m.default) || (window.MF && window.MF.crumbs);
  if (c && c.forPage) c.forPage({ en: 'Admin demo', lv: 'Administrēšana' }, { label: { en: 'Requirements checklist', lv: 'Prasību pārskats' }, href: siteUrl('requirements.html') });
});

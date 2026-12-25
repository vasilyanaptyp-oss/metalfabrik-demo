/* Product editor: one page, clear sections, sticky save bar (Ctrl/Cmd+S), EN / LV view with synchronised fields locked. */
import { $, $$, esc, icon, img, hydrate, load, LE, L, clone, money, price2, round2, slugify, uid, store, thumbOf, productBySlug, productUrl, isRef, srcFor, mediaMeta, plural, PREVIEW_KEY, MF, tabGuard, storeEntry, versionsOf } from './core.js';
import { palettesFor } from './catalog.js';
import { SITE_IMG, serpHTML, socialHTML, sharedHTML, bindShared } from './seo.js';
import { MAX_COMBOS, cleanSuffix, suffixIssue, valueKey, inVariations, comboPlan, skuClashes, createVariations, usersOf, valueName } from './variations.js';
import { materialName } from './diff.js';
import { trRows, cellState, summary, badge, machineDrafts, draftRow, fillMissing } from './tr.js';
import { toast, modal, confirmDialog, sortable, moveInArray, pickFiles, uploadFiles, dropzone, mediaPicker, rte, blocksToHtml, htmlToBlocks, blocksToText, tagInput, productSearch, segmented, bindSeg, resetLibrary, markInvalid, notSavedText, focusField } from './ui.js';

const EDITABLE = ['name', 'sku', 'slug', 'status', 'product_type', 'price_from_eur', 'variations', 'categories', 'family_id', 'families', 'config_label', 'is_default_config',
  'images', 'image_meta', 'attributes', 'description', 'description_blocks', 'downloads', 'project_images', 'project_image_meta', 'related', 'tags', 'seo', 'materials', 'palettes', 'sys_id'];
const SECTIONS = [['basics', 'Basics'], ['translations', 'Translations'], ['price', 'Price & variations'], ['placement', 'Category & family'], ['photos', 'Photos'], ['options', 'Options'], ['description', 'Description'], ['downloads', 'Downloads'], ['projects', 'Project photos'], ['related', 'Related & tags'], ['seo', 'SEO']];
const SLOTS = [['dimensions', 'Dimensions', 'PNG or PDF drawing'], ['product_sheet', 'Product sheet', 'PDF'], ['installation', 'Installation scheme', 'PDF'], ['maintenance', 'Maintenance manual', 'PDF, often shared by many products'], ['lca', 'LCA certificate', 'PDF or PNG, optional']];
const MATERIALS = ['steel', 'stainless', 'aluminium', 'corten', 'pine', 'tropical'];
const PRICE_MAX = 999999.99;
/* '' when the text is empty or a price (digits, up to two decimals, at most PRICE_MAX); otherwise the message for the user */
const priceIssue = (text) => {
  const v = String(text).replace(',', '.').trim();
  if (v === '') return '';
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return 'Enter the price as a number, for example 2115.00 (digits only, up to two decimals).';
  if (Number(v) > PRICE_MAX) return `The highest price the catalogue accepts is ${money(PRICE_MAX)}. Check the number.`;
  return '';
};
const badText = new WeakMap();   /* variation or option value -> the text typed into its price field while that text is not a number */

function blank(nextId) {
  return { id: 'p-' + uid(''), _new: true, sys_id: nextId, sku: '', slug: '', status: 'draft', product_type: 'simple', name: { en: '', lv: '' }, config_label: { en: '', lv: '' }, is_default_config: true,
    price_from_eur: null, categories: [], family_id: '', families: [], images: [], image_meta: [], attributes: [], variations: [],
    description: { en: '', lv: '' }, description_blocks: { en: [], lv: [] }, downloads: {}, project_images: [], project_image_meta: [], related: [], tags: [], seo: {}, materials: [], palettes: [],
    specs: { en: [], lv: [] }, installation_text: { en: '', lv: '' }, name_note: { en: '', lv: '' }, price_note: 'excl. VAT' };
}
const pick = (p) => { const o = {}; EDITABLE.forEach((k) => { if (p[k] !== undefined) o[k] = p[k]; }); return o; };

export async function render(view, { parts, q, go }) {
  const rawId = parts[1] || 'new';
  const isNew = rawId === 'new';
  const [cat, cats, fams, full, famsOrig] = await Promise.all([load('catalog'), load('categories'), load('families'), load('products'), MF.original('data/families.json').catch(() => [])]);
  const catById = new Map(cats.map((c) => [c.id, c]));
  const famById = new Map(fams.map((f) => [f.id, f]));
  /* the name a family has in the catalogue itself: an emptied "Family card title" goes back to it */
  const famOrigById = new Map((Array.isArray(famsOrig) ? famsOrig : []).map((f) => [f.id, f]));
  const famDefault = (fid, l = 'en') => L((famOrigById.get(fid) || {}).name, l) || L((famById.get(fid) || {}).name, l) || LE((famById.get(fid) || {}).name);
  const byId = new Map(cat.map((p) => [p.id, p]));
  const sysIdOf = (p) => Number((p.legacy && p.legacy.old_id) || p.sys_id) || 0;
  const nextSysId = () => Math.max(0, ...full.map(sysIdOf), ...Object.values(store.get().products || {}).map(sysIdOf)) + 1;
  let orig;
  if (isNew) {
    orig = blank(nextSysId());
  } else {
    const lp = byId.get(rawId);
    if (!lp) { view.innerHTML = `<div class="panel"><div class="empty"><b>Product not found</b><span>It may have been deleted.</span><a class="btn" href="#/products">Back to products</a></div></div>`; return null; }
    orig = await productBySlug(lp.slug);
    if (!orig) orig = clone(full.find((p) => p.id === rawId));
    if (!orig) { view.innerHTML = `<div class="panel"><div class="empty"><b>Product could not be loaded</b><a class="btn" href="#/products">Back to products</a></div></div>`; return null; }
  }
  const P = clone(orig);
  P.status = P.status || 'published';
  P.name = P.name || { en: '', lv: '' }; P.config_label = P.config_label || { en: '', lv: '' };
  P.description = typeof P.description === 'object' && P.description ? P.description : { en: String(P.description || ''), lv: '' };
  P.description_blocks = P.description_blocks || { en: [], lv: [] };
  if (!(P.description_blocks.en || []).length && P.description.en) P.description_blocks.en = htmlToBlocks(textToHtml(P.description.en));
  P.images = P.images || []; P.image_meta = P.image_meta || []; while (P.image_meta.length < P.images.length) P.image_meta.push({});
  P.project_images = P.project_images || []; P.project_image_meta = P.project_image_meta || []; while (P.project_image_meta.length < P.project_images.length) P.project_image_meta.push({});
  P.attributes = P.attributes || []; P.variations = P.variations || []; P.downloads = P.downloads || {}; P.related = P.related || []; P.tags = P.tags || [];
  P.seo = P.seo || {}; P.categories = P.categories || [];
  /* SEO title and description are stored per language */
  ['title', 'description'].forEach((k) => { const v = P.seo[k]; P.seo[k] = v && typeof v === 'object' ? { en: v.en || '', lv: v.lv || '' } : { en: v || '', lv: '' }; });
  delete P.seo.keyphrase;
  if (!orig.seo || typeof orig.seo.title !== 'object') orig.seo = clone(P.seo);
  /* the system number of the product: the one it has on the current site (kept for the redirects), or the next free one */
  if (!P.sys_id) P.sys_id = (P.legacy && P.legacy.old_id) || (orig._new ? nextSysId() : null);
  const famOrder = (fid) => { const f = famById.get(fid); const list = f ? [...(f.configs || [])] : []; if (fid && !list.includes(P.id)) list.push(P.id); return list; };
  let familyList = famOrder(P.family_id);
  /* the other families of the product (family_id is the primary one): [{id, list: products in their order, def: is this product its default}] */
  const extraOf = () => fams.filter((f) => !f._deleted && f.id !== P.family_id && (f.configs || []).includes(P.id)).map((f) => ({ id: f.id, list: [...f.configs], def: f.default_product_id === P.id }));
  let extra = extraOf(), extraWas = extra.map((x) => x.id);
  const famState = () => JSON.stringify([familyList, extra]);
  let famBase = famState();
  let newFamily = null;           /* {name:{en,lv}} when the user creates a family here */
  let famEdit = null;             /* {en,lv} when the user renames the existing family (the title of its card on category pages) */
  let priceBad = '';              /* message while the "price from" field holds text that is not a price; the typed text stays in the field */
  let priceText = '';
  const guard = tabGuard(() => storeEntry('products', P.id));   /* what the store held for this product when the editor opened or last saved */
  let lang = 'en';
  let priceRef = P.price_from_eur;
  let baseline = JSON.stringify(pick(P));
  let errors = {};
  const trMarked = machineDrafts(P);   /* LV texts filled by machine translation and not reviewed yet */

  const versLabel = () => { const n = versionsOf(P.id).length; return `${icon('history', 'icon--sm')} Version history (${n})`; };
  const head = () => `
    <a class="crumb" href="#/products">${icon('left', 'icon--sm')} Products</a>
    <div class="ed-head">
      <span data-head-img>${img(thumbOf(P.images[0], P.image_meta[0]), { cls: 'ed-head__img', w: 120, h: 120, lazy: false })}</span>
      <div class="grow"><h1 class="ed-head__title" data-head-name>${esc(LE(P.name) || (isNew ? 'New product' : '(no name)'))}</h1>
        <div class="ed-head__meta"><span class="psku" data-head-sku>${esc(P.sku || 'no SKU yet')}</span><span data-head-status>${P.status === 'draft' ? '<span class="badge badge--warn badge--dot">Draft</span>' : '<span class="badge badge--ok badge--dot">Published</span>'}</span>${P.sys_id ? `<span class="small muted">ID ${esc(P.sys_id)}</span>` : ''}${isNew ? '' : `<a class="small vlink" href="#/history/${encodeURIComponent(P.id)}" data-versions>${versLabel()}</a>`}</div></div>
      <div class="ed-head__actions">${segmented('Language', [['en', 'EN'], ['lv', 'LV']], lang)}
        <button class="btn" type="button" data-preview aria-label="Preview">${icon('eye')}<span class="lbl">Preview</span></button>
        ${isNew ? '' : `<a class="btn" href="${esc(productUrl(orig))}" target="_blank" rel="noopener" data-view aria-label="View on site">${icon('ext')}<span class="lbl">View on site</span></a>`}
        <button class="btn btn--ghost btn--icon" type="button" data-more aria-label="More actions" title="More actions">${icon('dots')}</button></div>
    </div>
    <div class="lang-banner" data-lang-banner hidden>${icon('translate')}<span class="grow"><b>Latvian view.</b> Only translatable fields can be edited. Fields marked ${icon('link', 'icon--sm')} are the same in every language and are edited once, in EN.</span><button class="btn btn--sm" type="button" data-translate>${icon('translate', 'icon--sm')} Fill missing LV (machine translation)</button></div>
    <div data-errors></div>`;
  view.innerHTML = `${head()}
    <div class="ed"><nav class="toc" aria-label="Sections">${SECTIONS.map(([k, l]) => `<a href="#sec-${k}" data-toc="${k}">${l}</a>`).join('')}</nav>
      <div class="ed-main">${SECTIONS.map(([k, l]) => `<section class="sec" id="sec-${k}" data-sec="${k}" aria-labelledby="h-${k}"></section>`).join('')}</div></div>
    <div class="savebar" data-savebar><div class="savebar__state" role="status"><span class="dot"></span><span data-state>No unsaved changes</span><span class="hint muted small">· <span class="kbd">Ctrl</span> <span class="kbd">S</span> saves</span></div>
      <div class="savebar__actions"><button class="btn btn--ghost" type="button" data-discard hidden>Discard</button><button class="btn btn--primary" type="button" data-save>${icon('save')} Save</button></div></div>`;

  const sec = (k) => $(`[data-sec="${k}"]`, view);
  const locked = () => lang === 'lv';
  const syncNote = (what) => `<div class="synced">${icon('link')}<span><b>Same in EN and LV.</b> ${what} Switch to EN to change it.</span></div>`;
  const secHead = (k, title, desc, extra = '') => `<div class="sec__head"><h2 class="sec__title" id="h-${k}">${title}</h2>${extra}</div>${desc ? `<p class="sec__desc">${desc}</p>` : ''}`;
  const lockTag = () => (locked() ? `<span class="lock">${icon('link', 'icon--sm')} same in all languages</span>` : '');

  /* ---------------------------------------------------------- change tracking */
  const savebar = $('[data-savebar]', view);
  const isDirty = () => JSON.stringify(pick(P)) !== baseline || famState() !== famBase || !!newFamily || !!famEdit || !!priceBad;
  const changed = () => {
    const d = isDirty();
    savebar.classList.toggle('is-dirty', d);
    $('[data-state]', view).textContent = d ? 'Unsaved changes' : 'No unsaved changes';
    $('[data-discard]', view).hidden = !d;
    $('[data-head-name]', view).textContent = LE(P.name) || (isNew ? 'New product' : '(no name)');
    $('[data-head-sku]', view).textContent = P.sku || 'no SKU yet';
    drawTranslations(); comboNote(); skuNotes();
    /* after a refused save the messages follow the typing: a fixed field loses its message at once */
    if (Object.keys(errors).length) { const now = validate(); if (JSON.stringify(now) !== JSON.stringify(errors)) { errors = now; markErrors(); } }
  };

  /* ---------------------------------------------------------- BASICS */
  /* a product inside a family of several configurations is shown on category pages as the family's card: say so next to the name */
  const famNameNow = (l = 'en') => (newFamily ? LE(newFamily.name, l) : famEdit ? LE(famEdit, l) || famDefault(P.family_id) : LE((famById.get(P.family_id) || {}).name, l));
  const cardNote = () => {
    if (lang !== 'en' || newFamily || !P.family_id || familyList.length < 2) return '';
    return `<span class="field__hint" data-cardnote>Category pages show one card for the whole family: <b>${esc(famNameNow())}</b> (${plural(familyList.length, 'configuration')}). This name appears on the product page. <button class="link" type="button" data-jump="placement">Rename the family card</button></span>`;
  };
  function drawBasics() {
    const el = sec('basics');
    const nm = L(P.name, lang);
    el.innerHTML = secHead('basics', 'Basics', 'Name, SKU and whether the product is visible on the site.') + `<div class="sec__body">
      <div class="grid2">
        <div class="field"><label for="f-name">Product name (${lang.toUpperCase()}) <span class="counter" data-cnt-name></span></label>
          <input class="input ${trMarked.has('name') ? 'tr-placeholder' : ''}" id="f-name" value="${esc(nm)}" placeholder="${esc(lang === 'lv' ? LE(P.name) : 'For example Bench 11230')}" data-err="name">
          ${lang === 'lv' ? `<span class="field__hint">EN: ${esc(LE(P.name))}</span>` : '<span class="field__hint">Up to 30 characters; longer names wrap onto two lines on the product page.</span>'}
          ${cardNote()}</div>
        <div class="field"><span class="field__label">Product page heading preview</span><div class="h1-preview" data-h1></div></div>
      </div>
      <div class="grid3">
        <div class="field ${locked() ? 'is-locked' : ''}"><label for="f-sku">SKU ${lockTag()}</label><input class="input code" id="f-sku" value="${esc(P.sku)}" ${locked() ? 'readonly' : ''} placeholder="11230.BENCH" data-err="sku" autocomplete="off"></div>
        <div class="field ${locked() ? 'is-locked' : ''}"><span class="field__label">Status ${lockTag()}</span>${locked() ? `<input class="input" readonly value="${P.status === 'draft' ? 'Draft' : 'Published'}">` : segmented('Status', [['draft', 'Draft'], ['published', 'Published']], P.status)}</div>
        <div class="field"><label for="f-id">Product ID <span class="muted small">(system)</span></label><input class="input code" id="f-id" readonly value="${esc(P.sys_id || '')}"></div>
      </div>
      <p class="field__hint">${P.product_type === 'variable' ? `Variable product: ${plural(P.variations.length, 'variation')}, each with its own SKU and price.` : 'Simple product: one SKU and one price.'} The status Draft keeps it off the site; Preview still shows it to you.</p>
    </div>`;
    const name = $('#f-name', el), h1 = $('[data-h1]', el), cnt = $('[data-cnt-name]', el);
    /* the preview wraps like the heading on the site: between words, the product code stays in one piece; a code wider than the box breaks after its dots, never inside a word */
    const drawH1 = (text) => {
      const sku = String(P.sku || '');
      const i = sku ? text.indexOf(sku) : -1;
      const code = (c) => `<span class="h1-preview__code">${c}</span>`;
      h1.classList.remove('is-break');
      h1.classList.toggle('is-long', text.length > 21);
      h1.innerHTML = i < 0 ? esc(text) : esc(text.slice(0, i)) + code(esc(sku)) + esc(text.slice(i + sku.length));
      const c = h1.querySelector('.h1-preview__code');
      const cs = getComputedStyle(h1);
      if (c && c.getBoundingClientRect().width > h1.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.5) {
        h1.classList.add('is-break');
        c.innerHTML = esc(sku).split('.').join('.<wbr>');
      }
    };
    const upd = () => { const n = name.value.length; cnt.textContent = `${n} / 30`; cnt.classList.toggle('is-over', n > 30); drawH1(name.value || LE(P.name) || 'Product name'); };
    upd();
    name.addEventListener('input', () => { P.name[lang] = name.value; trMarked.delete('name'); name.classList.remove('tr-placeholder'); upd(); autoSeo(); changed(); });
    if (!locked()) {
      $('#f-sku', el).addEventListener('input', (e) => { P.sku = e.target.value.trim().toUpperCase() === e.target.value.trim() ? e.target.value.trim() : e.target.value.trim(); changed(); });
      const sg = $('.seg', el); if (sg) bindSeg(sg, (v) => { P.status = v; $('[data-head-status]', view).innerHTML = v === 'draft' ? '<span class="badge badge--warn badge--dot">Draft</span>' : '<span class="badge badge--ok badge--dot">Published</span>'; if (!P.images.length) drawPhotos(); changed(); });
    }
  }


  /* ---------------------------------------------------------- TRANSLATIONS (status per language) */
  const isDraft = (k) => draftRow(trMarked, k);
  function drawTranslations() {
    const el = sec('translations'); if (!el) return;
    const { rows, synced } = trRows(P);
    const sm = summary(P, 'lv');
    el.innerHTML = secHead('translations', 'Translations', 'What exists in each language. <b>Synced</b> fields are shared by all languages: change them once, in EN, and the LV page follows.', `<span class="counter ${sm.missing.length ? 'is-over' : ''}" data-tr-sum>LV: ${sm.filled} of ${sm.total} filled</span>`) + `<div class="sec__body">
      <div class="tbl-wrap trtbl"><table class="tbl"><thead><tr><th>Field</th><th>EN</th><th>LV</th></tr></thead><tbody>
        ${rows.map((r) => `<tr data-tr-row="${r.key}"><td><button class="link" type="button" data-tr-go="${r.sec}" data-tr-lang="${cellState(r, 'lv') === 'missing' || cellState(r, 'lv') === 'partial' ? 'lv' : lang}">${esc(r.label)}</button></td><td>${badge(cellState(r, 'en'), r, 'en')}</td><td>${badge(cellState(r, 'lv'), r, 'lv', isDraft(r.key))}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="synced">${icon('link')}<span><b>Synced, the same in EN and LV:</b> ${synced.map((r) => `<button class="link" type="button" data-tr-go="${r.sec}" data-tr-lang="en">${esc(r.label)}</button>`).join(' · ')}</span></div>
      <div class="row">${sm.missing.length ? `<button class="btn" type="button" data-translate>${icon('translate')} Fill missing LV (machine translation)</button>` : (trMarked.size ? `<span class="badge badge--accent">${icon('translate', 'icon--sm')} Machine drafts: review them, then Save</span>` : `<span class="badge badge--ok">${icon('check', 'icon--sm')} All LV texts are filled</span>`)}
        <span class="field__hint grow" style="min-width:14rem">In the live admin this uses DeepL with your glossary. In this demo it copies the English text marked <span class="code">[LV]</span>, so you can see the review step.</span></div>
    </div>`;
  }

  /* ---------------------------------------------------------- PRICE */
  let showAllVars = false;
  function drawPrice() {
    const el = sec('price');
    const vars = P.variations;
    const attrLabel = (v) => Object.entries(v.attrs || {}).map(([k, val]) => {
      const a = P.attributes.find((x) => x.key === k);
      if (a) { const vv = a.values.find((x) => x.value === val); return vv ? valueName(LE(a.name, lang), LE(vv.label, lang)) : val; }
      const ex = P.attributes.find((x) => (x.values || []).some((y) => y.attr === k));
      if (ex) { const y = ex.values.find((z) => z.attr === k); return val === (y.on || 'yes') ? LE(y.label, lang) : ''; }
      return '';
    }).filter(Boolean).join(' · ') || 'No options';
    const shown = showAllVars ? vars : vars.slice(0, 8);
    el.innerHTML = secHead('price', 'Price & variations', 'Regular price in EUR, excluding VAT, format 0.00.') + `<div class="sec__body">
      ${locked() ? syncNote('Prices and SKUs.') : ''}
      <div class="grid2">
        <div class="field ${locked() ? 'is-locked' : ''}"><label for="f-price">Price from, EUR excl. VAT ${lockTag()}</label>
          <div class="affix"><span>€</span><input class="input input--price" id="f-price" inputmode="decimal" value="${esc(priceBad ? priceText : price2(P.price_from_eur))}" ${locked() ? 'readonly' : ''} data-err="price" aria-describedby="f-price-err"></div>
          <span class="field__err" id="f-price-err" data-price-err role="alert" hidden></span>
          <span class="field__hint" data-price-hint></span></div>
        ${vars.length && !locked() ? `<div class="field"><span class="field__label">When the price from changes</span><label class="check"><input type="checkbox" data-shift checked> Move all ${vars.length} variation prices by the same amount</label><span class="field__hint">The product page shows the price of the chosen configuration, so keep this on.</span></div>` : ''}
      </div>
      ${vars.length ? `<div class="alert alert--err" data-vclash role="status" hidden></div><div class="tbl-wrap tbl-wrap--line"><table class="tbl vars"><thead><tr><th>Photo</th><th>Variation SKU</th><th class="vars__opt">Options</th><th class="th-num">Price, EUR</th><th>Available</th>${locked() ? '' : '<th><span class="sr">Remove</span></th>'}</tr></thead><tbody>
        ${shown.map((v, i) => `<tr data-vi="${i}"><td class="vars__ph"><button class="sw" type="button" data-vph ${locked() ? 'disabled' : ''} aria-label="Photo of ${esc(v.sku || `variation ${i + 1}`)}" title="Photo shown when this variation is chosen">${v.image ? img(thumbOf(v.image, null), { cls: '', w: 80, h: 80 }) : icon('image', 'icon--sm')}</button></td>
          <td class="vars__sku"><input class="input code" value="${esc(v.sku || '')}" ${locked() ? 'readonly' : ''} data-vsku aria-label="SKU of variation ${i + 1}"><span class="small vars__optin">${esc(attrLabel(v))}</span>${v.sku && v.sku === P.sku ? '<span class="small muted">same as the product SKU (default)</span>' : ''}<span class="field__err" data-dup></span></td>
          <td class="small vars__opt">${esc(attrLabel(v))}</td>
          <td class="num vars__pr"><input class="input input--price ${badText.has(v) ? 'is-invalid' : ''}" style="text-align:right" inputmode="decimal" value="${esc(badText.has(v) ? badText.get(v) : price2(v.price_eur))}" ${locked() ? 'readonly' : ''} data-vprice aria-label="Price of ${esc(v.sku || 'variation')}"></td>
          <td class="vars__on"><label class="switch"><input type="checkbox" ${v.enabled === false ? '' : 'checked'} ${locked() ? 'disabled' : ''} data-ven><span class="switch__ui"></span><span class="sr">${esc(v.sku || `Variation ${i + 1}`)} available</span></label></td>
          ${locked() ? '' : `<td class="vars__rm"><button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-vdel aria-label="Remove the variation ${esc(v.sku || i + 1)}">${icon('x', 'icon--sm')}</button></td>`}</tr>`).join('')}
        </tbody></table></div>${vars.length > 8 ? `<button class="btn btn--sm" type="button" data-allvars>${showAllVars ? 'Show fewer' : `Show all ${vars.length} variations`}</button>` : ''}` : `<p class="field__hint">No variations: this is a simple product. To sell it in several versions, add the options below, tick “Used for variations” and press “Create variations”.${locked() ? '' : ' <button class="link" type="button" data-jump="options">Go to the options</button>'}</p>`}
    </div>`;
    const pr = $('#f-price', el);
    /* the message appears when the field is left (not while typing "2115."), and goes away as soon as the text is a price again */
    const showPrice = (final) => {
      const bad = !!priceBad && (final || pr.classList.contains('is-invalid'));
      const err = $('[data-price-err]', el), hint = $('[data-price-hint]', el);
      pr.classList.toggle('is-invalid', bad); pr.setAttribute('aria-invalid', String(bad));
      err.textContent = bad ? priceBad : ''; err.hidden = !bad;
      hint.hidden = bad;
      hint.textContent = !priceBad && P.price_from_eur != null ? `Shown on the site as “from ${money(P.price_from_eur)} excl. VAT”.` : 'Enter a price like 2115.00';
    };
    showPrice(!!priceBad);
    if (locked()) return;
    pr.addEventListener('input', () => {
      const v = pr.value.replace(',', '.').trim();
      priceText = pr.value; priceBad = priceIssue(pr.value);
      if (!priceBad) P.price_from_eur = v === '' ? null : Number(v);   /* text that is not a price never reaches the product */
      showPrice(false); changed();
    });
    pr.addEventListener('change', () => { if (priceBad) { showPrice(true); return; } commitPrice(); drawPrice(); });
    $$('tr[data-vi]', el).forEach((tr) => {
      const v = vars[Number(tr.dataset.vi)];
      $('[data-vsku]', tr).addEventListener('input', (e) => { v.sku = e.target.value.trim(); changed(); });
      $('[data-vph]', tr).onclick = () => variationPhoto(v);
      $('[data-vdel]', tr).onclick = () => { const i = P.variations.indexOf(v), was = P.variations; P.variations = was.filter((x) => x !== v); drawPrice(); drawOptions(); changed(); toast(`Variation ${v.sku || i + 1} removed`, { action: { label: 'Undo', fn: () => { P.variations = was; drawPrice(); drawOptions(); changed(); } } }); };
      $('[data-vprice]', tr).addEventListener('input', (e) => { const x = e.target.value.replace(',', '.').trim(); if (priceIssue(x)) badText.set(v, e.target.value); else { badText.delete(v); v.price_eur = x === '' ? null : Number(x); e.target.classList.remove('is-invalid'); } changed(); });
      $('[data-vprice]', tr).addEventListener('change', (e) => { const bad = badText.has(v); e.target.classList.toggle('is-invalid', bad); if (bad) toast(`${v.sku || 'Variation'}: ${priceIssue(badText.get(v))}`, { type: 'err' }); else if (v.price_eur != null) e.target.value = price2(v.price_eur); });
      $('[data-ven]', tr).addEventListener('change', (e) => { if (e.target.checked) delete v.enabled; else v.enabled = false; changed(); });
    });
    const all = $('[data-allvars]', el); if (all) all.onclick = () => { showAllVars = !showAllVars; drawPrice(); };
    skuNotes();
  }
  /* a SKU that is used twice, or by another product, is marked while it is typed */
  function skuNotes() {
    const el = sec('price'), clash = skuClashes(P.variations.map((v) => v.sku), taken(), parentSku());
    $$('tr[data-vi]', el).forEach((tr) => {
      const v = P.variations[Number(tr.dataset.vi)], m = v ? clash.get(v.sku) || '' : '', inp = $('[data-vsku]', tr);
      if (!inp.hasAttribute('data-finv')) inp.classList.toggle('is-invalid', !!m);
      const d = $('[data-dup]', tr); if (d.textContent !== m) d.textContent = m;
    });
    const box = $('[data-vclash]', el); if (!box) return;
    const h = clash.size ? `${icon('warn')}<span><b>Every variation needs its own SKU.</b> ${[...clash.values()].slice(0, 3).map(esc).join(' ')}</span>` : '';
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; box.hidden = !h; }
  }
  /* the photo of one variation: one of this product, any other of the library, or none */
  function variationPhoto(v) {
    const md = modal({ title: `Photo of ${v.sku || 'the variation'}`, size: 'mid', body: `<p class="small muted">Shown as the first photo when the customer chooses this variation.</p>${P.images.length ? `<div class="mgrid" style="padding:0">${P.images.map((s, i) => `<button class="mtile is-pick" type="button" data-s="${esc(s)}" aria-pressed="${s === v.image}"><span class="mtile__img">${img(thumbOf(s, P.image_meta[i]), { cls: '', w: 240, h: 180, alt: `Photo ${i + 1}` })}</span></button>`).join('')}</div>` : '<p>This product has no photos yet.</p>'}`,
      foot: `${v.image ? '<button class="btn" type="button" data-none style="margin-right:auto">No own photo</button>' : ''}<button class="btn" type="button" data-lib>${icon('images')} From media library</button><button class="btn" type="button" data-c>Cancel</button>` });
    hydrate(md.body);
    const put = (s) => { if (s) v.image = s; else v.image = ''; md.close(); drawPrice(); changed(); };
    md.body.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) put(b.dataset.s); });
    md.foot.querySelector('[data-c]').onclick = () => md.close();
    const none = md.foot.querySelector('[data-none]'); if (none) none.onclick = () => put('');
    md.foot.querySelector('[data-lib]').onclick = async () => { md.close(); const r = await mediaPicker({ title: `Photo of ${v.sku || 'the variation'}` }); if (r && r[0]) { v.image = r[0].src; drawPrice(); changed(); } };
  }
  function commitPrice() {
    const nv = P.price_from_eur;
    if (nv == null || !isFinite(nv) || priceRef == null || !isFinite(priceRef) || nv === priceRef) { priceRef = nv; return; }
    const shift = $('[data-shift]', view);
    if (P.variations.length && (!shift || shift.checked)) {
      const delta = round2(nv - priceRef);
      P.variations.forEach((v) => { if (v.price_eur != null) v.price_eur = round2(Number(v.price_eur) + delta); });
      P.attributes.forEach((a) => (a.values || []).forEach((x) => { if (x.price_with != null) x.price_with = round2(Number(x.price_with) + delta); }));
    }
    priceRef = nv;
  }

  /* ---------------------------------------------------------- PLACEMENT (categories, family, configurations) */
  function drawPlacement() {
    const el = sec('placement');
    const fam = newFamily ? null : famById.get(P.family_id);
    const famName = newFamily ? LE(newFamily.name) : fam ? LE(fam.name, lang) : '';
    const cfgRow = (pid, _i, _a, list = familyList, x = null) => {
      const me = pid === P.id;
      const isMine = x ? x.def : P.is_default_config, isDef = me ? isMine : !isMine && ((x ? famById.get(x.id) : fam) || {}).default_product_id === pid;
      const lp = me ? P : byId.get(pid);
      if (!lp) return '';
      return `<div class="oitem ${me ? 'is-current' : ''}" data-cfg="${esc(pid)}">${locked() ? '' : `<button class="handle" type="button" aria-label="Drag to reorder">${icon('grip', 'icon--sm')}</button>`}
        ${img(thumbOf((lp.images || [])[0], (lp.image_meta || [])[0]), { w: 80, h: 80 })}
        <span class="grow"><b>${esc(me ? LE(P.name, lang) || 'This product' : LE(lp.name, lang))}</b><span class="psku">${esc(lp.sku || '')} · ${esc(LE(lp.config_label, lang) || 'no label')}</span></span>
        <span class="oitem__tags">${me ? '<span class="badge badge--accent">This product</span>' : ''}${isDef ? '<span class="badge">Default</span>' : ''}</span>
        ${locked() ? '' : `<button class="btn btn--sm btn--ghost btn--icon" type="button" data-cfg-up aria-label="Move up" ${list.indexOf(pid) === 0 ? 'disabled title="Already first"' : ''}>${icon('up', 'icon--sm')}</button><button class="btn btn--sm btn--ghost btn--icon" type="button" data-cfg-down aria-label="Move down" ${list.indexOf(pid) === list.length - 1 ? 'disabled title="Already last"' : ''}>${icon('down', 'icon--sm')}</button>`}</div>`;
    };
    el.innerHTML = secHead('placement', 'Category & family', 'A product without a category and a family is not shown on the site. Each configuration has its own page; the family groups them.') + `<div class="sec__body">
      ${locked() ? syncNote('Categories, family and configuration order.') : ''}
      <div class="field" data-err="cats"><span class="field__label">Categories ${lockTag()} <span class="muted small" style="font-weight:450">first = primary, used in the URL and breadcrumbs</span></span>
        <div class="row" data-cats>${P.categories.map((c, i) => `<span class="chip ${i === 0 ? 'chip--primary' : ''}">${i === 0 ? `<b>Primary</b> · ` : ''}${esc(LE((catById.get(c) || {}).name, lang) || c)}${locked() ? '' : `${i ? `<button type="button" data-prim="${i}" title="Make primary" aria-label="Make ${esc(LE((catById.get(c) || {}).name))} the primary category">${icon('star', 'icon--sm')}</button>` : ''}<button type="button" data-rmcat="${i}" aria-label="Remove category ${esc(LE((catById.get(c) || {}).name))}">${icon('x', 'icon--sm')}</button>`}</span>`).join('') || '<span class="badge badge--err">No category yet</span>'}</div>
        ${locked() ? '' : `<select class="select" data-addcat style="max-width:20rem" aria-label="Add a category"><option value="">+ Add a category…</option>${cats.filter((c) => !P.categories.includes(c.id)).map((c) => `<option value="${esc(c.id)}">${esc(LE(c.name))}</option>`).join('')}</select>`}</div>
      <div class="grid2">
        <div class="field ${locked() ? 'is-locked' : ''}" data-err="family"><label for="f-fam">Product family ${lockTag()}</label>
          ${locked() ? `<input class="input" readonly value="${esc(famName)}">` : `<select class="select" id="f-fam"><option value="">Choose a family…</option><option value="__new">+ Create a new family…</option>${[...fams].sort((a, b) => LE(a.name).localeCompare(LE(b.name), 'en', { numeric: true })).map((f) => `<option value="${esc(f.id)}" ${f.id === P.family_id && !newFamily ? 'selected' : ''}>${esc(LE(f.name))} (${(f.configs || []).length})</option>`).join('')}${newFamily ? `<option value="__created" selected>${esc(LE(newFamily.name))} (new)</option>` : ''}</select>`}
          ${newFamily && !locked() ? `<div class="grid2" style="margin-top:.5rem"><input class="input" data-nf="en" placeholder="Family name EN" value="${esc(newFamily.name.en)}" aria-label="New family name EN"><input class="input" data-nf="lv" placeholder="Family name LV" value="${esc(newFamily.name.lv)}" aria-label="New family name LV"></div>` : ''}
          ${!newFamily && fam && !locked() ? `<div class="grid2 famname" style="margin-top:.75rem"><div class="field"><label for="f-fn-en">Family card title EN</label><input class="input" id="f-fn-en" data-fn="en" maxlength="60" value="${esc(L(famEdit || fam.name, 'en'))}" placeholder="${esc(famDefault(P.family_id))}" aria-describedby="f-fn-hint"></div><div class="field"><label for="f-fn-lv">Family card title LV</label><input class="input" id="f-fn-lv" data-fn="lv" maxlength="60" value="${esc(L(famEdit || fam.name, 'lv'))}" placeholder="Same as EN"></div></div><span class="field__hint" id="f-fn-hint">The title of the family's card on category pages, shared by its ${plural(familyList.length, 'configuration')}. Leave EN empty to use the family name “${esc(famDefault(P.family_id))}”.</span>` : ''}</div>
        <div class="field"><label for="f-cfg">Configuration label (${lang.toUpperCase()})</label><input class="input ${trMarked.has('cfg') ? 'tr-placeholder' : ''}" id="f-cfg" value="${esc(L(P.config_label, lang))}" placeholder="${esc(lang === 'lv' ? LE(P.config_label) : 'Short, e.g. Solar, 220 cm, Seat')}"><span class="field__hint">Shown under the photo in the configurations carousel.</span></div>
      </div>
      ${locked() ? '' : `<label class="switch"><input type="checkbox" data-default ${P.is_default_config ? 'checked' : ''}><span class="switch__ui"></span><span>Default configuration of the family <span class="muted small">(opened first from the category page)</span></span></label>`}
      ${P.family_id || newFamily ? `<div class="field"><span class="field__label">Configurations in ${esc(famName || 'this family')} ${lockTag()} <span class="muted small" style="font-weight:450">order shown on the product page</span></span><div class="olist" data-cfgs>${familyList.map(cfgRow).join('')}</div></div>` : ''}
      ${P.family_id || newFamily ? `<div class="field" data-extra><span class="field__label">Other families of this product ${lockTag()} <span class="muted small" style="font-weight:450">it is shown in the configurations of each of them</span></span>
        ${extra.map((x, xi) => `<div class="attr" data-x="${xi}"><div class="attr__head"><b class="grow">${esc(LE((famById.get(x.id) || {}).name, lang))}</b>${locked() ? '' : `<label class="switch small"><input type="checkbox" data-xdef ${x.def ? 'checked' : ''}><span class="switch__ui"></span>Default configuration</label><button class="btn btn--sm" type="button" data-xmain>${icon('star', 'icon--sm')} Make primary</button><button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-xrm aria-label="Take the product out of ${esc(LE((famById.get(x.id) || {}).name))}">${icon('x', 'icon--sm')}</button>`}</div>
          <div class="attr__body"><div class="olist" data-xcfgs>${x.list.map((pid) => cfgRow(pid, 0, 0, x.list, x)).join('')}</div></div></div>`).join('')}
        ${locked() ? (extra.length ? '' : '<span class="muted small">None</span>') : `<select class="select" data-xadd style="max-width:20rem" aria-label="Add the product to another family"><option value="">+ Add to another family…</option>${[...fams].filter((f) => !f._deleted && f.id !== P.family_id && !extra.some((x) => x.id === f.id)).sort((a, b) => LE(a.name).localeCompare(LE(b.name), 'en', { numeric: true })).map((f) => `<option value="${esc(f.id)}">${esc(LE(f.name))} (${(f.configs || []).length})</option>`).join('')}</select>`}</div>` : ''}
      <div class="field"><span class="field__label">Permalink</span><span class="code small" data-permalink>${esc(permalink())}</span></div>
    </div>`;
    hydrate(el);
    const cfg = $('#f-cfg', el);
    cfg.addEventListener('input', () => { P.config_label[lang] = cfg.value; trMarked.delete('cfg'); cfg.classList.remove('tr-placeholder'); changed(); });
    if (locked()) return;
    el.querySelector('[data-cats]').addEventListener('click', (e) => {
      const pr = e.target.closest('[data-prim]'), rm = e.target.closest('[data-rmcat]');
      if (pr) { moveInArray(P.categories, Number(pr.dataset.prim), 0); }
      else if (rm) { P.categories.splice(Number(rm.dataset.rmcat), 1); }
      else return;
      drawPlacement(); drawSeo(); changed();
    });
    $('[data-addcat]', el).addEventListener('change', (e) => { if (!e.target.value) return; P.categories.push(e.target.value); drawPlacement(); drawSeo(); changed(); });
    $('#f-fam', el).addEventListener('change', (e) => {
      const v = e.target.value;
      if (v === '__new') { newFamily = { name: { en: LE(P.name) ? LE(P.name).replace(/\.[A-Z0-9.]+$/, '') : '', lv: L(P.name, 'lv').replace(/\.[A-Z0-9.]+$/, '') } }; P.family_id = ''; familyList = [P.id]; P.is_default_config = true; }
      else if (v === '__created') return;
      else { newFamily = null; P.family_id = v; familyList = famOrder(v); extra = extra.filter((x) => x.id !== v); }
      famEdit = null;
      drawPlacement(); drawBasics(); changed();
    });
    $$('[data-fn]', el).forEach((i) => i.addEventListener('input', () => {
      const f0 = famById.get(P.family_id); if (!f0) return;
      const next = { en: $('[data-fn="en"]', el).value.trim(), lv: $('[data-fn="lv"]', el).value.trim() };
      famEdit = next.en === L(f0.name, 'en') && next.lv === L(f0.name, 'lv') ? null : next;
      const note = $('[data-cardnote] b', view); if (note) note.textContent = famNameNow();
      changed();
    }));
    $$('[data-nf]', el).forEach((i) => i.addEventListener('input', () => { newFamily.name[i.dataset.nf] = i.value; changed(); }));
    const def = $('[data-default]', el); if (def) def.addEventListener('change', () => { P.is_default_config = def.checked; drawPlacement(); changed(); });
    /* the other families */
    const xb = $('[data-extra]', el);
    if (xb) {
      const redraw = () => { drawPlacement(); changed(); };
      $('[data-xadd]', xb).onchange = (e) => { const f = famById.get(e.target.value); if (!f) return; extra.push({ id: f.id, list: [...(f.configs || []).filter((x) => x !== P.id), P.id], def: !(f.configs || []).length }); redraw(); };
      $$('[data-x]', xb).forEach((box) => {
        const x = extra[Number(box.dataset.x)], l = $('[data-xcfgs]', box);
        $('[data-xdef]', box).onchange = (e) => { x.def = e.target.checked; redraw(); };
        $('[data-xrm]', box).onclick = () => { const was = extra; extra = extra.filter((y) => y !== x); redraw(); toast(`Taken out of ${LE((famById.get(x.id) || {}).name)}`, { action: { label: 'Undo', fn: () => { extra = was; redraw(); } } }); };
        $('[data-xmain]', box).onclick = () => { const old = { id: P.family_id, list: familyList, def: !!P.is_default_config }; P.family_id = x.id; familyList = x.list; P.is_default_config = x.def; extra = [...(old.id ? [old] : []), ...extra.filter((y) => y !== x)]; newFamily = null; famEdit = null; redraw(); drawBasics(); };
        sortable(l, { items: '.oitem', onSort: (items) => { x.list = items.map((y) => y.dataset.cfg); redraw(); } });
        l.addEventListener('click', (e) => {
          const row = e.target.closest('[data-cfg]'), up = e.target.closest('[data-cfg-up]'), dn = e.target.closest('[data-cfg-down]'); if (!row || (!up && !dn)) return;
          const i = x.list.indexOf(row.dataset.cfg), j = up ? i - 1 : i + 1; if (j < 0 || j >= x.list.length) return;
          moveInArray(x.list, i, j); redraw();
        });
      });
    }
    const list = $('[data-cfgs]', el);
    if (list) {
      sortable(list, { items: '.oitem', onSort: (items) => { familyList = items.map((x) => x.dataset.cfg); changed(); drawPlacement(); } });
      list.addEventListener('click', (e) => {
        const row = e.target.closest('[data-cfg]'); if (!row) return;
        const i = familyList.indexOf(row.dataset.cfg);
        if (e.target.closest('[data-cfg-up]') && i > 0) moveInArray(familyList, i, i - 1);
        else if (e.target.closest('[data-cfg-down]') && i < familyList.length - 1) moveInArray(familyList, i, i + 1);
        else return;
        drawPlacement(); changed();
      });
    }
  }
  const permalink = () => `metalfabrik.eu/${(catById.get(P.categories[0]) || {}).slug || 'category'}/${P.slug || slugify(LE(P.name)) || 'product-name'}/`;

  /* ---------------------------------------------------------- PHOTOS */
  /* alt text: name, configuration and the default value of each option ("Pine wood"); "Armrest: No" would describe what is not there */
  const altOpts = (l) => (P.attributes || []).filter((a) => a.select !== 'multi').map((a) => { const v = (a.values || []).find((x) => x.default) || (a.values || [])[0], t = v ? LE(v.label, l).trim() : ''; return !t || /^(no|nē|none|without)$/i.test(t) ? '' : valueName(LE(a.name, l), t); });
  const altOf = (name, l, photo) => [...new Set([name, LE(P.config_label, l), ...altOpts(l)].map((x) => String(x || '').replace(/^\[LV\] /, '').trim()).filter(Boolean))].join(', ') + `, ${photo}`;
  const altAuto = (i) => altOf(LE(P.name) || 'Product', 'en', `photo ${i + 1}`);
  const altAutoLv = (i) => altOf(L(P.name, 'lv') || LE(P.name), 'lv', `foto ${i + 1}`);
  const fresh = new Set();
  function photoGrid(list, metas, { kind }) {
    return list.map((s, i) => {
      const m = metas[i] || {};
      const tag = kind === 'photos' ? (i === 0 ? '<span class="ph-tile__tag ph-tile__tag--main">Main</span>' : i === 1 ? '<span class="ph-tile__tag ph-tile__tag--hover">Hover</span>' : `<span class="ph-tile__tag">Gallery ${i - 1}</span>`) : `<span class="ph-tile__tag">${i + 1}</span>`;
      return `<div class="ph-tile ${fresh.has(s) ? 'is-new' : ''}" data-pi="${i}" data-src="${esc(s)}">${tag}
        <div class="ph-tile__img ${m.kind === 'photo' ? 'is-photo' : ''}">${img(thumbOf(s, m), { cls: '', w: 240, h: 180, alt: LE(m.alt_text) || LE(m.alt) || '' })}</div>
        <div class="ph-tile__bar">${locked() ? `<span class="ph-tile__n">${i + 1}</span><button class="btn btn--sm btn--ghost btn--icon" type="button" data-alt aria-label="Alt text of photo ${i + 1}" title="Alt text (LV)">${icon('pencil', 'icon--sm')}</button>` : `
          <button class="handle" type="button" data-move aria-label="Photo ${i + 1}: drag, or use the arrow keys to move it" title="Drag, or focus and use ← →">${icon('grip', 'icon--sm')}</button><span class="ph-tile__n">${i + 1}</span>
          ${kind === 'photos' && i > 0 ? `<button class="btn btn--sm btn--ghost btn--icon" type="button" data-main aria-label="Make photo ${i + 1} the main photo" title="Make main photo">${icon('star', 'icon--sm')}</button>` : ''}
          <button class="btn btn--sm btn--ghost btn--icon" type="button" data-alt aria-label="Alt text of photo ${i + 1}" title="Alt text">${icon('pencil', 'icon--sm')}</button>
          <button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-rm aria-label="Remove photo ${i + 1}" title="Remove">${icon('trash', 'icon--sm')}</button>`}</div></div>`;
    }).join('');
  }
  function bindPhotoGrid(el, listKey, metaKey, redraw, kind) {
    const grid = $('[data-grid]', el);
    if (!grid) return;
    const L1 = () => P[listKey], M1 = () => P[metaKey];
    const move = (from, to) => { moveInArray(L1(), from, to); moveInArray(M1(), from, to); redraw(); changed(); };
    if (!locked()) sortable(grid, { items: '.ph-tile', onSort: (_, from, to) => move(from, to) });
    grid.addEventListener('keydown', (e) => {
      const h = e.target.closest('[data-move]'); if (!h) return;
      const i = Number(h.closest('.ph-tile').dataset.pi);
      const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'Home' ? -i : 0;
      if (!d || i + d < 0 || i + d >= L1().length) return;
      e.preventDefault();
      move(i, i + d);
      const nh = $(`[data-pi="${i + d}"] [data-move]`, el); if (nh) nh.focus();
    });
    grid.addEventListener('click', async (e) => {
      const t = e.target.closest('.ph-tile'); if (!t) return;
      const i = Number(t.dataset.pi);
      if (e.target.closest('[data-main]')) move(i, 0);
      else if (e.target.closest('[data-left]')) move(i, i - 1);
      else if (e.target.closest('[data-right]')) move(i, i + 1);
      else if (e.target.closest('[data-rm]')) {
        const src = L1()[i], meta = M1()[i];
        L1().splice(i, 1); M1().splice(i, 1); redraw(); changed();
        toast(`Photo ${i + 1} removed`, { action: { label: 'Undo', fn: () => { L1().splice(i, 0, src); M1().splice(i, 0, meta); redraw(); changed(); } } });
      } else if (e.target.closest('[data-alt]')) editAlt(i, L1, M1, redraw, kind);
    });
  }
  function editAlt(i, L1, M1, redraw, kind) {
    const m = M1()[i] = M1()[i] || {};
    const auto = { en: kind === 'photos' ? altAuto(i) : `${LE(P.name)} – project photo ${i + 1}`, lv: kind === 'photos' ? altAutoLv(i) : `${L(P.name, 'lv') || LE(P.name)} – projekta foto ${i + 1}` };
    const cur = m.alt_text || {};
    const body = `<div class="row" style="align-items:flex-start;gap:1rem">${img(thumbOf(L1()[i], m), { cls: 'thumbimg', w: 160, h: 160 })}<p class="small muted grow">Alt text describes the photo for search engines and screen readers. It is generated from the product name, configuration and options; change it if the photo shows something specific.</p></div>
      <div class="field"><label for="alt-en">Alt text EN</label><input class="input" id="alt-en" value="${esc(cur.en || auto.en)}"></div>
      <div class="field"><label for="alt-lv">Alt text LV</label><input class="input" id="alt-lv" value="${esc(cur.lv || auto.lv)}"></div>
      <button class="link" type="button" data-regen style="justify-self:start">Generate again from name and configuration</button>`;
    const md = modal({ title: `Photo ${i + 1}: alt text`, body, foot: '<button class="btn" type="button" data-c>Cancel</button><button class="btn btn--primary" type="button" data-ok>Done</button>' });
    hydrate(md.body);
    $('[data-regen]', md.body).onclick = () => { $('#alt-en', md.body).value = auto.en; $('#alt-lv', md.body).value = auto.lv; };
    md.foot.querySelector('[data-c]').onclick = () => md.close();
    md.foot.querySelector('[data-ok]').onclick = () => { m.alt_text = { en: $('#alt-en', md.body).value.trim(), lv: $('#alt-lv', md.body).value.trim() }; md.close(); redraw(); changed(); };
  }
  async function addPhotos(listKey, metaKey, items, redraw, project = false) {
    for (const it of items) {
      const n = P[listKey].length;
      const src = it.src || it.ref;
      if (P[listKey].includes(src)) continue;
      P[listKey].push(src);
      const meta = { src, w: it.w || null, h: it.h || null, kind: project ? 'photo' : (it.kind === 'cutout' ? 'cutout' : 'photo'), alt_text: { en: project ? `${LE(P.name)} – project photo ${n + 1}` : altAuto(n), lv: project ? `${L(P.name, 'lv') || LE(P.name)} – projekta foto ${n + 1}` : altAutoLv(n) } };
      if (!isRef(src)) { const mm = String(src).match(/^(.*)-(960|1600)\.webp$/); if (mm && /assets\/img\/products\//.test(src)) { meta.base = mm[1]; meta.widths = [480, 960, 1600]; meta.formats = ['avif', 'webp']; } }
      if (project) meta.is_project = true;
      P[metaKey].push(meta);
      fresh.add(src);
    }
    redraw(); changed();
  }
  function drawPhotos() {
    const el = sec('photos');
    el.innerHTML = secHead('photos', 'Photos', '1st photo = main product photo, 2nd = shown on hover in the category, 3rd to 10th = gallery. Drag to change the order; horizontal and vertical photos both work.', `<span class="counter">${plural(P.images.length, 'photo')}</span>`) + `<div class="sec__body">
      ${locked() ? syncNote('Photos and their order. Alt text can be translated with the pencil button.') : ''}
      <div class="photos" data-grid>${photoGrid(P.images, P.image_meta, { kind: 'photos' })}</div>
      ${P.images.length ? '' : `<div class="alert alert--warn" role="status">${icon('warn')}<span><b>No photos.</b> ${P.status === 'published' ? 'This product is published: until you add a main photo, the site shows a grey tile with the product code instead of a picture.' : 'A product needs at least a main photo before it is published.'}</span></div>`}
      ${P.images.length > 10 ? '<div class="alert alert--warn">More than 10 photos: the gallery shows the first 10.</div>' : ''}
      ${locked() ? '' : `<div class="drop" data-drop><span class="drop__ic">${icon('upload')}</span><span class="drop__txt"><b>Add photos</b>Drop files here or choose them. PNG, JPG, JPEG or WEBP · converted to WebP · files over 500 KB compressed.</span>
        <button class="btn" type="button" data-upload>${icon('upload')} Upload photos</button><button class="btn" type="button" data-lib>${icon('images')} From media library</button></div>`}
    </div>`;
    hydrate(el);
    bindPhotoGrid(el, 'images', 'image_meta', () => { drawPhotos(); headImg(); }, 'photos');
    if (locked()) return;
    const up = async (files) => { const r = await uploadFiles(files); resetLibrary(); if (r.length) addPhotos('images', 'image_meta', r.map((m) => ({ src: m.ref, w: m.w, h: m.h })), () => { drawPhotos(); headImg(); }); };
    $('[data-upload]', el).onclick = async () => { const f = await pickFiles(); if (f.length) up(f); };
    dropzone($('[data-drop]', el), up);
    $('[data-lib]', el).onclick = async () => { const r = await mediaPicker({ title: 'Add photos from the media library', multiple: true }); if (r && r.length) addPhotos('images', 'image_meta', r, () => { drawPhotos(); headImg(); }); };
  }
  const headImg = () => { const h = $('[data-head-img]', view); h.innerHTML = img(thumbOf(P.images[0], P.image_meta[0]), { cls: 'ed-head__img', w: 120, h: 120, lazy: false }); hydrate(h); };

  /* ---------------------------------------------------------- OPTIONS (attributes) */
  const usedKeys = () => { const s = new Set(); P.variations.forEach((v) => Object.keys(v.attrs || {}).forEach((k) => s.add(k))); return s; };
  /* Option key: the id of an option inside this product; variations refer to it. A new option gets the slug of its EN name
     (made unique in the product, never the key of an option that variations already use). Once saved, a key never changes. */
  const freshOpts = new WeakSet();
  let freshVals = new WeakSet();   /* values made on this screen: their id follows the EN name until the first save */
  const optionKey = (a) => {
    const taken = usedKeys();
    P.attributes.forEach((x) => { if (x === a) return; if (x.key) taken.add(x.key); (x.values || []).forEach((v) => { if (v.attr) taken.add(v.attr); }); });
    const base = slugify(LE(a.name)) || 'option';
    let k = base;
    for (let n = 2; taken.has(k); n++) k = `${base}-${n}`;
    return k;
  };
  const fixOptionKeys = () => P.attributes.forEach((a) => { if (!a.key || freshOpts.has(a)) a.key = optionKey(a); freshOpts.delete(a); });
  function drawOptions() {
    const el = sec('options');
    const used = usedKeys();
    el.innerHTML = secHead('options', 'Options', 'What the customer chooses on the product page. “Photo + text” shows a picture on each choice; “Text only” shows buttons. 2 to 13 values per option.') + `<div class="sec__body">
      ${locked() ? syncNote('Option structure, photos and price differences. Option names and value names can be translated below.') : ''}
      <div data-attrs>${P.attributes.map((a, ai) => {
        const isUsed = a.key && (used.has(a.key) || (a.values || []).some((v) => v.attr && used.has(v.attr)));
        const nv = (a.values || []).length;
        return `<div class="attr" data-ai="${ai}"><div class="attr__head">
          ${locked() ? '' : `<button class="handle" type="button" aria-label="Drag option">${icon('grip', 'icon--sm')}</button>`}
          <input class="input ${trMarked.has('a' + ai) ? 'tr-placeholder' : ''}" style="max-width:16rem;font-weight:600" value="${esc(L(a.name, lang))}" placeholder="${esc(lang === 'lv' ? LE(a.name) : 'Option name, e.g. Length')}" data-aname aria-label="Option name ${lang.toUpperCase()}">
          ${locked() ? `<span class="small muted">${a.display === 'swatch' ? 'Photo + text' : 'Text only'} · ${a.select === 'multi' ? 'multiple choice' : 'single choice'}</span>` : `
          <select class="select" style="width:auto" data-adisp aria-label="Display"><option value="swatch" ${a.display === 'swatch' ? 'selected' : ''}>Photo + text</option><option value="text" ${a.display !== 'swatch' ? 'selected' : ''}>Text only</option></select>
          <select class="select" style="width:auto" data-asel aria-label="Choice" ${isUsed ? 'disabled title="Variations use this option"' : ''}><option value="single" ${a.select !== 'multi' ? 'selected' : ''}>Choose one</option><option value="multi" ${a.select === 'multi' ? 'selected' : ''}>Choose several</option></select>`}
          <span class="grow"></span>
          ${locked() ? '' : `<label class="check small"><input type="checkbox" data-avar ${isUsed || a.variation ? 'checked' : ''} ${isUsed ? 'disabled' : ''}> Used for variations</label>
          <label class="check small" title="${isUsed ? 'Options used for variations are always visible' : ''}"><input type="checkbox" data-avis ${a.visible === false ? '' : 'checked'} ${isUsed ? 'disabled' : ''}> Visible on product page</label>
          <button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-arm aria-label="Remove option ${esc(LE(a.name))}">${icon('trash', 'icon--sm')}</button>`}</div>
          <div class="attr__body"><table class="vals"><thead><tr>${locked() ? '' : '<th style="width:2rem"></th>'}${a.display === 'swatch' ? '<th style="width:3.2rem">Photo</th>' : ''}<th>Value (${lang.toUpperCase()})</th><th style="width:8.5rem">SKU suffix</th><th style="width:8rem">Price +/−, €</th><th class="vals__def">Default</th>${locked() ? '' : '<th style="width:2.5rem"></th>'}</tr></thead>
          <tbody data-vals>${(a.values || []).map((v, vi) => `<tr data-vi="${vi}">${locked() ? '' : `<td><button class="handle" type="button" aria-label="Drag value">${icon('grip', 'icon--sm')}</button></td>`}
            ${a.display === 'swatch' ? `<td><button class="sw" type="button" data-vimg ${locked() ? 'disabled' : ''} aria-label="Photo of ${esc(LE(v.label))}">${v.image ? img(v.image_base ? v.image_base + '-480.webp' : v.image, { cls: '', w: 80, h: 80 }) : icon('image', 'icon--sm')}</button></td>` : ''}
            <td class="vals__l"><input class="input ${trMarked.has(`a${ai}v${vi}`) ? 'tr-placeholder' : ''}" value="${esc(L(v.label, lang))}" placeholder="${esc(lang === 'lv' ? LE(v.label) : 'Value')}" data-vlabel aria-label="Value name ${lang.toUpperCase()}"></td>
            <td class="vals__sfx"><input class="input code ${suffixIssue(v.sku_suffix) ? 'is-invalid' : ''}" value="${esc(v.sku_suffix || '')}" placeholder="none" maxlength="20" ${locked() ? 'readonly' : ''} data-vsfx autocomplete="off" aria-label="SKU suffix of ${esc(LE(v.label) || 'the new value')}"></td>
            <td class="vals__pr"><input class="input input--price" style="text-align:right" inputmode="decimal" value="${badText.has(v) ? esc(badText.get(v)) : v.price_delta != null ? esc(price2(v.price_delta)) : ''}" placeholder="0.00" ${locked() ? 'readonly' : ''} data-vdelta aria-label="Price difference"></td>
            <td class="vals__d"><label class="check small"><input type="${a.select === 'multi' ? 'checkbox' : 'radio'}" name="def-${ai}" ${v.default ? 'checked' : ''} ${locked() ? 'disabled' : ''} data-vdef> <span class="sr">Default</span></label></td>
            ${locked() ? '' : `<td class="vals__rm"><button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-vrm aria-label="Remove value ${esc(LE(v.label))}">${icon('x', 'icon--sm')}</button></td>`}</tr>`).join('')}</tbody></table>
          <div class="row">${locked() ? '' : `<button class="btn btn--sm" type="button" data-vadd>${icon('plus', 'icon--sm')} Add value</button>`}<span class="small ${nv < 2 || nv > 13 ? 'field__err' : 'muted'}">${nv} value${nv === 1 ? '' : 's'}${nv < 2 ? ' · add at least 2' : nv > 13 ? ' · 13 at most' : ''}</span></div></div></div>`;
      }).join('') || '<p class="field__hint">No options. Add one if the customer can choose a material, length or extras.</p>'}</div>
      ${locked() ? '' : `<div class="row"><button class="btn" type="button" data-aadd>${icon('plus')} Add option</button><button class="btn" type="button" data-combos>${icon('layers')} Create variations</button><span class="small grow combo" data-combo role="status"></span></div>`}
      <div class="field" data-mats role="group" aria-labelledby="f-mats"><span class="field__label" id="f-mats">Materials ${lockTag()}</span>
        <div class="row matrow">${[...new Set([...MATERIALS, ...(P.materials || [])])].map((m) => `<label class="check"><input type="checkbox" data-mat="${esc(m)}" ${(P.materials || []).includes(m) ? 'checked' : ''} ${locked() ? 'disabled' : ''}> ${esc(materialName(m))}</label>`).join('')}</div>
        <span class="field__hint">The product page shows the <a href="#/palettes">colour palette</a> of each material by itself: ${esc(palettesFor(P.materials).map(materialName).join(', ') || 'none yet')}.</span></div>
    </div>`;
    hydrate(el);
    $$('.attr', el).forEach((box) => {
      const a = P.attributes[Number(box.dataset.ai)], ai = Number(box.dataset.ai);
      $('[data-aname]', box).addEventListener('input', (e) => { a.name = a.name || {}; a.name[lang] = e.target.value; if (freshOpts.has(a)) a.key = optionKey(a); trMarked.delete('a' + ai); e.target.classList.remove('tr-placeholder'); changed(); });
      $$('tr[data-vi]', box).forEach((tr) => {
        const vi = Number(tr.dataset.vi), v = a.values[vi];
        $('[data-vlabel]', tr).addEventListener('input', (e) => { v.label = v.label || {}; v.label[lang] = e.target.value; if (lang === 'en' && (!v.value || freshVals.has(v))) { v.value = valueKey(a, v); freshVals.add(v); } trMarked.delete(`a${ai}v${vi}`); e.target.classList.remove('tr-placeholder'); changed(); });
        if (locked()) return;
        $('[data-vdelta]', tr).addEventListener('input', (e) => { const x = e.target.value.replace(',', '.').trim(); const ok = x === '' || (/^-?\d+(\.\d{1,2})?$/.test(x) && Math.abs(Number(x)) <= PRICE_MAX); if (!ok) badText.set(v, e.target.value); else { badText.delete(v); if (x === '') delete v.price_delta; else v.price_delta = Number(x); } e.target.classList.toggle('is-invalid', !ok); changed(); });
        $('[data-vdef]', tr).addEventListener('change', (e) => { if (a.select !== 'multi') a.values.forEach((x) => { delete x.default; }); if (e.target.checked) v.default = true; else delete v.default; changed(); });
        $('[data-vsfx]', tr).addEventListener('input', (e) => { const x = cleanSuffix(e.target.value); if (x) v.sku_suffix = x; else delete v.sku_suffix; e.target.classList.toggle('is-invalid', !!suffixIssue(x)); changed(); });
        $('[data-vsfx]', tr).addEventListener('change', (e) => { e.target.value = v.sku_suffix || ''; });
        const sw = $('[data-vimg]', tr);
        if (sw) sw.onclick = async () => { const r = await mediaPicker({ title: `Photo for “${LE(v.label)}”` }); if (r && r[0]) { v.image = r[0].src; delete v.image_base; drawOptions(); changed(); } };
        $('[data-vrm]', tr).onclick = async () => {
          const gone = usersOf(P, a, vi), was = P.variations;
          if (gone.length && !(await confirmDialog({ title: `Remove the value “${LE(v.label)}”?`, body: `${plural(gone.length, 'variation')} ${gone.length > 1 ? 'use' : 'uses'} it and ${gone.length > 1 ? 'are' : 'is'} removed too.`, ok: 'Remove value', danger: true }))) return;
          a.values.splice(vi, 1); if (gone.length) P.variations = P.variations.filter((x) => !gone.includes(x));
          drawOptions(); drawPrice(); changed();
          toast(`Value “${LE(v.label)}” removed`, { action: { label: 'Undo', fn: () => { a.values.splice(vi, 0, v); P.variations = was; drawOptions(); drawPrice(); changed(); } } });
        };
      });
      if (locked()) return;
      sortable($('[data-vals]', box), { items: 'tr', onSort: (_, from, to) => { moveInArray(a.values, from, to); drawOptions(); changed(); } });
      $('[data-adisp]', box).onchange = (e) => { a.display = e.target.value; drawOptions(); changed(); };
      /* extras (choose several) start switched off; a single choice always has one default */
      $('[data-asel]', box).onchange = (e) => { a.select = e.target.value; a.values.forEach((x, i) => { if (a.select === 'multi' || i) delete x.default; else x.default = true; }); drawOptions(); changed(); };
      $('[data-avar]', box).onchange = (e) => { if (e.target.checked) a.variation = true; else delete a.variation; changed(); };
      $('[data-avis]', box).onchange = (e) => { if (e.target.checked) delete a.visible; else a.visible = false; changed(); };
      $('[data-vadd]', box).onclick = () => { a.values.push({ value: '', label: { en: '', lv: '' } }); drawOptions(); changed(); const ins = $$(`.attr[data-ai="${ai}"] [data-vlabel]`, el); ins[ins.length - 1].focus(); };
      $('[data-arm]', box).onclick = async () => {
        const gone = usersOf(P, a), was = P.variations;
        if (!(await confirmDialog({ title: `Remove the option “${LE(a.name)}”?`, body: `Its ${a.values.length} values ${gone.length ? `and the ${plural(gone.length, 'variation')} that ${gone.length > 1 ? 'use' : 'uses'} it ` : ''}disappear from the product page after you save.`, ok: 'Remove option', danger: true }))) return;
        const x = P.attributes.splice(ai, 1)[0]; if (gone.length) P.variations = P.variations.filter((y) => !gone.includes(y));
        drawOptions(); drawPrice(); changed();
        toast(`Option “${LE(x.name)}” removed`, { action: { label: 'Undo', fn: () => { P.attributes.splice(ai, 0, x); P.variations = was; drawOptions(); drawPrice(); changed(); } } });
      };
    });
    $$('[data-mat]', el).forEach((c) => { c.onchange = () => { const on = $$('[data-mat]', el).filter((x) => x.checked).map((x) => x.dataset.mat); P.materials = on; P.palettes = palettesFor(on); drawOptions(); changed(); $(`[data-mat="${c.dataset.mat}"]`, el).focus(); }; });
    if (!locked()) {
      sortable($('[data-attrs]', el), { items: '.attr', onSort: (_, from, to) => { moveInArray(P.attributes, from, to); drawOptions(); changed(); } });
      $('[data-aadd]', el).onclick = () => { const na = { key: '', name: { en: '', lv: '' }, display: 'text', select: 'single', values: [{ value: '', label: { en: '', lv: '' }, default: true }, { value: '', label: { en: '', lv: '' } }] }; freshOpts.add(na); P.attributes.push(na); na.key = optionKey(na); drawOptions(); changed(); const n = $$('[data-aname]', el); n[n.length - 1].focus(); };
    }
    comboNote();
  }

  /* ---------------------------------------------------------- VARIATIONS FROM OPTIONS */
  let takenSkus = null;   /* SKUs of the other products */
  const taken = () => takenSkus || (takenSkus = new Set(full.filter((p) => p.id !== P.id && !p._deleted).flatMap((p) => [p.sku, ...(p.variations || []).map((v) => v.sku)]).filter(Boolean)));
  /* 18 products of the current catalogue have a default variation with the SKU of the product: those stay as they are, new ones need their own */
  const parentSku = () => ((orig.variations || []).some((v) => v.sku && v.sku === orig.sku) ? '' : P.sku);
  const comboText = (c) => `${c.parts.map((x) => `${esc(x.name)} (${x.n})`).join(' × ')} = ${plural(c.total, 'combination')}`;
  /* the line next to the button: how many there would be, and clashes of SKUs, while the options are being typed */
  function comboNote() {
    const b = $('[data-combos]', view), s = $('[data-combo]', view); if (!b) return;
    const c = comboPlan(P);
    b.disabled = !c.rows.length;
    if (!c.total) { s.className = 'small grow combo muted'; s.textContent = 'Tick “Used for variations” on an option to get a variation for every combination.'; return; }
    if (c.tooMany) { s.className = 'small grow combo field__err'; s.innerHTML = `${comboText(c)}. ${MAX_COMBOS} at most: use fewer options or values.`; return; }
    const clash = skuClashes([...P.variations.map((v) => v.sku), ...c.rows.map((r) => r.sku)], taken(), parentSku());
    const bad = c.rows.filter((r) => clash.has(r.sku));
    s.className = `small grow combo ${bad.length ? 'field__err' : 'muted'}`;
    s.innerHTML = `${comboText(c)}: ${c.existing ? `${c.exist} exist${c.exist === 1 ? 's' : ''}, ` : ''}${c.rows.length ? `${c.rows.length} new` : 'nothing to create'}.${bad.length ? ` ${bad.length} of the new SKUs clash, for example ${esc(bad[0].sku)}: give each value its own suffix.` : ''}`;
  }
  function openCombos() {
    commitPrice();
    const fill = {};
    let c = comboPlan(P, fill), rows = c.rows;
    const body = document.createElement('div'); body.className = 'stack';
    body.innerHTML = `<p>${comboText(c)}.${c.existing ? ` The ${plural(c.existing, 'existing variation')} ${c.existing === 1 ? 'keeps its' : 'keep their'} SKU, price and photo.` : ''} SKU = product SKU and the suffixes of the values; price = price from and the price differences. You can change both here or later.</p>
      ${c.missing.map((d, i) => `<div class="field"><label for="cb-f${i}">The existing variations have no “${esc(d.name)}” yet. They are:</label><select class="select" id="cb-f${i}" data-fill="${i}">${d.opts.map((o) => `<option value="${esc(o.val)}" ${o.val === d.def ? 'selected' : ''}>${esc(d.v ? (o.label ? `with ${o.label}` : `without ${d.name}`) : o.label)}</option>`).join('')}</select></div>`).join('')}
      <div class="tbl-wrap tbl-wrap--line cb-wrap" tabindex="0" role="region" aria-label="New variations"><table class="tbl cb"><thead><tr><th>Options</th><th>SKU</th><th class="th-num">Price, EUR</th></tr></thead><tbody data-cb></tbody></table></div>`;
    const md = modal({ title: 'Create variations', body, size: 'wide', foot: '<span class="small grow" data-cs role="status"></span><button class="btn" type="button" data-c>Cancel</button><button class="btn btn--primary" type="button" data-ok></button>' });
    const ok = md.foot.querySelector('[data-ok]');
    const check = () => {
      const clash = skuClashes([...P.variations.map((v) => v.sku), ...rows.map((r) => r.sku)], taken(), parentSku());
      let bad = 0;
      $$('[data-cb] tr', body).forEach((tr, i) => {
        const r = rows[i], m = !r.sku ? 'Enter a SKU.' : clash.get(r.sku) || '', inp = $('[data-s]', tr);
        inp.classList.toggle('is-invalid', !!m); inp.setAttribute('aria-invalid', String(!!m)); $('[data-m]', tr).textContent = m;
        if (m || r.badPrice) bad++;
      });
      const s = md.foot.querySelector('[data-cs]'); s.textContent = bad ? `${plural(bad, 'row')} to correct` : ''; s.className = `small grow ${bad ? 'field__err' : ''}`;
      ok.disabled = !!bad || !rows.length; ok.innerHTML = `Create ${plural(rows.length, 'variation')} ${icon('check')}`;
    };
    const list = () => {
      $('[data-cb]', body).innerHTML = rows.map((r, i) => `<tr data-i="${i}"><td>${esc(r.label)}</td><td><input class="input code" data-s value="${esc(r.sku)}" aria-label="SKU of ${esc(r.label)}" aria-describedby="cb-m${i}" autocomplete="off"><span class="field__err" id="cb-m${i}" data-m></span></td><td class="num"><input class="input input--price" style="text-align:right" inputmode="decimal" data-p value="${esc(price2(r.price))}" placeholder="0.00" aria-label="Price of ${esc(r.label)}"></td></tr>`).join('') || '<tr><td colspan="3" class="muted">Every combination exists already.</td></tr>';
      check();
    };
    body.addEventListener('input', (e) => {
      const tr = e.target.closest('[data-i]'); if (!tr) return; const r = rows[Number(tr.dataset.i)];
      if (e.target.matches('[data-s]')) r.sku = e.target.value.trim();
      if (e.target.matches('[data-p]')) { const x = e.target.value.replace(',', '.').trim(); r.badPrice = !!priceIssue(x); if (!r.badPrice) r.price = x === '' ? null : Number(x); e.target.classList.toggle('is-invalid', r.badPrice); }
      check();
    });
    $$('[data-fill]', body).forEach((s) => { s.onchange = () => { fill[c.missing[Number(s.dataset.fill)].key] = s.value; rows = comboPlan(P, fill).rows; list(); }; });
    md.foot.querySelector('[data-c]').onclick = () => md.close();
    ok.onclick = () => {
      const before = clone({ attributes: P.attributes, variations: P.variations, product_type: P.product_type });
      createVariations(P, rows, fill, { keyFor: (a) => { if (!a.key || freshOpts.has(a)) a.key = optionKey(a); freshOpts.delete(a); return a.key; } });
      P.attributes.forEach((a) => (a.values || []).forEach((v) => freshVals.delete(v)));
      md.close(); showAllVars = rows.length <= 40; drawOptions(); drawPrice(); changed();
      sec('price').scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast(`${plural(rows.length, 'variation')} created. Check them, then Save.`, { action: { label: 'Undo', fn: () => { Object.assign(P, before); drawOptions(); drawPrice(); changed(); } } });
    };
    list();
  }
  view.addEventListener('click', (e) => { if (e.target.closest('[data-combos]')) openCombos(); });

  /* ---------------------------------------------------------- DESCRIPTION */
  let descEd = null;
  function drawDescription() {
    const el = sec('description');
    el.innerHTML = secHead('description', `Description (${lang.toUpperCase()})`, 'Plain text with subheadings and lists, shown next to the photos. Technical data, downloads and installation have their own sections, so there are no extra tabs.') + `<div class="sec__body"><div data-rte></div>
      ${lang === 'lv' && !(P.description_blocks.lv || []).length ? '<p class="field__hint">No LV description yet: the LV page shows the EN text until you add one.</p>' : ''}</div>`;
    descEd = rte($('[data-rte]', el), { html: blocksToHtml(P.description_blocks[lang] || []), mode: 'blocks', label: `Description ${lang.toUpperCase()}`, placeholder: lang === 'lv' ? 'Apraksts latviski…' : 'Describe the product…',
      onInput: () => { const b = htmlToBlocks(descEd.get()); P.description_blocks[lang] = b; P.description[lang] = blocksToText(b); trMarked.delete('desc'); $('.rte__ed', el).classList.remove('tr-placeholder'); changed(); } });
    if (trMarked.has('desc')) $('.rte__ed', el).classList.add('tr-placeholder');
  }

  /* ---------------------------------------------------------- DOWNLOADS */
  function fileRow(key, label, hint, f) {
    const has = f && (f.local || f.url);
    const ext = has ? String(f.type || (f.file || '').split('.').pop() || '').slice(0, 4) : '';
    return `<div class="dl" data-slot="${key}"><div class="dl__name">${esc(label)}<span class="field__hint" style="width:100%">${esc(hint)}</span></div>
      <div class="dl__file">${has ? `<span class="dl__ext">${esc(ext || 'file')}</span><span title="${esc(f.file || '')}">${esc(f.file || 'file')}</span>${f.size_kb ? `<span class="muted small nowrap">${Math.round(f.size_kb)} KB</span>` : ''}` : '<span class="muted">No file</span>'}</div>
      <div class="row">${has ? `<button class="btn btn--sm" type="button" data-dview>${icon('eye', 'icon--sm')} View</button>` : ''}${locked() ? '' : `<button class="btn btn--sm" type="button" data-dset>${has ? 'Replace' : `${icon('plus', 'icon--sm')} Add file`}</button>${has ? `<button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-drm aria-label="Remove ${esc(label)}">${icon('trash', 'icon--sm')}</button>` : ''}`}</div></div>`;
  }
  function drawDownloads() {
    const el = sec('downloads');
    const d = P.downloads;
    const f3 = d.files_3d || [];
    el.innerHTML = secHead('downloads', 'Downloads', 'Files open in a new tab and can be downloaded. Files come from the media library, so one file (for example the maintenance manual) can serve many products.') + `<div class="sec__body">
      ${locked() ? syncNote('Download files.') : ''}
      <div>${SLOTS.map(([k, l, h]) => fileRow(k, l, h, d[k])).join('')}</div>
      <div class="field"><span class="field__label">${icon('lock', 'icon--sm')} 3D files <span class="muted small" style="font-weight:450">restricted: only registered users with 3D access can download</span></span>
        <div class="olist" data-f3>${f3.map((f, i) => `<div class="oitem" data-f3i="${i}"><span class="dl__ext">${esc(String(f.file || '').split('.').pop().slice(0, 4))}</span>
          <span class="grow"><input class="input" value="${esc(LE(f.name, lang) || f.file || '')}" ${locked() ? '' : ''} data-f3name aria-label="3D file title"><span class="psku">${esc(f.file || '')}</span></span>
          <label class="switch small" title="Restricted"><input type="checkbox" ${f.restricted !== false ? 'checked' : ''} ${locked() ? 'disabled' : ''} data-f3r><span class="switch__ui"></span><span class="hide-sm">Restricted</span></label>
          ${locked() ? '' : `<button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-f3rm aria-label="Remove 3D file">${icon('trash', 'icon--sm')}</button>`}</div>`).join('') || '<span class="muted small">No 3D files.</span>'}</div>
        ${locked() ? '' : `<div class="row"><button class="btn btn--sm" type="button" data-f3add>${icon('plus', 'icon--sm')} Add 3D file</button><span class="field__hint">Name restricted files with “_r”, for example 11205_2D_r.dwg: the flag is set automatically.</span></div>`}</div>
    </div>`;
    $$('[data-slot]', el).forEach((row) => {
      const k = row.dataset.slot;
      const v = $('[data-dview]', row);
      if (v) v.onclick = async () => { const f = d[k]; const u = await srcFor(f.local || f.url); window.open(u, '_blank', 'noopener'); };
      const s = $('[data-dset]', row);
      if (s) s.onclick = async () => {
        const r = await mediaPicker({ title: `${SLOTS.find((x) => x[0] === k)[1]}: choose a file`, kind: 'file', note: 'Choose a file of the catalogue or upload a PDF or PNG. One file can serve many products.' });
        if (!r || !r[0]) return;
        const m = r[0];
        if (m.entry) { d[k] = { ...clone(m.entry), label: { en: SLOTS.find((x) => x[0] === k)[1], lv: ((d[k] || m.entry).label || {}).lv || '' } }; drawDownloads(); changed(); return; }
        d[k] = { label: { en: SLOTS.find((x) => x[0] === k)[1], lv: '' }, url: m.src, local: m.src, file: m.name, type: String(m.name).split('.').pop().toLowerCase(), size_kb: m.size ? Math.round(m.size / 1024) : undefined };
        drawDownloads(); changed();
      };
      const rm = $('[data-drm]', row);
      if (rm) rm.onclick = () => { const x = d[k]; delete d[k]; drawDownloads(); changed(); toast('File removed from the product', { action: { label: 'Undo', fn: () => { d[k] = x; drawDownloads(); changed(); } } }); };
    });
    $$('[data-f3i]', el).forEach((row) => {
      const f = f3[Number(row.dataset.f3i)];
      $('[data-f3name]', row).addEventListener('input', (e) => { f.name = e.target.value; changed(); });
      const r = $('[data-f3r]', row); if (r) r.onchange = () => { f.restricted = r.checked; changed(); };
      const rm = $('[data-f3rm]', row); if (rm) rm.onclick = () => { const i = Number(row.dataset.f3i), x = f3.splice(i, 1)[0]; drawDownloads(); changed(); toast(`3D file ${x.file || ''} removed from the product`, { action: { label: 'Undo', fn: () => { f3.splice(i, 0, x); drawDownloads(); changed(); } } }); };
    });
    const add = $('[data-f3add]', el);
    if (add) add.onclick = async () => {
      const r = await mediaPicker({ title: '3D file: choose or upload', kind: '3d', multiple: true });
      if (!r || !r.length) return;
      d.files_3d = d.files_3d || [];
      r.forEach((m) => d.files_3d.some((f) => f.file === m.name) || d.files_3d.push(m.entry ? clone(m.entry) : { name: m.name, file: m.name, restricted: /_r[._-]|_r$/i.test(m.name.replace(/\.[^.]+$/, '')) || true, local: m.src }));
      drawDownloads(); changed();
    };
  }

  /* ---------------------------------------------------------- PROJECT PHOTOS */
  function drawProjects() {
    const el = sec('projects');
    el.innerHTML = secHead('projects', 'Project photos', 'Real installations, shown in the “Projects” carousel under the product.', `<span class="counter">${plural(P.project_images.length, 'photo')}</span>`) + `<div class="sec__body">
      ${locked() ? syncNote('Project photos.') : ''}
      <div class="photos" data-grid>${photoGrid(P.project_images, P.project_image_meta, { kind: 'projects' })}</div>
      ${P.project_images.length ? '' : '<p class="field__hint">No project photos yet.</p>'}
      ${locked() ? '' : `<div class="drop" data-drop><span class="drop__ic">${icon('images')}</span><span class="drop__txt"><b>Add project photos</b>Drop photos of real installations here.</span><button class="btn" type="button" data-upload>${icon('upload')} Upload photos</button><button class="btn" type="button" data-lib>${icon('images')} From media library</button></div>`}
    </div>`;
    hydrate(el);
    bindPhotoGrid(el, 'project_images', 'project_image_meta', drawProjects, 'projects');
    if (locked()) return;
    const up = async (files) => { const r = await uploadFiles(files); resetLibrary(); if (r.length) addPhotos('project_images', 'project_image_meta', r.map((m) => ({ src: m.ref, w: m.w, h: m.h })), drawProjects, true); };
    $('[data-upload]', el).onclick = async () => { const f = await pickFiles(); if (f.length) up(f); };
    dropzone($('[data-drop]', el), up);
    $('[data-lib]', el).onclick = async () => { const r = await mediaPicker({ title: 'Add project photos', multiple: true }); if (r && r.length) addPhotos('project_images', 'project_image_meta', r, drawProjects, true); };
  }

  /* ---------------------------------------------------------- RELATED & TAGS */
  function drawRelated() {
    const el = sec('related');
    const allTags = [...new Set(cat.flatMap((p) => p.tags || []))].sort();
    el.innerHTML = secHead('related', 'Related products & tags', 'Related products appear in a carousel at the bottom of the product page. Find them by SKU or name.') + `<div class="sec__body">
      ${locked() ? syncNote('Related products and tags.') : ''}
      <div class="field"><span class="field__label">Related products <span class="muted small" style="font-weight:450">${P.related.length}</span></span>
        <div class="olist" data-rel>${P.related.map((rid) => { const r = byId.get(rid); return r ? `<div class="oitem" data-rid="${esc(rid)}">${locked() ? '' : `<button class="handle" type="button" aria-label="Drag to reorder">${icon('grip', 'icon--sm')}</button>`}${img(thumbOf((r.images || [])[0], (r.image_meta || [])[0]), { w: 80, h: 80 })}<span class="grow"><b>${esc(LE(r.name, lang))}</b><span class="psku">${esc(r.sku)}</span></span>${locked() ? '' : `<button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-relrm aria-label="Remove ${esc(LE(r.name))}">${icon('x', 'icon--sm')}</button>`}</div>` : ''; }).join('') || '<span class="muted small">None yet.</span>'}</div>
        ${locked() ? '' : '<div><input class="input" placeholder="Add a related product: type a SKU or name" data-relq autocomplete="off" aria-label="Add related product"></div>'}</div>
      <div class="field"><span class="field__label">Tags ${lockTag()}</span><div class="stack" data-tags></div><span class="field__hint">Tags help search and can switch on a special menu bar, e.g. <span class="code">specific-type-steel-color</span>.</span></div>
    </div>`;
    hydrate(el);
    if (locked()) { $('[data-tags]', el).innerHTML = P.tags.map((t) => `<span class="chip" style="padding-right:.65rem">${esc(t)}</span>`).join(' ') || '<span class="muted small">No tags</span>'; return; }
    const rel = $('[data-rel]', el);
    sortable(rel, { items: '.oitem', onSort: (items) => { P.related = items.map((x) => x.dataset.rid); changed(); } });
    rel.addEventListener('click', (e) => { const b = e.target.closest('[data-relrm]'); if (!b) return; const id = b.closest('[data-rid]').dataset.rid, was = P.related; P.related = was.filter((x) => x !== id); drawRelated(); changed(); toast(`${LE((byId.get(id) || {}).name)} removed from the related products`, { action: { label: 'Undo', fn: () => { P.related = was; drawRelated(); changed(); } } }); });
    productSearch($('[data-relq]', el), { exclude: (p) => p.id === P.id || P.related.includes(p.id), onPick: (p) => { P.related.push(p.id); drawRelated(); changed(); setTimeout(() => $('[data-relq]', sec('related')).focus(), 0); } });
    tagInput($('[data-tags]', el), { value: P.tags, suggestions: allTags, onChange: (t) => { P.tags = [...t]; changed(); } });
  }

  /* ---------------------------------------------------------- SEO */
  let slugTouched = !!P.slug;
  function autoSeo() {
    if (!slugTouched && lang === 'en') { P.slug = slugify(LE(P.name)); const s = $('#f-slug', view); if (s) s.value = P.slug; }
    const pl = $('[data-permalink]', view); if (pl) pl.textContent = permalink();
    drawSerp();
  }
  const firstPara = (l = lang) => { const blocks = (P.description_blocks[l] || []); const b = blocks.find((x) => x.t === 'p'); return (b ? b.x : L(P.description, l)).replace(/\s+/g, ' ').trim(); };
  const autoTitle = (l = lang) => `${L(P.name, l) || LE(P.name) || 'Product name'} · Metalfabrik`;
  const autoDesc = (l = lang) => { const t = firstPara(l); return t.length > 155 ? t.slice(0, 155).replace(/\s+\S*$/, '') + '…' : t; };
  const seoTitle = (l = lang) => P.seo.title[l] || autoTitle(l);
  const seoDesc = (l = lang) => P.seo.description[l] || autoDesc(l);
  function drawSerp() {
    const s = $('[data-serp]', view); if (!s) return;
    s.innerHTML = serpHTML({ trail: [...(lang === 'lv' ? ['lv'] : []), (catById.get(P.categories[0]) || {}).slug || 'category', P.slug || 'product'], title: seoTitle(), desc: seoDesc() || (lang === 'lv' ? 'No LV description yet: add one so search engines can show a Latvian summary.' : 'Add a description so search engines can show a summary.'), hidden: P.seo.noindex });
    const box = $('[data-soc]', view), im = P.seo.image || P.images[0] || SITE_IMG, key = `${im}|${seoTitle()}|${seoDesc()}`;
    if (box && box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = socialHTML({ image: im, title: seoTitle(), desc: seoDesc() }); hydrate(box); }
  }
  function drawSeo() {
    const el = sec('seo');
    const t = P.seo.title[lang] || '', d = P.seo.description[lang] || '';
    const LG = lang.toUpperCase();
    el.innerHTML = secHead('seo', `SEO (${LG})`, 'What Google shows for this product. Filled in automatically from the name and description of each language; type here only if you want something different.') + `<div class="sec__body">
      <div class="grid2" style="align-items:start">
        <div class="stack">
          <div class="field"><label for="f-st">SEO title ${LG} <span class="counter" data-cnt-st>${seoTitle().length} / 60</span></label><input class="input ${trMarked.has('seo-t') ? 'tr-placeholder' : ''}" id="f-st" value="${esc(t)}" placeholder="${esc(autoTitle())}"><span class="field__hint">${t ? 'Your own title.' : 'Empty: the automatic title shown in grey is used.'}</span></div>
          <div class="field"><label for="f-sd">Meta description ${LG} <span class="counter" data-cnt-sd>${seoDesc().length} / 155</span></label><textarea class="textarea ${trMarked.has('seo-d') ? 'tr-placeholder' : ''}" id="f-sd" rows="3" placeholder="${esc(autoDesc() || 'Taken from the first paragraph of the description')}">${esc(d)}</textarea></div>
          <div class="field ${locked() ? 'is-locked' : ''}" data-err="slug"><label for="f-slug">URL slug ${lockTag()}</label><div class="row" style="flex-wrap:nowrap"><input class="input code" id="f-slug" value="${esc(P.slug)}" ${locked() ? 'readonly' : ''} autocomplete="off">${locked() ? '' : '<button class="btn" type="button" data-regen title="Generate from the name">Generate</button>'}</div>
            <span class="field__hint">Generated from the name; the full address is <span class="code" data-permalink>${esc(permalink())}</span>${isNew ? '' : '. After a change the old address leads to the new one (301).'}</span></div>
          ${sharedHTML('f', P.seo, { what: { name: 'product page', auto: 'the main photo of the product' }, locked: locked(), lockTag: lockTag() })}
        </div>
        <div class="stack"><div class="field"><span class="field__label">Google preview (${LG})</span><div class="serp" data-serp></div></div>
          <div class="field"><span class="field__label">Shared link (${LG})</span><div class="soc" data-soc></div></div></div>
      </div></div>`;
    drawSerp();
    const cnt = () => { const a = $('[data-cnt-st]', el), b = $('[data-cnt-sd]', el); a.textContent = `${seoTitle().length} / 60`; a.classList.toggle('is-over', seoTitle().length > 60); b.textContent = `${seoDesc().length} / 155`; b.classList.toggle('is-over', seoDesc().length > 155); };
    cnt();
    $('#f-st', el).addEventListener('input', (e) => { P.seo.title[lang] = e.target.value; trMarked.delete('seo-t'); e.target.classList.remove('tr-placeholder'); cnt(); drawSerp(); changed(); });
    $('#f-sd', el).addEventListener('input', (e) => { P.seo.description[lang] = e.target.value; trMarked.delete('seo-d'); e.target.classList.remove('tr-placeholder'); cnt(); drawSerp(); changed(); });
    if (locked()) return;
    bindShared(el, P.seo, { title: 'Picture for social networks', redraw: () => { if (!P.seo.image) delete P.seo.image; if (!P.seo.noindex) delete P.seo.noindex; drawSeo(); changed(); } });
    $('#f-slug', el).addEventListener('input', (e) => { slugTouched = true; P.slug = slugify(e.target.value) || ''; $$('[data-permalink]', view).forEach((x) => { x.textContent = permalink(); }); drawSerp(); changed(); });
    $('#f-slug', el).addEventListener('change', (e) => { e.target.value = P.slug; });
    $('[data-regen]', el).onclick = () => { slugTouched = true; P.slug = slugify(LE(P.name)); $('#f-slug', el).value = P.slug; $$('[data-permalink]', view).forEach((x) => { x.textContent = permalink(); }); drawSerp(); changed(); };
  }

  /* ---------------------------------------------------------- language, translate */
  function drawAll() { drawBasics(); drawTranslations(); drawPrice(); drawPlacement(); drawPhotos(); drawOptions(); drawDescription(); drawDownloads(); drawProjects(); drawRelated(); drawSeo(); markErrors(); }
  bindSeg($('.ed-head__actions .seg', view), (v) => {
    lang = v;
    $('[data-lang-banner]', view).hidden = lang !== 'lv';
    drawAll();
  });
  const machineTranslate = () => {
    const ids = fillMissing(P, blocksToText); ids.forEach((id) => trMarked.add(id)); let n = ids.length;
    P.images.forEach((_, i) => { const m = P.image_meta[i] = P.image_meta[i] || {}; const a = m.alt_text || (m.alt_text = { en: (m.alt && m.alt.en) || altAuto(i), lv: '' }); if (!String(a.lv || '').trim() && !(m.alt && String(m.alt.lv || '').trim())) { a.lv = altAutoLv(i); trMarked.add('alt'); n++; } });
    drawAll(); changed();
    toast(n ? `${n > 1 ? n + ' missing LV texts were' : 'The missing LV text was'} filled as ${n > 1 ? 'machine drafts' : 'a machine draft'}. Review, then Save.` : 'All LV texts are already filled.');
  };
  const setLang = (v) => { const b = $(`.ed-head__actions .seg [data-v="${v}"]`, view); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); };
  view.addEventListener('click', (e) => {
    if (e.target.closest('[data-translate]')) { if (lang !== 'lv') setLang('lv'); machineTranslate(); return; }
    const g = e.target.closest('[data-tr-go]'); if (!g) return;
    setLang(g.dataset.trLang);
    setTimeout(() => sec(g.dataset.trGo).scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  });

  /* ---------------------------------------------------------- validation & save */
  function validate(forStatus = P.status) {
    const e = {};
    /* every problem names its field: the field gets the invalid style and the message under it, and the message after Save names it.
       field = selector of the control, label = its name for the user, inline = shorter text for narrow table cells, own = the field shows the message itself */
    const add = (k, msg, field = '', label = '', inline = '', own = false) => { (e[k] = e[k] || []).push({ msg, field, label, inline, own }); };
    const others = full.filter((p) => p.id !== P.id && !p._deleted);
    const taken = new Set(); others.forEach((p) => { if (p.sku) taken.add(p.sku); (p.variations || []).forEach((v) => v.sku && taken.add(v.sku)); });
    if (!LE(P.name).trim()) add('basics', 'The product needs an EN name.', '#f-name', 'Product name EN');
    if (!P.sku) add('basics', 'The SKU is missing. Every product needs its own SKU.', '#f-sku', 'SKU');
    else if (taken.has(P.sku)) add('basics', `SKU ${P.sku} already belongs to another product. SKUs must be unique.`, '#f-sku', 'SKU');
    if (priceBad) add('price', priceBad, '#f-price', 'Price from', '', true);
    else if (P.price_from_eur != null && priceIssue(String(P.price_from_eur))) add('price', priceIssue(String(P.price_from_eur)), '#f-price', 'Price from');
    const seen = new Set();
    P.variations.forEach((v, i) => {
      const row = `[data-sec="price"] tr[data-vi="${i}"]`;
      if (!v.sku) add('price', `Variation ${i + 1} has no SKU. A variation cannot be saved without its own SKU.`, `${row} [data-vsku]`, `SKU of variation ${i + 1}`, 'Enter the SKU of this variation.');
      else if (seen.has(v.sku)) add('price', `Variation SKU ${v.sku} is used twice.`, `${row} [data-vsku]`, `SKU of variation ${i + 1}`, 'This SKU is used twice.');
      else if (v.sku === parentSku()) add('price', `Variation SKU ${v.sku} is the SKU of the product itself. A variation needs its own SKU.`, `${row} [data-vsku]`, `SKU of variation ${i + 1}`, 'This is the SKU of the product.');
      else if (taken.has(v.sku)) add('price', `Variation SKU ${v.sku} already belongs to another product.`, `${row} [data-vsku]`, `SKU of variation ${i + 1}`, 'This SKU belongs to another product.');
      if (v.sku) seen.add(v.sku);
      if (badText.has(v) || (v.price_eur != null && priceIssue(String(v.price_eur)))) add('price', `The price of ${v.sku || 'variation ' + (i + 1)} is not a valid price (a number like 2115.00, at most ${money(PRICE_MAX)}).`, `${row} [data-vprice]`, `Price of ${v.sku || 'variation ' + (i + 1)}`, 'Enter a number like 2115.00.');
    });
    P.attributes.forEach((a, ai) => (a.values || []).forEach((v, vi) => {
      if (suffixIssue(v.sku_suffix)) add('options', `The SKU suffix “${v.sku_suffix}” of “${LE(v.label) || 'a value'}”: use letters, digits, dots and hyphens.`, `[data-sec="options"] .attr[data-ai="${ai}"] tr[data-vi="${vi}"] [data-vsfx]`, `SKU suffix of “${LE(v.label) || 'a value'}”`, 'Letters, digits, dots and hyphens.');
      if (badText.has(v)) add('options', `The price difference of “${LE(v.label) || 'a value'}” in ${LE(a.name) || 'an option'} is not a number. Use a format like 270.00 or -50.00.`, `[data-sec="options"] .attr[data-ai="${ai}"] tr[data-vi="${vi}"] [data-vdelta]`, `Price difference of “${LE(v.label) || 'a value'}”`, 'Use 270.00 or -50.00.');
    }));
    if (forStatus === 'published') {
      if (!P.categories.length) add('placement', 'Add at least one category before publishing.', '[data-sec="placement"] [data-addcat]', 'Categories');
      if (!P.family_id && !(newFamily && LE(newFamily.name).trim())) add('placement', 'Choose or create a product family before publishing.', '#f-fam', 'Product family');
    }
    if (newFamily && !LE(newFamily.name).trim()) add('placement', 'The new family needs a name.', '[data-sec="placement"] [data-nf="en"]', 'Family name EN');
    /* an emptied "Family card title EN" is not an error: the card goes back to the family name (see famDefault) */
    if (!P.slug) add('seo', 'The URL slug is empty.', '#f-slug', 'URL slug');
    else if (others.some((p) => p.slug === P.slug)) add('seo', `The URL slug “${P.slug}” is already used by another product.`, '#f-slug', 'URL slug');
    if (P.status === 'published' && LE(P.name).length > 60) add('basics', 'The name is very long; keep it under 60 characters.', '#f-name', 'Product name EN');
    return e;
  }
  /* marks every field named by an error: invalid style, aria-invalid, its message right under it (see markInvalid in ui.js) */
  function markFields() { markInvalid(view, lang === 'en' ? SECTIONS.flatMap(([k]) => (errors[k] || []).filter((x) => x.field && !x.own).map((x) => ({ field: x.field, msg: x.inline || x.msg }))) : []); }
  /* sections are redrawn on many actions (add a category, switch the status ...): the marks are put back after every redraw */
  const fieldWatch = new MutationObserver(() => { if (Object.keys(errors).length || $('[data-finv], [data-ferr]', view)) markFields(); });
  fieldWatch.observe(view, { childList: true, subtree: true });
  function markErrors() {
    $$('.sec', view).forEach((s) => s.classList.toggle('sec--err', !!errors[s.dataset.sec]));
    $$('[data-toc]', view).forEach((a) => { const dot = a.querySelector('.dot'); if (dot) dot.remove(); if (errors[a.dataset.toc]) a.insertAdjacentHTML('beforeend', '<span class="dot dot--err"></span>'); });
    const box = $('[data-errors]', view);
    const keys = Object.keys(errors);
    const onlyPublish = keys.length === 1 && keys[0] === 'placement' && P.status === 'published' && !Object.keys(validate('draft')).length;
    box.innerHTML = keys.length ? `<div class="alert alert--err" role="alert" style="margin-bottom:1rem">${icon('warn')}<div class="grow"><b>${onlyPublish ? 'This product cannot be published yet.' : 'Some fields need attention before saving.'}</b><ul>${keys.map((k) => errors[k].map((m) => `<li><a href="#sec-${k}" data-jump="${k}">${esc(m.msg)}</a></li>`).join('')).join('')}</ul>
      ${onlyPublish ? '<button class="btn btn--sm" type="button" data-asdraft style="margin-top:.5rem">Save as draft instead</button>' : ''}</div></div>` : '';
    const d = $('[data-asdraft]', box); if (d) d.onclick = () => { P.status = 'draft'; drawBasics(); $('[data-head-status]', view).innerHTML = '<span class="badge badge--warn badge--dot">Draft</span>'; save(); };
    markFields();
  }
  view.addEventListener('click', (e) => {
    const j = e.target.closest('[data-jump], [data-toc]');
    if (!j) return;
    e.preventDefault();
    const k = j.dataset.jump || j.dataset.toc;
    sec(k).scrollIntoView({ behavior: 'smooth', block: 'start' });
    $$('[data-toc]', view).forEach((a) => a.classList.toggle('is-on', a.dataset.toc === k));
  });

  let saving = false;
  async function save() {
    if (saving) return false;
    saving = true;
    try { return await doSave(); } finally { saving = false; }
  }
  async function doSave() {
    commitPrice();
    errors = validate();
    markErrors();
    if (Object.keys(errors).length) {
      const list = SECTIONS.flatMap(([k]) => errors[k] || []);
      /* every field that can block saving is edited in the EN view; a variation further down the list must be on the screen to be marked */
      if (lang !== 'en') setLang('en');
      const hiddenVar = list.some((x) => { const m = /tr\[data-vi="(\d+)"\]/.exec(x.field); return m && x.field.includes('"price"') && Number(m[1]) >= 8; });
      if (hiddenVar && !showAllVars) showAllVars = true;
      if (priceBad || hiddenVar) drawPrice();
      markErrors();
      const first = SECTIONS.find(([k]) => errors[k]);
      if (!focusField(view, list) && first) sec(first[0]).scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast(notSavedText(list.map((x) => x.label)), { type: 'err' });
      return false;
    }
    /* two tabs: never replace a newer save without asking */
    if (guard.stale() && !(await confirmDialog({ title: 'This product was changed in another tab', body: 'It was saved in another tab or window after you opened it here. If you save now, your version replaces that one.', ok: 'Replace with my version', cancel: 'Cancel', danger: true }))) return false;
    /* a published product without photos shows a placeholder tile on the site: say so before it goes live */
    if (P.status === 'published' && !P.images.length && (orig.images || []).length && !(await confirmDialog({ title: 'Save without photos?', body: `${esc(LE(P.name))} is published and has no photo now. The site will show a grey tile with the product code instead of a picture, on the product page and in the category.`, ok: 'Save without photos', cancel: 'Back to the photos' }))) { sec('photos').scrollIntoView({ behavior: 'smooth', block: 'start' }); return false; }
    fixOptionKeys(); freshVals = new WeakSet();
    const st0 = store.get();
    let famId = P.family_id;
    const famBefore = orig.family_id;
    if (newFamily) {
      famId = slugify(LE(newFamily.name)) || 'family-' + uid('').slice(-5);
      if (famById.has(famId)) famId += '-' + uid('').slice(-3);
    }
    P.family_id = famId;
    familyList = familyList.map((x) => x).filter((x, i, a) => a.indexOf(x) === i);
    if (!familyList.includes(P.id)) familyList.push(P.id);
    extra = extra.filter((x) => x.id !== famId);
    P.families = [{ id: famId, order: familyList.indexOf(P.id) + 1, is_default: !!P.is_default_config }, ...extra.map((x) => ({ id: x.id, order: x.list.indexOf(P.id) + 1, is_default: !!x.def }))];
    if (P.variations.length && P.product_type !== 'variable') P.product_type = 'variable';
    const priceChanged = orig.price_from_eur !== P.price_from_eur;
    const label = isNew ? `Added ${LE(P.name)} (${P.sku})` : `Edited ${LE(P.name)}${priceChanged ? `: price ${money(orig.price_from_eur)} → ${money(P.price_from_eur)}` : ''}`;
    const url = productUrl(P);
    try {
      store.save(label, (st) => {
        st.products = st.products || {};
        const prev = st.products[P.id] || {};
        const pt = Object.assign({}, prev, clone(pick(P)));
        if (isNew || prev._new) pt._new = true;
        delete pt.variation_prices; delete pt.value_prices;
        if (!isNew && !prev._new && !pt._orig_slug && P.slug !== orig.slug) pt._orig_slug = orig.slug;
        if (!isNew && !prev._new) pt.sys_id = P.sys_id;
        st.products[P.id] = pt;
        /* families */
        st.families = st.families || {};
        const famObj = (fid) => Object.assign({}, clone(famById.get(fid) || {}), st.families[fid] || {});
        if (famBefore && famBefore !== famId && famById.has(famBefore)) {
          const f = famObj(famBefore);
          f.configs = (f.configs || []).filter((x) => x !== P.id);
          if (f.default_product_id === P.id) f.default_product_id = f.configs[0] || '';
          st.families[famBefore] = f;
        }
        const f = newFamily ? { id: famId, _new: true, name: clone(newFamily.name), code: (P.sku || '').split('.')[0], category: P.categories[0] || '', configs: [] } : famObj(famId);
        if (famEdit && !newFamily) f.name = Object.assign({}, typeof f.name === 'object' ? f.name : { en: String(f.name || '') }, clone(famEdit), { en: famEdit.en || famDefault(famId) });
        f.configs = [...familyList];
        const prevDefault = f.default_product_id;
        if (P.is_default_config) {
          f.default_product_id = P.id;
          if (prevDefault && prevDefault !== P.id && (byId.get(prevDefault) || {}).family_id === famId) st.products[prevDefault] = Object.assign({}, st.products[prevDefault] || {}, { is_default_config: false });
        } else if (f.default_product_id === P.id || !f.default_product_id) f.default_product_id = familyList.find((x) => x !== P.id) || P.id;
        st.families[famId] = f;
        /* the other families: their lists, their default product, and families the product has left */
        const flag = (pid, on) => { const q = byId.get(pid); if (pid && pid !== P.id && q) st.products[pid] = Object.assign({}, st.products[pid] || {}, { is_default_config: on }); };
        extra.forEach((x) => {
          const g = famObj(x.id), was = g.default_product_id; g.configs = [...x.list];
          if (x.def && was !== P.id) { g.default_product_id = P.id; if ((byId.get(was) || {}).family_id === x.id) flag(was, false); }
          else if (!x.def && (was === P.id || !was)) { g.default_product_id = x.list.find((y) => y !== P.id) || P.id; if ((byId.get(g.default_product_id) || {}).family_id === x.id) flag(g.default_product_id, true); }
          st.families[x.id] = g;
        });
        extraWas.filter((id) => id !== famId && !extra.some((x) => x.id === id)).forEach((id) => {
          const g = famObj(id); g.configs = (g.configs || []).filter((y) => y !== P.id);
          if (g.default_product_id === P.id) { g.default_product_id = g.configs[0] || ''; flag(g.default_product_id, true); }
          st.families[id] = g;
        });
        /* category "from" prices follow when they were the lowest product price */
        if (priceChanged) {
          const cmin = (cid, withNew) => { const ps = full.filter((p) => (p.categories || []).includes(cid) && !p._deleted).map((p) => (p.id === P.id && withNew ? P.price_from_eur : p.price_from_eur)).filter((x) => x > 0); return ps.length ? Math.min(...ps) : null; };
          P.categories.forEach((cid) => {
            const c = Object.assign({}, catById.get(cid) || {}, (st.categories || {})[cid] || {});
            const before = cmin(cid, false);
            if (c.price_from_eur != null && before != null && Number(c.price_from_eur) === Number(before)) {
              st.categories = st.categories || {};
              st.categories[cid] = Object.assign({}, st.categories[cid] || {}, { price_from_eur: cmin(cid, true) });
            }
          });
        }
      }, { href: `#/product/${encodeURIComponent(P.id)}`, site: url });
    } catch (e) { toast(e.message, { type: 'err' }); return false; }
    void st0;
    if (famEdit) { const f0 = famById.get(famId); if (f0) f0.name = Object.assign({}, typeof f0.name === 'object' ? f0.name : {}, famEdit, { en: famEdit.en || famDefault(famId) }); famEdit = null; }
    newFamily = null;
    familyList = [...familyList];
    /* the lists of families on this screen follow what was saved */
    const fresh2 = await load('families'); fams.splice(0, fams.length, ...fresh2); famById.clear(); fams.forEach((f) => famById.set(f.id, f));
    familyList = famOrder(P.family_id); extra = extraOf(); extraWas = extra.map((x) => x.id); famBase = famState();
    baseline = JSON.stringify(pick(P));
    guard.mark();
    extNote(false);
    fresh.clear();
    trMarked.clear(); machineDrafts(P).forEach((id) => trMarked.add(id));
    changed();
    orig = clone(P);
    if (isNew) history.replaceState(null, '', `#/product/${encodeURIComponent(P.id)}`);
    const vbtn = $('[data-view]', view); if (vbtn) vbtn.href = url;
    const vl = $('[data-versions]', view); if (vl) vl.innerHTML = versLabel();
    drawAll();
    toast(P.status === 'draft' ? 'Saved as draft · not visible on the site yet' : 'Saved · the site shows the change now', { link: { label: P.status === 'draft' ? 'Preview' : 'View on site', href: P.status === 'draft' ? productUrl(P, true) : url } });
    if (isNew) setTimeout(() => go(`#/product/${encodeURIComponent(P.id)}`), 0);
    return true;
  }
  $('[data-save]', view).onclick = () => save();
  $('[data-discard]', view).onclick = async () => {
    if (!(await confirmDialog({ title: 'Discard your changes?', body: 'The product goes back to its last saved version.', ok: 'Discard changes', danger: true }))) return;
    Object.assign(P, clone(orig)); P.status = P.status || 'published'; priceRef = P.price_from_eur; newFamily = null; famEdit = null; priceBad = ''; priceText = ''; familyList = famOrder(P.family_id); extra = extraOf(); famBase = famState(); errors = {}; trMarked.clear(); fresh.clear();
    baseline = JSON.stringify(pick(P)); drawAll(); changed();
  };
  $('[data-preview]', view).onclick = () => {
    commitPrice();
    const pt = clone(pick(P));
    if (isNew) pt._new = true;
    if (!P.slug) { toast('Give the product a name first: the preview needs a URL.', { type: 'err' }); return; }
    pt.status = 'published';
    try { localStorage.setItem(PREVIEW_KEY, JSON.stringify({ kind: 'product', id: P.id, patch: pt, orig_slug: isNew ? null : orig.slug })); } catch { toast('Preview could not be prepared (browser storage full).', { type: 'err' }); return; }
    window.open(productUrl(P, true), '_blank', 'noopener');
  };
  $('[data-more]', view).onclick = (e) => moreMenu(e.currentTarget);
  function moreMenu(btn) {
    const body = `<div class="stack">
      <button class="btn" type="button" data-dup>${icon('copy')} Duplicate as a new configuration</button>
      ${isNew ? '' : `<button class="btn btn--danger" type="button" data-del>${icon('trash')} Delete product</button>`}</div>`;
    const md = modal({ title: 'More actions', body, foot: null });
    const dup = $('[data-dup]', md.body);
    dup.onclick = () => { md.close(); duplicate(); };
    const del = $('[data-del]', md.body);
    if (del) del.onclick = async () => {
      md.close();
      if (!(await confirmDialog({ title: `Delete ${LE(P.name)}?`, body: 'The product disappears from the site and the catalogue. You can undo this right after.', ok: 'Delete product', danger: true }))) return;
      const r = store.save(`Deleted ${LE(P.name)} (${P.sku})`, (st) => { st.deleted = st.deleted || {}; st.deleted[P.id] = true; });
      baseline = JSON.stringify(pick(P)); famBase = famState();
      go('#/products');
      setTimeout(() => toast(`${LE(P.name)} deleted`, { action: { label: 'Undo', fn: () => { r.undo(); go(`#/product/${encodeURIComponent(P.id)}`); } } }), 50);
    };
    void btn;
  }
  function duplicate() {
    const copy = clone(pick(P));
    const id = 'p-' + uid('');
    Object.assign(copy, { id, _new: true, sys_id: nextSysId(), status: 'draft', sku: (P.sku || 'NEW') + '.COPY', slug: (P.slug || 'product') + '-copy', is_default_config: false, variations: (P.variations || []).map((v) => Object.assign({}, v, { sku: v.sku ? v.sku + '.COPY' : '' })) });
    copy.name = { en: LE(P.name) + ' (copy)', lv: L(P.name, 'lv') ? L(P.name, 'lv') + ' (kopija)' : '' };
    copy.families = [{ id: P.family_id, order: familyList.length + 1, is_default: false }];
    store.save(`Duplicated ${LE(P.name)} as a draft`, (s) => {
      s.products = s.products || {}; s.products[id] = Object.assign({ specs: P.specs, installation_text: P.installation_text, price_note: 'excl. VAT' }, copy);
      if (P.family_id) { s.families = s.families || {}; const f = Object.assign({}, clone(famById.get(P.family_id) || {}), s.families[P.family_id] || {}); f.configs = [...(f.configs || familyList), id]; s.families[P.family_id] = f; }
    }, { href: `#/product/${id}` });
    go(`#/product/${id}`);
    setTimeout(() => toast('Copy created as a draft: change its SKU, name and photos'), 50);
  }

  /* keyboard: Ctrl/Cmd+S */
  const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); const a = document.activeElement; if (a && a.blur && a.matches('input')) a.dispatchEvent(new Event('change')); save(); } };
  document.addEventListener('keydown', onKey);
  /* TOC highlight */
  const io = new IntersectionObserver((en) => { en.forEach((x) => { if (x.isIntersecting) $$('[data-toc]', view).forEach((a) => a.classList.toggle('is-on', a.dataset.toc === x.target.dataset.sec)); }); }, { rootMargin: '-30% 0px -60% 0px' });
  $$('.sec', view).forEach((s) => io.observe(s));

  drawAll();
  changed();
  if (q.get('lang') === 'lv') setLang('lv');
  const s0 = q.get('section');
  if (s0 && sec(s0)) setTimeout(() => sec(s0).scrollIntoView({ block: 'start' }), 60);
  if (isNew) setTimeout(() => $('#f-name', view).focus(), 50);

  /* another tab saved this product while it is open here: reload when nothing was typed, otherwise say so and let the user choose */
  function extNote(on) {
    const old = $('[data-ext]', view); if (old) old.remove();
    if (!on) return;
    $('[data-errors]', view).insertAdjacentHTML('beforebegin', `<div class="alert alert--warn" role="status" data-ext style="margin-bottom:1rem">${icon('warn')}<div class="grow"><b>This product was saved in another tab.</b> You have unsaved changes here. Saving will ask before it replaces the other version.<div class="row" style="margin-top:.5rem"><button class="btn btn--sm" type="button" data-ext-load>Load the saved version</button><span class="muted small">Your changes on this screen will be lost.</span></div></div></div>`);
    $('[data-ext-load]', view).onclick = () => { baseline = JSON.stringify(pick(P)); famBase = famState(); newFamily = null; famEdit = null; priceBad = ''; go(location.hash); };
  }
  return {
    dirty: isDirty,
    external: () => {
      if (!guard.stale()) return;
      if (isDirty()) { extNote(true); return; }
      go(location.hash);
      toast('This product was saved in another tab: showing the latest version');
    },
    leave: async () => {
      if (!isDirty()) return true;
      return confirmDialog({ title: 'Leave without saving?', body: 'You have unsaved changes on this product. They will be lost.', ok: 'Leave without saving', cancel: 'Stay', danger: true });
    },
    destroy: () => { document.removeEventListener('keydown', onKey); io.disconnect(); fieldWatch.disconnect(); },
  };
}
function textToHtml(t) { return String(t || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${p.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</p>`).join(''); }

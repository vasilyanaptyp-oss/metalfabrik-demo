/* Colour palettes: one picture per material (steel, pine wood, tropical wood) with its colours or finishes. The product page shows the palettes
   of the materials of that product by itself; here they are changed once for all products. */
import { $, $$, esc, icon, img, hydrate, load, LE, L, clone, store, thumbOf, isRef, plural, productUrl, imageSize, tabGuard, uid } from './core.js';
import { toast, confirmDialog, mediaPicker, sortable, moveInArray, markInvalid, notSavedText, focusField } from './ui.js';

const KEYS = ['steel', 'pine', 'tropical'];
/* the texts the product page uses until they are changed here */
const TITLE = { steel: { en: 'Steel', lv: 'Tērauds' }, pine: { en: 'Pine wood', lv: 'Priede' }, tropical: { en: 'Tropical wood', lv: 'Tropu koks' } };
const FINISHES = [{ code: 'natural', name: { en: 'Untreated natural', lv: 'Neapstrādāts dabīgs' } }, { code: 'oiled', name: { en: 'Oiled', lv: 'Eļļots' } }];
const WORD = { steel: ['colour', 'colours'], pine: ['stain colour', 'stain colours'], tropical: ['finish', 'finishes'] };
const two = (v) => ({ en: L(v, 'en'), lv: L(v, 'lv') });
const usedBy = (prods, k) => prods.filter((p) => !p._deleted && ((p.palettes || []).length ? p.palettes : p.materials || []).includes(k));
/* one shape for all three: groups of colours; pine and tropical have a single group without a name */
function model(k, pal) {
  const item = (c) => ({ id: uid('c'), code: String(c.code || ''), hex: /^#[0-9a-f]{6}$/i.test(c.hex || '') ? c.hex : '', name: two(c.name) });
  return { title: two(pal.title || TITLE[k]), image: pal.image || '', image_meta: clone(pal.image_meta) || null, note: two(pal.note),
    groups: k === 'steel' ? (pal.groups || []).map((g) => ({ name: two(g.name), items: (g.colors || []).map(item) })) : [{ name: null, items: ((k === 'pine' ? pal.stains : pal.finishes || FINISHES) || []).map(item) }] };
}
const count = (m) => m.groups.reduce((n, g) => n + g.items.length, 0);

export async function render(view, { parts, go }) {
  const [pals, prods] = await Promise.all([load('palettes'), load('products')]);
  if (parts[1] && KEYS.includes(parts[1])) return editor(view, parts[1], pals[parts[1]] || {}, prods, go);
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Colour palettes</h1><p class="ph__sub">One palette per material. A product page shows the palettes of its materials automatically: a bench of steel and pine wood gets both. The materials are set in the product, section Options.</p></div></div>
    <div class="pals">${KEYS.map((k) => { const m = model(k, pals[k] || {}), n = usedBy(prods, k).length, c = count(m);
      return `<section class="panel palcard"><a class="palcard__img" href="#/palettes/${k}" tabindex="-1" aria-hidden="true">${img(thumbOf(m.image, m.image_meta), { cls: '', w: 480, h: 280 })}</a>
        <div class="palcard__body"><h2 class="panel__title">${esc(m.title.en)}</h2><p class="small muted">${esc(m.title.lv || 'No LV name')}</p>
          ${k === 'steel' ? `<div class="dots" aria-hidden="true">${m.groups.flatMap((g) => g.items).map((x) => `<i style="background:${esc(x.hex || 'transparent')}"></i>`).join('')}</div>` : `<p class="small">${m.groups[0].items.map((x) => esc(x.name.en)).join(', ')}</p>`}
          <dl class="facts facts--row"><div><dt>${c === 1 ? WORD[k][0] : WORD[k][1]}</dt><dd>${c}</dd></div><div><dt>used by</dt><dd>${plural(n, 'product')}</dd></div></dl>
          <a class="btn" href="#/palettes/${k}">${icon('pencil')} Edit<span class="sr"> the palette ${esc(m.title.en)}</span></a></div></section>`; }).join('')}</div>`;
  hydrate(view);
  return null;
}

function editor(view, k, pal, prods, go) {
  const P = model(k, pal);
  const snap = () => JSON.stringify({ ...P, groups: P.groups.map((g) => ({ name: g.name, items: g.items.map(({ code, hex, name }) => ({ code, hex, name })) })) });
  let base = snap(), tried = false;
  const used = usedBy(prods, k);
  let showAll = false;
  view.innerHTML = `<a class="crumb" href="#/palettes">${icon('left', 'icon--sm')} Colour palettes</a>
    <div class="ed-head"><div class="grow"><h1 class="ed-head__title" data-ttl>${esc(P.title.en)}</h1><div class="ed-head__meta"><span class="small muted">Used by ${plural(used.length, 'product')}. A change here shows on all of them.</span></div></div>
      ${used[0] ? `<div class="ed-head__actions"><a class="btn" href="${esc(productUrl(used[0]))}#palettes" target="_blank" rel="noopener">${icon('ext')} View on site</a></div>` : ''}</div>
    <div data-errs></div>
    <section class="sec" aria-labelledby="pl-1"><div class="sec__head"><h2 class="sec__title" id="pl-1">Picture and texts</h2></div><div class="sec__body">
      <div class="palimg"><span data-img></span><div class="stack"><p class="small muted">The palette picture as it appears on the product page. Visitors open it full screen.</p><div class="row"><button class="btn" type="button" data-pick>${icon('image')} Change picture</button></div></div></div>
      <div class="grid2"><div class="field"><label for="pl-en">Name EN</label><input class="input" id="pl-en" maxlength="60" value="${esc(P.title.en)}"></div><div class="field"><label for="pl-lv">Name LV</label><input class="input" id="pl-lv" maxlength="60" value="${esc(P.title.lv)}"></div></div>
      <div class="grid2"><div class="field"><label for="pl-nen">Note EN</label><textarea class="textarea" id="pl-nen" rows="3">${esc(P.note.en)}</textarea></div><div class="field"><label for="pl-nlv">Note LV</label><textarea class="textarea" id="pl-nlv" rows="3">${esc(P.note.lv)}</textarea></div></div></div></section>
    <section class="sec" aria-labelledby="pl-2"><div class="sec__head"><h2 class="sec__title" id="pl-2">${k === 'steel' ? 'Colours' : k === 'pine' ? 'Stain colours' : 'Finishes'}</h2><span class="counter" data-cnt></span></div><p class="sec__desc">The customer picks one of them for the quote request. Drag to change the order.</p><div class="sec__body" data-groups></div></section>
    <section class="sec" aria-labelledby="pl-3"><div class="sec__head"><h2 class="sec__title" id="pl-3">Where it is used</h2><span class="counter">${plural(used.length, 'product')}</span></div><p class="sec__desc">Every product with the material ${esc(TITLE[k].en.toLowerCase())}. Open a product to change its materials (section Options).</p><div class="sec__body" data-used></div></section>
    <div class="savebar" data-savebar><div class="savebar__state" role="status"><span class="dot"></span><span data-state>No unsaved changes</span><span class="hint muted small">· <span class="kbd">Ctrl</span> <span class="kbd">S</span> saves</span></div>
      <div class="savebar__actions"><button class="btn btn--primary" type="button" data-save>${icon('save')} Save</button></div></div>`;
  const dirty = () => snap() !== base;
  const changed = () => { const d = dirty(); $('[data-savebar]', view).classList.toggle('is-dirty', d); $('[data-state]', view).textContent = d ? 'Unsaved changes' : 'No unsaved changes'; $('[data-ttl]', view).textContent = P.title.en || TITLE[k].en; $('[data-cnt]', view).textContent = `${count(P)}`; if (tried) mark(); };
  const drawImg = () => { $('[data-img]', view).innerHTML = img(thumbOf(P.image, P.image_meta), { cls: 'palimg__p', w: 480, h: 280, lazy: false, alt: '' }); hydrate(view); };
  const drawUsed = () => {
    const list = showAll ? used : used.slice(0, 9);
    $('[data-used]', view).innerHTML = used.length ? `<div class="ulist">${list.map((p) => `<a class="oitem" href="#/product/${encodeURIComponent(p.id)}?section=options" style="text-decoration:none;color:inherit">${img(thumbOf((p.images || [])[0], (p.image_meta || [])[0]), { w: 80, h: 80 })}<span class="grow"><b>${esc(LE(p.name))}</b><span class="psku">${esc(p.sku || '')}</span></span></a>`).join('')}</div>${used.length > 9 && !showAll ? `<button class="btn" type="button" data-all style="justify-self:start">Show all ${used.length} products</button>` : ''}` : '<p class="field__hint">No product has this material.</p>';
    hydrate(view);
  };
  const w1 = WORD[k][0];
  const drawGroups = () => {
    const box = $('[data-groups]', view);
    box.innerHTML = P.groups.map((g, gi) => `<div class="palg" data-g="${gi}">${g.name ? `<div class="grid2"><div class="field"><label for="pg-e${gi}">Group ${gi + 1} EN</label><input class="input" id="pg-e${gi}" data-gn="en" maxlength="40" value="${esc(g.name.en)}"></div><div class="field"><label for="pg-l${gi}">Group ${gi + 1} LV</label><input class="input" id="pg-l${gi}" data-gn="lv" maxlength="40" value="${esc(g.name.lv)}"></div></div>` : ''}
      <ul class="palrows ${k === 'steel' ? 'has-hex' : k === 'tropical' ? 'no-code' : ''}" data-items>${g.items.map((c, i) => `<li class="palrow" data-c="${i}"><button class="handle" type="button" data-move aria-label="${esc(c.name.en || w1)}: drag, or use the arrow keys to move it">${icon('grip', 'icon--sm')}</button>
        ${k === 'steel' ? `<input type="color" class="hex" data-hex value="${esc(c.hex || '#cccccc')}" aria-label="Screen colour of ${esc(c.code || 'the new colour')}">` : ''}
        ${k === 'tropical' ? '' : `<input class="input code" id="pc-${c.id}" data-code value="${esc(c.code)}" maxlength="20" placeholder="${k === 'steel' ? 'RAL 7016' : '2264'}" aria-label="Code">`}
        <input class="input" id="pn-${c.id}" data-n="en" value="${esc(c.name.en)}" maxlength="60" placeholder="Name EN" aria-label="Name EN of ${esc(c.code || c.name.en || 'the new ' + w1)}"><input class="input" data-n="lv" value="${esc(c.name.lv)}" maxlength="60" placeholder="Name LV" aria-label="Name LV of ${esc(c.code || c.name.en || 'the new ' + w1)}">
        <button class="btn btn--sm btn--ghost btn--icon btn--danger" type="button" data-rm aria-label="Remove ${esc(c.code || c.name.en || w1)}">${icon('x', 'icon--sm')}</button></li>`).join('')}</ul>
      <button class="btn btn--sm" type="button" data-add style="justify-self:start">${icon('plus', 'icon--sm')} Add ${k === 'steel' ? 'a colour' : k === 'pine' ? 'a stain colour' : 'a finish'}</button></div>`).join('');
    $$('[data-items]', box).forEach((ul, gi) => sortable(ul, { items: '.palrow', onSort: (_, from, to) => { moveInArray(P.groups[gi].items, from, to); drawGroups(); changed(); } }));
  };
  const at = (e) => { const g = P.groups[Number(e.target.closest('[data-g]').dataset.g)], li = e.target.closest('[data-c]'); return { g, i: li ? Number(li.dataset.c) : -1, c: li ? g.items[Number(li.dataset.c)] : null }; };
  const box = $('[data-groups]', view);
  box.addEventListener('input', (e) => {
    const { g, c } = at(e), t = e.target;
    if (t.matches('[data-gn]')) g.name[t.dataset.gn] = t.value;
    else if (t.matches('[data-hex]')) c.hex = t.value;
    else if (t.matches('[data-code]')) c.code = t.value.trim();
    else if (t.matches('[data-n]')) c.name[t.dataset.n] = t.value;
    changed();
  });
  box.addEventListener('keydown', (e) => {
    if (!e.target.closest('[data-move]') || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const { g, i, c } = at(e), to = i + (e.key === 'ArrowUp' ? -1 : 1);
    e.preventDefault(); if (to < 0 || to >= g.items.length) return;
    moveInArray(g.items, i, to); drawGroups(); changed();
    const n = $(`#pn-${c.id}`, view); if (n) n.closest('.palrow').querySelector('[data-move]').focus();
  });
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-add]')) { const { g } = at(e), c = { id: uid('c'), code: '', hex: k === 'steel' ? '#cccccc' : '', name: { en: '', lv: '' } }; g.items.push(c); drawGroups(); changed(); $(k === 'tropical' ? `#pn-${c.id}` : `#pc-${c.id}`, view).focus(); return; }
    if (e.target.closest('[data-rm]')) { const { g, i, c } = at(e); g.items.splice(i, 1); drawGroups(); changed(); toast(`${c.code || c.name.en || 'The new ' + w1} removed`, { action: { label: 'Undo', fn: () => { g.items.splice(i, 0, c); drawGroups(); changed(); } } }); }
  });
  view.addEventListener('click', (e) => { if (e.target.closest('[data-all]')) { showAll = true; drawUsed(); } });
  [['#pl-en', 'title', 'en'], ['#pl-lv', 'title', 'lv'], ['#pl-nen', 'note', 'en'], ['#pl-nlv', 'note', 'lv']].forEach(([s, f, l]) => $(s, view).addEventListener('input', (e) => { P[f][l] = e.target.value; changed(); }));
  $('[data-pick]', view).onclick = async () => {
    const r = await mediaPicker({ title: `Palette picture: ${P.title.en}` }); if (!r || !r[0]) return;
    const s = r[0].w ? r[0] : { ...r[0], ...(await imageSize(r[0].src)) };
    P.image = s.src; P.image_meta = { src: s.src, w: s.w || null, h: s.h || null, kind: 'palette' };
    if (!isRef(s.src)) { const m = String(s.src).match(/^(assets\/img\/products\/.*)-(960|1600)\.webp$/); if (m) Object.assign(P.image_meta, { base: m[1], widths: [480, 960, 1600], formats: ['avif', 'webp'] }); }
    drawImg(); changed();
  };
  const problems = () => {
    const out = [], seen = new Map();
    if (!P.title.en.trim()) out.push({ msg: 'The palette needs an EN name.', field: '#pl-en', label: 'Name EN' });
    P.groups.forEach((g, gi) => {
      if (g.name && !g.name.en.trim()) out.push({ msg: 'The group needs an EN name.', field: `#pg-e${gi}`, label: `Group ${gi + 1} EN` });
      g.items.forEach((c) => {
        const code = c.code.replace(/\s+/g, '').toUpperCase();
        if (k !== 'tropical') {
          if (!code) out.push({ msg: 'Enter the code.', field: `#pc-${c.id}`, label: 'Code' });
          else if (seen.has(code)) out.push({ msg: `${c.code} is in this palette already.`, field: `#pc-${c.id}`, label: `Code ${c.code}` });
          seen.set(code, 1);
        }
        if (!c.name.en.trim()) out.push({ msg: 'Enter the EN name.', field: `#pn-${c.id}`, label: `Name EN of ${c.code || 'the new ' + w1}` });
      });
    });
    return out;
  };
  const mark = () => { const l = problems(); markInvalid(view, l); return l; };
  const guard = tabGuard(() => JSON.stringify((store.get().palettes || {})[k] || null));
  async function save() {
    if (!dirty()) return;
    tried = true;
    const bad = mark();
    if (bad.length) { focusField(view, bad); toast(notSavedText(bad.map((x) => x.label)), { type: 'err' }); return; }
    if (!count(P) && !(await confirmDialog({ title: `Save without ${WORD[k][1]}?`, body: 'The product page then shows the picture and the note only.', ok: 'Save' }))) return;
    if (guard.stale() && !(await confirmDialog({ title: 'This palette was changed in another tab', body: 'If you save now, your version replaces that one.', ok: 'Replace with my version', danger: true }))) return;
    const t = (v) => ({ en: v.en.trim(), lv: v.lv.trim() });
    /* RAL codes are kept as "RAL7016", the way the catalogue stores them */
    const items = (g) => g.items.map((c) => ({ code: /^ral/i.test(c.code) ? c.code.replace(/\s+/g, '').toUpperCase() : c.code, name: t(c.name), ...(k === 'steel' ? { hex: c.hex } : {}) }));
    const rec = { title: t(P.title), note: t(P.note), image: P.image, image_meta: P.image_meta };
    if (k === 'steel') { rec.groups = P.groups.map((g) => ({ name: t(g.name), colors: items(g) })); rec.ral = rec.groups.flatMap((g) => g.colors.map((c) => c.code)); }
    else rec[k === 'pine' ? 'stains' : 'finishes'] = items(P.groups[0]);
    const url = used[0] ? productUrl(used[0]) + '#palettes' : '../index.html';
    try { store.save(`Edited the colour palette ${rec.title.en}`, (st) => { st.palettes = st.palettes || {}; st.palettes[k] = rec; }, { href: `#/palettes/${k}`, site: url }); } catch (e) { toast(e.message, { type: 'err' }); return; }
    base = snap(); tried = false; guard.mark(); changed();
    toast(`Saved · ${plural(used.length, 'product')} show it now`, { link: { label: 'View on site', href: url } });
  }
  $('[data-save]', view).onclick = save;
  const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } };
  document.addEventListener('keydown', onKey);
  drawImg(); drawGroups(); drawUsed(); changed();
  return { dirty, external: () => { if (guard.stale() && !dirty()) go(location.hash); },
    leave: async () => (!dirty() ? true : confirmDialog({ title: 'Leave without saving?', body: 'The palette has unsaved changes.', ok: 'Leave without saving', cancel: 'Stay', danger: true })),
    destroy: () => document.removeEventListener('keydown', onKey) };
}

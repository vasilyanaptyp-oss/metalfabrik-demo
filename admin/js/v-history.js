/* Version history of one product: every save keeps a version. Compare any two, bring an earlier one back. */
import { $, $$, esc, icon, img, hydrate, load, LE, clone, store, thumbOf, fmtDate, MF, versionsOf, productUrl, tabGuard, VER_KEY, keepHash } from './core.js';
import { toast, confirmDialog } from './ui.js';
import { diffProduct } from './diff.js';
import { followCategoryPrices } from './catalog.js';

const when = (v) => (v.t ? `${fmtDate(v.t)}, ${new Date(v.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : v.n === 1 ? 'From the current site' : 'Earlier');
export async function render(view, { parts, q, go }) {
  const id = parts[1];
  const [cats, fams, all, origCat, origFams] = await Promise.all([load('categories'), load('families'), load('products'), MF.original('data/catalog.json'), MF.original('data/families.json')]);
  const p = all.find((x) => x.id === id);
  if (!p) { view.innerHTML = '<div class="panel"><div class="empty"><b>Product not found</b><span>It may have been deleted.</span><a class="btn" href="#/products">Back to products</a></div></div>'; return null; }
  const oc = (origCat || []).find((x) => x.id === id);
  const orig = oc ? await MF.original(`data/p/${encodeURIComponent(oc.slug)}.json`) : null;
  const state = (v) => (v.patch ? MF.applyProduct(orig || { id }, v.patch) : clone(orig || { id }));
  const vers = versionsOf(id);
  const at = (n) => vers.findIndex((v) => v.n === n);
  const by = new Map(all.map((x) => [x.id, x]));
  const ctx = { cat: (c) => LE((cats.find((x) => x.id === c) || {}).name) || c, fam: (f) => LE((fams.find((x) => x.id === f) || {}).name) || f, prod: (x) => (by.get(x) || {}).sku || x };
  let sel = at(Number(q.get('v'))); if (sel < 0) sel = vers.length - 1;
  let against = sel > 0 ? sel - 1 : Math.min(1, vers.length - 1);

  view.innerHTML = `<a class="crumb" href="#/product/${encodeURIComponent(id)}">${icon('left', 'icon--sm')} ${esc(LE(p.name) || 'Product')}</a>
    <div class="ed-head"><span>${img(thumbOf((p.images || [])[0], (p.image_meta || [])[0]), { cls: 'ed-head__img', w: 120, h: 120, lazy: false })}</span><div class="grow"><h1 class="ed-head__title">Version history</h1><div class="ed-head__meta"><span class="psku">${esc(p.sku || '')}</span><span class="small muted">Every save keeps a version. Bringing one back is a new save, so nothing is lost.</span></div></div></div>
    <div class="vh"><section class="panel" aria-label="Versions"><ol class="vlist" data-list></ol></section><section class="panel" data-cmp aria-live="polite"></section></div>`;
  hydrate(view);
  const name = (i) => `Version ${vers[i].n}${i === vers.length - 1 ? ' (current)' : ''}`;
  const draw = () => {
    $('[data-list]', view).innerHTML = vers.map((v, i) => `<li><button type="button" class="vlist__b" data-i="${i}" aria-pressed="${i === sel}"><span class="vlist__n">${v.n}</span><span class="vlist__t"><b>${esc(v.text || 'Saved')}</b><span class="small muted">${esc([v.by, when(v)].filter(Boolean).join(' · '))}</span></span>${i === vers.length - 1 ? '<span class="badge badge--ok">Current</span>' : ''}</button></li>`).reverse().join('');
    const box = $('[data-cmp]', view), v = vers[sel];
    if (vers.length === 1) { box.innerHTML = `<div class="empty"><b>One version so far</b><span>Change something in this product and press Save. The change appears here and can be compared and undone.</span><a class="btn" href="#/product/${encodeURIComponent(id)}">Open the product</a></div>`; return; }
    /* always read from the older to the newer one */
    const [lo, hi] = against < sel ? [against, sel] : [sel, against];
    const d = diffProduct(state(vers[lo]), state(vers[hi]), ctx);
    box.innerHTML = `<div class="panel__head vh__head"><h2 class="panel__title">Version ${v.n}</h2>
        <div class="vh__with"><label for="vh-a">Compare with</label><select class="select" id="vh-a">${vers.map((x, i) => (i === sel ? '' : `<option value="${i}" ${i === against ? 'selected' : ''}>${esc(name(i))}</option>`)).reverse().join('')}</select></div>
        ${sel === vers.length - 1 ? '' : `<button class="btn btn--primary" type="button" data-restore>Restore version ${v.n} ${icon('reset')}</button>`}</div>
      ${d.length ? `<div class="tbl-wrap"><table class="tbl vdiff"><thead><tr><th scope="col">Changed field</th><th scope="col">${esc(name(lo))}</th><th scope="col">${esc(name(hi))}</th></tr></thead><tbody>${d.map((x) => `<tr data-f="${esc(x.key)}"><th scope="row">${esc(x.label)}</th>${x.both ? `<td colspan="2" class="vdiff__both">${x.both}</td>` : `<td class="vdiff__was" data-l="${esc(name(lo))}">${x.was}</td><td class="vdiff__now" data-l="${esc(name(hi))}">${x.now}</td>`}</tr>`).join('')}</tbody></table></div>`
        : '<div class="empty"><b>No difference</b><span>These two versions of the product are the same.</span></div>'}`;
    hydrate(box);
    $('#vh-a', box).onchange = (e) => { against = Number(e.target.value); draw(); $('#vh-a', view).focus(); };
    const r = $('[data-restore]', box); if (r) r.onclick = () => restore(v);
  };
  $('[data-list]', view).onclick = (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    sel = Number(b.dataset.i); against = sel > 0 ? sel - 1 : 1;
    keepHash(`#/history/${encodeURIComponent(id)}?v=${vers[sel].n}`);
    draw();
    $(`[data-i="${sel}"]`, view).focus();
    if (window.matchMedia('(max-width: 960px)').matches) $('[data-cmp]', view).scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  async function restore(v) {
    const then = state(v), now = p;
    /* the version must still fit the catalogue of today */
    const others = all.filter((x) => x.id !== id && !x._deleted);
    const skus = new Set(others.flatMap((x) => [x.sku, ...(x.variations || []).map((y) => y.sku)]).filter(Boolean));
    const clash = [then.sku, ...(then.variations || []).map((y) => y.sku)].find((s) => s && skus.has(s) && ![now.sku, ...(now.variations || []).map((y) => y.sku)].includes(s));
    if (clash) { toast(`Version ${v.n} cannot be restored: its SKU ${clash} is now used by another product.`, { type: 'err' }); return; }
    if (others.some((x) => x.slug === then.slug)) { toast(`Version ${v.n} cannot be restored: its URL “${then.slug}” is now used by another product.`, { type: 'err' }); return; }
    const okCats = (then.categories || []).filter((c) => cats.some((x) => x.id === c && !x._deleted));
    const lost = (then.categories || []).length - okCats.length;
    if (!(await confirmDialog({ title: `Restore version ${v.n}?`, body: `${esc(LE(then.name))} goes back to this version and the site shows it right away. The current version stays in the history.${lost ? ` ${lost} of its categories no longer exist${okCats.length ? ' and are left out' : ', so it is restored as a draft'}.` : ''}`, ok: 'Restore' }))) return;
    let r;
    try {
      r = store.save(`Restored version ${v.n} of ${LE(then.name)}`, (st) => {
        st.products = st.products || {}; st.families = st.families || {};
        const put = (pid, x) => { st.products[pid] = Object.assign({}, st.products[pid] || {}, x); };
        if (v.patch) st.products[id] = clone(v.patch); else delete st.products[id];
        if (lost) put(id, { categories: okCats, ...(okCats.length ? {} : { status: 'draft' }) });
        /* a family that loses its default gets the one it has in the catalogue, or its first product */
        const nextDefault = (fid, l) => { const o = ((Array.isArray(origFams) ? origFams : []).find((x) => x.id === fid) || {}).default_product_id; return l.includes(o) ? o : l[0] || ''; };
        /* the family lists follow: the product leaves the family of today and returns to the family of that version */
        const fam = (fid) => { const f = Object.assign({}, clone(fams.find((x) => x.id === fid) || {}), st.families[fid] || {}); f.configs = [...(f.configs || [])]; return f; };
        const famsOf = (x) => { const l = (x.families || []).filter((f) => fams.some((y) => y.id === f.id)); return l.some((f) => f.id === x.family_id) || !x.family_id ? l : [{ id: x.family_id, is_default: !!x.is_default_config }, ...l]; };
        const primary = (pid) => (by.get(pid) || {}).family_id;
        const wanted = famsOf(then), today = fams.filter((f) => (f.configs || []).includes(id)).map((f) => f.id);
        today.filter((fid) => !wanted.some((w) => w.id === fid)).forEach((fid) => {
          const f = fam(fid); f.configs = f.configs.filter((x) => x !== id);
          if (f.default_product_id === id) { f.default_product_id = nextDefault(fid, f.configs); if (primary(f.default_product_id) === fid) put(f.default_product_id, { is_default_config: true }); }
          st.families[fid] = f;
        });
        wanted.forEach((w) => {
          const f = fam(w.id), was = f.default_product_id, on = w.id === then.family_id ? !!then.is_default_config : !!w.is_default;
          if (!f.configs.includes(id)) f.configs.splice(w.order ? Math.min(w.order - 1, f.configs.length) : f.configs.length, 0, id);
          if (on && was !== id) { f.default_product_id = id; if (was && primary(was) === w.id) put(was, { is_default_config: false }); }
          else if (!on && was === id && f.configs.length > 1) { f.default_product_id = nextDefault(w.id, f.configs.filter((x) => x !== id)); if (primary(f.default_product_id) === w.id) put(f.default_product_id, { is_default_config: true }); }
          st.families[w.id] = f;
        });
        followCategoryPrices(st, cats, all, new Map([[id, then.price_from_eur]]));
      }, { href: `#/product/${encodeURIComponent(id)}`, site: productUrl(then) });
    } catch (e) { toast(e.message, { type: 'err' }); return; }
    await go(`#/history/${encodeURIComponent(id)}`);
    toast(`Version ${v.n} restored · the site shows it now`, { link: { label: 'View on site', href: productUrl(then) }, action: { label: 'Undo', fn: () => { r.undo(); go(location.hash); } } });
  }
  draw();
  void $$;
  const guard = tabGuard(() => (JSON.parse(localStorage.getItem(VER_KEY) || '{}')[id] || []).length);
  return { external: () => { if (guard.stale()) go(location.hash); } };
}

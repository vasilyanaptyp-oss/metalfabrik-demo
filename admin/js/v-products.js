/* Products: the admin's start screen (spec 4.5): quick actions, list with search and filters, items needing attention, recent changes. */
import { $, $$, esc, icon, img, hydrate, load, LE, money, store, thumbOf, ago, plural, can, keepHash } from './core.js';
import { modal, productSearch, statusBadge } from './ui.js';
import { inFamily } from './catalog.js';

export async function render(view, { q, go }) {
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Products<span class="ph__count" data-total></span></h1>
      <p class="ph__sub">Your whole catalogue. Click a product to change its name, photos, prices or translations.</p></div>
      </div>
    <nav class="quick" aria-label="Quick actions">
      <a class="btn btn--primary" href="#/product/new" title="New product or configuration">Add product ${icon('plus')}</a>
      ${can('prices') ? `<a class="btn" href="#/prices" title="By percentage, by category or with a price file">${icon('percent')} Update prices</a>` : ''}
      <a class="btn" href="#/blog/new" title="Write and publish">${icon('news')} New blog post</a>
      <button class="btn" type="button" data-projects title="Photos of real installations, in a product's gallery">${icon('images')} Add project photos</button>
      ${can('import') ? `<a class="btn" href="#/import" title="XLSX and CSV">${icon('swap')} Import / export</a>` : ''}
    </nav>
    <div class="split">
      <section class="panel" aria-label="Product list">
        <div class="toolbar">
          <div class="search">${icon('search')}<input class="input" type="search" placeholder="Search by SKU or name" aria-label="Search products by SKU or name" data-q></div>
          <select class="select" data-cat aria-label="Filter by category"><option value="">All categories</option></select>
          <select class="select" data-fam aria-label="Filter by family"><option value="">All families</option></select>
          <select class="select" data-st aria-label="Filter by status"><option value="">Any status</option><option value="published">Published</option><option value="draft">Draft</option></select>
        </div>
        <div class="filters-note" data-note hidden></div>
        <div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th class="thumb"><span class="sr">Photo</span></th><th>Product</th><th>Category</th><th>Family</th><th class="th-num">Price from</th><th>Status</th></tr></thead><tbody data-rows></tbody></table></div>
        <div class="cards" data-cards></div>
        <div class="empty" data-empty hidden><b>No products match</b><span>Try another SKU or clear the filters.</span><button class="btn" type="button" data-clear>Clear filters</button></div>
        <div class="more" data-more hidden><button class="btn" type="button">Show more</button></div>
      </section>
      <aside class="rail">
        <section class="panel"><div class="panel__head"><h2 class="panel__title">Needs attention</h2></div><div class="attn" data-attn><p class="muted small">Checking the catalogue…</p></div></section>
        <section class="panel"><div class="panel__head"><h2 class="panel__title">Recent changes</h2>${can('log') ? '<a class="small" href="#/log" style="margin-left:auto">All changes</a>' : ''}</div><ul class="log" data-log></ul></section>
      </aside>
    </div>`;

  const [prods, cats, fams] = await Promise.all([load('catalog'), load('categories'), load('families')]);
  const catName = new Map(cats.map((c) => [c.id, LE(c.name)]));
  const famName = new Map(fams.map((f) => [f.id, LE(f.name)]));
  const list = prods.filter((p) => !p._deleted);
  $('[data-total]', view).textContent = list.length;
  $('[data-cat]', view).insertAdjacentHTML('beforeend', cats.map((c) => `<option value="${esc(c.id)}">${esc(LE(c.name))}</option>`).join(''));
  $('[data-fam]', view).insertAdjacentHTML('beforeend', [...fams].sort((a, b) => LE(a.name).localeCompare(LE(b.name), 'en', { numeric: true })).map((f) => `<option value="${esc(f.id)}">${esc(LE(f.name))}</option>`).join(''));

  const state = { q: q.get('q') || '', cat: q.get('cat') || '', fam: q.get('fam') || '', st: q.get('status') || '', attn: q.get('attn') || '', limit: 50 };
  $('[data-q]', view).value = state.q; $('[data-cat]', view).value = state.cat; $('[data-fam]', view).value = state.fam; $('[data-st]', view).value = state.st;
  let attnSets = null;

  const syncHash = () => {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q); if (state.cat) p.set('cat', state.cat); if (state.fam) p.set('fam', state.fam); if (state.st) p.set('status', state.st); if (state.attn) p.set('attn', state.attn);
    const h = '#/products' + (p.toString() ? '?' + p : '');
    keepHash(h);
  };
  const filtered = () => {
    const s = state.q.trim().toLowerCase();
    return list.filter((p) => {
      if (s && !((p.sku || '').toLowerCase().includes(s) || LE(p.name).toLowerCase().includes(s) || LE(p.name, 'lv').toLowerCase().includes(s) || (p.variation_skus || []).some((v) => v.toLowerCase().includes(s)))) return false;
      if (state.cat && !(p.categories || []).includes(state.cat)) return false;
      if (state.fam && !inFamily(p, state.fam)) return false;
      const status = p.status === 'draft' ? 'draft' : 'published';
      if (state.st && status !== state.st) return false;
      if (state.attn && attnSets && attnSets[state.attn] && !attnSets[state.attn].ids.has(p.id)) return false;
      return true;
    });
  };
  const row = (p) => {
    const th = thumbOf((p.images || [])[0], (p.image_meta || [])[0]);
    const cs = p.categories || [];
    const href = `#/product/${encodeURIComponent(p.id)}`;
    return {
      tr: `<tr class="is-link" data-href="${href}"><td class="thumb">${img(th, { w: 88, h: 88 })}</td>
        <td><a class="pname" href="${href}">${esc(LE(p.name) || '(no name)')}</a><span class="psku">${esc(p.sku || 'no SKU')}</span></td>
        <td>${cs.length ? esc(catName.get(cs[0]) || cs[0]) + (cs.length > 1 ? ` <span class="muted small">+${cs.length - 1}</span>` : '') : '<span class="badge badge--err">None</span>'}</td>
        <td>${p.family_id ? esc(famName.get(p.family_id) || p.family_id) + ((p.families || []).length > 1 ? ` <span class="muted small">+${p.families.length - 1}</span>` : '') : '<span class="badge badge--err">None</span>'}</td>
        <td class="num">${money(p.price_from_eur)}</td><td>${statusBadge(p.status)}</td></tr>`,
      card: `<a class="pcard" href="${href}">${img(th, { w: 96, h: 96 })}<span class="pcard__main"><b>${esc(LE(p.name) || '(no name)')}</b><span class="psku">${esc(p.sku || 'no SKU')}</span><span class="small muted">${esc(catName.get(cs[0]) || '')}</span></span><span class="pcard__side"><b class="nowrap">${money(p.price_from_eur)}</b>${statusBadge(p.status)}</span></a>`,
    };
  };
  const draw = () => {
    const res = filtered();
    const shown = res.slice(0, state.limit).map(row);
    $('[data-rows]', view).innerHTML = shown.map((r) => r.tr).join('');
    $('[data-cards]', view).innerHTML = shown.map((r) => r.card).join('');
    $('[data-empty]', view).hidden = !!res.length;
    $('[data-more]', view).hidden = res.length <= state.limit;
    $('[data-more] button', view).textContent = `Show more (${res.length - state.limit} left)`;
    const note = $('[data-note]', view);
    const active = state.q || state.cat || state.fam || state.st || state.attn;
    note.hidden = !active;
    if (active) note.innerHTML = `<span>${plural(res.length, 'product')} found${state.attn && attnSets ? ` · <b>${esc(attnSets[state.attn].label)}</b>` : ''}</span><button class="link" type="button" data-clear>Clear filters</button>`;
    hydrate(view);
    syncHash();
  };
  view.addEventListener('click', (e) => {
    if (e.target.closest('[data-clear]')) {
      Object.assign(state, { q: '', cat: '', fam: '', st: '', attn: '', limit: 50 });
      $('[data-q]', view).value = ''; $('[data-cat]', view).value = ''; $('[data-fam]', view).value = ''; $('[data-st]', view).value = '';
      draw(); return;
    }
    const tr = e.target.closest('tr[data-href]');
    if (tr && !e.target.closest('a')) location.hash = tr.dataset.href;
  });
  $('[data-q]', view).addEventListener('input', (e) => { state.q = e.target.value; state.limit = 50; draw(); });
  $('[data-cat]', view).addEventListener('change', (e) => { state.cat = e.target.value; state.limit = 50; draw(); });
  $('[data-fam]', view).addEventListener('change', (e) => { state.fam = e.target.value; state.limit = 50; draw(); });
  $('[data-st]', view).addEventListener('change', (e) => { state.st = e.target.value; state.limit = 50; draw(); });
  $('[data-more] button', view).onclick = () => { state.limit += 50; draw(); };
  $('[data-projects]', view).onclick = () => pickProduct((p) => go(`#/product/${encodeURIComponent(p.id)}?section=projects`));
  draw();
  if (!state.q && window.matchMedia('(min-width: 961px)').matches) $('[data-q]', view).focus({ preventScroll: true });

  /* recent changes */
  const st = store.get();
  const log = st.log || [];
  $('[data-log]', view).innerHTML = log.length
    ? log.slice(0, 8).map((l) => `<li><span>${l.href ? `<a href="${esc(l.href)}">${esc(l.text)}</a>` : esc(l.text)}</span><time datetime="${esc(l.t)}">${l.by ? `${esc(l.by)} · ` : ''}${esc(ago(l.t))}${l.pid ? ` · <a href="#/history/${encodeURIComponent(l.pid)}?v=${l.n}">Compare</a>` : ''}${l.site ? ` · <a href="${esc(l.site)}" target="_blank" rel="noopener">View on site</a>` : ''}</time></li>`).join('')
    : '<li class="muted">No changes yet. Everything you save appears here.</li>';

  /* items needing attention: real counts from the full catalogue */
  const full = await load('products');
  if (!view.isConnected) return;
  const live = full.filter((p) => !p._deleted);
  /* a SKU used by two different products, or twice among one product's variations (the default variation may share the parent SKU) */
  const skuCount = new Map();
  live.forEach((p) => new Set([p.sku, ...(p.variations || []).map((v) => v.sku)].filter(Boolean)).forEach((s) => skuCount.set(s, (skuCount.get(s) || 0) + 1)));
  const dupInside = (p) => { const v = (p.variations || []).map((x) => x.sku).filter(Boolean); return new Set(v).size !== v.length; };
  const sets = {
    lv: { label: 'Missing LV translation', hint: 'name or description', ids: new Set(live.filter((p) => !LE(p.name, 'lv').trim() || !(String((p.description || {}).lv || '').trim() || ((p.description_blocks || {}).lv || []).length)).map((p) => p.id)) },
    nocat: { label: 'No category or family', hint: 'not shown on the site', ids: new Set(live.filter((p) => !(p.categories || []).length || !p.family_id).map((p) => p.id)) },
    varsku: { label: 'Variation without SKU', hint: 'cannot be saved', ids: new Set(live.filter((p) => (p.variations || []).some((v) => !String(v.sku || '').trim())).map((p) => p.id)) },
    dup: { label: 'Duplicate SKU', hint: 'must be unique', ids: new Set(live.filter((p) => dupInside(p) || [p.sku, ...(p.variations || []).map((v) => v.sku)].some((s) => s && skuCount.get(s) > 1)).map((p) => p.id)) },
    noprice: { label: 'No price', hint: 'hidden from price lists', ids: new Set(live.filter((p) => !(Number(p.price_from_eur) > 0)).map((p) => p.id)) },
    draft: { label: 'Drafts', hint: 'not on the site yet', ids: new Set(live.filter((p) => p.status === 'draft').map((p) => p.id)) },
  };
  attnSets = sets;
  $('[data-attn]', view).innerHTML = Object.entries(sets).map(([k, s]) => s.ids.size
    ? `<a href="#/products?attn=${k}" data-attn-k="${k}" class="${k === 'varsku' || k === 'dup' ? 'is-err' : ''}"><span class="dot${k === 'varsku' || k === 'dup' ? ' dot--err' : ''}"></span><span>${esc(s.label)}<br><span class="small muted">${esc(s.hint)}</span></span><span class="num">${s.ids.size}</span></a>`
    : `<div><span class="dot dot--ok"></span><span>${esc(s.label)}<br><span class="small muted">none</span></span><span class="num muted">0</span></div>`).join('');
  $('[data-attn]', view).addEventListener('click', (e) => {
    const a = e.target.closest('[data-attn-k]'); if (!a) return;
    e.preventDefault();
    Object.assign(state, { q: '', cat: '', fam: '', st: '', attn: a.dataset.attnK, limit: 50 });
    $('[data-q]', view).value = ''; $('[data-cat]', view).value = ''; $('[data-fam]', view).value = ''; $('[data-st]', view).value = '';
    draw();
    $('.panel', view).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  if (state.attn) draw();
  return null;
}

/* small "which product?" dialog (Add project photos) */
export function pickProduct(onPick) {
  const body = document.createElement('div');
  body.className = 'stack';
  body.innerHTML = `<p class="muted">Project photos are the real installations shown under the product. Find the product first.</p><div class="field"><label for="pp-q">Product (SKU or name)</label><div><input class="input" id="pp-q" placeholder="For example 11210.SOLAR" autocomplete="off"></div></div>`;
  const md = modal({ title: 'Add project photos', body, foot: '<button class="btn" type="button" data-c>Cancel</button>' });
  md.foot.querySelector('[data-c]').onclick = () => md.close();
  productSearch($('#pp-q', body), { onPick: (p) => { md.close(); onPick(p); } });
}

/* Translations: per language, which texts of the catalogue are filled, missing or synced; one click opens the product in that language. */
import { $, $$, esc, icon, img, hydrate, load, LE, L, thumbOf, plural } from './core.js';
import { segmented, bindSeg } from './ui.js';
import { trRows, cellState, summary } from './tr.js';

export async function render(view, { q }) {
  const [prods, cats, posts, pages] = await Promise.all([load('products'), load('categories'), load('blog'), load('pages')]);
  const live = prods.filter((p) => !p._deleted);
  const state = { lang: q.get('lang') === 'en' ? 'en' : 'lv', all: q.get('all') === '1', limit: 40 };
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Translations</h1>
      <p class="ph__sub">Each product is one record with a text field per language. Here you see, per language, what is filled and what is missing. Prices, photos, categories and files are <b>synced</b>: the same in every language, edited once.</p></div>
      <div class="ph__actions">${segmented('Language', [['en', 'English (EN)'], ['lv', 'Latvian (LV)']], state.lang)}</div></div>
    <div class="trcov" data-cov></div>
    <section class="panel"><div class="panel__head"><h2 class="panel__title" data-ttl></h2><span class="grow"></span>
      <label class="switch small"><input type="checkbox" data-all ${state.all ? 'checked' : ''}><span class="switch__ui"></span>Show complete products too</label></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th class="thumb hide-sm"><span class="sr">Photo</span></th><th>Product</th><th>Filled</th><th>Missing</th><th class="hide-sm"><span class="sr">Action</span></th></tr></thead><tbody data-rows></tbody></table></div>
      <div class="empty" data-empty hidden><b>Nothing missing</b><span>Every product text exists in this language.</span></div>
      <div class="more" data-more hidden><button class="btn" type="button">Show more</button></div></section>
    <section class="panel" style="margin-top:1rem"><div class="panel__head"><h2 class="panel__title">Other texts</h2></div><div class="panel__body" data-other></div></section>`;

  const stat = live.map((p) => ({ p, rows: trRows(p).rows }));
  const draw = () => {
    const l = state.lang, LG = l.toUpperCase();
    const count = (key) => { let n = 0, of = 0; stat.forEach(({ rows }) => { const r = rows.find((x) => x.key === key); if (!r || cellState(r, l) === 'none') return; n += r[l].n; of += r[l].of; }); return { n, of }; };
    const card = (label, c, href) => { const pc = c.of ? Math.round((c.n / c.of) * 100) : 100; return `<div><span class="small muted">${esc(label)}</span><b>${c.n.toLocaleString('en-US')} <span class="of">of ${c.of.toLocaleString('en-US')}</span></b><span class="bar" aria-hidden="true"><i class="${pc < 90 ? 'is-low' : ''}" style="width:${pc}%"></i></span>${href ? `<a class="small" href="${href}">${pc < 100 ? `Show the ${(c.of - c.n).toLocaleString('en-US')} missing` : 'All filled'}</a>` : ''}</div>`; };
    $('[data-cov]', view).innerHTML = [
      card(`Product names ${LG}`, count('name')), card(`Descriptions ${LG}`, count('desc')),
      card(`Option names and values ${LG}`, ((a, b) => ({ n: a.n + b.n, of: a.of + b.of }))(count('opt'), count('val'))), card(`Photo alt texts ${LG}`, count('alt')),
    ].join('');
    const list = stat.map((x) => ({ ...x, sm: summary(x.p, l) })).filter((x) => state.all || x.sm.missing.length).sort((a, b) => b.sm.missing.length - a.sm.missing.length);
    $('[data-ttl]', view).textContent = state.all ? `All products (${live.length})` : `${plural(list.length, 'product')} with missing ${LG} texts`;
    $('[data-rows]', view).innerHTML = list.slice(0, state.limit).map(({ p, sm }) => {
      const href = `#/product/${encodeURIComponent(p.id)}?lang=${l}&section=translations`;
      return `<tr class="is-link" data-href="${href}"><td class="thumb hide-sm">${img(thumbOf((p.images || [])[0], (p.image_meta || [])[0]), { w: 88, h: 88 })}</td>
        <td><a class="pname" href="${href}">${esc(LE(p.name) || '(no name)')}</a><span class="psku">${esc(p.sku || '')}</span></td>
        <td class="nowrap">${sm.missing.length ? `<span class="badge badge--warn">${sm.filled} of ${sm.total}</span>` : `<span class="badge badge--ok">${icon('check', 'icon--sm')} ${sm.total} of ${sm.total}</span>`}</td>
        <td><span class="trmini">${sm.missing.map((r) => `<span class="badge badge--warn">${esc(r.label)}${r[l].of > 1 ? ` ${r[l].of - r[l].n} of ${r[l].of}` : ''}</span>`).join('') || '<span class="muted small">Nothing missing</span>'}</span></td>
        <td class="num hide-sm"><a class="btn btn--sm" href="${href}">${icon('translate', 'icon--sm')} Open in ${LG}</a></td></tr>`;
    }).join('');
    $('[data-empty]', view).hidden = !!list.length;
    $('[data-more]', view).hidden = list.length <= state.limit;
    const cN = cats.filter((c) => !c._deleted && !L(c.name, l).trim()).length;
    const bN = posts.filter((b) => !b._deleted && !(l === 'en' ? L(b.title, 'en') : (b.has_lv || L(b.title, 'lv')))).length;
    const gN = pages.filter((g) => (l === 'lv' ? g.lv_fallback_en : !L(g.title, 'en'))).length;
    const line = (label, n, total, href) => `<a class="oitem" href="${href}" style="text-decoration:none;color:inherit"><span class="grow"><b>${esc(label)}</b><span class="small muted" style="display:block">${n ? `${n} of ${total} without ${LG} text` : `All ${total} have ${LG} text`}</span></span>${n ? `<span class="badge badge--warn">${n} missing</span>` : `<span class="badge badge--ok">${icon('check', 'icon--sm')} Filled</span>`}${icon('chevr', 'icon--sm')}</a>`;
    $('[data-other]', view).innerHTML = `<div class="olist">${line('Category names', cN, cats.filter((c) => !c._deleted).length, '#/categories')}${line('Blog posts', bN, posts.filter((b) => !b._deleted).length, '#/blog')}${line('Footer pages', gN, pages.length, '#/pages')}</div>
      <p class="field__hint" style="margin-top:.75rem">Missing ${LG} text is never left blank on the site: the page shows the English text until a translation is added.</p>`;
    hydrate(view);
    const h = `#/translations?lang=${l}${state.all ? '&all=1' : ''}`;
    if (location.hash !== h) history.replaceState(null, '', h);
  };
  bindSeg($('.ph__actions .seg', view), (v) => { state.lang = v; state.limit = 40; draw(); });
  $('[data-all]', view).onchange = (e) => { state.all = e.target.checked; state.limit = 40; draw(); };
  $('[data-more] button', view).onclick = () => { state.limit += 40; draw(); };
  view.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a')) location.hash = tr.dataset.href; });
  draw();
  void $$;
  return null;
}

/* Prices: bulk update by % (all, one category, one family) or by a price file (XLSX or CSV), with a preview old -> new before applying. */
import { $, $$, esc, icon, load, LE, money, round2, store, plural } from './core.js';
import { toast, confirmDialog, dropzone, pickFiles } from './ui.js';
import { col } from './csv.js';
import { readTable, TABLE_ACCEPT } from './table.js';
import { skuReader } from './importer.js';
import { inFamily } from './catalog.js';

const rounders = { none: (x) => round2(x), euro: (x) => Math.round(x), five: (x) => Math.round(x / 5) * 5 };
export async function render(view, { q }) {
  const [prods, cats, fams] = await Promise.all([load('products'), load('categories'), load('families')]);
  const live = prods.filter((p) => !p._deleted);
  const catName = (id) => LE((cats.find((c) => c.id === id) || {}).name) || id;
  const tab = q.get('tab') === 'csv' ? 'csv' : 'pct';
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Prices</h1><p class="ph__sub">Change many prices at once. Nothing changes until you have seen the preview and pressed Apply. All prices are in EUR excluding VAT.</p></div></div>
    <section class="panel"><div class="tabs" role="tablist"><button type="button" role="tab" data-tab="pct" aria-selected="${tab === 'pct'}">By percentage</button><button type="button" role="tab" data-tab="csv" aria-selected="${tab === 'csv'}">Upload a price file</button></div>
      <div class="panel__body" data-pane="pct" ${tab === 'pct' ? '' : 'hidden'}>
        <div class="grid2">
          <div class="field"><label for="pr-scope">Which products</label><select class="select" id="pr-scope"><option value="all">All products (${live.length})</option><option value="cat" selected>One category</option><option value="fam">One product family</option></select></div>
          <div class="field" data-w="cat"><label for="pr-cat">Category</label><select class="select" id="pr-cat">${cats.filter((c) => !c._deleted).map((c) => `<option value="${esc(c.id)}">${esc(LE(c.name))} (${live.filter((p) => (p.categories || []).includes(c.id)).length})</option>`).join('')}</select></div>
          <div class="field" data-w="fam" hidden><label for="pr-fam">Family</label><select class="select" id="pr-fam">${[...fams].sort((a, b) => LE(a.name).localeCompare(LE(b.name), 'en', { numeric: true })).map((f) => `<option value="${esc(f.id)}">${esc(LE(f.name))}</option>`).join('')}</select></div>
        </div>
        <div class="grid3" style="margin-top:1rem">
          <div class="field"><label for="pr-dir">Change</label><select class="select" id="pr-dir"><option value="up">Increase by</option><option value="down">Decrease by</option></select></div>
          <div class="field"><label for="pr-pct">Percent</label><div class="affix affix--end"><input class="input input--price" id="pr-pct" inputmode="decimal" value="5"><span>%</span></div></div>
          <div class="field"><label for="pr-round">Rounding</label><select class="select" id="pr-round"><option value="euro">To whole euros</option><option value="none">Keep cents (0.00)</option><option value="five">To 5 euros</option></select></div>
        </div>
        <p class="field__hint" style="margin-top:.75rem">Variation prices and option price differences change by the same percentage, so the product page shows the new price for every configuration.</p>
        <div class="row" style="margin-top:1rem"><button class="btn btn--primary" type="button" data-preview>Preview changes ${icon('eye')}</button></div>
      </div>
      <div class="panel__body stack" data-pane="csv" ${tab === 'csv' ? '' : 'hidden'}>
        <p>Use the price template: one row per SKU (product or variation) with its new price. Rows you leave out keep their price.</p>
        <div class="row"><a class="btn" href="../admin-demo/templates/price-update.csv" download>${icon('download')} Download price template (CSV, ${live.reduce((n, p) => n + 1 + (p.variations || []).length, 0).toLocaleString('en-US')} SKUs)</a><a class="link small" href="#/import">Excel version: Import / export</a></div>
        <div class="drop" data-drop><span class="drop__ic">${icon('upload')}</span><span class="drop__txt"><b>Upload your price file</b>Excel or CSV with the columns SKU and Regular price EUR excl. VAT.</span><button class="btn btn--primary" type="button" data-upcsv>Choose file ${icon('upload')}</button></div>
      </div></section>
    <div data-result></div>`;

  $$('[data-tab]', view).forEach((b) => b.onclick = () => { $$('[data-tab]', view).forEach((x) => x.setAttribute('aria-selected', String(x === b))); $$('[data-pane]', view).forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.tab; }); $('[data-result]', view).innerHTML = ''; });
  const scope = $('#pr-scope', view);
  scope.onchange = () => { $('[data-w="cat"]', view).hidden = scope.value !== 'cat'; $('[data-w="fam"]', view).hidden = scope.value !== 'fam'; };
  if (q.get('cat')) { scope.value = 'cat'; $('#pr-cat', view).value = q.get('cat'); }

  /* ------------------------------------------------ percentage */
  $('[data-preview]', view).onclick = () => {
    const pct = Number(String($('#pr-pct', view).value).replace(',', '.'));
    if (!(pct > 0 && pct < 100)) { toast('Enter a percentage between 0 and 100.', { type: 'err' }); $('#pr-pct', view).focus(); return; }
    const f = $('#pr-dir', view).value === 'down' ? 1 - pct / 100 : 1 + pct / 100;
    const R = rounders[$('#pr-round', view).value];
    const sc = scope.value, cid = $('#pr-cat', view).value, fid = $('#pr-fam', view).value;
    const target = live.filter((p) => sc === 'all' || (sc === 'cat' && (p.categories || []).includes(cid)) || (sc === 'fam' && inFamily(p, fid)));
    const where = sc === 'all' ? 'all products' : sc === 'cat' ? catName(cid) : LE((fams.find((x) => x.id === fid) || {}).name);
    const plan = target.map((p) => {
      const vp = {}; (p.variations || []).forEach((v) => { if (v.price_eur != null && v.sku) vp[v.sku] = R(Number(v.price_eur) * f); });
      const ap = {};
      (p.attributes || []).forEach((a) => (a.values || []).forEach((v) => {
        const k = (a.key || LE(a.name)) + '|' + (v.value || LE(v.label)); const x = {};
        if (v.price_delta) x.price_delta = R(Number(v.price_delta) * f);
        if (v.price_with != null) x.price_with = R(Number(v.price_with) * f);
        if (Object.keys(x).length) ap[k] = x;
      }));
      return { p, old: p.price_from_eur, neu: p.price_from_eur != null ? R(Number(p.price_from_eur) * f) : null, vp, ap, nv: Object.keys(vp).length };
    }).filter((x) => x.old != null);
    showPlan({ plan, label: `Prices ${f > 1 ? '+' : '−'}${pct} % on ${where}`, factor: f, scopeCat: sc === 'cat' ? cid : sc === 'all' ? '*' : null, R, where });
  };

  function showPlan({ plan, label, factor, scopeCat, R, where, csvRows = null }) {
    const res = $('[data-result]', view);
    const nPrices = plan.reduce((n, x) => n + 1 + x.nv, 0);
    const errs = csvRows ? csvRows.filter((r) => r.status === 'error') : [];
    if (!plan.length && !errs.length) { res.innerHTML = '<div class="panel" style="margin-top:1rem"><div class="empty"><b>No prices to change</b><span>No product in this selection has a price.</span></div></div>'; return; }
    res.innerHTML = `<section class="panel" style="margin-top:1rem"><div class="panel__head"><h2 class="panel__title">Preview: ${esc(label)}</h2></div><div class="panel__body stack">
      <div class="stat"><div><b>${plan.length}</b><span>products change</span></div><div><b>${nPrices.toLocaleString('en-US')}</b><span>prices incl. variations</span></div>
        ${csvRows ? `<div class="${errs.length ? 'is-err' : 'is-ok'}"><b>${errs.length}</b><span>rows with errors, skipped</span></div><div><b>${csvRows.filter((r) => r.status === 'same').length}</b><span>rows without change</span></div>` : `<div><b>${money(plan[0] ? plan[0].old : 0)} → ${money(plan[0] ? plan[0].neu : 0)}</b><span>example: ${esc(plan[0] ? plan[0].p.sku : '')}</span></div><div><b>${factor > 1 ? '+' : '−'}${Math.round(Math.abs(factor - 1) * 1000) / 10} %</b><span>${esc(where)}</span></div>`}</div>
      ${errs.length ? `<div class="alert alert--err">${icon('warn')}<div><b>${errs.length} row${errs.length > 1 ? 's' : ''} cannot be used.</b><ul>${errs.slice(0, 8).map((r) => `<li>Line ${r.line}: ${esc(r.msg)}</li>`).join('')}</ul></div></div>` : ''}
      <div class="row"><button class="btn btn--primary" type="button" data-apply ${plan.length ? '' : 'disabled'}>${icon('check')} Apply to ${plural(plan.length, 'product')}</button><button class="btn" type="button" data-cancel>Cancel</button></div>
      <div class="tbl-wrap"><table class="tbl pr-tbl"><thead><tr><th>Product</th><th>SKU</th><th class="th-num">Price from</th><th class="th-num">Variations</th></tr></thead><tbody>
        ${plan.slice(0, 60).map((x) => `<tr><td>${esc(LE(x.p.name))}</td><td class="psku">${esc(x.p.sku)}</td><td class="num"><del>${money(x.old)}</del> → <ins>${money(x.neu)}</ins></td><td class="num">${x.nv ? plural(x.nv, 'price') : 'none'}</td></tr>`).join('')}
        ${plan.length > 60 ? `<tr><td colspan="4" class="muted">… and ${plan.length - 60} more products</td></tr>` : ''}</tbody></table></div></div></section>`;
    res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('[data-cancel]', res).onclick = () => { res.innerHTML = ''; };
    $('[data-apply]', res).onclick = async () => {
      if (!(await confirmDialog({ title: 'Apply the new prices?', body: `${plural(plan.length, 'product')} and ${nPrices.toLocaleString('en-US')} prices change on the site right away. You can undo right after.`, ok: 'Apply prices' }))) return;
      let r;
      try {
        r = store.save(`${label} (${plural(plan.length, 'product')})`, (st) => {
          st.products = st.products || {};
          plan.forEach((x) => {
            const prev = st.products[x.p.id] || {};
            const pt = Object.assign({}, prev, { price_from_eur: x.neu });
            if (x.nv) {
              pt.variation_prices = Object.assign({}, prev.variation_prices || {}, x.vp);
              if (prev.variations) pt.variations = prev.variations.map((v) => (v.sku && x.vp[v.sku] != null ? Object.assign({}, v, { price_eur: x.vp[v.sku] }) : v));
            }
            if (x.ap && Object.keys(x.ap).length) pt.value_prices = Object.assign({}, prev.value_prices || {}, x.ap);
            st.products[x.p.id] = pt;
          });
          /* category "from" prices */
          st.categories = st.categories || {};
          const changedIds = new Set(plan.map((x) => x.p.id));
          const newPrice = new Map(plan.map((x) => [x.p.id, x.neu]));
          cats.filter((c) => !c._deleted).forEach((c) => {
            const inCat = live.filter((p) => (p.categories || []).includes(c.id));
            if (!inCat.some((p) => changedIds.has(p.id)) || c.price_from_eur == null) return;
            const before = Math.min(...inCat.map((p) => Number(p.price_from_eur)).filter((v) => v > 0));
            const after = Math.min(...inCat.map((p) => Number(newPrice.has(p.id) ? newPrice.get(p.id) : p.price_from_eur)).filter((v) => v > 0));
            let nv = null;
            if (factor && (scopeCat === '*' || scopeCat === c.id)) nv = R(Number(c.price_from_eur) * factor);
            else if (Number(c.price_from_eur) === before) nv = after;
            if (nv != null && nv !== Number(c.price_from_eur)) st.categories[c.id] = Object.assign({}, st.categories[c.id] || {}, { price_from_eur: nv });
          });
        }, { href: '#/prices', site: scopeCat && scopeCat !== '*' ? `../category.html?c=${encodeURIComponent((cats.find((c) => c.id === scopeCat) || {}).slug || scopeCat)}` : '../categories.html' });
      } catch (e) { toast(e.message, { type: 'err' }); return; }
      res.innerHTML = `<div class="alert alert--ok" style="margin-top:1rem">${icon('checkc')}<span class="grow"><b>Prices updated.</b> ${plural(plan.length, 'product')} now show their new price on the site.</span></div>`;
      const href = scopeCat && scopeCat !== '*' ? `../category.html?c=${encodeURIComponent((cats.find((c) => c.id === scopeCat) || {}).slug || scopeCat)}` : '../categories.html';
      toast(`Prices updated on ${plural(plan.length, 'product')}`, { action: { label: 'Undo', fn: () => { r.undo(); res.innerHTML = ''; toast('Prices restored'); } } });
      setTimeout(() => toast('Check the result on the site', { link: { label: 'View on site', href } }), 400);
    };
  }

  /* ------------------------------------------------ CSV */
  const index = new Map();
  live.forEach((p) => { if (p.sku) index.set(p.sku, { p }); (p.variations || []).forEach((v) => { if (v.sku && !index.has(v.sku)) index.set(v.sku, { p, v }); }); });
  const skus = skuReader(); [...index.keys()].forEach((s) => skus.learn(s));
  async function runCsv(file) {
    let table; try { table = await readTable(file); } catch (e) { toast(e.message, { type: 'err' }); return; }
    const sheet = table.sheets.find((s) => { const h = s.rows[0] || []; return col(h, 'variation sku', 'sku') >= 0 && col(h, 'regular price', 'price') >= 0; }) || table.sheets[0];
    const rows = sheet.rows;
    const head = rows[0] || [];
    const iS = col(head, 'variation sku', 'sku'), iP = col(head, 'regular price', 'price');
    if (iS < 0 || iP < 0) { toast('The file needs the columns “SKU” and “Regular price EUR excl. VAT”.', { type: 'err' }); return; }
    const seen = new Set(), out = [], per = new Map();
    rows.slice(1).forEach((r, k) => {
      const S = skus.read(String(r[iS] || '').trim(), !!(sheet.isNum && sheet.isNum(k + 1, iS)));   /* a SKU that Excel shortened (11210.150 -> 11210.15) is recognised */
      const line = k + 2, sku = S.sku, raw = String(r[iP] || '').trim();
      if (!sku && !raw) return;
      let status = 'update', msg = '';
      const hit = index.get(sku);
      if (!sku) { status = 'error'; msg = 'SKU is missing.'; }
      else if (S.err) { status = 'error'; msg = S.err; }
      else if (seen.has(sku)) { status = 'error'; msg = `SKU ${sku} appears twice in the file.`; }
      else if (!hit) { status = 'error'; msg = `SKU ${sku} does not exist in the catalogue.`; }
      else if (!/^\d+(\.\d{1,2})?$/.test(raw)) { status = 'error'; msg = `Price “${raw}” for ${sku} is not in the 0.00 format.`; }
      seen.add(sku);
      if (status !== 'error') {
        const old = hit.v ? hit.v.price_eur : hit.p.price_from_eur;
        if (Number(old) === Number(raw)) status = 'same';
        else {
          const e = per.get(hit.p.id) || { p: hit.p, vp: {}, from: null };
          if (hit.v) e.vp[sku] = Number(raw); else { e.from = Number(raw); const dv = (hit.p.variations || []).find((v) => v.sku === sku); if (dv) e.vp[sku] = Number(raw);
            /* all variations have other SKUs: they move by the same amount, as in the product editor and in Import */
            else if (old != null) (hit.p.variations || []).forEach((v) => { if (v.sku && v.price_eur != null) e.vp[v.sku] = Math.max(0, round2(Number(v.price_eur) + Number(raw) - Number(old))); }); }
          per.set(hit.p.id, e);
        }
      }
      out.push({ line, sku, status, msg });
    });
    const plan = [...per.values()].map((e) => {
      let neu = e.from;
      if (neu == null) {
        const prices = (e.p.variations || []).map((v) => (e.vp[v.sku] != null ? e.vp[v.sku] : v.price_eur)).filter((x) => x > 0);
        const base = (e.p.variations || []).find((v) => v.sku === e.p.sku);
        neu = base && e.vp[base.sku] != null ? e.vp[base.sku] : prices.length ? Math.min(...prices) : e.p.price_from_eur;
      }
      return { p: e.p, old: e.p.price_from_eur, neu, vp: e.vp, ap: null, nv: Object.keys(e.vp).length };
    });
    showPlan({ plan, label: `Price file ${file.name}`, factor: null, scopeCat: null, R: round2, where: file.name, csvRows: out });
  }
  $('[data-upcsv]', view).onclick = async () => { const f = await pickFiles({ accept: TABLE_ACCEPT, multiple: false }); if (f[0]) runCsv(f[0]); };
  dropzone($('[data-drop]', view), (f) => runCsv(f[0]));
  return null;
}

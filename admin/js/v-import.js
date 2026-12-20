/* Import / export: download templates or the current catalogue, upload a CSV, preview with validation, apply valid rows. */
import { $, $$, esc, icon, load, LE, money, store, plural, uid, slugify, round2 } from './core.js';
import { toast, confirmDialog, dropzone, pickFiles } from './ui.js';
import { parseCSV, readFile, col, toCSV, download } from './csv.js';

const TPL = '../admin-demo/templates/';
export async function render(view) {
  const [prods, cats] = await Promise.all([load('products'), load('categories')]);
  const live = prods.filter((p) => !p._deleted);
  const nVar = live.reduce((n, p) => n + (p.variations || []).length, 0);
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Import / export</h1><p class="ph__sub">Update many products with a spreadsheet. Products are matched by ID or SKU, variations by their own SKU; empty cells keep the current value. Translations are never created as duplicate products.</p></div></div>
    <div class="grid2">
      <section class="panel"><div class="panel__head"><h2 class="panel__title">1. Export</h2></div><div class="panel__body stack">
        <p class="muted">The templates are built from your real catalogue: ${plural(live.length, 'product')}, ${nVar.toLocaleString('en-US')} variations.</p>
        <div class="olist">
          ${[['products.csv', 'Products', 'all fields: names EN/LV, categories, family, price, attributes, images, downloads'], ['variations.csv', 'Variations', 'SKU, price, weight, size and attribute values of every variation'], ['price-update.csv', 'Price update', 'SKU and price only: the quickest way to change prices'], ['families.csv', 'Families', 'which configurations belong together, order, default'], ['seo.csv', 'SEO', 'URL slug, SEO title, meta description per language'], ['metalfabrik-templates.xlsx', 'All templates in one Excel file', 'the same sheets for Excel']].map(([f, t, d]) => `<a class="oitem" href="${TPL}${f}" download style="text-decoration:none;color:inherit"><span class="dl__ext">${f.split('.').pop()}</span><span class="grow"><b>${t}</b><span class="small muted" style="display:block;white-space:normal">${d}</span></span>${icon('download')}</a>`).join('')}
        </div>
        <button class="btn" type="button" data-exp style="justify-self:start">${icon('download')} Export the current catalogue (with your changes)</button></div></section>
      <section class="panel"><div class="panel__head"><h2 class="panel__title">2. Import</h2></div><div class="panel__body stack">
        <div class="drop" data-drop><span class="drop__ic">${icon('upload')}</span><span class="drop__txt"><b>Upload a CSV file</b>The file is checked first: nothing changes before you press Import.</span><button class="btn btn--primary" type="button" data-up>Choose CSV file ${icon('upload')}</button></div>
        <div class="row"><button class="btn" type="button" data-example>${icon('file')} Try the example file with errors</button><a class="link small" href="${TPL}import-example-with-errors.csv" download>download it</a></div>
        <p class="field__hint">Excel files: save as CSV (UTF-8) first. Prices use the 0.00 format with a dot. Categories are separated by “|”.</p></div></section>
    </div>
    <div data-result></div>`;

  /* index of the live catalogue */
  const skuIdx = new Map(), idIdx = new Map();
  live.forEach((p) => { if (p.sku) skuIdx.set(p.sku, { kind: 'product', p }); (p.variations || []).forEach((v) => { if (v.sku && !skuIdx.has(v.sku)) skuIdx.set(v.sku, { kind: 'variation', p, v }); }); const sid = (p.legacy && p.legacy.old_id) || p.sys_id; if (sid) idIdx.set(String(sid), p); });
  const catByName = new Map();
  cats.filter((c) => !c._deleted).forEach((c) => [c.id, c.slug, LE(c.name), LE(c.name, 'lv')].filter(Boolean).forEach((n) => catByName.set(String(n).toLowerCase(), c.id)));

  function validate(rows) {
    const head = rows[0] || [];
    const iID = col(head, 'id (system)', 'id'), iSKU = col(head, 'variation sku', 'sku'), iParent = col(head, 'parent sku'), iType = col(head, 'type');
    const iName = col(head, 'name en', 'name'), iNameLv = col(head, 'name lv'), iCats = col(head, 'categories'), iPrice = col(head, 'regular price'), iStatus = col(head, 'status');
    const seen = new Map(), out = [];
    rows.slice(1).forEach((r, k) => {
      const line = k + 2, get = (i) => (i >= 0 ? String(r[i] || '').trim() : '');
      const sku = get(iSKU), parent = get(iParent), id = get(iID), type = get(iType).toLowerCase(), name = get(iName), nameLv = get(iNameLv), catsRaw = get(iCats), price = get(iPrice);
      const msgs = []; let status = 'create', target = null, cs = [];
      const variation = type === 'variation' || !!parent;
      if (!sku && !id) msgs.push(['err', 'SKU is missing. Every product and variation needs its own SKU.']);
      if (sku) { if (seen.has(sku)) msgs.push(['err', `SKU ${sku} appears twice in this file (lines ${seen.get(sku)} and ${line}).`]); else seen.set(sku, line); }
      if (variation && sku && parent && sku === parent) msgs.push(['err', `Variation SKU ${sku} is the same as its parent SKU. A variation needs its own SKU.`]);
      if (variation && parent && !skuIdx.has(parent)) msgs.push(['err', `Parent SKU ${parent} does not exist in the catalogue.`]);
      if (id && idIdx.has(id)) { target = idIdx.get(id); status = 'update'; if (sku && sku !== target.sku && skuIdx.has(sku) && skuIdx.get(sku).p !== target) msgs.push(['err', `ID ${id} belongs to ${target.sku}, but SKU ${sku} belongs to another product.`]); }
      else if (sku && skuIdx.has(sku)) {
        const hit = skuIdx.get(sku);
        if (!variation && name && hit.kind === 'product' && name !== LE(hit.p.name) && !id) msgs.push(['err', `SKU ${sku} already belongs to “${LE(hit.p.name)}”. SKUs must be unique: use a new SKU, or the product's ID to rename it.`]);
        target = hit.p; status = 'update';
      } else if (id) msgs.push(['err', `No product has the ID ${id}.`]);
      if (price && !/^\d+(\.\d{1,2})?$/.test(price)) msgs.push(['err', `Price “${price}” is not in the 0.00 format (use a dot, no currency sign).`]);
      if (catsRaw) catsRaw.split('|').map((x) => x.trim()).filter(Boolean).forEach((c) => { const cid = catByName.get(c.toLowerCase()); if (!cid) msgs.push(['err', `Category “${c}” does not exist. Create it first or correct the name.`]); else cs.push(cid); });
      if (status === 'create' && sku && !variation) {
        if (!price) msgs.push(['warn', 'No price: the product is saved as a draft and stays off the site until it has one.']);
        if (!catsRaw) msgs.push(['warn', 'No category: the product is saved as a draft and stays off the site.']);
        if (!name) msgs.push(['err', 'A new product needs a name.']);
      }
      if (status === 'create' && variation && !msgs.some((m) => m[0] === 'err')) msgs.push(['err', 'New variations are added in the product editor (Options) so their attribute values are set correctly.']);
      if (status === 'update' && target) {
        const hit = skuIdx.get(sku);
        const oldPrice = hit && hit.kind === 'variation' ? hit.v.price_eur : target.price_from_eur;
        if (price && oldPrice != null && Number(price) !== Number(oldPrice)) msgs.push(['chg', `Price <del>${money(oldPrice)}</del> → <ins>${money(Number(price))}</ins>`]);
        if (name && !variation && name !== LE(target.name)) msgs.push(['chg', `Name <del>${esc(LE(target.name))}</del> → <ins>${esc(name)}</ins>`]);
        if (nameLv && nameLv !== LE(target.name, 'lv')) msgs.push(['chg', `LV name → <ins>${esc(nameLv)}</ins>`]);
        if (cs.length && cs.join('|') !== (target.categories || []).join('|')) msgs.push(['chg', `Categories → <ins>${esc(cs.map((c) => LE((cats.find((x) => x.id === c) || {}).name)).join(', '))}</ins>`]);
        const empty = r.filter((x) => String(x || '').trim() === '').length;
        if (empty) msgs.push(['info', `${empty} empty cell${empty > 1 ? 's' : ''}: current values kept.`]);
        if (!msgs.some((m) => m[0] === 'chg' || m[0] === 'err')) msgs.push(['info', 'Nothing to change.']);
      }
      if (msgs.some((m) => m[0] === 'err')) status = 'error';
      out.push({ line, sku, id, name: name || (target ? LE(target.name) : ''), nameLv, status, msgs, target, price, cs, variation, statusCol: iStatus >= 0 ? get(iStatus) : '' });
    });
    return out;
  }

  function show(rows, fileName) {
    const res = $('[data-result]', view);
    const c = { update: 0, create: 0, error: 0, warn: 0 };
    rows.forEach((r) => { c[r.status] = (c[r.status] || 0) + 1; if (r.msgs.some((m) => m[0] === 'warn')) c.warn++; });
    const ok = rows.filter((r) => r.status !== 'error' && r.msgs.some((m) => m[0] === 'chg' || r.status === 'create'));
    res.innerHTML = `<section class="panel" style="margin-top:1rem"><div class="panel__head"><h2 class="panel__title">Check of ${esc(fileName)}</h2><span class="muted small">${plural(rows.length, 'row')}</span></div><div class="panel__body stack">
      <div class="stat"><div class="is-ok"><b>${c.update}</b><span>products to update</span></div><div><b>${c.create}</b><span>new products (as drafts)</span></div><div class="is-err"><b>${c.error}</b><span>rows with errors, skipped</span></div><div class="is-warn"><b>${c.warn}</b><span>warnings</span></div></div>
      ${c.error ? `<div class="alert alert--err">${icon('warn')}<span><b>${plural(c.error, 'row')} with errors will not be imported.</b> Fix them in the file and upload it again, or import only the valid rows now.</span></div>` : `<div class="alert alert--ok">${icon('checkc')}<span>No errors found.</span></div>`}
      <div class="tbl-wrap"><table class="tbl imp-tbl"><thead><tr><th>Line</th><th>SKU</th><th>Product</th><th>Result</th><th>What happens</th></tr></thead><tbody>
        ${rows.map((r) => `<tr class="${r.status === 'error' ? 'row-err' : r.msgs.some((m) => m[0] === 'warn') ? 'row-warn' : ''}"><td class="num">${r.line}</td><td class="psku">${esc(r.sku || 'no SKU')}</td><td>${esc(r.name || '')}</td>
          <td>${r.status === 'error' ? '<span class="badge badge--err">Error</span>' : r.status === 'update' ? '<span class="badge badge--ok">Update</span>' : '<span class="badge badge--accent">Create</span>'}</td>
          <td><ul class="msgs">${r.msgs.filter(([t]) => r.status !== 'error' || t === 'err' || t === 'warn').map(([t, m]) => `<li class="${t === 'err' ? 'err' : t === 'warn' ? 'warn' : 'chg'}">${t === 'err' || t === 'warn' ? esc(m) : m}</li>`).join('')}</ul></td></tr>`).join('')}</tbody></table></div>
      <div class="row"><button class="btn btn--primary" type="button" data-run ${ok.length ? '' : 'disabled'}>${icon('check')} Import ${plural(ok.length, 'valid row')}</button><button class="btn" type="button" data-report>${icon('download')} Download error report</button><button class="btn btn--ghost" type="button" data-x>Cancel</button></div></div></section>`;
    res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('[data-x]', res).onclick = () => { res.innerHTML = ''; };
    $('[data-report]', res).onclick = () => download(fileName.replace(/\.csv$/i, '') + '-report.csv', toCSV([['Line', 'SKU', 'Result', 'Messages'], ...rows.map((r) => [r.line, r.sku, r.status, r.msgs.map((m) => m[1].replace(/<[^>]+>/g, '')).join(' | ')])]));
    $('[data-run]', res).onclick = async () => {
      if (!(await confirmDialog({ title: `Import ${plural(ok.length, 'row')}?`, body: `${rows.filter((r) => r.status === 'error').length ? 'Rows with errors are skipped. ' : ''}Updated products change on the site right away; new products are saved as drafts.`, ok: 'Import' }))) return;
      let created = 0, updated = 0;
      let r0;
      try {
        r0 = store.save(`Imported ${fileName}`, (st) => {
          st.products = st.products || {};
          ok.forEach((r) => {
            if (r.status === 'update' && r.target) {
              const prev = st.products[r.target.id] || {};
              const pt = Object.assign({}, prev);
              const hit = skuIdx.get(r.sku);
              if (r.price) {
                const pr = round2(Number(r.price));
                if (hit && hit.kind === 'variation' && hit.p === r.target) pt.variation_prices = Object.assign({}, pt.variation_prices || {}, { [r.sku]: pr });
                else { pt.price_from_eur = pr; const dv = (r.target.variations || []).find((v) => v.sku === r.target.sku); if (dv) pt.variation_prices = Object.assign({}, pt.variation_prices || {}, { [dv.sku]: pr }); }
                if (pt.variations && pt.variation_prices) pt.variations = pt.variations.map((v) => (pt.variation_prices[v.sku] != null ? Object.assign({}, v, { price_eur: pt.variation_prices[v.sku] }) : v));
              }
              if (r.name && !r.variation) pt.name = Object.assign({}, r.target.name, pt.name || {}, { en: r.name });
              if (r.nameLv) pt.name = Object.assign({}, r.target.name, pt.name || {}, { lv: r.nameLv });
              if (r.cs.length) pt.categories = r.cs;
              st.products[r.target.id] = pt; updated++;
            } else if (r.status === 'create') {
              const id = 'p-' + uid('');
              st.products[id] = { _new: true, id, sku: r.sku, slug: slugify(r.name || r.sku), status: 'draft', product_type: 'simple', name: { en: r.name, lv: r.nameLv || '' }, config_label: { en: '', lv: '' },
                price_from_eur: r.price ? round2(Number(r.price)) : null, categories: r.cs, family_id: '', families: [], images: [], image_meta: [], attributes: [], variations: [], description: { en: '', lv: '' }, description_blocks: { en: [], lv: [] }, downloads: {}, project_images: [], project_image_meta: [], related: [], tags: [], seo: {}, materials: [], palettes: [], specs: { en: [], lv: [] }, installation_text: { en: '', lv: '' }, price_note: 'excl. VAT' };
              created++;
            }
          });
        }, { href: '#/products' });
      } catch (e) { toast(e.message, { type: 'err' }); return; }
      res.innerHTML = `<div class="alert alert--ok" style="margin-top:1rem">${icon('checkc')}<span class="grow"><b>Import finished.</b> ${plural(updated, 'product')} updated${created ? `, ${plural(created, 'new product')} saved as draft${created > 1 ? 's' : ''} (add a family and photos, then publish)` : ''}. ${rows.filter((r) => r.status === 'error').length} row(s) with errors skipped.</span><a class="btn btn--sm" href="#/products${created ? '?status=draft' : ''}">Open products</a></div>`;
      toast(`Imported: ${updated} updated, ${created} created`, { action: { label: 'Undo', fn: () => { r0.undo(); res.innerHTML = ''; toast('Import undone'); } } });
    };
  }
  async function runText(text, name) { const rows = parseCSV(text); if (rows.length < 2) { toast('The file has no data rows.', { type: 'err' }); return; } show(validate(rows), name); }
  $('[data-up]', view).onclick = async () => { const f = await pickFiles({ accept: '.csv,text/csv', multiple: false }); if (f[0]) runText(await readFile(f[0]), f[0].name); };
  dropzone($('[data-drop]', view), async (f) => { if (!/\.csv$/i.test(f[0].name)) { toast('Please upload a .csv file (Excel: Save as CSV UTF-8).', { type: 'err' }); return; } runText(await readFile(f[0]), f[0].name); });
  $('[data-example]', view).onclick = async () => { const t = await (await fetch(TPL + 'import-example-with-errors.csv', { cache: 'no-store' })).text(); runText(t, 'import-example-with-errors.csv'); };
  $('[data-exp]', view).onclick = () => {
    const catN = (id) => LE((cats.find((c) => c.id === id) || {}).name) || id;
    const rows = [['ID (system)', 'Type', 'SKU', 'Slug', 'Status', 'Name EN', 'Name LV', 'Family', 'Configuration label EN', 'Categories (primary first)', 'Tags', 'Regular price EUR excl. VAT (from)', 'Images (1 main, 2 hover, 3-10 gallery)']];
    live.forEach((p) => rows.push([(p.legacy && p.legacy.old_id) || p.sys_id || '', p.product_type || 'simple', p.sku, p.slug, p.status === 'draft' ? 'draft' : 'publish', LE(p.name), LE(p.name, 'lv'), p.family_id || '', LE(p.config_label), (p.categories || []).map(catN).join('|'), (p.tags || []).join('|'), p.price_from_eur != null ? Number(p.price_from_eur).toFixed(2) : '', (p.images || []).filter((s) => !String(s).startsWith('mf-media:')).join('|')]));
    live.forEach((p) => (p.variations || []).forEach((v) => rows.push(['', 'variation', v.sku, '', v.enabled === false ? 'disabled' : 'publish', '', '', '', '', '', '', v.price_eur != null ? Number(v.price_eur).toFixed(2) : '', ''])));
    download(`metalfabrik-products-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(rows));
    toast(`Exported ${plural(live.length, 'product')} and their variations`);
  };
  return null;
}

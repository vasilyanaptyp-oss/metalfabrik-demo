/* Import / export: the current catalogue as Excel or CSV, usable as import templates; upload a file, check every row, then apply the valid ones. */
import { $, $$, esc, icon, load, store, plural, fmtDate, me, today } from './core.js';
import { toast, confirmDialog, dropzone, pickFiles, segmented, bindSeg } from './ui.js';
import { parseCSV, toCSV, download } from './csv.js';
import { writeXlsx } from './xlsx.js';
import { readTable, TABLE_ACCEPT } from './table.js';
import { plan, sheetsOf, sheetKind } from './importer.js';

const TPL = '../admin-demo/templates/';
const RESULT = { create: ['New', 'badge--accent'], update: ['Update', 'badge--ok'], same: ['No change', ''], error: ['Error', 'badge--err'] };
/* the files of the Export list: key, title, what is in it, the sheets of the Excel file */
const FILES = [
  ['products', 'Products', 'names and descriptions EN/LV, categories, family, price, options, photos, downloads, related products'],
  ['variations', 'Variations', 'SKU, price, weight, size and option values of every variation'],
  ['prices', 'Price update', 'SKU and price only: the quickest way to change prices'],
  ['descriptions', 'Descriptions', 'plain text EN and LV, no HTML needed'],
  ['seo', 'SEO', 'URL slug, SEO title and meta description per language'],
  ['families', 'Families', 'which configurations belong together, their order, the default'],
  ['fresh', 'New products', 'an empty template for adding products'],
];
const SHEET = { products: 'products', variations: 'variations', prices: 'price-update', descriptions: 'descriptions', seo: 'seo', families: 'families', fresh: 'new-products', howto: 'How to fill it in' };

export async function render(view) {
  const catalogue = async () => { const [prods, cats, fams] = await Promise.all([load('products'), load('categories'), load('families')]); return { prods, cats, fams: Array.isArray(fams) ? fams : [], media: store.get().media || {} }; };
  const cat0 = await catalogue();
  const live = cat0.prods.filter((p) => !p._deleted), nVar = live.reduce((n, p) => n + (p.variations || []).length, 0);
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Import / export</h1><p class="ph__sub">Update many products with an Excel or CSV file. Products are matched by ID or SKU, variations by their own SKU or their parent. Only the columns in the file change; empty cells keep the current value. EN and LV are columns of one product, so a translation never creates a duplicate.</p></div></div>
    <div class="grid2 grid2--imp">
      <section class="panel"><div class="panel__head"><h2 class="panel__title">1. Export</h2></div><div class="panel__body stack">
        <p class="muted">Your catalogue as it is now, with your changes: <span data-now>${plural(live.length, 'product')}, ${nVar.toLocaleString('en-US')} variations</span>. Each file can be edited and imported again.</p>
        <div class="oitem oitem--full"><span class="grow"><b>Full catalogue</b><span class="small muted">Excel file with the sheets products, variations, families and SEO</span></span><button class="btn btn--primary btn--sm" type="button" data-full>Export XLSX ${icon('download')}</button></div>
        <div class="olist">${FILES.map(([k, t, d]) => `<div class="oitem oitem--file"><span class="grow"><b>${t}</b><span class="small muted">${d}</span></span><span class="row"><button class="btn btn--sm" type="button" data-file="${k}" data-as="xlsx" aria-label="${t}: download as XLSX">XLSX</button><button class="btn btn--sm" type="button" data-file="${k}" data-as="csv" aria-label="${t}: download as CSV">CSV</button></span></div>`).join('')}</div></div></section>
      <section class="panel"><div class="panel__head"><h2 class="panel__title">2. Import</h2></div><div class="panel__body stack">
        <div class="drop" data-drop><span class="drop__ic">${icon('upload')}</span><span class="drop__txt"><b>Upload an Excel or CSV file</b>Every row is checked first: nothing changes before you press Import.</span><button class="btn btn--primary" type="button" data-up>Choose file ${icon('upload')}</button></div>
        <div class="row"><button class="btn" type="button" data-example>${icon('file')} Try the example file with errors</button><button class="link small" type="button" data-exfile>download it (XLSX)</button></div>
        <ul class="hints"><li>Prices in the format 0.00, categories separated by “|”.</li><li>A line break in a description starts a new paragraph.</li><li>Photos and downloads: a full https:// address or a file name from the media library.</li><li>Option values and options that do not exist yet are created.</li></ul></div></section>
      <section class="panel panel--log"><div class="panel__head"><h2 class="panel__title">Import log</h2></div><div data-log></div></section>
    </div>
    <div data-result></div>`;

  const drawLog = () => {
    const l = store.get().imports || [];
    load('products').then((all) => { const p = all.filter((x) => !x._deleted), el = $('[data-now]', view); if (el) el.textContent = `${plural(p.length, 'product')}, ${p.reduce((n, x) => n + (x.variations || []).length, 0).toLocaleString('en-US')} variations`; });
    $('[data-log]', view).innerHTML = l.length ? `<div class="tbl-wrap"><table class="tbl log-tbl log-tbl--imp"><thead><tr><th>When</th><th>Who</th><th>File</th><th>Rows</th></tr></thead><tbody>${l.map((x) => `<tr><td class="nowrap">${esc(fmtDate(x.t))}<span class="small muted" style="display:block">${esc(new Date(x.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</span></td><td class="nowrap">${esc(x.by)}</td><td style="overflow-wrap:anywhere">${esc(x.file)}</td><td>${[[x.create, 'new'], [x.update, 'updated'], [x.error, 'with errors, skipped'], [x.same, 'without change']].filter(([n]) => n).map(([n, w]) => `${n.toLocaleString('en-US')} ${w}`).join(', ')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="panel__body muted small">No imports yet. Every import is listed here with its file, the person and the result.</p>';
  };
  drawLog();

  /* ------------------------------------------------------------ export */
  const save = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const xlsx = async (keys, data, name) => save(await writeXlsx(keys.map((k) => ({ name: SHEET[k], rows: data[k] }))), name);
  view.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-file], [data-full]'); if (!b) return;
    b.disabled = true;
    try {
      const data = sheetsOf(await catalogue()), day = today();
      if (b.matches('[data-full]')) { await xlsx(['products', 'variations', 'families', 'seo'], data, `metalfabrik-catalogue-${day}.xlsx`); toast(`Exported ${plural(data.products.length - 1, 'product')} and their variations`); return; }
      const k = b.dataset.file, base = `metalfabrik-${SHEET[k]}-${day}`;
      if (b.dataset.as === 'csv') download(base + '.csv', toCSV(data[k])); else await xlsx(k === 'fresh' ? ['fresh', 'howto'] : [k], data, base + '.xlsx');
      toast(k === 'fresh' ? 'Template for new products downloaded' : `Exported ${plural(data[k].length - 1, 'row')}`);
    } catch (x) { toast(x.message || 'The file could not be made.', { type: 'err' }); } finally { b.disabled = false; b.focus({ preventScroll: true }); }
  });

  /* ------------------------------------------------------------ import: check, show, apply */
  let job = 0;
  async function check(table, picked = null) {
    const mine = ++job;
    const usable = table.sheets.filter((s) => sheetKind(s.rows[0]) && s.rows.length > 1);
    const res = $('[data-result]', view);
    if (!usable.length) { toast(`${table.name}: no rows with a SKU or an ID were found. The first row must hold the column names, for example SKU and Name EN.`, { type: 'err' }); return; }
    const on = picked || usable.map((s) => s.name);
    const P = plan(usable.filter((s) => on.includes(s.name)), await catalogue());
    if (mine !== job || !view.isConnected) return;
    show(res, table, usable, on, P);
  }
  function show(res, table, usable, on, P) {
    const c = P.counts, multi = on.length > 1, name = table.name;
    const notes = [table.note, ...P.ignored].filter(Boolean);
    let only = '', limit = 100;
    res.innerHTML = `<section class="panel" style="margin-top:1rem"><div class="panel__head"><h2 class="panel__title">Check of ${esc(name)}</h2><span class="muted small">${plural(P.rows.length, 'row')} · nothing is saved yet</span></div><div class="panel__body stack">
      ${usable.length > 1 ? `<div class="field" role="group" aria-label="Sheets to import"><span class="field__label">Sheets to import</span><div class="row matrow">${usable.map((s) => `<label class="check"><input type="checkbox" data-sheet="${esc(s.name)}" ${on.includes(s.name) ? 'checked' : ''}> ${esc(s.name)} (${(s.rows.filter((r) => r.some((x) => String(x).trim())).length - 1).toLocaleString('en-US')})</label>`).join('')}</div></div>` : ''}
      <div class="stat"><div class="is-ok"><b>${c.update}</b><span>rows that update</span></div><div><b>${c.create}</b><span>new products and variations</span></div><div class="is-err"><b>${c.error}</b><span>rows with errors, skipped</span></div><div class="is-warn"><b>${c.warn}</b><span>warnings</span></div></div>
      ${c.error ? `<div class="alert alert--err">${icon('warn')}<span><b>${plural(c.error, 'row')} with errors will not be imported.</b> Fix them in the file and upload it again, or import only the valid rows now.</span></div>` : `<div class="alert alert--ok">${icon('checkc')}<span>No errors found.${P.valid ? '' : ' The file is the same as the catalogue: there is nothing to import.'}</span></div>`}
      ${notes.length ? `<p class="field__hint">${notes.map(esc).join('<br>')}</p>` : ''}
      <div class="row"><button class="btn btn--primary" type="button" data-run ${P.valid ? '' : 'disabled'}>${icon('check')} Import ${plural(P.valid, 'valid row')}</button><button class="btn" type="button" data-report>${icon('download')} Download error report</button><button class="btn btn--ghost" type="button" data-x>Cancel</button></div>
      <div class="segwrap">${segmented('Show rows', [['', `All (${P.rows.length})`], ['create', `New (${c.create})`], ['update', `Update (${c.update})`], ['error', `Errors (${c.error})`], ['same', `No change (${c.same})`]], '')}</div>
      <div class="tbl-wrap tbl-wrap--line"><table class="tbl imp-tbl"><thead><tr><th>Line</th><th>SKU</th><th>Product</th><th>Result</th><th>What happens</th></tr></thead><tbody data-rows></tbody></table></div>
      <div class="more" data-more style="border:0;padding:0" hidden><button class="btn" type="button">Show more</button></div></div></section>`;
    const draw = () => {
      const l = P.rows.filter((r) => !only || r.status === only);
      $('[data-rows]', res).innerHTML = l.slice(0, limit).map((r) => `<tr class="${r.status === 'error' ? 'row-err' : r.msgs.some((m) => m[0] === 'warn') ? 'row-warn' : ''}"><td class="num">${r.line}</td><td class="psku">${esc(r.sku || 'no SKU')}</td><td>${esc(r.name || '')}${multi ? `<span class="small muted" style="display:block">${esc(r.sheet)}</span>` : ''}</td>
          <td><span class="badge ${RESULT[r.status][1]}">${RESULT[r.status][0]}</span></td>
          <td><ul class="msgs">${r.msgs.filter(([t]) => r.status !== 'error' || t === 'err').map(([t, m]) => `<li class="${t === 'err' ? 'err' : t === 'warn' ? 'warn' : 'chg'}">${t === 'chg' ? m : esc(m)}</li>`).join('')}</ul></td></tr>`).join('') || '<tr><td colspan="5" class="muted">No such rows.</td></tr>';
      $('[data-more]', res).hidden = l.length <= limit;
      $('[data-more] button', res).textContent = `Show more (${(l.length - limit).toLocaleString('en-US')} left)`;
    };
    draw();
    bindSeg($('.seg', res), (v) => { only = v; limit = 100; draw(); });
    $('[data-more] button', res).onclick = () => { limit += 200; draw(); };
    $$('[data-sheet]', res).forEach((x) => { x.onchange = () => { const l = $$('[data-sheet]', res).filter((y) => y.checked).map((y) => y.dataset.sheet); if (!l.length) { x.checked = true; toast('Leave at least one sheet selected.', { type: 'err' }); return; } check(table, l); }; });
    res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const text = (m) => { const t = document.createElement('template'); t.innerHTML = m[1]; return m[0] === 'chg' ? t.content.textContent : m[1]; };
    $('[data-x]', res).onclick = () => { res.innerHTML = ''; };
    $('[data-report]', res).onclick = () => download(name.replace(/\.\w+$/i, '') + '-report.csv', toCSV([['Sheet', 'Line', 'SKU', 'Result', 'Messages'], ...P.rows.map((r) => [r.sheet, r.line, r.sku, RESULT[r.status][0], r.msgs.map(text).join(' | ')])]));
    $('[data-run]', res).onclick = async () => {
      if (!(await confirmDialog({ title: `Import ${plural(P.valid, 'row')}?`, body: `${c.error ? 'Rows with errors are skipped. ' : ''}Updated products change on the site right away.${P.created ? ' New products are saved as drafts, unless the file says publish.' : ''}`, ok: 'Import' }))) return;
      let r0;
      try {
        r0 = store.save(`Imported ${name}`, (st) => {
          P.apply(st);
          st.imports = [{ t: new Date().toISOString(), by: me().name, file: name, create: c.create, update: c.update, error: c.error, same: c.same }, ...(st.imports || [])].slice(0, 50);
        }, { href: '#/import' });
      } catch (e) { toast(e.message, { type: 'err' }); return; }
      res.innerHTML = `<div class="alert alert--ok" style="margin-top:1rem">${icon('checkc')}<span class="grow"><b>Import finished.</b> ${plural(c.update, 'row')} updated, ${c.create} new${c.error ? `, ${plural(c.error, 'row')} with errors skipped` : ''}. ${P.created ? 'New products are drafts until you add photos and publish them.' : ''}</span><a class="btn btn--sm" href="#/products${P.created ? '?status=draft' : ''}">Open products</a></div>`;
      drawLog();
      toast(`Imported: ${c.update} updated, ${c.create} new`, { action: { label: 'Undo', fn: () => { r0.undo(); res.innerHTML = ''; drawLog(); toast('Import undone'); } } });
    };
  }
  const run = async (file) => { try { await check(await readTable(file)); } catch (e) { toast(e.message || 'The file could not be read.', { type: 'err' }); } };
  const example = async () => parseCSV(await (await fetch(TPL + 'import-example-with-errors.csv', { cache: 'no-store' })).text());
  $('[data-up]', view).onclick = async () => { const f = await pickFiles({ accept: TABLE_ACCEPT, multiple: false }); if (f[0]) run(f[0]); };
  dropzone($('[data-drop]', view), (f) => run(f[0]));
  $('[data-example]', view).onclick = async () => check({ name: 'import-example-with-errors.csv', sheets: [{ name: 'example', rows: await example() }], note: '' });
  $('[data-exfile]', view).onclick = async () => save(await writeXlsx([{ name: 'products', rows: await example() }]), 'import-example-with-errors.xlsx');
  return null;
}

/* 3D file access: registered accounts (sample data, clearly fake names), grant / revoke access to restricted 3D files, and the log of every 3D download. */
import { $, $$, esc, icon, load, LE, store, today, fmtDate, plural, uid, siteList, slugify } from './core.js';
import { toast, modal } from './ui.js';
import { SAMPLE_ACCOUNTS, SAMPLE_DOWNLOADS } from './samples.js';

const DEMO = SAMPLE_ACCOUNTS;
/* the accounts of the admin plus everyone who signed in on the demo site in this browser (assets/js/store.js) */
const accountsNow = () => {
  const list = store.get().accounts || DEMO, have = new Set(list.map((a) => String(a.email).toLowerCase()));
  const signed = siteList('mf.accounts').filter((a) => a && a.email && !have.has(String(a.email).toLowerCase()))
    .map((a) => ({ id: 's-' + slugify(a.email), name: a.name || a.email, company: a.company || 'Signed in on this demo site', email: a.email, role: 'Visitor', access: true, since: String(a.at || '').slice(0, 10) }));
  return [...signed, ...list];
};
const isSample = (a) => DEMO.some((d) => d.id === a.id);
const sw = (a) => `<label class="switch"><input type="checkbox" data-3d ${a.access ? 'checked' : ''}><span class="switch__ui" ${a.access ? 'data-revoke' : 'data-grant'}></span><span class="sr">3D access of ${esc(a.name)}</span></label>`;
export async function render(view, { q } = {}) {
  let tab = q && q.get('tab') === 'log' ? 'log' : 'accounts';
  let find = '';
  const prods = await load('products');
  const files = prods.filter((p) => !p._deleted).reduce((n, p) => n + ((p.downloads || {}).files_3d || []).filter((f) => f.restricted !== false).length, 0);
  const withFiles = prods.filter((p) => ((p.downloads || {}).files_3d || []).length).length;
  const draw = () => {
    const accounts = accountsNow();
    const log = [...siteList('mf.downloads'), ...SAMPLE_DOWNLOADS].filter((d) => d && d.file).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const pending = accounts.filter((a) => !a.access && a.requested);
    view.innerHTML = `
      <div class="ph"><div><h1 class="ph__title">3D file access</h1><p class="ph__sub">3D and DWG files are restricted: only registered users you approve can download them. Everyone else sees a sign-in wall on the product page.</p></div>
        ${tab === 'accounts' ? `<div class="ph__actions"><button class="btn btn--primary" type="button" data-add>${icon('plus')} Add account</button></div>` : ''}</div>
      <div class="stat"><div><b>${files.toLocaleString('en-US')}</b><span>restricted 3D files</span></div><div><b>${withFiles}</b><span>products with 3D files</span></div><div class="is-ok"><b>${accounts.filter((a) => a.access).length}</b><span>accounts with access</span></div><div class="${pending.length ? 'is-warn' : ''}"><b>${pending.length}</b><span>requests waiting</span></div></div>
      <section class="panel"><div class="tabs" role="tablist" aria-label="3D file access"><button type="button" role="tab" id="t-accounts" aria-controls="p-acc" data-tab="accounts" aria-selected="${tab === 'accounts'}" tabindex="${tab === 'accounts' ? 0 : -1}">Accounts (${accounts.length})</button><button type="button" role="tab" id="t-log" aria-controls="p-acc" data-tab="log" aria-selected="${tab === 'log'}" tabindex="${tab === 'log' ? 0 : -1}">Download log (${log.length})</button></div>
      <div role="tabpanel" id="p-acc" aria-labelledby="t-${tab}">${tab === 'log' ? logPane(log) : `<div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th>Account</th><th>Role</th><th>Status</th><th style="text-align:right">3D access</th></tr></thead><tbody>
        ${accounts.map((a) => `<tr data-id="${esc(a.id)}"><td><b>${esc(a.name)}</b>${isSample(a) ? ' <span class="badge">Sample</span>' : ''}<span class="small muted" style="display:block">${esc(a.company)} · ${esc(a.email)}</span></td><td>${esc(a.role)}</td>
          <td>${a.access ? `<span class="badge badge--ok badge--dot">Access since ${esc(fmtDate(a.since))}</span>` : a.requested ? `<span class="badge badge--warn badge--dot">Requested ${esc(fmtDate(a.requested))}</span>` : '<span class="badge">No access</span>'}</td>
          <td class="nowrap" style="text-align:right">${sw(a)}</td></tr>`).join('')}</tbody></table></div>
        <div class="cards">${accounts.map((a) => `<div class="pcard" data-id="${esc(a.id)}"><span class="pcard__main"><b>${esc(a.name)}</b><span class="small muted">${esc(a.company)}${isSample(a) ? ' · sample' : ''}</span>${a.access ? '<span class="badge badge--ok badge--dot">Has access</span>' : a.requested ? '<span class="badge badge--warn badge--dot">Requested</span>' : '<span class="badge">No access</span>'}</span><span class="pcard__side">${sw(a)}</span></div>`).join('')}</div>`}</div></section>
      <p class="field__hint" style="margin-top:1rem">${tab === 'log' ? 'Try it: sign in on the demo site, open a product with 3D files and download one. The download appears here.' : 'People who register or sign in on the site appear here.'} Files are restricted automatically when their name contains “_r”, for example 11205_2D_r.dwg. Change a single file in the product editor, section Downloads.</p>`;
    const setTab = (t) => { tab = t; history.replaceState(null, '', t === 'log' ? '#/access?tab=log' : '#/access'); draw(); };
    $('.tabs', view).onkeydown = (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); setTab(tab === 'log' ? 'accounts' : 'log'); $(`[data-tab="${tab}"]`, view).focus(); };
    const lq = $('[data-lq]', view);
    if (lq) lq.oninput = () => { find = lq.value; $('[data-lrows]', view).innerHTML = logRows(log); $('[data-lempty]', view).hidden = !!$('[data-lrows]', view).children.length; };
    view.onclick = (e) => {
      const tb = e.target.closest('[data-tab]'); if (tb) { setTab(tb.dataset.tab); return; }
      if (e.target.closest('[data-add]')) return add();
    };
    view.onchange = (e) => {
      if (!e.target.matches('[data-3d]')) return;
      const row = e.target.closest('[data-id]'), g = e.target.checked, id = row.dataset.id;
      const list = accountsNow().map((a) => ({ ...a }));
      const a = list.find((x) => x.id === row.dataset.id);
      if (g) { a.access = true; a.since = today(); delete a.requested; } else { a.access = false; delete a.since; }
      const r = store.save(`${g ? 'Granted' : 'Revoked'} 3D file access for ${a.name}`, (st) => { st.accounts = list; }, { href: '#/access' });
      toast(g ? `${a.name} can now download 3D files` : `${a.name} can no longer download 3D files`, { action: { label: 'Undo', fn: () => { r.undo(); draw(); } } });
      draw();
      const again = $$(`[data-id="${id}"] [data-3d]`, view).find((x) => x.closest('[data-id]').offsetParent); if (again) again.focus();
    };
  };
  /* who downloaded which file, newest first */
  const logRows = (log) => {
    const s = find.trim().toLowerCase();
    return log.filter((d) => !s || [d.name, d.company, d.email, d.sku, d.file, LE(d.product)].some((x) => String(x || '').toLowerCase().includes(s))).map((d) => {
      const p = prods.find((x) => x.id === d.id);
      const at = new Date(d.at);
      return `<tr><td class="nowrap">${esc(fmtDate(d.at))}<span class="small muted" style="display:block">${esc(at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</span></td>
        <td><b>${esc(d.name || d.email)}</b>${d.sample ? ' <span class="badge">Sample</span>' : ''}<span class="small muted" style="display:block;overflow-wrap:anywhere">${esc([d.company, d.name ? d.email : ''].filter(Boolean).join(' · '))}</span></td>
        <td>${p ? `<a class="pname" href="#/product/${encodeURIComponent(p.id)}">${esc(LE(p.name))}</a>` : esc(LE(d.product) || d.sku || '')}</td><td class="code small" style="overflow-wrap:anywhere">${esc(d.file)}</td></tr>`;
    }).join('');
  };
  const logPane = (log) => `<div class="toolbar"><div class="search">${icon('search')}<input class="input" type="search" placeholder="Search by person, product or file" aria-label="Search the download log" data-lq value="${esc(find)}"></div></div>
    <div class="tbl-wrap"><table class="tbl log-tbl"><thead><tr><th>When</th><th>Account</th><th>Product</th><th>File</th></tr></thead><tbody data-lrows>${logRows(log)}</tbody></table></div>
    <div class="empty" data-lempty hidden><b>No downloads match</b><span>Try another name, SKU or file.</span></div>`;
  function add() {
    const body = `<div class="field"><label for="ac-n">Name</label><input class="input" id="ac-n" placeholder="Person or office"></div><div class="field"><label for="ac-c">Company</label><input class="input" id="ac-c"></div>
      <div class="field"><label for="ac-e">E-mail</label><input class="input" id="ac-e" type="email"></div><div class="field"><label for="ac-r">Role</label><select class="select" id="ac-r"><option>Architect</option><option>Landscape architect</option><option>Municipality</option><option>Contractor</option><option>Dealer</option></select></div>
      <label class="check"><input type="checkbox" id="ac-a" checked> Give access to 3D files now</label><p class="field__err" data-err></p>`;
    const md = modal({ title: 'Add account', body, foot: '<button class="btn" type="button" data-c>Cancel</button><button class="btn btn--primary" type="button" data-ok>Add account</button>' });
    md.foot.querySelector('[data-c]').onclick = () => md.close();
    md.foot.querySelector('[data-ok]').onclick = () => {
      const v = (s) => $(s, md.body).value.trim();
      if (accountsNow().some((x) => String(x.email).toLowerCase() === v('#ac-e').toLowerCase())) { $('[data-err]', md.body).textContent = 'An account with this e-mail exists already.'; return; }
      if (!v('#ac-n') || !/^\S+@\S+\.\S+$/.test(v('#ac-e'))) { $('[data-err]', md.body).textContent = 'Name and a valid e-mail are required.'; return; }
      const a = { id: 'a' + uid('').slice(-6), name: v('#ac-n'), company: v('#ac-c') || '', email: v('#ac-e'), role: v('#ac-r'), access: $('#ac-a', md.body).checked };
      if (a.access) a.since = today();
      store.save(`Added the account ${a.name}`, (st) => { st.accounts = [...accountsNow(), a]; }, { href: '#/access' });
      md.close(); draw(); toast(`${a.name} added`);
    };
  }
  draw();
  void plural; void $$;
  return null;
}

/* 3D file access: registered accounts (demo data, clearly fake names), grant / revoke access to restricted 3D files. */
import { $, $$, esc, icon, load, store, today, fmtDate, plural, uid } from './core.js';
import { toast, modal } from './ui.js';

const DEMO = [
  { id: 'a1', name: 'Architect A', company: 'Studio A', email: 'architect.a@example.com', role: 'Architect', access: true, since: '2026-09-14' },
  { id: 'a2', name: 'Landscape designer B', company: 'Bureau B', email: 'designer.b@example.com', role: 'Landscape architect', access: false, requested: '2026-12-18' },
  { id: 'a3', name: 'Municipality C', company: 'City C procurement', email: 'procurement.c@example.com', role: 'Municipality', access: true, since: '2026-06-02' },
  { id: 'a4', name: 'Contractor D', company: 'Builder D', email: 'contractor.d@example.com', role: 'Contractor', access: false },
  { id: 'a5', name: 'Architect E', company: 'Studio E', email: 'architect.e@example.com', role: 'Architect', access: false, requested: '2026-12-19' },
];
export async function render(view) {
  const prods = await load('products');
  const files = prods.filter((p) => !p._deleted).reduce((n, p) => n + ((p.downloads || {}).files_3d || []).filter((f) => f.restricted !== false).length, 0);
  const withFiles = prods.filter((p) => ((p.downloads || {}).files_3d || []).length).length;
  const draw = () => {
    const accounts = store.get().accounts || DEMO;
    const pending = accounts.filter((a) => !a.access && a.requested);
    view.innerHTML = `
      <div class="ph"><div><h1 class="ph__title">3D file access</h1><p class="ph__sub">3D and DWG files are restricted: only registered users you approve can download them. Everyone else sees a sign-in wall on the product page.</p></div>
        <div class="ph__actions"><button class="btn btn--primary" type="button" data-add>${icon('plus')} Add account</button></div></div>
      <div class="stat"><div><b>${files.toLocaleString('en-US')}</b><span>restricted 3D files</span></div><div><b>${withFiles}</b><span>products with 3D files</span></div><div class="is-ok"><b>${accounts.filter((a) => a.access).length}</b><span>accounts with access</span></div><div class="${pending.length ? 'is-warn' : ''}"><b>${pending.length}</b><span>requests waiting</span></div></div>
      <p class="eyebrow" style="margin-bottom:.75rem">Sample accounts · people who register on the site and ask for 3D files appear here</p>
      <section class="panel"><div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th>Account</th><th>Role</th><th>3D access</th><th><span class="sr">Action</span></th></tr></thead><tbody>
        ${accounts.map((a) => `<tr data-id="${esc(a.id)}"><td><b>${esc(a.name)}</b><span class="small muted" style="display:block">${esc(a.company)} · ${esc(a.email)}</span></td><td>${esc(a.role)}</td>
          <td>${a.access ? `<span class="badge badge--ok badge--dot">Access since ${esc(fmtDate(a.since))}</span>` : a.requested ? `<span class="badge badge--warn badge--dot">Requested ${esc(fmtDate(a.requested))}</span>` : '<span class="badge">No access</span>'}</td>
          <td class="nowrap" style="text-align:right">${a.access ? '<button class="btn btn--sm" type="button" data-revoke>Revoke</button>' : `<button class="btn btn--sm" type="button" data-grant>${icon('check', 'icon--sm')} Grant access</button>`}</td></tr>`).join('')}</tbody></table></div>
        <div class="cards">${accounts.map((a) => `<div class="pcard" data-id="${esc(a.id)}"><span class="pcard__main"><b>${esc(a.name)}</b><span class="small muted">${esc(a.company)}</span>${a.access ? '<span class="badge badge--ok badge--dot">Has access</span>' : a.requested ? '<span class="badge badge--warn badge--dot">Requested</span>' : '<span class="badge">No access</span>'}</span><span class="pcard__side">${a.access ? '<button class="btn btn--sm" type="button" data-revoke>Revoke</button>' : '<button class="btn btn--sm" type="button" data-grant>Grant</button>'}</span></div>`).join('')}</div></section>
      <p class="field__hint" style="margin-top:1rem">Files are restricted automatically when their name contains “_r”, for example 11205_2D_r.dwg. Change a single file in the product editor, section Downloads.</p>`;
    view.onclick = (e) => {
      if (e.target.closest('[data-add]')) return add();
      const row = e.target.closest('[data-id]'); if (!row) return;
      const g = e.target.closest('[data-grant]'), rv = e.target.closest('[data-revoke]');
      if (!g && !rv) return;
      const list = (store.get().accounts || DEMO).map((a) => ({ ...a }));
      const a = list.find((x) => x.id === row.dataset.id);
      if (g) { a.access = true; a.since = today(); delete a.requested; } else { a.access = false; delete a.since; }
      const r = store.save(`${g ? 'Granted' : 'Revoked'} 3D file access for ${a.name}`, (st) => { st.accounts = list; }, { href: '#/access' });
      toast(g ? `${a.name} can now download 3D files` : `${a.name} can no longer download 3D files`, { action: { label: 'Undo', fn: () => { r.undo(); draw(); } } });
      draw();
    };
  };
  function add() {
    const body = `<div class="field"><label for="ac-n">Name</label><input class="input" id="ac-n" placeholder="Person or office"></div><div class="field"><label for="ac-c">Company</label><input class="input" id="ac-c"></div>
      <div class="field"><label for="ac-e">E-mail</label><input class="input" id="ac-e" type="email"></div><div class="field"><label for="ac-r">Role</label><select class="select" id="ac-r"><option>Architect</option><option>Landscape architect</option><option>Municipality</option><option>Contractor</option><option>Dealer</option></select></div>
      <label class="check"><input type="checkbox" id="ac-a" checked> Give access to 3D files now</label><p class="field__err" data-err></p>`;
    const md = modal({ title: 'Add account', body, foot: '<button class="btn" type="button" data-c>Cancel</button><button class="btn btn--primary" type="button" data-ok>Add account</button>' });
    md.foot.querySelector('[data-c]').onclick = () => md.close();
    md.foot.querySelector('[data-ok]').onclick = () => {
      const v = (s) => $(s, md.body).value.trim();
      if (!v('#ac-n') || !/^\S+@\S+\.\S+$/.test(v('#ac-e'))) { $('[data-err]', md.body).textContent = 'Name and a valid e-mail are required.'; return; }
      const a = { id: 'a' + uid('').slice(-6), name: v('#ac-n'), company: v('#ac-c') || '', email: v('#ac-e'), role: v('#ac-r'), access: $('#ac-a', md.body).checked };
      if (a.access) a.since = today();
      store.save(`Added the account ${a.name}`, (st) => { st.accounts = [...(st.accounts || DEMO), a]; }, { href: '#/access' });
      md.close(); draw(); toast(`${a.name} added`);
    };
  }
  draw();
  void plural; void $$;
  return null;
}

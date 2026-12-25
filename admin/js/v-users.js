/* Users and roles: the people of your team, what each role opens, optional two-factor login. In the demo you can look at the admin as each of them. */
import { $, esc, icon, store, users, me, setMe, ROLES, roleCan, initials, uid, plural } from './core.js';
import { toast, modal, confirmDialog } from './ui.js';
import { SAMPLE_USERS } from './samples.js';
import { SCREENS } from './screens.js';

const isSample = (u) => SAMPLE_USERS.some((x) => x.id === u.id);
export async function render(view, { go }) {
  const draw = () => {
    const list = users(), my = me();
    const yes = `<span class="yn yn--yes">${icon('check', 'icon--sm')}<span class="sr">Yes</span></span>`, no = '<span class="yn"><span aria-hidden="true">–</span><span class="sr">No</span></span>';
    const roleOf = (u) => (ROLES[u.role] || ROLES.editor).label;
    const acts = (u) => `<span class="acts">${u.id === my.id ? '<span class="badge badge--accent">You</span>' : `<button class="btn btn--sm" type="button" data-as>View as<span class="sr"> ${esc(u.name)}</span></button>`} <button class="btn btn--sm" type="button" data-edit>${icon('pencil', 'icon--sm')} Edit<span class="sr"> ${esc(u.name)}</span></button></span>`;
    const sw = (u) => `<label class="switch"><input type="checkbox" data-2fa ${u.twofa ? 'checked' : ''}><span class="switch__ui"></span><span class="sr">Two-factor login of ${esc(u.name)}</span></label>`;
    view.innerHTML = `
      <div class="ph"><div><h1 class="ph__title">Users and roles<span class="ph__count">${list.length}</span></h1><p class="ph__sub">Everyone signs in with their own account. The role decides which screens open, and every save is logged with the name.</p></div>
        <div class="ph__actions"><button class="btn btn--primary" type="button" data-add>${icon('plus')} Add user</button></div></div>
      <section class="panel"><div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th>Person</th><th>Role</th><th>Two-factor login</th><th><span class="sr">Actions</span></th></tr></thead><tbody>
        ${list.map((u) => `<tr data-id="${esc(u.id)}"><td><span class="person"><span class="avatar" aria-hidden="true">${esc(initials(u.name))}</span><span><b>${esc(u.name)}</b>${isSample(u) ? ' <span class="badge">Sample</span>' : ''}<span class="small muted" style="display:block">${esc(u.email)}</span></span></span></td>
          <td>${roleOf(u)}</td><td>${sw(u)}</td><td class="nowrap" style="text-align:right">${acts(u)}</td></tr>`).join('')}</tbody></table></div>
        <div class="cards">${list.map((u) => `<div class="pcard pcard--user" data-id="${esc(u.id)}"><span class="pcard__main"><b>${esc(u.name)}</b><span class="small muted">${roleOf(u)}${isSample(u) ? ' · sample' : ''}</span><label class="switch small"><input type="checkbox" data-2fa ${u.twofa ? 'checked' : ''}><span class="switch__ui"></span>Two-factor<span class="sr"> login of ${esc(u.name)}</span></label></span><span class="pcard__side">${acts(u)}</span></div>`).join('')}</div></section>
      <section class="panel"><div class="panel__head"><h2 class="panel__title">What each role opens</h2></div>
        <div class="tbl-wrap"><table class="tbl roles"><thead><tr><th scope="col">Screen</th>${Object.values(ROLES).map((r) => `<th scope="col">${r.label}</th>`).join('')}</tr></thead><tbody>
        ${SCREENS.flatMap(([, items]) => items).map(([k, l]) => `<tr><th scope="row">${l}</th>${Object.keys(ROLES).map((r) => `<td>${roleCan(r, k) ? yes : no}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
      <p class="field__hint" style="margin-top:1rem">Two-factor login: after the password the person types a code from an authenticator app. Switch it on for yourself, log out and sign in again to see the step.</p>`;
    view.onclick = (e) => {
      if (e.target.closest('[data-add]')) return edit(null);
      const row = e.target.closest('[data-id]'); if (!row) return;
      const u = users().find((x) => x.id === row.dataset.id); if (!u) return;
      if (e.target.closest('[data-edit]')) return edit(u);
      if (e.target.closest('[data-as]')) { setMe(u.id); go('#/products'); window.dispatchEvent(new Event('mf:me')); toast(`You now see the admin as ${u.name} (${(ROLES[u.role] || ROLES.editor).label})`); }
    };
    view.onchange = (e) => {
      if (!e.target.matches('[data-2fa]')) return;
      const id = e.target.closest('[data-id]').dataset.id, u = users().find((x) => x.id === id), on = e.target.checked;
      const r = write(`Two-factor login ${on ? 'on' : 'off'} for ${u.name}`, users().map((x) => (x.id === id ? { ...x, twofa: on } : x)));
      if (r) toast(on ? `${u.name} signs in with a code from now on` : `${u.name} signs in with the password only`, { action: { label: 'Undo', fn: () => { r.undo(); draw(); } } });
      draw();
    };
  };
  const write = (label, list) => { try { const r = store.save(label, (st) => { st.users = list; }, { href: '#/users' }); window.dispatchEvent(new Event('mf:me')); return r; } catch (e) { toast(e.message, { type: 'err' }); return null; } };
  function edit(u) {
    const cur = u || { id: '', name: '', email: '', role: 'editor', twofa: false };
    const admins = users().filter((x) => x.role === 'admin');
    const last = u && u.role === 'admin' && admins.length === 1;
    const md = modal({ title: u ? `Edit ${u.name}` : 'Add user',
      body: `<div class="field"><label for="us-n">Name</label><input class="input" id="us-n" value="${esc(cur.name)}" maxlength="60" autocomplete="off"></div><div class="field"><label for="us-e">E-mail</label><input class="input" id="us-e" type="email" value="${esc(cur.email)}" autocomplete="off"></div>
        <div class="field"><label for="us-r">Role</label><select class="select" id="us-r" aria-describedby="us-rh" ${last ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, r]) => `<option value="${k}" ${k === cur.role ? 'selected' : ''}>${r.label}: ${r.text}</option>`).join('')}</select><span class="field__hint" id="us-rh">${last ? 'This is the only Admin. Give another person the Admin role first.' : 'The table on this screen shows what each role opens.'}</span></div>
        <label class="switch"><input type="checkbox" id="us-2" ${cur.twofa ? 'checked' : ''}><span class="switch__ui"></span>Two-factor login</label><p class="field__err" role="alert" data-err></p>`,
      foot: `${u && u.id !== me().id && !last ? `<button class="btn btn--danger" type="button" data-del style="margin-right:auto">${icon('trash')} Remove</button>` : ''}<button class="btn" type="button" data-c>Cancel</button><button class="btn btn--primary" type="button" data-ok>${u ? 'Save' : 'Add user'}</button>` });
    md.foot.querySelector('[data-c]').onclick = () => md.close();
    const del = md.foot.querySelector('[data-del]');
    if (del) del.onclick = async () => {
      md.close();
      if (!(await confirmDialog({ title: `Remove ${u.name}?`, body: 'This person can no longer sign in. What they saved stays in the change log.', ok: 'Remove user', danger: true }))) return;
      const r = write(`Removed the user ${u.name}`, users().filter((x) => x.id !== u.id)); draw();
      if (r) toast(`${u.name} removed`, { action: { label: 'Undo', fn: () => { r.undo(); draw(); } } });
    };
    md.foot.querySelector('[data-ok]').onclick = () => {
      const v = { name: $('#us-n', md.body).value.trim(), email: $('#us-e', md.body).value.trim(), role: last ? 'admin' : $('#us-r', md.body).value, twofa: $('#us-2', md.body).checked };
      const err = !v.name ? 'The name is required.' : !/^\S+@\S+\.\S+$/.test(v.email) ? 'Enter a valid e-mail address.' : users().some((x) => x.id !== cur.id && x.email.toLowerCase() === v.email.toLowerCase()) ? 'Another user has this e-mail already.' : '';
      if (err) { $('[data-err]', md.body).textContent = err; return; }
      const r = write(u ? `Edited the user ${v.name}` : `Added the user ${v.name} (${ROLES[v.role].label})`, u ? users().map((x) => (x.id === u.id ? { ...x, ...v } : x)) : [...users(), { id: 'u' + uid('').slice(-6), ...v }]);
      md.close(); if (!r) return; draw();
      toast(u ? `${v.name} saved` : `${v.name} added`);
    };
  }
  draw();
  void plural;
  return null;
}

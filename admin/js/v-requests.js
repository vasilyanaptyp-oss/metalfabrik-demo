/* Requests and wishlists: quote requests sent from the basket of the site (no online payment), who answers them and how far they are; wishlists. */
import { $, $$, esc, icon, img, hydrate, load, LE, money, round2, store, thumbOf, fmtDate, plural, users, siteList, tabGuard, today } from './core.js';
import { toast, modal, confirmDialog } from './ui.js';
import { toCSV, download, safeCell } from './csv.js';
import { SAMPLE_REQUESTS, SAMPLE_WISHLISTS } from './samples.js';

const STATUS = [['new', 'New', 'badge--accent'], ['progress', 'In progress', 'badge--warn'], ['sent', 'Quote sent', 'badge--ok'], ['closed', 'Closed', '']];
const statusLabel = (s) => (STATUS.find((x) => x[0] === s) || STATUS[0])[1];
const badge = (s) => { const x = STATUS.find((y) => y[0] === s) || STATUS[0]; return `<span class="badge badge--dot ${x[2]}">${x[1]}</span>`; };
const sampleTag = (r) => (r.sample ? '<span class="badge">Sample</span>' : '');
const time = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/* requests sent in this browser first, then the samples; what the team set (status, person, note) comes from the store */
export function allRequests() {
  const set = store.get().requests || {};
  return [...siteList('mf.quotes'), ...SAMPLE_REQUESTS].filter((r) => r && r.ref && Array.isArray(r.lines)).map((r) => {
    const h = set[r.ref] || r.handling || {};
    return { ...r, contact: r.contact || {}, status: h.status || 'new', assignee: h.assignee || '', note: h.note || '' };
  }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
export const newRequests = () => allRequests().filter((r) => r.status === 'new').length;
const personName = (id) => { const u = users().find((x) => x.id === id); return u ? u.name : id ? 'Removed user' : ''; };
const total = (r) => round2(r.lines.reduce((s, l) => s + (Number(l.price) || 0) * (l.qty || 1), 0));
const exact = (r) => r.lines.every((l) => Number(l.price) > 0 && l.exact);
const totalText = (r) => (total(r) ? `${exact(r) ? '' : 'from '}${money(total(r))}` : 'On request');
const place = (c) => (c.delivery === 'pickup' ? 'Pick-up at the factory' : [c.cityPostal, c.country].filter(Boolean).join(', ') || 'Delivery');

export async function render(view, { parts, q, go }) {
  const byId = new Map((await load('catalog')).map((p) => [p.id, p]));
  if (parts[1]) return card(view, allRequests().find((r) => r.ref === parts[1]), byId, go);
  const state = { tab: q.get('tab') === 'wishlists' ? 'wishlists' : 'requests', q: '', status: '', who: '' };
  const reqs = allRequests();
  const lists = wishlists();
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Requests and wishlists</h1><p class="ph__sub">The basket on the site ends in a quote request, without online payment. Each request is listed here until your team has answered it.</p></div>
      <div class="ph__actions"><button class="btn" type="button" data-csv>${icon('download')} Export CSV</button></div></div>
    <section class="panel"><div class="tabs" role="tablist" aria-label="Requests and wishlists"><button type="button" role="tab" id="t-requests" aria-controls="p-list" data-tab="requests">Quote requests (${reqs.length})</button><button type="button" role="tab" id="t-wishlists" aria-controls="p-list" data-tab="wishlists">Wishlists (${lists.length})</button></div>
      <div role="tabpanel" id="p-list" data-pane></div></section>
    <p class="field__hint" style="margin-top:1rem" data-foot></p>`;
  const pane = $('[data-pane]', view);

  const found = () => reqs.filter((r) => {
    const s = state.q.trim().toLowerCase(), c = r.contact;
    if (state.status && r.status !== state.status) return false;
    if (state.who && (state.who === 'none' ? r.assignee : r.assignee !== state.who)) return false;
    return !s || [r.ref, c.name, c.company, c.email, c.projectRef, ...r.lines.flatMap((l) => [l.sku, LE(l.name)])].some((x) => String(x || '').toLowerCase().includes(s));
  });
  const drawRows = () => {
    const list = found();
    const what = (r) => { const n = r.lines.reduce((s, l) => s + (l.qty || 1), 0); return `${plural(n, 'item')}<span class="small muted" style="display:block">${esc(r.lines.map((l) => l.sku).slice(0, 2).join(', '))}${r.lines.length > 2 ? ` +${r.lines.length - 2}` : ''}</span>`; };
    $('[data-rows]', pane).innerHTML = list.map((r) => { const h = `#/requests/${encodeURIComponent(r.ref)}`; return `<tr class="is-link" data-href="${h}"><td class="nowrap"><a class="pname code" href="${h}">${esc(r.ref)}</a><span class="small muted">${esc(fmtDate(r.at))}, ${esc(time(r.at))}</span></td>
      <td><b>${esc(r.contact.name || '')}</b> ${sampleTag(r)}<span class="small muted" style="display:block">${esc(r.contact.company || r.contact.email || '')}</span></td>
      <td>${what(r)}</td><td class="num">${totalText(r)}</td><td>${r.assignee ? esc(personName(r.assignee)) : '<span class="muted">Nobody yet</span>'}</td><td>${badge(r.status)}</td></tr>`; }).join('');
    $('[data-cards]', pane).innerHTML = list.map((r) => `<a class="pcard" href="#/requests/${encodeURIComponent(r.ref)}"><span class="pcard__main"><b>${esc(r.contact.name || '')}</b><span class="psku">${esc(r.ref)}</span><span class="small muted">${esc(fmtDate(r.at))} · ${r.assignee ? esc(personName(r.assignee)) : 'nobody yet'}</span>${sampleTag(r)}</span><span class="pcard__side"><b class="nowrap">${totalText(r)}</b>${badge(r.status)}</span></a>`).join('');
    $('[data-empty]', pane).hidden = !!list.length;
  };
  const drawWish = () => {
    pane.innerHTML = `<div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th>Customer</th><th>Products</th><th>Last change</th><th><span class="sr">Action</span></th></tr></thead><tbody>
      ${lists.map((w, i) => `<tr><td><b>${esc(w.owner)}</b> ${sampleTag(w)}<span class="small muted" style="display:block">${esc(w.company || w.email || '')}</span></td>
        <td><span class="row">${w.items.slice(0, 4).map((x) => { const p = byId.get(x.id); return img(p ? thumbOf((p.images || [])[0], (p.image_meta || [])[0]) : '', { w: 88, h: 88 }); }).join('')}<span class="small muted">${plural(w.items.length, 'product')}</span></span></td>
        <td class="nowrap">${esc(fmtDate(w.at))}</td><td class="num"><button class="btn btn--sm" type="button" data-wish="${i}">Open<span class="sr"> the wishlist of ${esc(w.owner)}</span></button></td></tr>`).join('')}</tbody></table></div>
      <div class="cards">${lists.map((w, i) => `<div class="pcard"><span class="pcard__main"><b>${esc(w.owner)}</b><span class="small muted">${plural(w.items.length, 'product')} · ${esc(fmtDate(w.at))}</span>${sampleTag(w)}</span><span class="pcard__side"><button class="btn btn--sm" type="button" data-wish="${i}">Open<span class="sr"> the wishlist of ${esc(w.owner)}</span></button></span></div>`).join('')}</div>`;
    hydrate(pane);
  };
  const draw = () => {
    $$('[data-tab]', view).forEach((b) => { const on = b.dataset.tab === state.tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    pane.setAttribute('aria-labelledby', 't-' + state.tab);
    $('[data-foot]', view).textContent = state.tab === 'requests'
      ? 'Try it: on the demo site add a product to the basket and send the request. It appears here at once. In the live version each request is also e-mailed to your team; the demo sends no e-mail.'
      : 'Products saved with the heart button on the site. Your own wishlist of this browser is listed too, as soon as it holds a product.';
    if (state.tab === 'wishlists') { drawWish(); return; }
    pane.innerHTML = `<div class="toolbar"><div class="search">${icon('search')}<input class="input" type="search" placeholder="Search by number, customer or SKU" aria-label="Search requests" data-q value="${esc(state.q)}"></div>
        <select class="select" data-status aria-label="Filter by status"><option value="">Any status</option>${STATUS.map(([k, l]) => `<option value="${k}" ${state.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select class="select" data-who aria-label="Filter by responsible person"><option value="">Anyone</option><option value="none" ${state.who === 'none' ? 'selected' : ''}>Nobody yet</option>${users().map((u) => `<option value="${esc(u.id)}" ${state.who === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div>
      <div class="tbl-wrap has-cards"><table class="tbl"><thead><tr><th>Request</th><th>Customer</th><th>Products</th><th class="th-num">Total excl. VAT</th><th>Responsible</th><th>Status</th></tr></thead><tbody data-rows></tbody></table></div>
      <div class="cards" data-cards></div><div class="empty" data-empty hidden><b>No requests match</b><span>Change the search or the filters.</span></div>`;
    $('[data-q]', pane).oninput = (e) => { state.q = e.target.value; drawRows(); };
    $('[data-status]', pane).onchange = (e) => { state.status = e.target.value; drawRows(); };
    $('[data-who]', pane).onchange = (e) => { state.who = e.target.value; drawRows(); };
    drawRows();
  };
  const setTab = (t) => { state.tab = t; history.replaceState(null, '', t === 'wishlists' ? '#/requests?tab=wishlists' : '#/requests'); draw(); };
  $('.tabs', view).onkeydown = (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); setTab(state.tab === 'requests' ? 'wishlists' : 'requests'); $(`[data-tab="${state.tab}"]`, view).focus(); };
  view.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]'); if (t) { setTab(t.dataset.tab); return; }
    const w = e.target.closest('[data-wish]'); if (w) { openWish(lists[Number(w.dataset.wish)], byId); return; }
    if (e.target.closest('[data-csv]')) { if (state.tab === 'wishlists') csvWish(lists, byId); else csvRequests(found(), byId); return; }
    const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a')) location.hash = tr.dataset.href;
  });
  draw();
  return null;
}

/* ------------------------------------------------------------ one request */
function card(view, r, byId, go) {
  if (!r) { view.innerHTML = '<div class="panel"><div class="empty"><b>Request not found</b><span>It may have been cleared by Reset demo.</span><a class="btn" href="#/requests">Back to the requests</a></div></div>'; return null; }
  const c = r.contact;
  const H = { status: r.status, assignee: r.assignee, note: r.note };
  let base = JSON.stringify(H);
  const row = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
  view.innerHTML = `<a class="crumb" href="#/requests">${icon('left', 'icon--sm')} Requests and wishlists</a>
    <div class="ed-head"><div class="grow"><h1 class="ed-head__title code">${esc(r.ref)}</h1><div class="ed-head__meta"><span data-st>${badge(r.status)}</span><span class="small muted">Received ${esc(fmtDate(r.at))}, ${esc(time(r.at))}</span>${sampleTag(r)}</div></div></div>
    <div class="split split--req">
      <div class="stack stack--panels">
        <section class="panel"><div class="panel__head"><h2 class="panel__title">Requested products</h2><span class="muted small">${plural(r.lines.length, 'line')}</span></div>
          <ul class="rlines">${r.lines.map((l) => { const p = byId.get(l.id), nm = LE(l.name) || (p ? LE(p.name) : l.sku), unit = Number(l.price) || 0;
            return `<li>${img(p ? thumbOf((p.images || [])[0], (p.image_meta || [])[0]) : '', { w: 112, h: 112 })}<span class="rlines__main">${p ? `<a class="pname" href="#/product/${encodeURIComponent(p.id)}">${esc(nm)}</a>` : `<b>${esc(nm)}</b>`}<span class="psku">${esc(l.sku || '')}</span>
              ${(l.options || []).length ? `<span class="small muted">${l.options.map((x) => `${esc(LE(x.name))}: ${esc(LE(x.value))}`).join(' · ')}</span>` : ''}</span>
              <span class="rlines__sum"><b>${unit ? money(round2(unit * (l.qty || 1))) : 'On request'}</b><span class="small muted">${l.qty || 1} × ${unit ? `${l.exact ? '' : 'from '}${money(unit)}` : 'price on request'}</span></span></li>`; }).join('')}</ul>
          <div class="rtotal"><span>Total excl. VAT</span><b>${totalText(r)}</b></div></section>
        ${r.message ? `<section class="panel"><div class="panel__head"><h2 class="panel__title">Message from the customer</h2></div><div class="panel__body"><p style="white-space:pre-line;overflow-wrap:anywhere;max-width:70ch">${esc(r.message)}</p></div></section>` : ''}
      </div>
      <div class="stack stack--panels">
        <section class="panel"><div class="panel__head"><h2 class="panel__title">Handling</h2></div><div class="panel__body stack" style="gap:1rem">
          <div class="field"><label for="rq-s">Status</label><select class="select" id="rq-s">${STATUS.map(([k, l]) => `<option value="${k}" ${k === H.status ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label for="rq-a">Responsible</label><select class="select" id="rq-a"><option value="">Nobody yet</option>${users().map((u) => `<option value="${esc(u.id)}" ${u.id === H.assignee ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}${H.assignee && !users().some((u) => u.id === H.assignee) ? `<option value="${esc(H.assignee)}" selected>Removed user</option>` : ''}</select></div>
          <div class="field"><label for="rq-n">Note for the team</label><textarea class="textarea" id="rq-n" rows="4" maxlength="2000" aria-describedby="rq-nh">${esc(H.note)}</textarea><span class="field__hint" id="rq-nh">The customer does not see it.</span></div></div></section>
        <section class="panel"><div class="panel__head"><h2 class="panel__title">Customer</h2></div><div class="panel__body"><dl class="facts">
          ${row('Name', esc(c.name))}${row('Company', esc(c.company))}${row('Registration No.', esc(c.regNo))}${row('E-mail', c.email ? `<a href="mailto:${encodeURIComponent(c.email).replace('%40', '@')}">${esc(c.email)}</a>` : '')}${row('Phone', esc(c.phone))}${row('Project', esc(c.projectRef))}${row('Delivery', esc(place(c)))}
        </dl></div></section>
      </div>
    </div>
    <div class="savebar" data-savebar><div class="savebar__state" role="status"><span class="dot"></span><span data-state>No unsaved changes</span><span class="hint muted small">· <span class="kbd">Ctrl</span> <span class="kbd">S</span> saves</span></div>
      <div class="savebar__actions"><button class="btn btn--primary" type="button" data-save>${icon('save')} Save</button></div></div>`;
  hydrate(view);
  const dirty = () => JSON.stringify(H) !== base;
  const changed = () => { $('[data-savebar]', view).classList.toggle('is-dirty', dirty()); $('[data-state]', view).textContent = dirty() ? 'Unsaved changes' : 'No unsaved changes'; };
  $('#rq-s', view).onchange = (e) => { H.status = e.target.value; changed(); };
  $('#rq-a', view).onchange = (e) => { H.assignee = e.target.value; changed(); };
  $('#rq-n', view).oninput = (e) => { H.note = e.target.value; changed(); };
  const guard = tabGuard(() => JSON.stringify((store.get().requests || {})[r.ref] || null));
  const save = async () => {
    if (!dirty()) return;
    if (guard.stale() && !(await confirmDialog({ title: 'This request was changed in another tab', body: 'If you save now, your version replaces that one.', ok: 'Replace with my version', danger: true }))) return;
    const was = JSON.parse(base), what = [];
    if (was.status !== H.status) what.push(`status ${statusLabel(was.status)} → ${statusLabel(H.status)}`);
    if (was.assignee !== H.assignee) what.push(H.assignee ? `responsible ${personName(H.assignee)}` : 'nobody responsible');
    if (was.note !== H.note) what.push('note');
    try { store.save(`Request ${r.ref}: ${what.join(', ')}`, (st) => { st.requests = st.requests || {}; st.requests[r.ref] = { ...H }; }, { href: `#/requests/${encodeURIComponent(r.ref)}` }); } catch (e) { toast(e.message, { type: 'err' }); return; }
    base = JSON.stringify(H); guard.mark(); changed();
    $('[data-st]', view).innerHTML = badge(H.status);
    toast('Request saved');
  };
  $('[data-save]', view).onclick = save;
  const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } };
  document.addEventListener('keydown', onKey);
  return { dirty, external: () => { if (guard.stale() && !dirty()) go(location.hash); },
    leave: async () => (!dirty() ? true : confirmDialog({ title: 'Leave without saving?', body: 'The status, the person or the note of this request has unsaved changes.', ok: 'Leave without saving', cancel: 'Stay', danger: true })),
    destroy: () => document.removeEventListener('keydown', onKey) };
}

/* ------------------------------------------------------------ wishlists */
function wishlists() {
  const mine = siteList('mf.wishlist').filter((x) => x && x.id);
  let u = null; try { u = JSON.parse(localStorage.getItem('mf.user') || 'null'); } catch { /* ignore */ }
  const own = mine.length ? [{ id: 'mine', owner: u ? u.name || u.email : 'Guest in this browser', company: u ? u.company || u.email : 'Not signed in', email: u ? u.email : '', at: new Date(Math.max(...mine.map((x) => Number(x.at) || 0)) || Date.now()).toISOString(), items: mine }] : [];
  return [...own, ...SAMPLE_WISHLISTS];
}
function openWish(w, byId) {
  const md = modal({ title: `Wishlist: ${w.owner}`, foot: '<button class="btn btn--primary" type="button" data-ok>Done</button>', body: `<div class="olist">${w.items.map((x) => { const p = byId.get(x.id), nm = p ? LE(p.name) : LE(x.name) || x.id, sku = x.sku || (p && p.sku) || '';
    return `<a class="oitem" href="${p ? `#/product/${encodeURIComponent(p.id)}` : '#/products'}" style="text-decoration:none;color:inherit">${img(p ? thumbOf((p.images || [])[0], (p.image_meta || [])[0]) : '', { w: 80, h: 80 })}<span class="grow"><b>${esc(nm)}</b><span class="psku">${esc(sku)}</span></span><span class="nowrap">${p && p.price_from_eur ? 'from ' + money(p.price_from_eur) : ''}</span></a>`; }).join('')}</div>` });
  hydrate(md.body);
  md.foot.querySelector('[data-ok]').onclick = () => md.close();
  md.body.addEventListener('click', (e) => { if (e.target.closest('a')) md.close(); });
}

/* ------------------------------------------------------------ CSV: one row per product, texts typed by visitors never become formulas in Excel */
function csvRequests(list, byId) {
  if (!list.length) { toast('No requests to export with these filters.', { type: 'err' }); return; }
  const rows = [['Request', 'Date', 'Status', 'Responsible', 'Note', 'Customer', 'Company', 'Registration No.', 'E-mail', 'Phone', 'Project', 'Delivery', 'Message', 'SKU', 'Product', 'Options', 'Quantity', 'Unit price EUR excl. VAT', 'Price is', 'Line total EUR excl. VAT', 'Sample']];
  list.forEach((r) => r.lines.forEach((l) => {
    const c = r.contact, unit = Number(l.price) || 0;
    rows.push([r.ref, String(r.at).slice(0, 16).replace('T', ' '), statusLabel(r.status), personName(r.assignee), r.note, c.name, c.company, c.regNo, c.email, c.phone, c.projectRef, place(c), r.message, l.sku, LE(l.name) || LE((byId.get(l.id) || {}).name), (l.options || []).map((x) => `${LE(x.name)}: ${LE(x.value)}`).join('; '), l.qty || 1, unit ? unit.toFixed(2) : '', unit ? (l.exact ? 'exact' : 'from') : 'on request', unit ? round2(unit * (l.qty || 1)).toFixed(2) : '', r.sample ? 'yes' : ''].map(safeCell));
  }));
  download(`metalfabrik-requests-${today()}.csv`, toCSV(rows));
  toast(`Exported ${plural(list.length, 'request')}`);
}
function csvWish(lists, byId) {
  const rows = [['Customer', 'Company', 'E-mail', 'Last change', 'SKU', 'Product', 'Sample']];
  lists.forEach((w) => w.items.forEach((x) => { const p = byId.get(x.id); rows.push([w.owner, w.company, w.email, String(w.at).slice(0, 10), x.sku || (p && p.sku) || '', p ? LE(p.name) : LE(x.name) || x.id, w.sample ? 'yes' : ''].map(safeCell)); }));
  download(`metalfabrik-wishlists-${today()}.csv`, toCSV(rows));
  toast(`Exported ${plural(lists.length, 'wishlist')}`);
}

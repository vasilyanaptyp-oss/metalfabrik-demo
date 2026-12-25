/* Change log: every save with who changed what and when; one click shows the changed fields of a product. */
import { $, esc, icon, store, fmtDate, users, plural } from './core.js';

export async function render(view) {
  const log = store.get().log || [];
  const names = [...new Set([...users().map((u) => u.name), ...log.map((l) => l.by).filter(Boolean)])];
  const f = { q: '', who: '' };
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Change log<span class="ph__count">${log.length}</span></h1><p class="ph__sub">Every save, with the person, the time and what was changed. For products you can compare the versions and bring an earlier one back.</p></div></div>
    <section class="panel">${log.length ? `<div class="toolbar"><div class="search">${icon('search')}<input class="input" type="search" placeholder="Search in the changes" aria-label="Search in the changes" data-q></div>
      <select class="select" data-who aria-label="Filter by person"><option value="">Everyone</option>${names.map((n) => `<option>${esc(n)}</option>`).join('')}</select></div>
      <div class="tbl-wrap"><table class="tbl log-tbl"><thead><tr><th>When</th><th>Who</th><th>What</th><th><span class="sr">Details</span></th></tr></thead><tbody data-rows></tbody></table></div>
      <div class="empty" data-empty hidden><b>No changes match</b><span>Try another word or person.</span></div>` : '<div class="empty"><b>No changes yet</b><span>Change a product, a price or a text and press Save: the change appears here with your name.</span><a class="btn" href="#/products">Open products</a></div>'}</section>`;
  if (!log.length) return null;
  const draw = () => {
    const s = f.q.trim().toLowerCase();
    const list = log.filter((l) => (!f.who || (l.by || 'Admin') === f.who) && (!s || l.text.toLowerCase().includes(s)));
    $('[data-rows]', view).innerHTML = list.map((l) => `<tr><td class="nowrap">${esc(fmtDate(l.t))}<span class="small muted" style="display:block">${esc(new Date(l.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</span></td><td class="nowrap">${esc(l.by || 'Admin')}</td>
      <td style="overflow-wrap:anywhere">${l.href ? `<a class="pname" href="${esc(l.href)}">${esc(l.text)}</a>` : esc(l.text)}</td>
      <td class="nowrap" style="text-align:right">${l.pid ? `<a class="btn btn--sm" href="#/history/${encodeURIComponent(l.pid)}?v=${l.n}">Compare<span class="sr"> the versions: ${esc(l.text)}</span></a>` : ''}</td></tr>`).join('');
    $('[data-empty]', view).hidden = !!list.length;
  };
  $('[data-q]', view).oninput = (e) => { f.q = e.target.value; draw(); };
  $('[data-who]', view).onchange = (e) => { f.who = e.target.value; draw(); };
  draw();
  void plural;
  return null;
}

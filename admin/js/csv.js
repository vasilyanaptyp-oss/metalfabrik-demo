/* CSV helpers: parse (comma or semicolon, quoted fields, BOM), build, download. */
export function parseCSV(text) {
  text = String(text || '').replace(/^﻿/, '');
  const first = text.split('\n')[0] || '';
  const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += ch;
  }
  if (f !== '' || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
  return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
}
const cell = (v) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const toCSV = (rows) => '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
export function download(name, text, type = 'text/csv;charset=utf-8') {
  const u = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
export const readFile = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(file, 'utf-8'); });
export function col(head, ...names) {
  const h = head.map((x) => String(x).trim().toLowerCase());
  for (const n of names) { const i = h.findIndex((x) => x === n || x.startsWith(n)); if (i >= 0) return i; }
  return -1;
}
/* a text typed by a visitor that starts like a formula gets an apostrophe, so Excel shows it instead of running it (phone numbers stay as they are) */
export const safeCell = (v) => { const s = v == null ? '' : String(v); return /^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d ().-]+$/.test(s) ? "'" + s : s; };

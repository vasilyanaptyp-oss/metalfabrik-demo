/* Excel files (.xlsx) without a library: an .xlsx is a zip with XML inside. Read: every sheet as rows of text, plus which cells Excel holds as
   numbers. Write: text cells stay text (a SKU like 11210.150 keeps its last zero), prices are numbers with two decimals. */
const MAX = 120 * 1024 * 1024;   /* unpacked size of one part: a damaged or hostile file cannot fill the memory */
const u16 = (d, o) => d.getUint16(o, true), u32 = (d, o) => d.getUint32(o, true);

async function pump(bytes, stream, limit = Infinity) {
  const rd = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > limit) { rd.cancel(); throw new Error('The file is too large to open here.'); } parts.push(value); }
  const out = new Uint8Array(n); let o = 0; parts.forEach((p) => { out.set(p, o); o += p.length; });
  return out;
}

async function unzip(buf) {
  const b = new Uint8Array(buf), d = new DataView(buf);
  let e = b.length - 22;
  while (e >= 0 && e > b.length - 65558 && u32(d, e) !== 0x06054b50) e--;
  if (e < 0 || u32(d, e) !== 0x06054b50) throw new Error('This is not a readable Excel file.');
  const files = new Map(); let p = u32(d, e + 16);
  for (let i = 0, n = u16(d, e + 10); i < n; i++) {
    if (u32(d, p) !== 0x02014b50) break;
    const nl = u16(d, p + 28), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
    files.set(name.replace(/^\//, ''), { method: u16(d, p + 10), size: u32(d, p + 20), at: u32(d, p + 42) });
    p += 46 + nl + u16(d, p + 30) + u16(d, p + 32);
  }
  return async (name) => {
    const f = files.get(name); if (!f) return null;
    const s = f.at + 30 + u16(d, f.at + 26) + u16(d, f.at + 28), raw = b.subarray(s, s + f.size);
    if (f.method === 0) return new TextDecoder().decode(raw);
    if (f.method !== 8) throw new Error('This Excel file uses a compression that cannot be read here. Save it again in Excel.');
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser is too old to open Excel files. Update it, or save the file as CSV (UTF-8).');
    return new TextDecoder().decode(await pump(raw, new DecompressionStream('deflate-raw'), MAX));
  };
}
const xml = (s) => {
  const doc = new DOMParser().parseFromString(s, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('This Excel file is damaged. Open it in Excel and save it again.');
  return doc;
};
const tags = (el, n) => Array.from(el.getElementsByTagNameNS('*', n));
const unesc = (s) => s.replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => { const c = parseInt(h, 16); return c === 13 ? '' : String.fromCharCode(c); }).replace(/\r\n?/g, '\n');
/* the text of a string item: plain or rich text, without the phonetic hints of Asian fonts */
const textOf = (el) => unesc(tags(el, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join(''));
const colNo = (ref) => { let n = 0; for (const c of ref) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) break; n = n * 26 + k; } return n - 1; };
/* 445.40000000000003 (the way a file may store 445.4) comes back as 445.4 */
const numText = (v) => { const n = Number(v); return v === '' || !isFinite(n) ? v : String(Number(n.toPrecision(12))); };

/** [{name, rows: string[][], isNum(row, col)}] for every visible sheet with content */
export async function readXlsx(buf) {
  const sig = new Uint8Array(buf.slice(0, 8));
  if (sig[0] === 0xd0 && sig[1] === 0xcf) throw new Error('This is an old .xls file or a file with a password. In Excel choose Save as, Excel workbook (.xlsx), without a password.');
  const get = await unzip(buf);
  const wbText = await get('xl/workbook.xml');
  if (!wbText) throw new Error('This is not an Excel workbook (.xlsx).');
  const rels = new Map(tags(xml(await get('xl/_rels/workbook.xml.rels')), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const ss = await get('xl/sharedStrings.xml');
  const shared = ss ? tags(xml(ss), 'si').map(textOf) : [];
  const out = [];
  for (const s of tags(xml(wbText), 'sheet')) {
    if (/hidden/i.test(s.getAttribute('state') || '')) continue;
    const id = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const target = String(rels.get(id) || ''), path = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
    const text = await get(path); if (!text) continue;
    const rows = [], nums = new Set(); let auto = 0;
    tags(xml(text), 'row').forEach((r) => {
      const ri = r.getAttribute('r') ? Number(r.getAttribute('r')) - 1 : auto;
      auto = ri + 1; if (ri > 50000) return;
      const row = []; let next = 0;
      tags(r, 'c').forEach((c) => {
        const ci = c.getAttribute('r') ? colNo(c.getAttribute('r')) : next; next = ci + 1; if (ci > 500) return;
        const t = c.getAttribute('t') || 'n', v = tags(c, 'v')[0], raw = v ? v.textContent : '';
        let x = '';
        if (t === 's') x = shared[Number(raw)] ?? '';
        else if (t === 'inlineStr') x = textOf(c);
        else if (t === 'b') x = raw === '1' ? '1' : '0';
        else if (t === 'n') { x = numText(raw); if (raw !== '') nums.add(ri + ',' + ci); } else x = unesc(raw);
        row[ci] = x;
      });
      rows[ri] = Array.from(row, (x) => x ?? '');
    });
    const full = Array.from(rows, (r) => r || []);
    if (full.some((r) => r.some((x) => String(x).trim() !== ''))) out.push({ name: s.getAttribute('name') || 'Sheet', rows: full, isNum: (r, c) => nums.has(r + ',' + c) });
  }
  return out;
}

/* ------------------------------------------------------------ write */
let crcT = null;
function crc32(b) {
  if (!crcT) crcT = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
async function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  for (const [name, text] of files) {
    const nm = enc.encode(name), raw = enc.encode(text), crc = crc32(raw);
    let body = raw, method = 0;
    if (typeof CompressionStream !== 'undefined') { try { body = await pump(raw, new CompressionStream('deflate-raw')); method = 8; } catch { body = raw; } }
    const rec = (central) => {
      const h = new DataView(new ArrayBuffer(central ? 46 : 30)); let o = 0;
      const w2 = (v) => { h.setUint16(o, v, true); o += 2; }, w4 = (v) => { h.setUint32(o, v, true); o += 4; };
      w4(central ? 0x02014b50 : 0x04034b50); if (central) w2(20); w2(20); w2(0x0800); w2(method); w2(0); w2(0x5c21); w4(crc); w4(body.length); w4(raw.length); w2(nm.length); w2(0);
      if (central) { w2(0); w2(0); w2(0); w4(0); w4(at); }
      return new Uint8Array(h.buffer);
    };
    dir.push(rec(true), nm); parts.push(rec(false), nm, body); at += 30 + nm.length + body.length;
  }
  const size = dir.reduce((n, x) => n + x.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const X = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const colName = (i) => { let s = ''; for (i += 1; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = 'http://schemas.openxmlformats.org/package/2006/relationships', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';

/** sheets: [{name, rows}], the first row is the header; columns whose header says "price" are written as numbers */
export function writeXlsx(sheets) {
  const sheet = ({ rows }) => {
    const head = rows[0] || [], isPrice = head.map((h) => /price/i.test(h));
    const width = head.map((h, c) => Math.min(48, Math.max(10, ...rows.slice(0, 60).map((r) => Math.min(48, String(r[c] ?? '').split('\n')[0].length + 2)))));
    const cell = (v, r, c) => {
      if (v == null || v === '') return '';
      const ref = colName(c) + (r + 1);
      if (r && isPrice[c] && /^\d+(\.\d+)?$/.test(v)) return `<c r="${ref}" s="2"><v>${v}</v></c>`;
      return `<c r="${ref}" s="${r ? 1 : 3}" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`;
    };
    return `${HEAD}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${width.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" style="${isPrice[i] ? 2 : 1}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  };
  const n = sheets.map((_, i) => i + 1);
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/>${n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${CT}worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${RN}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="${NS}" xmlns:r="${RN}"><sheets>${sheets.map((s, i) => `<sheet name="${X(s.name).slice(0, 31)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="${PR}">${n.map((i) => `<Relationship Id="rId${i}" Type="${RN}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId${n.length + 1}" Type="${RN}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${HEAD}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)]),
  ]);
}

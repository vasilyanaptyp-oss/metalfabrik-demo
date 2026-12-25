/* A spreadsheet file as sheets of rows: .xlsx, or .csv in UTF-8 or in the Baltic encoding that Excel uses for a plain "CSV". */
import { parseCSV } from './csv.js';
import { readXlsx } from './xlsx.js';

export const TABLE_ACCEPT = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';
const MAX_FILE = 25 * 1024 * 1024;

/** {name, sheets: [{name, rows, isNum?}], note}; throws an Error with a sentence for the user */
export async function readTable(file) {
  if (!/\.(xlsx|csv|xls)$/i.test(file.name)) throw new Error(`${file.name}: please choose an Excel (.xlsx) or a CSV file.`);
  if (file.size > MAX_FILE) throw new Error(`${file.name} is larger than 25 MB. Split it into smaller files.`);
  const buf = await file.arrayBuffer(), b = new Uint8Array(buf.slice(0, 4));
  if ((b[0] === 0x50 && b[1] === 0x4b) || (b[0] === 0xd0 && b[1] === 0xcf)) {
    const sheets = await readXlsx(buf);
    if (!sheets.length) throw new Error(`${file.name} has no rows.`);
    return { name: file.name, sheets, note: '' };
  }
  if (!/\.csv$/i.test(file.name)) throw new Error(`${file.name} is not a readable Excel file. Open it in Excel and save it again as .xlsx.`);
  let text, note = '';
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('windows-1257').decode(buf); note = 'The file is not in UTF-8; it was read in the Baltic Windows encoding. Check the Latvian letters in the preview.'; }
  return { name: file.name, sheets: [{ name: file.name, rows: parseCSV(text) }], note };
}

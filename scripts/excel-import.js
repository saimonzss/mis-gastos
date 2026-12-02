// Pure conversion of Excel rows into Mis Gastos expenses. Used by scripts/import-excel.mjs.
import { catByKey } from '../src/categories.js';

const DEFAULT_USD = 'us\\$|u\\$s|usd|d[oó]lar';
const pad = (n) => String(n).padStart(2, '0');

function validYMD(y, m, d) {
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
}

export function parseExcelDate(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return validYMD(v.getFullYear(), v.getMonth() + 1, v.getDate());
  if (typeof v === 'number' && v > 0) {
    const dt = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000); // Excel serial (1900 system)
    return validYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  if (typeof v !== 'string') return null;
  const s = v.trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return validYMD(y, Number(m[2]), Number(m[1]));
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? validYMD(Number(m[1]), Number(m[2]), Number(m[3])) : null;
}

export function parseAmount(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

export function convertRows(rows, config) {
  const { date: dCol, amount: aCol, description: tCol } = config.columns;
  const usdRe = new RegExp(config.usd?.pattern || DEFAULT_USD, 'i');
  const usdCol = config.usd?.column || config.columns.currency;
  const rules = (config.rules || []).map((r) => ({ re: new RegExp(r.pattern, 'i'), cat: r.cat }));
  const expenses = [];
  const rejected = [];
  rows.forEach((row, i) => {
    const rowNum = row.__row ?? i + 2;
    if (isBlank(row[dCol]) && isBlank(row[aCol]) && isBlank(row[tCol])) return;
    const description = isBlank(row[tCol]) ? '' : String(row[tCol]).trim();
    const date = parseExcelDate(row[dCol]);
    if (!date) { rejected.push({ row: rowNum, reason: `fecha ilegible: ${row[dCol] ?? ''}` }); return; }
    const value = parseAmount(row[aCol]);
    if (value === null || value <= 0) { rejected.push({ row: rowNum, reason: `monto ilegible: ${row[aCol] ?? ''}` }); return; }
    const curCell = usdCol && !isBlank(row[usdCol]) ? String(row[usdCol]) : null;
    const usd = curCell !== null ? usdRe.test(curCell) : usdRe.test(`${description} ${typeof row[aCol] === 'string' ? row[aCol] : ''}`);
    const cat = rules.find((r) => r.re.test(description))?.cat || 'otr';
    if (catByKey(cat).needsNote && !description) { rejected.push({ row: rowNum, reason: 'sin descripción' }); return; }
    const amount = usd ? Math.round(value * 100) : Math.round(value);
    if (amount < 1) { rejected.push({ row: rowNum, reason: `monto ilegible: ${row[aCol]}` }); return; }
    const expense = {
      id: `xls-${rowNum}`, date, createdAt: new Date(Date.parse(`${date}T12:00:00.000Z`) + i).toISOString(),
      cat, amount, cur: usd ? 'USD' : 'ARS',
    };
    if (description) expense.note = description.slice(0, 200);
    expenses.push(expense);
  });
  return { expenses, rejected };
}

export function summarize(expenses) {
  const by = {};
  for (const x of expenses) {
    const m = x.date.slice(0, 7);
    by[m] ??= { month: m, count: 0, ARS: 0, USD: 0 };
    by[m].count++;
    by[m][x.cur] += x.amount;
  }
  return Object.values(by).sort((a, b) => (a.month < b.month ? -1 : 1));
}

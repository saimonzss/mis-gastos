import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { convertRows, summarize, parseExcelDate, parseAmount } from '../scripts/excel-import.js';
import { validateState } from '../src/validate.js';
import { parseBackup } from '../src/backup.js';

const XLSX = createRequire(import.meta.url)('xlsx');
const ROOT = path.resolve(import.meta.dirname, '..');
const config = {
  columns: { date: 'Fecha', amount: 'Monto', description: 'Detalle', currency: 'Moneda' },
  usd: { column: 'Moneda', pattern: 'us\\$|u\\$s|usd|d[oó]lar' },
  rules: [
    { pattern: 'coto|carrefour|d[ií]a|super', cat: 'super' },
    { pattern: 'netflix|spotify|google', cat: 'subs' },
    { pattern: 'cine|restaurant|cena', cat: 'sal' },
  ],
};

test('parseExcelDate handles serials, Date objects and d/m/yyyy strings', () => {
  assert.equal(parseExcelDate(45962), '2025-11-01');
  assert.equal(parseExcelDate('3/10/2025'), '2025-10-03');
  assert.equal(parseExcelDate('03/10/25'), '2025-10-03');
  assert.equal(parseExcelDate(new Date(2025, 9, 3)), '2025-10-03');
  assert.equal(parseExcelDate('2025-10-03'), '2025-10-03');
  assert.equal(parseExcelDate('31/02/2025'), null);
  assert.equal(parseExcelDate('mañana'), null);
});

test('parseAmount handles numbers and Argentine-formatted strings', () => {
  assert.equal(parseAmount(1234.5), 1234.5);
  assert.equal(parseAmount('$ 1.234,50'), 1234.5);
  assert.equal(parseAmount('US$ 12,99'), 12.99);
  assert.equal(parseAmount('1234.5'), 1234.5);
  assert.equal(parseAmount('15.000'), 15000);
  assert.equal(parseAmount('abc'), null);
});

test('convertRows maps categories, currencies and notes', () => {
  const rows = [
    { __row: 2, Fecha: 45962, Monto: '$ 1.234,50', Detalle: 'Coto' },
    { __row: 3, Fecha: '3/10/2025', Monto: 'US$ 12,99', Detalle: 'Netflix', Moneda: 'USD' },
    { __row: 4, Fecha: '4/10/2025', Monto: 25, Detalle: 'Compra dólares', Moneda: 'u$s' },
    { __row: 5, Fecha: '5/10/2025', Monto: 9000, Detalle: 'Farmacia' },
    { __row: 6, Fecha: '6/10/2025', Monto: 5000, Detalle: '' },
    { __row: 7 },
    { __row: 8, Fecha: 'ayer', Monto: 100, Detalle: 'Coto' },
    { __row: 9, Fecha: '7/10/2025', Monto: -5, Detalle: 'Coto' },
    { __row: 10, Fecha: '8/10/2025', Monto: 3000, Detalle: 'Cena con amigas' },
  ];
  const { expenses, rejected } = convertRows(rows, config);
  const simple = expenses.map(({ date, cat, amount, cur, note }) => ({ date, cat, amount, cur, note }));
  assert.deepEqual(simple, [
    { date: '2025-11-01', cat: 'super', amount: 1235, cur: 'ARS', note: 'Coto' },
    { date: '2025-10-03', cat: 'subs', amount: 1299, cur: 'USD', note: 'Netflix' },
    { date: '2025-10-04', cat: 'otr', amount: 2500, cur: 'USD', note: 'Compra dólares' },
    { date: '2025-10-05', cat: 'otr', amount: 9000, cur: 'ARS', note: 'Farmacia' },
    { date: '2025-10-08', cat: 'sal', amount: 3000, cur: 'ARS', note: 'Cena con amigas' },
  ]);
  assert.deepEqual(rejected, [
    { row: 6, reason: 'sin descripción' },
    { row: 8, reason: 'fecha ilegible: ayer' },
    { row: 9, reason: 'monto ilegible: -5' },
  ]);
  validateState({ version: 1, expenses, lastBackupAt: null });
  assert.equal(new Set(expenses.map((x) => x.id)).size, expenses.length);
});

test('USD detected from the description when there is no currency column', () => {
  const cfg = { columns: { date: 'Fecha', amount: 'Monto', description: 'Detalle' }, rules: [] };
  const { expenses } = convertRows([{ __row: 2, Fecha: '1/1/2026', Monto: 10, Detalle: 'Spotify USD' }], cfg);
  assert.equal(expenses[0].cur, 'USD');
  assert.equal(expenses[0].amount, 1000);
});

test('long descriptions are cut to 200 characters', () => {
  const { expenses } = convertRows([{ __row: 2, Fecha: '1/1/2026', Monto: 10, Detalle: 'x'.repeat(250) }], config);
  assert.equal(expenses[0].note.length, 200);
});

test('summarize totals per month, ascending', () => {
  const { expenses } = convertRows([
    { __row: 2, Fecha: '1/10/2025', Monto: 100, Detalle: 'Coto' },
    { __row: 3, Fecha: '2/10/2025', Monto: 5, Detalle: 'Netflix', Moneda: 'USD' },
    { __row: 4, Fecha: '1/9/2025', Monto: 50, Detalle: 'Coto' },
  ], config);
  assert.deepEqual(summarize(expenses), [
    { month: '2025-09', count: 1, ARS: 50, USD: 0 },
    { month: '2025-10', count: 2, ARS: 100, USD: 500 },
  ]);
});

test('CLI converts an .xlsx into a backup file the app accepts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-'));
  const ws = XLSX.utils.json_to_sheet([
    { Fecha: '1/10/2025', Monto: 1000, Detalle: 'Coto' },
    { Fecha: '2/10/2025', Monto: 'US$ 9,99', Detalle: 'Netflix', Moneda: 'USD' },
    { Fecha: 'no sé', Monto: 1, Detalle: 'Coto' },
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Gastos');
  const xlsx = path.join(dir, 'gastos.xlsx');
  XLSX.writeFile(wb, xlsx);
  const cfgPath = path.join(dir, 'config.json');
  fs.writeFileSync(cfgPath, JSON.stringify(config));
  const out = path.join(dir, 'out.json');
  const stdout = execFileSync('node', [path.join(ROOT, 'scripts/import-excel.mjs'), xlsx, cfgPath, out], { encoding: 'utf8' });
  assert.match(stdout, /2025-10/);
  assert.match(stdout, /Fila 4: fecha ilegible: no sé/);
  const state = parseBackup(fs.readFileSync(out, 'utf8'));
  assert.equal(state.expenses.length, 2);
  assert.equal(state.lastBackupAt, null);
});

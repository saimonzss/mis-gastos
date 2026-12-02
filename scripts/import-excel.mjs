// Converts her Excel history into a Mis Gastos backup file, to load with "Recuperar una copia".
// Usage: node scripts/import-excel.mjs <excel> <config.json> [out.json]
// Never commit the Excel, the config or the output: they hold personal data (see .gitignore).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { convertRows, summarize } from './excel-import.js';
import { validateState } from '../src/validate.js';
import { exportBackup } from '../src/backup.js';
import { formatMoney } from '../src/money.js';

const XLSX = createRequire(import.meta.url)('xlsx');
const [excel, configPath, outArg] = process.argv.slice(2);
if (!excel || !configPath) {
  console.error('Uso: node scripts/import-excel.mjs <excel> <config.json> [salida.json]');
  process.exit(2);
}
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const wb = XLSX.readFile(excel);
const sheetName = config.sheet || wb.SheetNames[0];
const ws = wb.Sheets[sheetName];
if (!ws) { console.error(`No existe la hoja "${sheetName}". Hojas: ${wb.SheetNames.join(', ')}`); process.exit(2); }
const rows = XLSX.utils.sheet_to_json(ws, { raw: true }).map((r) => ({ ...r, __row: r.__rowNum__ + 1 }));

const { expenses, rejected } = convertRows(rows, config);
const state = { version: 1, expenses, lastBackupAt: null };
try {
  validateState(state);
} catch (e) {
  console.error('El resultado no es válido:', e.message);
  process.exit(1);
}

const out = outArg || path.join('import', 'mis-gastos-copia-historial.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, exportBackup(state));

console.log(`Hoja: ${sheetName} — ${rows.length} filas leídas, ${expenses.length} gastos, ${rejected.length} filas sin pasar\n`);
console.log('Mes       Gastos  Pesos            Dólares');
for (const s of summarize(expenses)) {
  console.log(`${s.month}  ${String(s.count).padStart(6)}  ${formatMoney(s.ARS, 'ARS').padEnd(15)}  ${s.USD ? formatMoney(s.USD, 'USD') : '-'}`);
}
const byCat = {};
for (const x of expenses) byCat[x.cat] = (byCat[x.cat] || 0) + 1;
console.log('\nPor categoría:', Object.entries(byCat).map(([k, v]) => `${k} ${v}`).join(', '));
if (rejected.length) {
  console.log('\nFilas sin pasar:');
  for (const r of rejected) console.log(`  Fila ${r.row}: ${r.reason}`);
}
console.log(`\nArchivo generado: ${out}`);

// Deep shape check for a State. Throws Error with a short reason when something is wrong.
import { catByKey } from './categories.js';

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const fail = (what) => { throw new Error(`Datos inválidos: ${what}`); };

function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function validateExpense(x) {
  if (!isObj(x) || typeof x.id !== 'string' || !x.id) fail('gasto sin id');
  if (!validDate(x.date)) fail('fecha');
  if (typeof x.createdAt !== 'string' || Number.isNaN(Date.parse(x.createdAt))) fail('momento de carga');
  const cat = catByKey(x.cat);
  if (!cat) fail('categoría');
  if (!Number.isInteger(x.amount) || x.amount < 1) fail('monto');
  if (x.cur !== 'ARS' && x.cur !== 'USD') fail('moneda');
  if (x.note !== undefined && (typeof x.note !== 'string' || x.note.length > 200)) fail('texto');
  if (cat.needsNote && !(typeof x.note === 'string' && x.note.trim())) fail('falta el texto');
}

export function validateState(s) {
  if (!isObj(s) || s.version !== 1) fail('versión');
  if (!Array.isArray(s.expenses)) fail('gastos');
  const ids = new Set();
  for (const x of s.expenses) {
    validateExpense(x);
    if (ids.has(x.id)) fail('gasto repetido');
    ids.add(x.id);
  }
  if (!(s.lastBackupAt === null || (typeof s.lastBackupAt === 'string' && !Number.isNaN(Date.parse(s.lastBackupAt))))) fail('última copia');
}

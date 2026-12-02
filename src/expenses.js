// Pure queries and mutations over State. Mutations return a new state and never touch the input.
import { monthOf } from './dates.js';
import { catByKey } from './categories.js';

const newest = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0);
const norm = (s) => (s || '').trim().toLowerCase();

export function addExpense(state, { date, cat, amount, cur, note }, now = new Date()) {
  const expense = { id: globalThis.crypto.randomUUID(), date, createdAt: now.toISOString(), cat, amount, cur };
  const trimmed = (note || '').trim();
  if (trimmed) expense.note = trimmed;
  return { state: { ...state, expenses: [...state.expenses, expense] }, expense };
}

export const removeExpense = (state, id) => ({ ...state, expenses: state.expenses.filter((x) => x.id !== id) });

export const expensesForMonth = (state, key) => state.expenses.filter((x) => monthOf(x.date) === key).sort(newest);

export const recentExpenses = (state, key, n = 4) => expensesForMonth(state, key).slice(0, n);

export function monthTotals(state, key) {
  const t = { ARS: 0, USD: 0 };
  for (const x of state.expenses) if (monthOf(x.date) === key) t[x.cur] += x.amount;
  return t;
}

export function categorySums(state, key, cur) {
  const sums = {};
  for (const x of state.expenses) if (monthOf(x.date) === key && x.cur === cur) sums[x.cat] = (sums[x.cat] || 0) + x.amount;
  return Object.entries(sums).map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount);
}

export function monthsWithData(state, currentKey) {
  const set = new Set([currentKey]);
  for (const x of state.expenses) set.add(monthOf(x.date));
  return [...set].filter((k) => k <= currentKey).sort().reverse();
}

export function prevMonth(state, key, currentKey) {
  return monthsWithData(state, currentKey).find((k) => k < key) ?? null;
}

export function nextMonth(state, key, currentKey) {
  return monthsWithData(state, currentKey).filter((k) => k > key).pop() ?? null;
}

export function lastByNote(state, cat, note) {
  const want = norm(note);
  if (!want) return null;
  return state.expenses.filter((x) => x.cat === cat && norm(x.note) === want).sort(newest)[0] ?? null;
}

export function noteSuggestions(state, cat, max = 6) {
  const seen = new Set();
  const out = [];
  for (const x of state.expenses.filter((y) => y.cat === cat && y.note).sort(newest)) {
    if (!seen.has(norm(x.note))) { seen.add(norm(x.note)); out.push(x.note); }
  }
  for (const d of catByKey(cat)?.defaults || []) {
    if (!seen.has(norm(d))) { seen.add(norm(d)); out.push(d); }
  }
  return out.slice(0, max);
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateState } from '../src/validate.js';
import { CATEGORIES, catByKey } from '../src/categories.js';
import {
  addExpense, removeExpense, expensesForMonth, recentExpenses, monthTotals, categorySums,
  monthsWithData, prevMonth, nextMonth, lastByNote, noteSuggestions,
} from '../src/expenses.js';

let n = 0;
const e = (date, cat, amount, cur = 'ARS', note, createdAt) =>
  ({ id: 'id' + (++n), date, createdAt: createdAt || `${date}T12:00:00.000Z`, cat, amount, cur, ...(note ? { note } : {}) });
const st = (expenses) => ({ version: 1, expenses, lastBackupAt: null });

test('categories are fixed and in order', () => {
  assert.deepEqual(CATEGORIES.map((c) => c.key), ['super', 'subs', 'sal', 'otr']);
  assert.equal(catByKey('subs').kind, 'Suscripción');
  assert.deepEqual(catByKey('subs').defaults, ['Netflix', 'Google', 'Spotify', 'YouTube']);
  assert.equal(catByKey('otr').needsNote, true);
  assert.equal(catByKey('super').needsNote, false);
});

test('validateState rejects bad expenses', () => {
  const bad = [
    e('2026-11-17', 'subs', 100),
    e('2026-11-17', 'super', 0),
    e('2026-11-17', 'super', 1.5),
    e('2026-11-17', 'super', 100, 'EUR'),
    e('2026-13-01', 'super', 100),
    e('2026-11-17', 'otr', 100, 'ARS', 'x'.repeat(201)),
    e('2026-11-17', 'otr', 100, 'ARS', '   '),
    e('2026-11-17', 'viajes', 100),
  ];
  for (const x of bad) assert.throws(() => validateState(st([x])), JSON.stringify(x));
  assert.throws(() => validateState({ version: 2, expenses: [], lastBackupAt: null }));
  const dup = e('2026-11-17', 'super', 1);
  assert.throws(() => validateState(st([dup, { ...dup }])), 'duplicate ids');
});

test('validateState accepts super with a note and USD', () => {
  validateState(st([e('2026-11-17', 'super', 100, 'ARS', 'Coto'), e('2026-11-17', 'subs', 199, 'USD', 'Google One')]));
});

test('addExpense trims note, does not mutate input, returns the expense', () => {
  const s0 = st([]);
  const { state, expense } = addExpense(s0, { date: '2026-11-17', cat: 'subs', amount: 8900, cur: 'ARS', note: '  Netflix ' }, new Date('2026-11-17T15:00:00Z'));
  assert.equal(s0.expenses.length, 0);
  assert.equal(state.expenses.length, 1);
  assert.equal(expense.note, 'Netflix');
  assert.equal(expense.createdAt, '2026-11-17T15:00:00.000Z');
  assert.ok(expense.id);
  validateState(state);
  const { expense: e2 } = addExpense(s0, { date: '2026-11-17', cat: 'super', amount: 1, cur: 'ARS', note: '  ' });
  assert.equal('note' in e2, false);
});

test('removeExpense removes by id without mutating', () => {
  const a = e('2026-11-17', 'super', 1);
  const s = st([a]);
  assert.equal(removeExpense(s, a.id).expenses.length, 0);
  assert.equal(s.expenses.length, 1);
});

test('expensesForMonth sorts by date desc then createdAt desc', () => {
  const early = e('2026-11-10', 'super', 1, 'ARS', null, '2026-11-17T10:00:00Z');
  const late = e('2026-11-10', 'sal', 2, 'ARS', null, '2026-11-17T11:00:00Z');
  const backdated = e('2026-11-05', 'super', 3, 'ARS', null, '2026-11-17T12:00:00Z');
  const newest = e('2026-11-12', 'super', 4);
  const other = e('2026-10-30', 'super', 5);
  const s = st([early, backdated, late, newest, other]);
  assert.deepEqual(expensesForMonth(s, '2026-11').map((x) => x.amount), [4, 2, 1, 3]);
  assert.deepEqual(recentExpenses(s, '2026-11', 2).map((x) => x.amount), [4, 2]);
});

test('monthTotals keeps currencies apart', () => {
  const s = st([e('2026-11-01', 'super', 12300), e('2026-11-02', 'subs', 8900, 'ARS', 'Netflix'), e('2026-11-03', 'subs', 199, 'USD', 'G'), e('2026-10-03', 'super', 999)]);
  assert.deepEqual(monthTotals(s, '2026-11'), { ARS: 21200, USD: 199 });
  assert.deepEqual(monthTotals(s, '2026-09'), { ARS: 0, USD: 0 });
});

test('categorySums per currency, desc, no zeros', () => {
  const s = st([e('2026-11-01', 'super', 100), e('2026-11-02', 'sal', 300), e('2026-11-03', 'super', 50), e('2026-11-03', 'subs', 199, 'USD', 'G')]);
  assert.deepEqual(categorySums(s, '2026-11', 'ARS'), [{ cat: 'sal', amount: 300 }, { cat: 'super', amount: 150 }]);
  assert.deepEqual(categorySums(s, '2026-11', 'USD'), [{ cat: 'subs', amount: 199 }]);
});

test('monthsWithData includes current, desc, across years', () => {
  const s = st([e('2025-10-05', 'super', 1), e('2026-09-01', 'super', 1), e('2026-09-20', 'sal', 1)]);
  assert.deepEqual(monthsWithData(s, '2026-12'), ['2026-12', '2026-09', '2025-10']);
});

test('prevMonth and nextMonth skip empty months and stop at current', () => {
  const s = st([e('2025-10-05', 'super', 1), e('2026-09-01', 'super', 1)]);
  assert.equal(prevMonth(s, '2026-12', '2026-12'), '2026-09');
  assert.equal(prevMonth(s, '2026-09', '2026-12'), '2025-10');
  assert.equal(prevMonth(s, '2025-10', '2026-12'), null);
  assert.equal(nextMonth(s, '2026-12', '2026-12'), null);
  assert.equal(nextMonth(s, '2025-10', '2026-12'), '2026-09');
  assert.equal(nextMonth(s, '2026-09', '2026-12'), '2026-12');
});

test('lastByNote: case-insensitive, any month, most recent', () => {
  const old = e('2026-09-15', 'subs', 7900, 'ARS', 'Netflix');
  const recent = e('2026-10-15', 'subs', 8900, 'ARS', 'netflix ');
  const otherCat = e('2026-11-01', 'otr', 1, 'ARS', 'Netflix');
  const s = st([old, recent, otherCat]);
  assert.equal(lastByNote(s, 'subs', '  NETFLIX').amount, 8900);
  assert.equal(lastByNote(s, 'subs', 'Disney'), null);
});

test('noteSuggestions: used first, then defaults, no duplicates, max 6', () => {
  const s = st([e('2026-11-01', 'subs', 1, 'ARS', 'netflix'), e('2026-11-02', 'subs', 1, 'ARS', 'Disney')]);
  assert.deepEqual(noteSuggestions(s, 'subs'), ['Disney', 'netflix', 'Google', 'Spotify', 'YouTube']);
  const many = st(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x, i) => e(`2026-11-0${i + 1}`, 'otr', 1, 'ARS', x)));
  assert.deepEqual(noteSuggestions(many, 'otr'), ['g', 'f', 'e', 'd', 'c', 'b']);
  assert.deepEqual(noteSuggestions(st([]), 'otr'), []);
});

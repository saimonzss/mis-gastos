import { test } from 'node:test';
import assert from 'node:assert/strict';
import { todayISO, shiftDays, monthOf, addMonths, isFuture, dayLabel, longDateLabel, monthLabel, monthName, calendarGrid } from '../src/dates.js';

test('todayISO uses local time', () => {
  assert.equal(todayISO(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(todayISO(new Date(2026, 10, 7, 0, 1)), '2026-11-07');
});

test('shiftDays crosses months and leap years', () => {
  assert.equal(shiftDays('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDays('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftDays('2026-12-31', 1), '2027-01-01');
});

test('monthOf and addMonths cross years', () => {
  assert.equal(monthOf('2026-11-17'), '2026-11');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(addMonths('2025-12', 1), '2026-01');
  assert.equal(addMonths('2026-05', -17), '2024-12');
});

test('isFuture compares days', () => {
  assert.equal(isFuture('2026-12-03', '2026-12-02'), true);
  assert.equal(isFuture('2026-12-02', '2026-12-02'), false);
  assert.equal(isFuture('2025-12-31', '2026-01-01'), false);
});

test('dayLabel: Hoy, Ayer, short date, year when different', () => {
  assert.equal(dayLabel('2026-12-02', '2026-12-02'), 'Hoy');
  assert.equal(dayLabel('2026-11-30', '2026-12-01'), 'Ayer');
  assert.equal(dayLabel('2026-11-14', '2026-12-02'), '14 nov');
  assert.equal(dayLabel('2025-11-14', '2026-12-02'), '14 nov 2025');
});

test('longDateLabel', () => {
  assert.equal(longDateLabel('2026-12-02', '2026-12-02'), 'Hoy');
  assert.equal(longDateLabel('2026-12-01', '2026-12-02'), 'Ayer');
  assert.equal(longDateLabel('2026-11-12', '2026-12-02'), '12 de noviembre');
  assert.equal(longDateLabel('2025-11-12', '2026-12-02'), '12 de noviembre de 2025');
});

test('monthLabel and monthName', () => {
  assert.equal(monthLabel('2025-10'), 'Octubre 2025');
  assert.equal(monthName('2026-09'), 'septiembre');
});

test('calendarGrid starts weeks on Monday with null padding', () => {
  const g = calendarGrid('2026-12'); // 1 Dec 2026 is a Tuesday
  assert.deepEqual(g[0].slice(0, 2), [null, '2026-12-01']);
  assert.equal(g.flat().filter(Boolean).length, 31);
  assert.ok(g.every((w) => w.length === 7));
  const feb = calendarGrid('2027-02'); // 1 Feb 2027 is a Monday
  assert.equal(feb[0][0], '2027-02-01');
  assert.equal(feb.length, 4);
});

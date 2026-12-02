import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportBackup, parseBackup, backupFileName, isBackupDue, BackupError } from '../src/backup.js';

const state = {
  version: 1,
  lastBackupAt: '2026-11-01T10:00:00.000Z',
  expenses: [
    { id: 'a', date: '2025-12-31', createdAt: '2025-12-31T20:00:00.000Z', cat: 'super', amount: 12300, cur: 'ARS' },
    { id: 'b', date: '2026-01-01', createdAt: '2026-01-01T10:00:00.000Z', cat: 'subs', amount: 199, cur: 'USD', note: 'Google One' },
    { id: 'c', date: '2026-01-02', createdAt: '2026-01-02T10:00:00.000Z', cat: 'otr', amount: 5000, cur: 'ARS', note: 'Regalo & "tía"' },
  ],
};

test('export then parse round-trips the state', () => {
  const text = exportBackup(state, new Date('2026-11-17T12:00:00Z'));
  const data = JSON.parse(text);
  assert.equal(data.app, 'mis-gastos');
  assert.equal(data.version, 1);
  assert.equal(data.exportedAt, '2026-11-17T12:00:00.000Z');
  assert.deepEqual(parseBackup(text), state);
});

test('backupFileName', () => {
  assert.equal(backupFileName('2026-11-17'), 'mis-gastos-copia-2026-11-17.json');
});

test('parseBackup rejects bad files with clear messages', () => {
  const cases = [
    ['', 'El archivo está vacío'],
    ['{nope', 'El archivo no es una copia válida'],
    [JSON.stringify({ app: 'gym-log', version: 1, state: {} }), 'El archivo no es de esta app'],
    [JSON.stringify({ app: 'mis-gastos', version: 2, state }), 'La copia es de una versión que esta app no conoce'],
    [JSON.stringify({ app: 'mis-gastos', version: 1, state: { version: 1, expenses: [{ id: 'x' }], lastBackupAt: null } }), 'La copia está incompleta o dañada'],
    ['null', 'El archivo no es de esta app'],
  ];
  for (const [text, message] of cases) {
    assert.throws(() => parseBackup(text), (err) => err instanceof BackupError && err.message === message, message);
  }
});

test('isBackupDue', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  assert.equal(isBackupDue({ version: 1, expenses: [], lastBackupAt: null }, now), false);
  assert.equal(isBackupDue({ ...state, lastBackupAt: null }, now), true);
  assert.equal(isBackupDue({ ...state, lastBackupAt: '2026-11-01T12:00:00Z' }, now), true);  // 30 days
  assert.equal(isBackupDue({ ...state, lastBackupAt: '2026-11-02T12:00:00Z' }, now), false); // 29 days
});

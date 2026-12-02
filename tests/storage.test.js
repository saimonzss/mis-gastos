import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, loadState, saveState, StorageError } from '../src/storage.js';

function fakeStore(initial = {}) {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } };
}
const exp = { id: 'a', date: '2026-11-17', createdAt: '2026-11-17T12:00:00.000Z', cat: 'super', amount: 5000, cur: 'ARS' };

test('loadState without data returns the empty default state', () => {
  assert.deepEqual(loadState(fakeStore()), { version: 1, expenses: [], lastBackupAt: null });
  assert.deepEqual(defaultState(), { version: 1, expenses: [], lastBackupAt: null });
});

test('saveState then loadState round-trips', () => {
  const store = fakeStore();
  const s = { ...defaultState(), expenses: [exp] };
  saveState(s, store);
  assert.deepEqual(loadState(store), s);
});

test('loadState with corrupt JSON throws StorageError with a clear message', () => {
  assert.throws(() => loadState(fakeStore({ 'misgastos.state': '{no' })), { name: 'StorageError', message: 'Los datos guardados están dañados' });
});

test('loadState when storage is inaccessible throws StorageError', () => {
  const store = { getItem() { throw new Error('denied'); } };
  assert.throws(() => loadState(store), { message: 'No se puede acceder al almacenamiento' });
});

test('saveState throws StorageError when the quota is exceeded', () => {
  const store = { getItem: () => null, setItem() { throw new Error('QuotaExceededError'); } };
  assert.throws(() => saveState(defaultState(), store), StorageError);
});

test('loadState with valid JSON but invalid inner data throws StorageError', () => {
  const bad = JSON.stringify({ version: 1, expenses: [{ id: 'x' }], lastBackupAt: null });
  assert.throws(() => loadState(fakeStore({ 'misgastos.state': bad })), StorageError);
});

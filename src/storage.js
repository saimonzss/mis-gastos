import { validateState } from './validate.js';

const KEY = 'misgastos.state';

export class StorageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'StorageError';
  }
}

export const defaultState = () => ({ version: 1, expenses: [], lastBackupAt: null });

export function loadState(store = globalThis.localStorage) {
  let raw;
  try {
    raw = store.getItem(KEY);
  } catch (e) {
    throw new StorageError('No se puede acceder al almacenamiento');
  }
  if (raw === null || raw === undefined) return defaultState();
  try {
    const parsed = JSON.parse(raw);
    validateState(parsed);
    return parsed;
  } catch (e) {
    throw new StorageError('Los datos guardados están dañados');
  }
}

export function saveState(state, store = globalThis.localStorage) {
  try {
    store.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    throw new StorageError('No se pudo guardar');
  }
}

// Keeps unreadable stored data under a side key before it is replaced, so nothing is lost for good.
export function stashDamaged(store = globalThis.localStorage, now = Date.now()) {
  try {
    const raw = store.getItem(KEY);
    if (raw !== null && raw !== undefined) store.setItem(`${KEY}.damaged-${now}`, raw);
    return true;
  } catch (e) {
    return false;
  }
}

export async function requestPersistence() {
  try {
    return (await globalThis.navigator?.storage?.persist?.()) === true;
  } catch (e) {
    return false;
  }
}

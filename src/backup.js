import { validateState } from './validate.js';

export class BackupError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BackupError';
  }
}

export const exportBackup = (state, now = new Date()) =>
  JSON.stringify({ app: 'mis-gastos', version: 1, exportedAt: now.toISOString(), state });

export const backupFileName = (today) => `mis-gastos-copia-${today}.json`;

export function parseBackup(text) {
  if (typeof text !== 'string' || text.trim() === '') throw new BackupError('El archivo está vacío');
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new BackupError('El archivo no es una copia válida');
  }
  if (!data || data.app !== 'mis-gastos') throw new BackupError('El archivo no es de esta app');
  if (data.version !== 1) throw new BackupError('La copia es de una versión que esta app no conoce');
  try {
    validateState(data.state);
  } catch (e) {
    throw new BackupError('La copia está incompleta o dañada');
  }
  return data.state;
}

export function isBackupDue(state, now) {
  if (!state.lastBackupAt) return state.expenses.length > 0;
  return now.getTime() - new Date(state.lastBackupAt).getTime() >= 30 * 86400000;
}

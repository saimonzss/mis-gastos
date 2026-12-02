import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startServer, openApp, readState } from './helpers.js';

let server;
before(async () => { server = await startServer(); });
after(async () => { await server.close(); });

let n = 0;
const e = (date, amount) => ({ id: 'b' + (++n), date, createdAt: `${date}T12:00:00.000Z`, cat: 'super', amount, cur: 'ARS' });
const seed = (expenses, lastBackupAt = '2026-11-10T12:00:00.000Z') => ({ version: 1, expenses, lastBackupAt });
const open = (s) => openApp(server.url, { seed: s, clockAt: new Date(2026, 10, 17, 10, 0) });
const file = (obj) => ({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)) });

test('Guardar una copia downloads the backup and records the date', async () => {
  const app = await open(seed([e('2026-11-03', 1000), e('2026-11-04', 2000)], null));
  try {
    await app.page.evaluate(() => { navigator.canShare = () => false; });
    await app.page.click('#tabs [data-go="backup"]');
    assert.match(await app.page.textContent('.last-backup'), /Última copia: nunca/);
    const [download] = await Promise.all([app.page.waitForEvent('download'), app.page.click('text=Guardar una copia')]);
    assert.equal(download.suggestedFilename(), 'mis-gastos-copia-2026-11-17.txt');
    const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(data.app, 'mis-gastos');
    assert.equal(data.state.expenses.length, 2);
    await app.page.waitForFunction(() => document.querySelector('.last-backup').textContent.includes('hoy'));
    assert.ok((await readState(app.page)).lastBackupAt);
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});

test('Recuperar una copia tells both counts before replacing (Review Focus 4)', async () => {
  const mine = [e('2026-11-01', 1), e('2026-11-02', 2), e('2026-11-03', 3)];
  const theirs = [1, 2, 3, 4, 5].map((i) => e('2026-10-0' + i, i * 100));
  const app = await open(seed(mine));
  try {
    await app.page.click('#tabs [data-go="backup"]');
    await app.page.setInputFiles('.restore-file', file({ app: 'mis-gastos', version: 1, exportedAt: '2026-11-01T00:00:00Z', state: seed(theirs) }));
    assert.equal(await app.page.textContent('.confirm-text'),
      'Ahora tenés 3 gastos. La copia tiene 5 gastos. Si seguís, se reemplazan los de ahora por los de la copia.');
    await app.page.click('.confirm-no');
    assert.equal((await readState(app.page)).expenses.length, 3);
    await app.page.setInputFiles('.restore-file', file({ app: 'mis-gastos', version: 1, exportedAt: '2026-11-01T00:00:00Z', state: seed(theirs) }));
    await app.page.click('.confirm-yes');
    await app.page.reload();
    assert.equal((await readState(app.page)).expenses.length, 5);
    assert.match(await app.page.textContent('#main'), /Hola/);
  } finally { await app.close(); }
});

test('a file from another app is rejected and nothing changes', async () => {
  const app = await open(seed([e('2026-11-01', 1)]));
  try {
    await app.page.click('#tabs [data-go="backup"]');
    await app.page.setInputFiles('.restore-file', file({ app: 'gym-log', version: 1, state: {} }));
    assert.equal(await app.page.textContent('.restore-error'), 'El archivo no es de esta app');
    assert.equal(await app.page.isVisible('.confirm'), false);
    assert.equal((await readState(app.page)).expenses.length, 1);
  } finally { await app.close(); }
});

test('the backup reminder shows on Inicio after 30 days and Más tarde hides it', async () => {
  const app = await open(seed([e('2026-11-01', 1)], '2026-10-16T10:00:00.000Z'));
  try {
    assert.match(await app.page.textContent('.reminder'), /Hace un mes o más que no guardás una copia de seguridad/);
    await app.page.click('.reminder >> text=Más tarde');
    assert.equal(await app.page.locator('.reminder').count(), 0);
    await app.page.click('#tabs [data-go="month"]');
    await app.page.click('#tabs [data-go="home"]');
    assert.equal(await app.page.locator('.reminder').count(), 0);
  } finally { await app.close(); }
  const fresh = await open(seed([e('2026-11-01', 1)], '2026-11-01T10:00:00.000Z'));
  try {
    assert.equal(await fresh.page.locator('.reminder').count(), 0);
  } finally { await fresh.close(); }
});

test('Hacer copia in the reminder opens Copia', async () => {
  const app = await open(seed([e('2026-11-01', 1)], null));
  try {
    await app.page.click('.reminder >> text=Hacer copia');
    assert.match(await app.page.textContent('#main'), /Copia de seguridad/);
    assert.equal(await app.page.getAttribute('#tabs [data-go="backup"]', 'aria-current'), 'page');
  } finally { await app.close(); }
});

test('restoring from the error screen keeps the damaged data aside and says it could not read it (final review #3)', async () => {
  const app = await open('{roto pero importante');
  try {
    await app.page.waitForSelector('#error-screen');
    await app.page.setInputFiles('.restore-file', file({ app: 'mis-gastos', version: 1, exportedAt: '2026-11-01T00:00:00Z', state: seed([e('2026-10-01', 100)]) }));
    assert.equal(await app.page.textContent('.confirm-text'),
      'No pude leer los gastos guardados. La copia tiene 1 gasto. Si seguís, se reemplazan por los de la copia.');
    await app.page.click('.confirm-yes');
    const kept = await app.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('misgastos.state.damaged-')).map((k) => localStorage.getItem(k)));
    assert.deepEqual(kept, ['{roto pero importante']);
    assert.equal((await readState(app.page)).expenses.length, 1);
  } finally { await app.close(); }
});

test('the restore picker accepts any file (WhatsApp/Drive files may lose their type)', async () => {
  const app = await open(seed([]));
  try {
    await app.page.click('#tabs [data-go="backup"]');
    assert.equal(await app.page.getAttribute('.restore-file', 'accept'), null);
  } finally { await app.close(); }
});

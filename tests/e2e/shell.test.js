import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, openApp, readState } from './helpers.js';

let server;
before(async () => { server = await startServer(); });
after(async () => { await server.close(); });

const seed = {
  version: 1, lastBackupAt: new Date().toISOString(),
  expenses: [{ id: 'a', date: '2026-11-10', createdAt: '2026-11-10T12:00:00.000Z', cat: 'super', amount: 5000, cur: 'ARS' }],
};

test('app loads on Inicio without errors and the nav switches screens', async () => {
  const app = await openApp(server.url);
  try {
    await app.page.waitForSelector('#tabs button[aria-current="page"][data-go="home"]');
    assert.ok((await app.page.textContent('#main')).trim().length > 0);
    await app.page.click('#tabs [data-go="month"]');
    await app.page.waitForSelector('#tabs button[aria-current="page"][data-go="month"]');
    await app.page.click('#tabs [data-go="backup"]');
    await app.page.waitForSelector('#tabs button[aria-current="page"][data-go="backup"]');
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});

test('Roboto is self-hosted and loads', async () => {
  const app = await openApp(server.url);
  try {
    await app.page.waitForSelector('#tabs');
    const loaded = await app.page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.family.replace(/"/g, '') === 'Roboto' && f.status === 'loaded').map((f) => f.weight).sort();
    });
    assert.deepEqual(loaded, ['400', '500']);
    assert.equal(await app.page.locator('link[href*="fonts.googleapis"]').count(), 0);
  } finally { await app.close(); }
});

test('manifest is standalone and its icons are served', async () => {
  const app = await openApp(server.url);
  try {
    const m = await (await app.page.request.get(server.url + 'manifest.webmanifest')).json();
    assert.equal(m.display, 'standalone');
    assert.equal(m.name, 'Mis Gastos');
    for (const icon of m.icons) assert.equal((await app.page.request.get(server.url + icon.src)).status(), 200, icon.src);
    assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  } finally { await app.close(); }
});

test('app opens offline after the first load and keeps its data', async () => {
  const app = await openApp(server.url, { seed, serviceWorkers: 'allow' });
  try {
    await app.page.evaluate(() => Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, rej) => setTimeout(() => rej(new Error('service worker never became ready')), 3000)),
    ]));
    await app.context.setOffline(true);
    await app.page.reload();
    await app.page.waitForSelector('#tabs');
    assert.equal((await readState(app.page)).expenses.length, 1);
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});

test('corrupt stored data shows the error screen with a restore option', async () => {
  const app = await openApp(server.url, { seed: '{roto' });
  try {
    await app.page.waitForSelector('#error-screen');
    assert.match(await app.page.textContent('#error-screen'), /Los datos guardados están dañados/);
    assert.equal(await app.page.locator('#error-screen input[type="file"]').count(), 1);
  } finally { await app.close(); }
});

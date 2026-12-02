import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, openApp, readState } from './helpers.js';

let server;
before(async () => { server = await startServer(); });
after(async () => { await server.close(); });

const google = { id: 'g1', date: '2026-10-14', createdAt: '2026-10-14T12:00:00.000Z', cat: 'subs', amount: 199, cur: 'USD', note: 'Google One' };
const seed = (expenses = []) => ({ version: 1, expenses, lastBackupAt: '2026-11-10T12:00:00.000Z' });
const open = (expenses) => openApp(server.url, { seed: seed(expenses), clockAt: new Date(2026, 10, 17, 10, 0) });
const keys = async (page, ...ks) => { for (const k of ks) await page.click(`[data-k="${k}"]`); };
const newest = async (page) => { const s = await readState(page); return s.expenses[s.expenses.length - 1]; };

test('Supermercado 5000 saves for today, shows toast, Deshacer removes it', async () => {
  const app = await open();
  try {
    await app.page.click('text=Anotar un gasto');
    assert.match(await app.page.textContent('#main'), /¿En qué gastaste\?/);
    await app.page.click('[data-key="super"]');
    assert.equal(await app.page.isDisabled('[data-act="save"]'), true);
    await keys(app.page, '5', '000');
    assert.equal(await app.page.textContent('.amount'), '$ 5.000');
    await app.page.click('[data-act="save"]');
    assert.equal(await app.page.textContent('.total'), '$ 5.000');
    assert.equal(await app.page.textContent('.m-date'), 'Hoy');
    assert.match(await app.page.textContent('#toast'), /Gasto guardado/);
    await app.page.waitForTimeout(800);   // Deshacer ignores taps in its first 700 ms
    const e = await newest(app.page);
    assert.deepEqual({ date: e.date, cat: e.cat, amount: e.amount, cur: e.cur }, { date: '2026-11-17', cat: 'super', amount: 5000, cur: 'ARS' });
    await app.page.click('#toast button:text("Deshacer")');
    assert.equal(await app.page.textContent('.total'), '$ 0');
    assert.equal((await readState(app.page)).expenses.length, 0);
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});

test('Otros requires a note; the note becomes the row title', async () => {
  const app = await open();
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="otr"]');
    assert.match(await app.page.textContent('#main'), /¿Qué fue\?/);
    assert.equal(await app.page.isDisabled('#next'), true);
    await app.page.fill('#note', '   ');
    assert.equal(await app.page.isDisabled('#next'), true);
    await app.page.fill('#note', 'Farmacia');
    await app.page.click('#next');
    await keys(app.page, '3', '5', '0', '0');
    await app.page.click('[data-act="save"]');
    assert.equal(await app.page.textContent('.m-name'), 'Farmacia');
    assert.equal(await app.page.textContent('.m-date'), 'Otros · Hoy');
  } finally { await app.close(); }
});

test('a known subscription prefills amount and currency from an older month', async () => {
  const app = await open([google]);
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="subs"]');
    await app.page.click('.sug:text("Google One")');
    assert.equal(await app.page.getAttribute('[data-cur="USD"]', 'aria-pressed'), 'true');
    assert.equal(await app.page.textContent('.amount'), 'US$ 1,99');
    assert.match(await app.page.textContent('.prefill'), /Igual que la última vez\. Si cambió, borralo y escribí el nuevo\./);
    await app.page.click('[data-act="save"]');
    const e = await newest(app.page);
    assert.deepEqual({ amount: e.amount, cur: e.cur, note: e.note }, { amount: 199, cur: 'USD', note: 'Google One' });
  } finally { await app.close(); }
});

test('dollars with cents and switching back to pesos', async () => {
  const app = await open();
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="sal"]');
    await app.page.click('[data-cur="USD"]');
    await keys(app.page, '1', '2', ',', '9', '9', '9');
    assert.equal(await app.page.textContent('.amount'), 'US$ 12,99');
    await app.page.click('[data-cur="ARS"]');
    assert.equal(await app.page.textContent('.amount'), '$ 12');
    assert.equal(await app.page.locator('[data-k=","]').count(), 0);
    assert.equal(await app.page.locator('[data-k="000"]').count(), 1);
  } finally { await app.close(); }
});

test('Fecha: Ayer keeps the typed amount and saves yesterday', async () => {
  const app = await open();
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="super"]');
    await keys(app.page, '7', '0', '0');
    assert.match(await app.page.textContent('.date-row'), /Fecha: Hoy/);
    await app.page.click('[data-act="date"]');
    assert.match(await app.page.textContent('#main'), /¿Qué día fue\?/);
    await app.page.click('[data-pick="yesterday"]');
    assert.equal(await app.page.textContent('.amount'), '$ 700');
    assert.match(await app.page.textContent('.date-row'), /Fecha: Ayer/);
    await app.page.click('[data-act="save"]');
    assert.equal((await newest(app.page)).date, '2026-11-16');
  } finally { await app.close(); }
});

test('Otro día: no future days; a day in October saves there and says so', async () => {
  const app = await open();
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="super"]');
    await keys(app.page, '9');
    await app.page.click('[data-act="date"]');
    await app.page.click('[data-pick="other"]');
    assert.equal(await app.page.isDisabled('[data-day="2026-11-18"]'), true);
    assert.equal(await app.page.isDisabled('[data-day="2026-11-17"]'), false);
    assert.equal(await app.page.isDisabled('.cal-head [aria-label="Mes siguiente"]'), true);
    await app.page.click('.cal-head [aria-label="Mes anterior"]');
    await app.page.click('[data-day="2026-10-20"]');
    assert.match(await app.page.textContent('.date-row'), /Fecha: 20 de octubre/);
    await app.page.click('[data-act="save"]');
    assert.match(await app.page.textContent('#toast'), /Gasto guardado en octubre/);
    assert.equal(await app.page.textContent('.total'), '$ 0');
    assert.equal((await newest(app.page)).date, '2026-10-20');
  } finally { await app.close(); }
});

test('double-tapping Guardar saves exactly one expense (Review Focus 2)', async () => {
  const app = await open();
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="super"]');
    await keys(app.page, '5');
    await app.page.dblclick('[data-act="save"]');
    await app.page.waitForSelector('.total');
    assert.equal((await readState(app.page)).expenses.length, 1);
  } finally { await app.close(); }
});

test('two quick taps on the right side of Guardar do not hit Deshacer (final review #1)', async () => {
  const app = await open();
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="super"]');
    await keys(app.page, '5');
    const box = await app.page.locator('[data-act="save"]').boundingBox();
    const x = box.x + box.width - 30;
    const y = box.y + box.height / 2;
    await app.page.mouse.click(x, y);
    await app.page.waitForTimeout(120);
    await app.page.mouse.click(x, y);
    await app.page.waitForTimeout(100);
    assert.equal((await readState(app.page)).expenses.length, 1);
  } finally { await app.close(); }
});

test('an Anotar screen left open across midnight saves for the new day (final review #4)', async () => {
  const app = await openApp(server.url, { seed: seed(), clockAt: new Date(2026, 10, 30, 23, 50) });
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="super"]');
    await keys(app.page, '8');
    await app.page.clock.fastForward('20:00');
    await app.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await app.page.waitForFunction(() => document.querySelector('.date-row')?.textContent.includes('Fecha: Hoy'));
    assert.equal(await app.page.textContent('.amount'), '$ 8');
    await app.page.click('[data-act="save"]');
    assert.equal((await newest(app.page)).date, '2026-12-01');
    assert.match(await app.page.textContent('#toast'), /^Gasto guardado/);
    assert.doesNotMatch(await app.page.textContent('#toast'), /noviembre/);
  } finally { await app.close(); }
});

test('a date she picked herself is kept across midnight', async () => {
  const app = await openApp(server.url, { seed: seed(), clockAt: new Date(2026, 10, 30, 23, 50) });
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="super"]');
    await keys(app.page, '8');
    await app.page.click('[data-act="date"]');
    await app.page.click('[data-pick="yesterday"]');
    await app.page.clock.fastForward('20:00');
    await app.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await app.page.click('[data-act="save"]');
    assert.equal((await newest(app.page)).date, '2026-11-29');
  } finally { await app.close(); }
});

test('keypad and Guardar are all visible without scrolling on an S24-sized screen', async () => {
  const app = await open([{ id: 'g1', date: '2026-10-14', createdAt: '2026-10-14T12:00:00.000Z', cat: 'subs', amount: 199, cur: 'USD', note: 'Google One' }]);
  try {
    await app.page.setViewportSize({ width: 360, height: 740 });   // Galaxy S24 installed app, roughly
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="subs"]');
    await app.page.click('.sug:text("Google One")');      // longest variant: note, prefill text, comma key
    const visible = await app.page.evaluate(() => [...document.querySelectorAll('[data-k], [data-act="save"]')].map((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return b.contains(hit) ? 'ok' : b.dataset.k || 'save';
    }).filter((x) => x !== 'ok'));
    assert.deepEqual(visible, []);
  } finally { await app.close(); }
});

test('back buttons keep earlier choices', async () => {
  const app = await open();
  try {
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="otr"]');
    await app.page.fill('#note', 'Regalo');
    await app.page.click('#next');
    await keys(app.page, '4');
    await app.page.click('[data-act="back"]');
    assert.equal(await app.page.inputValue('#note'), 'Regalo');
    await app.page.click('.back');
    assert.match(await app.page.textContent('#main'), /¿En qué gastaste\?/);
    await app.page.click('.back');
    assert.match(await app.page.textContent('.head'), /Hola/);
  } finally { await app.close(); }
});

test('storage full shows a visible banner and keeps the expense on screen (Review Focus 3)', async () => {
  const app = await open();
  try {
    await app.page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); }; });
    await app.page.click('text=Anotar un gasto');
    await app.page.click('[data-key="super"]');
    await keys(app.page, '5');
    await app.page.click('[data-act="save"]');
    assert.equal(await app.page.isVisible('#banner'), true);
    assert.equal(await app.page.textContent('#banner'), 'No se pudo guardar. Hacé una copia desde Copia.');
    assert.equal(await app.page.textContent('.total'), '$ 5');
    assert.doesNotMatch((await app.page.textContent('#toast')) || '', /Gasto guardado/);   // final review #2
  } finally { await app.close(); }
});

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, openApp, readState } from './helpers.js';

let server;
before(async () => { server = await startServer(); });
after(async () => { await server.close(); });

let n = 0;
const e = (date, cat, amount, cur = 'ARS', note) =>
  ({ id: 'e' + (++n), date, createdAt: `${date}T12:00:00.000Z`, cat, amount, cur, ...(note ? { note } : {}) });
const NOV = [
  e('2026-11-17', 'super', 12300), e('2026-11-15', 'subs', 8900, 'ARS', 'Netflix'), e('2026-11-14', 'subs', 199, 'USD', 'Google One'),
  e('2026-11-14', 'sal', 18500), e('2026-11-12', 'super', 24800), e('2026-11-10', 'otr', 15000, 'ARS', 'Regalo de cumpleaños'),
  e('2026-11-08', 'sal', 9600), e('2026-11-06', 'otr', 11000, 'ARS', 'Peluquería'), e('2026-11-05', 'subs', 4300, 'ARS', 'Spotify'),
  e('2026-11-03', 'super', 31200),
];
const OCT = [e('2026-10-28', 'super', 27400), e('2026-10-15', 'subs', 8900, 'ARS', 'Netflix'), e('2026-10-14', 'subs', 199, 'USD', 'Google One')];
const seed = (expenses) => ({ version: 1, expenses, lastBackupAt: '2026-11-10T12:00:00.000Z' });
const CLOCK = new Date(2026, 10, 17, 10, 0);
const open = (expenses, opts = {}) => openApp(server.url, { seed: seed(expenses), clockAt: CLOCK, ...opts });
const rows = (page) => page.locator('.moves .move').evaluateAll((els) => els.map((li) => ({
  name: li.querySelector('.m-name').textContent, date: li.querySelector('.m-date').textContent, amt: li.querySelector('.m-amt').textContent,
})));

test('Inicio shows month, totals in pesos and dollars and the 4 newest expenses', async () => {
  const app = await open([...NOV, ...OCT]);
  try {
    assert.match(await app.page.textContent('.head'), /Noviembre/);
    assert.equal(await app.page.textContent('.total'), '$ 135.600');
    assert.equal((await app.page.innerText('.usd-total')).replace(/\s+/g, ' ').trim(), 'En dólares US$ 1,99');
    assert.deepEqual(await rows(app.page), [
      { name: 'Supermercado', date: 'Hoy', amt: '$ 12.300' },
      { name: 'Netflix', date: 'Suscripción · 15 nov', amt: '$ 8.900' },
      { name: 'Google One', date: 'Suscripción · 14 nov', amt: 'US$ 1,99' },
      { name: 'Salidas', date: '14 nov', amt: '$ 18.500' },
    ]);
    assert.equal(await app.page.locator('.m-amt.usd').count(), 1);
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});

test('Inicio without expenses shows $ 0, no dollars line and an empty note', async () => {
  const app = await open([]);
  try {
    assert.equal(await app.page.textContent('.total'), '$ 0');
    assert.equal(await app.page.locator('.usd-total').count(), 0);
    assert.match(await app.page.textContent('#main'), /Todavía no anotaste gastos este mes/);
  } finally { await app.close(); }
});

test('deleting an expense asks for confirmation and persists', async () => {
  const app = await open([...NOV]);
  try {
    await app.page.click('.move >> nth=0 >> button[data-act="open"]');
    await app.page.click('text=Borrar este gasto');
    await app.page.click('text=No, dejarlo');
    assert.equal((await readState(app.page)).expenses.length, NOV.length);
    await app.page.click('.move >> nth=0 >> button[data-act="open"]');
    await app.page.click('text=Borrar este gasto');
    await app.page.click('text=Sí, borrar');
    assert.equal(await app.page.textContent('.total'), '$ 123.300');
    await app.page.reload();
    assert.equal(await app.page.textContent('.total'), '$ 123.300');
    assert.equal((await readState(app.page)).expenses.length, NOV.length - 1);
  } finally { await app.close(); }
});

test('Mes: arrows move between months with data; list of all months opens one', async () => {
  const app = await open([...NOV, ...OCT, e('2025-07-01', 'super', 1000)]);
  try {
    await app.page.click('text=Ver todo el mes');
    assert.equal(await app.page.textContent('.switch strong'), 'Noviembre 2026');
    assert.equal(await app.page.isDisabled('[aria-label="Mes siguiente"]'), true);
    assert.equal(await app.page.locator('.moves .move').count(), NOV.length);
    await app.page.click('[aria-label="Mes anterior"]');
    assert.equal(await app.page.textContent('.switch strong'), 'Octubre 2026');
    assert.equal(await app.page.textContent('.total'), '$ 36.300');
    await app.page.click('[aria-label="Mes anterior"]');
    assert.equal(await app.page.textContent('.switch strong'), 'Julio 2025');   // skips empty months
    assert.equal(await app.page.isDisabled('[aria-label="Mes anterior"]'), true);
    await app.page.click('[aria-label="Mes siguiente"]');
    assert.equal(await app.page.textContent('.switch strong'), 'Octubre 2026');
    const months = await app.page.locator('.months .mn').evaluateAll((els) => els.map((x) => x.firstChild.textContent.trim()));
    assert.deepEqual(months, ['Noviembre 2026', 'Octubre 2026', 'Julio 2025']);
    await app.page.click('.months button >> nth=2');
    assert.equal(await app.page.textContent('.switch strong'), 'Julio 2025');
    await app.page.click('#tabs [data-go="home"]');
    await app.page.click('#tabs [data-go="month"]');
    assert.equal(await app.page.textContent('.switch strong'), 'Noviembre 2026');
  } finally { await app.close(); }
});

test('Mes shows pesos and dollars bars separately; a dollars-only month has no pesos bars', async () => {
  const app = await open([...NOV, e('2026-09-10', 'subs', 199, 'USD', 'Google One')]);
  try {
    await app.page.click('#tabs [data-go="month"]');
    const titles = await app.page.locator('.card-title').allTextContents();
    assert.ok(titles.includes('En qué se fue, en pesos'));
    assert.ok(titles.includes('En qué se fue, en dólares'));
    const first = await app.page.locator('.bars >> nth=0 >> .bar-top').first().textContent();
    assert.match(first, /Supermercado.*\$ 68\.300/);
    await app.page.click('[aria-label="Mes anterior"]');
    const t2 = await app.page.locator('.card-title').allTextContents();
    assert.ok(!t2.includes('En qué se fue, en pesos'));
    assert.ok(t2.includes('En qué se fue, en dólares'));
  } finally { await app.close(); }
});

test('notes with HTML characters render literally (Review Focus 5)', async () => {
  const note = '<b>Regalo & "tía"</b>';
  const app = await open([e('2026-11-16', 'otr', 5000, 'ARS', note)]);
  try {
    assert.equal(await app.page.textContent('.m-name'), note);
    assert.equal(await app.page.locator('.moves b').count(), 0);
  } finally { await app.close(); }
});

test('app left open across a month change refreshes on return (Review Focus 1)', async () => {
  const app = await openApp(server.url, { seed: seed([e('2026-11-30', 'super', 5000)]), clockAt: new Date(2026, 10, 30, 23, 59) });
  try {
    assert.equal(await app.page.textContent('.total'), '$ 5.000');
    assert.equal(await app.page.textContent('.m-date'), 'Hoy');
    await app.page.clock.fastForward('02:00');
    await app.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await app.page.waitForFunction(() => document.querySelector('.head').textContent.includes('Diciembre'));
    assert.equal(await app.page.textContent('.total'), '$ 0');
  } finally { await app.close(); }
});

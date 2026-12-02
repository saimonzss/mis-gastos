import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

test('sw.js precache list covers every app file', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const listed = [...sw.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const needed = ['index.html', 'styles.css', 'manifest.webmanifest', ...walk('src'), ...walk('icons'), ...walk('fonts')];
  for (const f of needed) assert.ok(listed.includes(f), `${f} missing from sw.js FILES`);
  for (const f of listed.filter((x) => x.includes('/') || x.includes('.'))) {
    if (f === './' || f.startsWith('misgastos-')) continue;
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} listed in sw.js but does not exist`);
  }
});

test('the service worker bypasses the HTTP cache when installing and reloads once on update (final review #6)', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /cache: 'reload'/);
  const app = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');
  assert.match(app, /controllerchange/);
});

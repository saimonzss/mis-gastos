// Bump VERSION on every deploy so phones fetch the new files.
const VERSION = 'misgastos-v1';
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'fonts/roboto-400.woff2',
  'fonts/roboto-500.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'src/app.js',
  'src/backup.js',
  'src/categories.js',
  'src/dates.js',
  'src/expenses.js',
  'src/money.js',
  'src/storage.js',
  'src/validate.js',
  'src/ui/add.js',
  'src/ui/backup-screen.js',
  'src/ui/date-picker.js',
  'src/ui/home.js',
  'src/ui/icons.js',
  'src/ui/list.js',
  'src/ui/month.js',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the HTTP cache of the browser, so a new VERSION never stores old files.
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});

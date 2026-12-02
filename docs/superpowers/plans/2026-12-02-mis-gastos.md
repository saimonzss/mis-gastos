# Mis Gastos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A web app you can install on the S24 (a PWA). It lets one older user record expenses in pesos or dollars with a date, review the current month and past months, back up and restore her data, and load her Excel history once.

**Architecture:** Plain HTML/CSS/ES modules with no framework, served as static files from GitHub Pages. The code is split into four layers:
- pure logic modules (money, dates, expenses, validation, backup), which are fully unit tested;
- a storage module that is the only code touching `localStorage`;
- screen modules that render into `#main`, driven by a small `ctx` in `src/app.js`, following the pattern of `saimonzss/gym-log`;
- a service worker that caches everything for offline use.

The Excel history is converted by a Node script into a normal backup file. The app itself never imports Excel.

**Tech Stack:**
- Vanilla JS (ES modules).
- `node --test` for unit tests.
- Playwright (preinstalled, `require('playwright')`) for interface tests.
- Self-hosted Roboto woff2.
- `xlsx` (SheetJS, devDependency, only for the import script).

**Spec:** `docs/superpowers/specs/2026-12-02-mis-gastos-design.md`. The approved visual and behaviour reference is `docs/maqueta.html`. Port its CSS tokens, classes and copy rather than reinventing them.

## Global Constraints

**Language and copy**
- All UI copy is in Rioplatense Spanish and matches the mockup: "Gastaste este mes", "+ Anotar un gasto", "Últimos gastos", "Ver todo el mes", "¿En qué gastaste?", "¿Cuánto gastaste?", "Guardar", "Gasto guardado", "Deshacer", "Borrar este gasto", "Sí, borrar", "No, dejarlo", "Guardar una copia", "Recuperar una copia".

**Typography and sizes**
- Roboto at weights 400 and 500 only. No uppercase headings.
- Base text is 18–20 px, totals are ≥ 44 px, and every tappable control is ≥ 60 px tall (list rows ≥ 56 px).

**Categories and amounts**
- Categories are fixed: `super` Supermercado, `subs` Suscripciones (kind "Suscripción"), `sal` Salidas, `otr` Otros. The colours come from the mockup tokens.
- Currencies are `ARS` and `USD`. They are never converted and never summed together.
- Amounts are stored as integers: pesos for ARS, cents for USD.
- Display formats: `$ 12.300` and `US$ 1,99` (whole dollars show as `US$ 25`). Thousands use `.` and decimals use `,`.

**Entry rules**
- A note is required for `subs` and `otr`, at most 40 characters as typed.
- The keypad allows up to 8 digits. USD allows up to 2 decimals. ARS has a `000` key and no decimals.
- Dates cannot be in the future. "Hoy", "Ayer" and the current month come from the phone's local clock.

**Storage and privacy**
- The `localStorage` key is `misgastos.state`.
- The backup file is JSON `{ app: 'mis-gastos', version: 1, exportedAt, state }`, named `mis-gastos-copia-YYYY-MM-DD.json`.
- Never commit `.xlsx/.xls/.csv`, `import/` or `mis-gastos-copia*.json`. These are already in `.gitignore`.

**App behaviour**
- No `window.confirm`/`alert`. All confirmations are in-page.
- Bump `VERSION` in `sw.js` on every deploy, and list every file in `FILES`. A test enforces this.

## Review Focus

1. **The app is left open across midnight or a month change.** When it returns to the foreground, "Hoy", the current month and the home total must refresh. *Owned by Task 5 (e2e with clock).*
2. **Double-tapping "Guardar"** must create exactly one expense. *Owned by Task 7.*
3. **Storage is full or blocked when saving.** A visible banner must say it couldn't save and point to Copia, and the app must not lose the screen's state. *Owned by Task 5.*
4. **Restoring a backup (including the Excel history file) after she already typed expenses.** The confirmation must say how many expenses she has now and how many the file has, and that the current ones get replaced. *Owned by Task 8.*
5. **Notes containing `<`, `&` or quotes** (typed or imported) must display literally and never be injected as HTML. *Owned by Task 6.*

---

## File Structure

```
index.html                 app shell (#banner, #reminder, #main, nav#tabs, #toast)
styles.css                 ported from docs/maqueta.html tokens + classes
manifest.webmanifest       name "Mis Gastos", start_url "./", display standalone
sw.js                      offline cache (VERSION + FILES)
fonts/roboto-400.woff2, fonts/roboto-500.woff2
icons/icon-192.png, icons/icon-512.png, icons/maskable-512.png
scripts/make-icons.mjs     renders icons with Playwright
scripts/excel-import.js    pure Excel row → expense conversion (testable)
scripts/import-excel.mjs   CLI: xlsx + config → backup file + summary
src/money.js               amounts, keypad entry, formatting
src/dates.js               local dates, labels, months, calendar grid
src/categories.js          CATEGORIES constant
src/expenses.js            state queries and mutations
src/validate.js            state shape validation
src/storage.js             load/save/persist
src/backup.js              export/parse/isBackupDue
src/app.js                 ctx, navigation, banner, reminder, toast, error screen
src/ui/list.js             expense list with inline delete (shared)
src/ui/home.js, src/ui/month.js, src/ui/add.js, src/ui/date-picker.js, src/ui/backup-screen.js
tests/*.test.js            unit tests
tests/e2e/*.test.js        Playwright tests; helpers.js copied from gym-log, key misgastos.state
```

## Shared Data Shape (defined in Task 3, used everywhere)

```js
State   = { version: 1, expenses: Expense[], lastBackupAt: string|null }   // ISO timestamp or null
Expense = { id: string, date: 'YYYY-MM-DD', createdAt: string /*ISO*/, cat: 'super'|'subs'|'sal'|'otr',
            amount: number /*int ≥ 1: pesos or cents*/, cur: 'ARS'|'USD', note?: string /*1..200 chars*/ }
```

- `note` is required (non-empty after trim) for `subs`/`otr` and optional for `super`/`sal`, because imported rows keep their description.
- The UI caps typed notes at 40 characters. Validation allows up to 200 for imported text.
- **List rule (builder call, extends the spec to imported notes):** the title is the `note` if present, otherwise the category name. The subtitle is `"<kind or category name> · <dayLabel>"` when there is a note, otherwise just `<dayLabel>`.

---

### Task 1: Project setup + money/keypad logic

**Files:**
- Create: `package.json`, `src/money.js`
- Test: `tests/money.test.js`

**Interfaces:**
- Produces:
  - `formatMoney(amount: int, cur: 'ARS'|'USD'): string`
  - `pressKey(entry: string, key: '0'..'9'|'000'|','|'back', cur): string`
  - `entryToAmount(entry: string, cur): int`, which returns 0 when empty
  - `amountToEntry(amount: int, cur): string`
  - `formatEntry(entry: string, cur): string`, which shows `$ 0`/`US$ 0` when empty
  - `switchCurrency(entry: string, to: 'ARS'|'USD'): string`

- [ ] **Step 1: Create `package.json`**

Copy from gym-log with `"name": "mis-gastos"` and the same `test` / `test:e2e` scripts. Add a `"devDependencies": { "xlsx": "0.18.5" }` entry; it is not installed until Task 9.

- [ ] **Step 2: Write failing tests in `tests/money.test.js`**

```js
assert.equal(formatMoney(12300, 'ARS'), '$ 12.300');
assert.equal(formatMoney(1234567, 'ARS'), '$ 1.234.567');
assert.equal(formatMoney(199, 'USD'), 'US$ 1,99');
assert.equal(formatMoney(2500, 'USD'), 'US$ 25');
assert.equal(formatMoney(2550, 'USD'), 'US$ 25,50');
// keypad
assert.equal(pressKey('', '0', 'ARS'), '');            // no leading zeros
assert.equal(pressKey('5', '000', 'ARS'), '5000');
assert.equal(pressKey('12345678', '9', 'ARS'), '12345678'); // 8-digit cap
assert.equal(pressKey('12345', '000', 'ARS'), '12345');     // 000 would exceed cap → ignored
assert.equal(pressKey('', ',', 'USD'), '0,');
assert.equal(pressKey('12,9', '9', 'USD'), '12,99');
assert.equal(pressKey('12,99', '9', 'USD'), '12,99');   // max 2 decimals
assert.equal(pressKey('12,', ',', 'USD'), '12,');       // one comma
assert.equal(pressKey('5', ',', 'ARS'), '5');           // no comma in pesos
assert.equal(pressKey('12,9', 'back', 'USD'), '12,');
assert.equal(entryToAmount('12,9', 'USD'), 1290);
assert.equal(entryToAmount('12,', 'USD'), 1200);
assert.equal(entryToAmount('', 'ARS'), 0);
assert.equal(entryToAmount('15000', 'ARS'), 15000);
assert.equal(amountToEntry(199, 'USD'), '1,99');
assert.equal(amountToEntry(2500, 'USD'), '25');
assert.equal(formatEntry('1234,5', 'USD'), 'US$ 1.234,5');
assert.equal(formatEntry('', 'ARS'), '$ 0');
assert.equal(switchCurrency('12,99', 'ARS'), '12');
```

- [ ] **Step 3: Run `npm test`**

Expected: FAIL (module not found).

- [ ] **Step 4: Implement `src/money.js`**

Group thousands by hand with `.` and do not use `toLocaleString`, so output is identical on every engine.

- [ ] **Step 5: Run `npm test`**

Expected: PASS.

- [ ] **Step 6: Commit**

`git add package.json src/money.js tests/money.test.js && git commit -m "feat: montos y teclado numérico"`

### Task 2: Dates and months

**Files:**
- Create: `src/dates.js`
- Test: `tests/dates.test.js`

**Interfaces:**
- Produces:
  - `todayISO(now = new Date()): 'YYYY-MM-DD'`, in local time
  - `shiftDays(iso, n): iso`
  - `monthOf(iso): 'YYYY-MM'`
  - `addMonths(key: 'YYYY-MM', n): 'YYYY-MM'`
  - `isFuture(iso, today): boolean`
  - `dayLabel(iso, today): string`, which returns `'Hoy'`, `'Ayer'`, `'14 nov'`, or `'14 nov 2025'` when the year differs from today's
  - `longDateLabel(iso, today): string`, which returns `'Hoy'`, `'Ayer'`, `'12 de noviembre'`, or `'12 de noviembre de 2025'`
  - `monthLabel(key): string`, for example `'Octubre 2025'`
  - `monthName(key): string`, for example `'octubre'` in lowercase
  - `calendarGrid(key): (iso|null)[][]`, as weeks starting on Monday with `null` padding

- [ ] **Step 1: Write failing tests**

```js
assert.equal(todayISO(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
assert.equal(shiftDays('2026-03-01', -1), '2026-02-28');
assert.equal(shiftDays('2024-03-01', -1), '2024-02-29');
assert.equal(addMonths('2026-01', -1), '2025-12');
assert.equal(addMonths('2025-12', 1), '2026-01');
assert.equal(isFuture('2026-12-03', '2026-12-02'), true);
assert.equal(isFuture('2026-12-02', '2026-12-02'), false);
assert.equal(dayLabel('2026-12-02', '2026-12-02'), 'Hoy');
assert.equal(dayLabel('2026-11-30', '2026-12-01'), 'Ayer');           // crosses month
assert.equal(dayLabel('2026-11-14', '2026-12-02'), '14 nov');
assert.equal(dayLabel('2025-11-14', '2026-12-02'), '14 nov 2025');
assert.equal(longDateLabel('2026-11-12', '2026-12-02'), '12 de noviembre');
assert.equal(monthLabel('2025-10'), 'Octubre 2025');
assert.equal(monthName('2026-09'), 'septiembre');
const g = calendarGrid('2026-12');            // 1 Dec 2026 is a Tuesday
assert.deepEqual(g[0].slice(0, 2), [null, '2026-12-01']);
assert.equal(g.flat().filter(Boolean).length, 31);
assert.ok(g.every((w) => w.length === 7));
```

- [ ] **Step 2: Run `npm test`**

Expected: FAIL.

- [ ] **Step 3: Implement `src/dates.js`**

Use fixed Spanish month arrays: short `ene feb mar abr may jun jul ago sep oct nov dic` and long names. Build every date with `new Date(y, m-1, d)` in local time, never by parsing an ISO string, which would be treated as UTC.

- [ ] **Step 4: Run `npm test`**

Expected: PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat: fechas y meses"`

### Task 3: Categories, validation, storage, expense queries

**Files:**
- Create: `src/categories.js`, `src/validate.js`, `src/storage.js`, `src/expenses.js`
- Test: `tests/storage.test.js`, `tests/expenses.test.js`

**Interfaces:**
- Consumes: `monthOf`, `addMonths` (Task 2).
- Produces the category data:
  - `CATEGORIES: { key, name, kind?, needsNote, question?, hint?, label?, defaults? }[]` in the order super, subs, sal, otr. `subs` defaults are `['Netflix','Google','Spotify','YouTube']`. The copy for question/hint/label is the mockup's.
  - `catByKey(key)`.
- Produces validation and storage:
  - `validateState(s)`, which throws `Error`.
  - `defaultState(): State`.
  - `loadState(store = localStorage): State`, which throws `StorageError` with message `'No se puede acceder al almacenamiento'` or `'Los datos guardados están dañados'`.
  - `saveState(state, store)`, which throws `StorageError('No se pudo guardar')`.
  - `requestPersistence(): Promise<boolean>`.
- Produces the expense mutations, which all return a new state and never mutate the input:
  - `addExpense(state, {date, cat, amount, cur, note}, now = new Date()): { state, expense }`. The `id` comes from `crypto.randomUUID()`, `createdAt` is `now.toISOString()`, and `note` is trimmed and omitted if empty.
  - `removeExpense(state, id): State`.
- Produces the expense queries:
  - `expensesForMonth(state, key): Expense[]`, sorted by `date` desc, then `createdAt` desc.
  - `recentExpenses(state, key, n = 4)`.
  - `monthTotals(state, key): { ARS: int, USD: int }`.
  - `categorySums(state, key, cur): { cat, amount }[]`, sorted desc with zeros omitted.
  - `monthsWithData(state, currentKey): string[]`, which returns distinct month keys desc, always including `currentKey`.
  - `prevMonth(state, key, currentKey)` / `nextMonth(...)`: `string|null`. These are the nearest month in `monthsWithData` before or after `key`, never after `currentKey`.
  - `lastByNote(state, cat, note): Expense|null`, matching case-insensitively after trim, most recent by `date` then `createdAt`, across all months.
  - `noteSuggestions(state, cat, max = 6): string[]`, which returns distinct notes of that category (most recent first, case-insensitive dedupe keeping the latest spelling), then `defaults` not already present, cut to `max`.

- [ ] **Step 1: Write failing tests**

Port the five storage tests from gym-log `tests/storage.test.js` to the new key and shape: `defaultState()` deep-equals `{ version: 1, expenses: [], lastBackupAt: null }`. Add tests in `tests/expenses.test.js`:
  - `validateState` rejects a `subs` expense without a note, `amount: 0`, `amount: 1.5`, `cur: 'EUR'`, `date: '2026-13-01'`, and a note of 201 characters. It accepts a `super` expense with a note.
  - `addExpense` with `note: '  Netflix '` stores `'Netflix'`, does not mutate the input state, and returns the new expense.
  - `expensesForMonth`: two expenses on the same date come out with the later `createdAt` first. A backdated expense, added later but dated earlier, sorts by its date.
  - `monthTotals` on mixed currencies gives `{ ARS: 21200, USD: 199 }` for `[12300 ARS, 8900 ARS, 199 USD]`.
  - `categorySums(state, '2026-11', 'USD')` only includes USD expenses.
  - `monthsWithData` with expenses in `2025-10` and `2026-09`, and current `2026-12`, gives `['2026-12','2026-09','2025-10']`.
  - `prevMonth(state, '2026-09', '2026-12')` is `'2025-10'` because it skips empty months. `prevMonth(state, '2025-10', ...)` is `null`. `nextMonth(state, '2026-12', '2026-12')` is `null`. `nextMonth(state, '2025-10', '2026-12')` is `'2026-09'`.
  - `lastByNote(state, 'subs', 'netflix')` finds `'Netflix'` from an older month and returns the most recent of two.
  - `noteSuggestions(state, 'subs')` with used `['Disney','netflix']` gives `['Disney','netflix','Google','Spotify','YouTube']`, so it does not duplicate Netflix.

- [ ] **Step 2: Run `npm test`**

Expected: FAIL.

- [ ] **Step 3: Implement the four modules**

Base `storage.js` and `validate.js` on gym-log's files.

- [ ] **Step 4: Run `npm test`**

Expected: PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat: modelo de datos, almacenamiento y consultas de gastos"`

### Task 4: Backup logic

**Files:**
- Create: `src/backup.js`
- Test: `tests/backup.test.js`

**Interfaces:**
- Consumes: `validateState`.
- Produces:
  - `exportBackup(state, now): string`
  - `backupFileName(today: iso): string`, which returns `mis-gastos-copia-YYYY-MM-DD.json`
  - `parseBackup(text): State`, which throws `BackupError` with messages `'El archivo está vacío'`, `'El archivo no es una copia válida'`, `'El archivo no es de esta app'`, `'La copia es de una versión que esta app no conoce'` or `'La copia está incompleta o dañada'`
  - `isBackupDue(state, now): boolean`, which is true when `lastBackupAt` is null and there is at least one expense, or 30 or more days have passed

- [ ] **Step 1: Write failing tests**

- A round trip `parseBackup(exportBackup(s))` deep-equals `s`, for a state with ARS and USD expenses, notes, and a December/January pair.
- Each error message comes from its own bad input, including a gym-log backup (`app: 'gym-log'`).
- `isBackupDue` is false for an empty state with null `lastBackupAt`, true at 30 days, and false at 29.

- [ ] **Step 2: Run the tests**

Run `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement `src/backup.js`**

Base it on gym-log's file.

- [ ] **Step 4: Run the tests again**

Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat: copia de seguridad (lógica)"`

### Task 5: App shell, offline, install

**Files:**
- Create: `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js`, `src/app.js`, `fonts/*.woff2`, `scripts/make-icons.mjs`, `icons/*`
- Create: `tests/e2e/helpers.js`, `tests/e2e/shell.test.js`, `tests/sw.test.js`

**Interfaces:**
- Consumes: `loadState`, `saveState`, `StorageError`, `requestPersistence`, `isBackupDue`, `todayISO`, `monthOf`.
- Produces the `ctx` object passed to every screen's `render(container, ctx)`:

  ```js
  ctx = {
    getState(): State,
    update(fn: (copy: State) => State, { rerender = true } = {}),  // saves; on StorageError shows #banner, keeps state in memory
    navigate(screen: 'home'|'month'|'backup'|'add', params?: object),
    today(): iso,               // recomputed on every call from the clock
    currentMonth(): 'YYYY-MM',
    toast(text: string, action?: { label: string, run: () => void }),  // shows #toast for 6000 ms
  }
  ```

- Produces the screen modules: each exports `render(container, ctx, params)`. Screens are placeholders until Tasks 6–8.

- [ ] **Step 1: Port the mockup's look into `styles.css`**

Port the `:root` tokens, the dark-mode blocks and the component classes. Replace the Google Fonts link with an `@font-face` pointing at `fonts/roboto-400.woff2` and `fonts/roboto-500.woff2`. Copy those files from `npm pack @fontsource/roboto@5.1.0` (`files/roboto-latin-400-normal.woff2`, `files/roboto-latin-500-normal.woff2`). Do not commit node_modules.

- [ ] **Step 2: Write `index.html`, `manifest.webmanifest` and the icons**

- `index.html` follows gym-log's structure: `nav#tabs` with Inicio, Mes and Copia, plus `<div id="toast" role="status" hidden>`.
- The manifest has `name` "Mis Gastos", `short_name` "Mis Gastos", `theme_color`/`background_color` `#F1F3F6`, icons 192/512 and a maskable 512.
- `scripts/make-icons.mjs` renders a white rounded "$" mark on `#1D5FB8`.

- [ ] **Step 3: Write `sw.js`**

Copy it from gym-log with `VERSION = 'misgastos-v1'`.

- [ ] **Step 4: Write `tests/sw.test.js`**

Every file under `src/`, `icons/` and `fonts/`, plus `index.html`, `styles.css` and `manifest.webmanifest`, must appear in `FILES`. Port it from gym-log's equivalent.

- [ ] **Step 5: Write `src/app.js`**

Based on gym-log's, with these behaviours:
- The navigation highlights Inicio while on `add`.
- On `visibilitychange`/`pageshow` it re-renders when `ctx.today()` differs from the day of the last render.
- The backup reminder card on Inicio says "Hace un mes o más que no guardás una copia de seguridad." and has the buttons "Hacer copia" and "Más tarde".
- The error screen offers a restore, as in gym-log.
- When saving fails, the banner text is "No se pudo guardar. Hacé una copia desde Copia."

- [ ] **Step 6: Write `tests/e2e/shell.test.js`**

Copy `helpers.js` from gym-log, changing the storage key to `misgastos.state`. The tests are:
- The app loads with no page errors, shows Inicio, and the three nav buttons work.
- **Offline:** with `serviceWorkers: 'allow'`, load, wait for `navigator.serviceWorker.ready`, go offline, reload, and Inicio still renders.
- **Review Focus 1:** use `clockAt: 2026-11-30T23:59:00`, seed one expense dated 2026-11-30, and check that Inicio shows it under "Últimos gastos". Then run `clock.fastForward('02:00')`, dispatch `visibilitychange`, and check that Inicio shows "Diciembre" and `$ 0`.
- **Review Focus 3:** override `localStorage.setItem` to throw, add an expense through `ctx.update` via the UI, and check that `#banner` is visible with that text.

- [ ] **Step 7: Run all tests**

Run `npm test && npm run test:e2e`. Expected: PASS.

- [ ] **Step 8: Commit**

`git commit -m "feat: estructura de la app, offline e instalación"`

### Task 6: Inicio, Mes and the expense list

**Files:**
- Create: `src/ui/list.js`, `src/ui/home.js`, `src/ui/month.js`
- Test: `tests/e2e/home-month.test.js`

**Interfaces:**
- Consumes: `ctx`, the queries from Task 3, `formatMoney`, `dayLabel`, `monthLabel`, `monthName`, `catByKey`.
- Produces:
  - `renderList(expenses: Expense[], ctx): HTMLElement`. Each row expands to "Borrar este gasto", then shows the "Sí, borrar" / "No, dejarlo" confirmation, and calls `ctx.update(s => removeExpense(s, id))`.
  - `month.render(container, ctx, { month?: 'YYYY-MM' })`. It defaults to `ctx.currentMonth()` and is reached from the nav with no params.

All text goes through `textContent` or an `esc()` helper, never raw interpolation of `note`.

- [ ] **Step 1: Write the failing e2e tests**

Seed November and October 2026 expenses, mirroring the mockup's sample, with `clockAt` set to 2026-11-17.
- Inicio shows "Noviembre", `$ 135.600`, "En dólares US$ 1,99", and 4 rows with the newest first.
- Tapping a row, then "Borrar este gasto", then "Sí, borrar" removes it, and the total updates after a reload.
- In Mes, the left arrow goes to October and the right arrow comes back. The left arrow is disabled at the oldest month, and the right arrow is disabled at the current one. "Todos los meses" lists both months with their totals, and tapping one opens it.
- Mes from the nav always opens the current month.
- A month with only USD shows no pesos bars card.
- **Review Focus 5:** a note `<b>Regalo & "tía"</b>` renders literally (`textContent` equals the note) and there is no `<b>` element in the list.

- [ ] **Step 2: Run the tests**

Run `npm run test:e2e`. Expected: FAIL.

- [ ] **Step 3: Implement the three modules**

Use the layout, copy and classes of the mockup.

- [ ] **Step 4: Run the tests again**

Run `npm run test:e2e`. Expected: PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat: pantallas de inicio y mes"`

### Task 7: Recording an expense, including the date picker

**Files:**
- Create: `src/ui/add.js`, `src/ui/date-picker.js`
- Test: `tests/e2e/add.test.js`

**Interfaces:**
- Consumes: `ctx`, `CATEGORIES`, the functions in `money.js`, `lastByNote`, `noteSuggestions`, `addExpense`, `todayISO`, `shiftDays`, `isFuture`, `longDateLabel`, `calendarGrid`, `monthLabel`, `addMonths`.
- Holds a draft in module state: `{ step: 'cat'|'note'|'amount'|'date', cat, note, entry, cur, date, prefilled, saving }`. It is reset whenever `navigate('add')` is called without `{ keep: true }`.
- The date-picker screen is part of the add flow, with `step: 'date'`. "Hoy", "Ayer" and "Otro día" each set `draft.date`. "Otro día" shows `calendarGrid`: future days are disabled, there are arrows for previous and next month, next is disabled at the current month, and the chosen day is highlighted. Picking a day returns to `amount` keeping `entry` and `cur`.

- [ ] **Step 1: Write the failing e2e tests**

Use `clockAt` 2026-11-17 throughout.
- Supermercado, then `5` + `000`, then Guardar: Inicio shows "Supermercado · Hoy $ 5.000", the toast reads "Gasto guardado" with "Deshacer", and Deshacer removes it.
- Otros with an empty note: "Siguiente" is disabled. Typing "Farmacia" enables it, and the saved row title is "Farmacia" with subtitle "Otros · Hoy".
- Suscripciones with a seeded "Google One" USD 199 from October: tapping the suggestion opens the amount screen with Dólares selected, `US$ 1,99`, and the text "Igual que la última vez. Si cambió, borralo y escribí el nuevo."
- In Dólares, keys `1 2 , 9 9 9` show `US$ 12,99`. Switching to Pesos shows `$ 12`.
- Fecha "Cambiar", then "Ayer", then Guardar stores `date: '2026-11-16'`. The amount typed before changing the date is still there.
- "Otro día": 18 November and later are disabled, and the next-month arrow is disabled. Going to the previous month and picking 20 October saves the expense, the toast reads "Gasto guardado en octubre", and Inicio's total does not include it.
- **Review Focus 2:** double-click Guardar (`dblclick`), and `readState` has exactly one new expense.
- Back buttons ("Volver" / "Cambiar") keep the earlier choices.

- [ ] **Step 2: Run the tests**

Run `npm run test:e2e`. Expected: FAIL.

- [ ] **Step 3: Implement `add.js` and `date-picker.js`**

`saving` is set on the first Guardar tap and ignores further taps until navigation.

- [ ] **Step 4: Run the tests again**

Run `npm run test:e2e`. Expected: PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat: anotar gasto con fecha, moneda y sugerencias"`

### Task 8: Copia (backup screen)

**Files:**
- Create: `src/ui/backup-screen.js`
- Modify: `src/app.js` (error screen restore uses `restoreControls`)
- Test: `tests/e2e/backup.test.js`

**Interfaces:**
- Consumes: `exportBackup`, `backupFileName`, `parseBackup`, `BackupError`, `ctx`.
- Produces: `restoreControls(getCurrentCount: () => int, onRestore: (State) => void): HTMLElement`.
  - It has a file input accepting `.json,application/json`.
  - On a valid file it shows an in-page confirmation: "Ahora tenés N gastos. La copia tiene M gastos. Si seguís, se reemplazan los de ahora por los de la copia." with the buttons "Sí, recuperar" and "No".
  - On an invalid file it shows the `BackupError` message and touches nothing.

Export uses `navigator.share({ files })` when `navigator.canShare` allows it, otherwise it downloads the file, as in gym-log. On success it sets `lastBackupAt`. "Última copia" shows "nunca", "hoy" or "hace N días".

- [ ] **Step 1: Write the failing e2e tests**

- Export downloads `mis-gastos-copia-2026-11-17.json` (`canShare` is stubbed to false), and its parsed `state` equals the stored one.
- **Review Focus 4:** with 3 expenses stored, restoring a file with 5 shows "Ahora tenés 3 gastos. La copia tiene 5 gastos." "No" leaves 3, and "Sí, recuperar" leaves 5 after a reload.
- A gym-log backup file shows "El archivo no es de esta app" and the data is unchanged.
- The Inicio reminder appears when the last backup is 31 days old, and "Más tarde" hides it for the session.

- [ ] **Step 2: Run the tests**

Run `npm run test:e2e`. Expected: FAIL.

- [ ] **Step 3: Implement the backup screen**

- [ ] **Step 4: Run the tests again**

Run `npm run test:e2e`. Expected: PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat: guardar y recuperar copia"`

### Task 9: Excel history import script

**Files:**
- Create: `scripts/excel-import.js`, `scripts/import-excel.mjs`
- Test: `tests/excel-import.test.js`

**Interfaces:**
- Consumes: `CATEGORIES`, `validateState`, `exportBackup`.
- Produces `convertRows(rows: object[], config, now): { expenses: Expense[], rejected: { row: int, reason: string }[] }`.

  `rows` are sheet rows as objects keyed by header. The config shape:

  ```js
  config = {
    sheet?: string,                       // default: first sheet
    columns: { date: string, amount: string, description: string, currency?: string },
    usd: { column?: string, pattern: string },   // regex (case-insensitive) on currency column or description; default 'us\\$|u\\$s|usd|d[oó]lar'
    rules: { pattern: string, cat: 'super'|'subs'|'sal' }[],   // first regex match on description wins
  }
  ```

- `convertRows` behaviour:
  - Rows that match no rule become `otr`.
  - `note` is the description, trimmed and cut to 200 characters. It is required for `subs`/`otr`, so a row with an empty description goes to `rejected` with "sin descripción".
  - Dates may be Excel serial numbers, `Date` objects, or `d/m/yyyy` / `d/m/yy` strings.
  - Amounts may be numbers or strings like `"$ 1.234,50"` or `"1234.5"`. ARS is rounded to pesos and USD converted to cents.
  - Blank rows are skipped silently.
  - Unparseable dates or amounts, and amounts ≤ 0, go to `rejected` with a reason and the 1-based sheet row number.
  - `createdAt` is set to `date + 'T12:00:00.000Z'` plus the row index in milliseconds, which keeps the order stable.
- Also produces `summarize(expenses): { month: 'YYYY-MM', count, ARS, USD }[]`, sorted ascending.
- CLI usage: `node scripts/import-excel.mjs <excel> <config.json> [out.json]`.
  - It reads the sheet with `xlsx` (`XLSX.readFile`, `sheet_to_json` with `{ raw: true }`).
  - It writes a backup file (`exportBackup({ version: 1, expenses, lastBackupAt: null })`) to `import/mis-gastos-copia-historial.json` by default.
  - It prints the summary table and the rejected rows.
  - It exits non-zero if the result fails `validateState`.

- [ ] **Step 1: Install the library**

Run `npm install`; this installs `xlsx` 0.18.5 as a devDependency.

- [ ] **Step 2: Write the failing unit tests**

Use a synthetic row array built by hand in the test, and never real data. Cover:
- serial date 45962 maps to `'2025-11-01'`;
- `'3/10/2025'` maps to `'2025-10-03'`;
- `"$ 1.234,50"` ARS maps to 1235;
- `"US$ 12,99"` (detected through description or currency column) maps to `{ cur: 'USD', amount: 1299 }`;
- rule `coto|carrefour|d[ií]a` maps to `super`;
- an unmatched row maps to `otr` with its description as the note;
- an empty-description unmatched row is rejected;
- a blank row is skipped;
- the output passes `validateState`;
- `summarize` totals per month.

Add a CLI smoke test that writes a small `.xlsx` to the test's temp dir with `XLSX.utils.json_to_sheet`, runs the script, and parses the output with `parseBackup`.

- [ ] **Step 3: Run the tests**

Run `npm test`. Expected: FAIL.

- [ ] **Step 4: Implement the two script files**

- [ ] **Step 5: Run the tests again**

Run `npm test`. Expected: PASS.

- [ ] **Step 6: Commit**

`git commit -m "feat: script para pasar el historial del Excel"`

(The real conversion is a separate manual step after the plan, done with the user's file and a config agreed with the user. Neither is committed.)

### Task 10: Publish and document

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Rewrite `README.md`**

Base it on gym-log's README:
- what the app does;
- **installing on the S24**: open the Pages link in Chrome, choose the menu ⋮ and then "Instalar app" or "Agregar a la pantalla de inicio", then always open it from the icon;
- the backup;
- loading the Excel history (`node scripts/import-excel.mjs …`, then "Recuperar una copia" on the phone, done **before** she starts typing expenses);
- development commands;
- "bump `VERSION` in `sw.js` on every deploy".

- [ ] **Step 2: Run the full test suite**

Run `npm test && npm run test:e2e`. Expected: all PASS, with no page errors.

- [ ] **Step 3: Commit and push to `main`**

- [ ] **Step 4: Publish on GitHub Pages**

The user turns on Pages: Settings → Pages → Source "Deploy from a branch", `main`, `/ (root)`. Then check that `https://saimonzss.github.io/mis-gastos/` loads, installs and works offline. This is manual: the session has no GitHub API token for Pages settings.

import { CATEGORIES, catByKey } from '../categories.js';
import { pressKey, entryToAmount, amountToEntry, formatEntry, switchCurrency } from '../money.js';
import { addExpense, removeExpense, lastByNote, noteSuggestions } from '../expenses.js';
import { longDateLabel, monthOf, monthName } from '../dates.js';
import { CAT_ICONS, ICONS, esc } from './icons.js';
import { renderDatePicker } from './date-picker.js';

let draft = null;

function reset(ctx) {
  draft = { step: 'cat', cat: null, note: '', entry: '', cur: 'ARS', date: ctx.today(), datePicked: false, prefilled: false, saving: false, showCalendar: false, calMonth: null };
}

const backBtn = (label) => `<button class="back" data-act="back">${ICONS.back}${label}</button>`;

function toAmount(note) {
  draft.note = note.trim();
  draft.step = 'amount';
  draft.entry = '';
  draft.cur = 'ARS';
  draft.prefilled = false;
}

function stepCat(c, ctx, redraw) {
  c.innerHTML = `${backBtn('Volver')}
    <div class="head"><h1>¿En qué gastaste?</h1><p class="hint">Tocá una opción</p></div>
    <div class="options">${CATEGORIES.map((k) => `
      <button class="option" data-cat="${k.key}" data-key="${k.key}"><span class="dot">${CAT_ICONS[k.key]}</span>
        <span>${k.name}${k.hint ? `<small>${k.hint}</small>` : ''}</span>${ICONS.chev}</button>`).join('')}</div>`;
  c.querySelector('[data-act="back"]').addEventListener('click', () => ctx.navigate('home'));
  c.querySelector('.options').addEventListener('click', (e) => {
    const b = e.target.closest('[data-key]');
    if (!b) return;
    const keep = draft.cat === b.dataset.key;
    draft.cat = b.dataset.key;
    if (!keep) { draft.note = ''; draft.entry = ''; draft.cur = 'ARS'; draft.prefilled = false; }
    draft.step = catByKey(draft.cat).needsNote ? 'note' : 'amount';
    redraw();
  });
}

function stepNote(c, ctx, redraw) {
  const cat = catByKey(draft.cat);
  const state = ctx.getState();
  const sugs = noteSuggestions(state, draft.cat);
  const used = state.expenses.some((x) => x.cat === draft.cat && x.note);
  c.innerHTML = `${backBtn('Cambiar')}
    <div class="head"><h1>${cat.question}</h1><p class="hint">${cat.questionHint}</p></div>
    <div class="card">
      <label class="field-label" for="note">${cat.label}</label>
      <input class="field" id="note" type="text" maxlength="40" autocomplete="off" enterkeyhint="next" placeholder="Escribí acá">
      ${sugs.length ? `<div class="sugs"><p>${used ? 'O tocá una de estas:' : 'Ideas:'}</p>${sugs.map((s) => `<button class="sug" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
    </div>
    <button class="big" id="next">Siguiente</button>`;
  const input = c.querySelector('#note');
  const next = c.querySelector('#next');
  input.value = draft.note;
  const sync = () => { draft.note = input.value; next.disabled = !input.value.trim(); };
  sync();
  const go = (note) => {
    toAmount(note);
    const last = lastByNote(ctx.getState(), draft.cat, draft.note);
    if (last) { draft.cur = last.cur; draft.entry = amountToEntry(last.amount, last.cur); draft.prefilled = true; }
    redraw();
  };
  input.addEventListener('input', sync);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) go(input.value); });
  next.addEventListener('click', () => { if (input.value.trim()) go(input.value); });
  c.querySelector('.sugs')?.addEventListener('click', (e) => { const b = e.target.closest('.sug'); if (b) go(b.dataset.v); });
  c.querySelector('[data-act="back"]').addEventListener('click', () => { draft.step = 'cat'; redraw(); });
}

function stepAmount(c, ctx, redraw) {
  const cat = catByKey(draft.cat);
  const usd = draft.cur === 'USD';
  const amount = entryToAmount(draft.entry, draft.cur);
  c.innerHTML = `
    <div class="card amount-card">
      <div class="chosen-row"><div class="chosen" data-cat="${draft.cat}"><span class="dot">${CAT_ICONS[draft.cat]}</span>
        <span><strong>${esc(cat.needsNote ? draft.note : cat.name)}</strong>${cat.needsNote ? `<span class="k">${cat.kind}</span>` : ''}</span></div>
        <button class="pill" data-act="back">Cambiar</button></div>
      <p class="total-label amount-q">¿Cuánto gastaste?</p>
      <div class="seg" role="group" aria-label="Moneda">
        <button data-cur="ARS" aria-pressed="${!usd}">Pesos</button>
        <button data-cur="USD" aria-pressed="${usd}">Dólares</button>
      </div>
      <p class="amount ${draft.entry ? '' : 'empty'} ${usd && draft.entry ? 'usd' : ''}" aria-live="polite">${formatEntry(draft.entry, draft.cur)}</p>
      ${draft.prefilled ? '<p class="prefill">Igual que la última vez. Si cambió, borralo y escribí el nuevo.</p>' : ''}
      <div class="date-row"><span>Fecha: ${longDateLabel(draft.date, ctx.today())}</span><button class="pill" data-act="date">Cambiar</button></div>
    </div>
    <div class="pad">
      ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => `<button data-k="${k}">${k}</button>`).join('')}
      <button class="small" data-k="back">Borrar</button>
      <button data-k="0">0</button>
      ${usd ? '<button data-k="," aria-label="Coma para centavos">,</button>' : '<button class="small" data-k="000">000</button>'}
    </div>
    <div class="save-bar"><button class="big" data-act="save" ${amount > 0 ? '' : 'disabled'}>Guardar</button></div>`;

  c.querySelector('[data-act="back"]').addEventListener('click', () => { draft.step = cat.needsNote ? 'note' : 'cat'; redraw(); });
  c.querySelector('.seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cur]');
    if (!b || b.dataset.cur === draft.cur) return;
    draft.entry = switchCurrency(draft.entry, b.dataset.cur);
    draft.cur = b.dataset.cur;
    draft.prefilled = false;
    redraw();
  });
  c.querySelector('.pad').addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    draft.entry = pressKey(draft.entry, b.dataset.k, draft.cur);
    draft.prefilled = false;
    redraw();
  });
  c.querySelector('[data-act="date"]').addEventListener('click', () => {
    draft.step = 'date';
    draft.showCalendar = false;
    draft.calMonth = monthOf(draft.date);
    redraw();
  });
  c.querySelector('[data-act="save"]').addEventListener('click', () => save(ctx));
}

function save(ctx) {
  const amount = entryToAmount(draft.entry, draft.cur);
  if (draft.saving || amount <= 0) return;
  draft.saving = true;
  const cat = catByKey(draft.cat);
  let saved = null;
  const ok = ctx.update((s) => {
    const r = addExpense(s, { date: draft.date, cat: draft.cat, amount, cur: draft.cur, note: cat.needsNote ? draft.note : undefined });
    saved = r.expense;
    return r.state;
  }, { rerender: false });
  const otherMonth = monthOf(saved.date) !== ctx.currentMonth();
  ctx.navigate('home');
  if (!ok) return; // the red banner already says it could not be saved
  ctx.toast(otherMonth ? `Gasto guardado en ${monthName(saved.date.slice(0, 7))}` : 'Gasto guardado', {
    label: 'Deshacer',
    run: () => ctx.update((s) => removeExpense(s, saved.id)),
  });
}

export function render(container, ctx, params) {
  if (!params.keep || !draft) { reset(ctx); params.keep = true; }
  if (!draft.datePicked && draft.date !== ctx.today()) draft.date = ctx.today(); // crossed midnight with "Hoy"
  const redraw = () => { ctx.rerender(); };
  if (draft.step === 'cat') stepCat(container, ctx, redraw);
  else if (draft.step === 'note') stepNote(container, ctx, redraw);
  else if (draft.step === 'amount') stepAmount(container, ctx, redraw);
  else {
    renderDatePicker(container, { today: ctx.today(), selected: draft.date, showCalendar: draft.showCalendar, calMonth: draft.calMonth }, {
      onPick: (iso) => { draft.date = iso; draft.datePicked = iso !== ctx.today(); draft.step = 'amount'; redraw(); },
      onBack: () => { draft.step = 'amount'; redraw(); },
      onShowCalendar: () => { draft.showCalendar = true; redraw(); },
      onCalMonth: (k) => { draft.calMonth = k; redraw(); },
    });
  }
}

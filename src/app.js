import { loadState, saveState, StorageError, requestPersistence, stashDamaged } from './storage.js';
import { isBackupDue } from './backup.js';
import { todayISO, monthOf } from './dates.js';
import { ICONS } from './ui/icons.js';
import * as home from './ui/home.js';
import * as month from './ui/month.js';
import * as add from './ui/add.js';
import * as backup from './ui/backup-screen.js';

const screens = { home, month, add, backup };
const main = document.getElementById('main');
const banner = document.getElementById('banner');
const tabs = document.getElementById('tabs');
const toastEl = document.getElementById('toast');
let state = null;
let active = 'home';
let params = {};
let renderedDay = null;
let reminderDismissed = false;
let toastTimer = null;

tabs.querySelectorAll('button').forEach((b) => {
  b.innerHTML = `<span class="ico">${ICONS[b.dataset.go]}</span><span>${b.textContent}</span>`;
});

function showBanner(text) {
  banner.textContent = text;
  banner.hidden = !text;
}

function reminderCard() {
  const r = document.createElement('div');
  r.className = 'card reminder';
  r.innerHTML = '<p>Hace un mes o más que no guardás una copia de seguridad.</p><div class="row"><button class="big go-backup">Hacer copia</button><button class="big light later">Más tarde</button></div>';
  r.querySelector('.go-backup').addEventListener('click', () => ctx.navigate('backup'));
  r.querySelector('.later').addEventListener('click', () => { reminderDismissed = true; render(); });
  return r;
}

function render() {
  const current = active === 'add' ? 'home' : active;
  tabs.querySelectorAll('button').forEach((b) => {
    if (b.dataset.go === current) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  renderedDay = ctx.today();
  main.innerHTML = '';
  main.dataset.screen = active;
  screens[active].render(main, ctx, params);
  if (active === 'home' && !reminderDismissed && isBackupDue(state, new Date())) {
    main.insertBefore(reminderCard(), main.children[1] || null);
  }
}

const ctx = {
  getState: () => state,
  // fn receives a copy of the state and returns the new state.
  // Returns true when the change was saved to the phone.
  update(fn, { rerender = true } = {}) {
    state = fn(structuredClone(state));
    let ok = true;
    try {
      saveState(state);
      showBanner('');
    } catch (e) {
      ok = false;
      showBanner('No se pudo guardar. Hacé una copia desde Copia.');
    }
    if (rerender) render();
    return ok;
  },
  navigate(screen, p = {}) {
    if (!state) return;
    active = screen;
    params = p;
    render();
    main.scrollTop = 0;
  },
  rerender: () => render(),
  today: () => todayISO(new Date()),
  currentMonth: () => monthOf(todayISO(new Date())),
  toast(text, action) {
    clearTimeout(toastTimer);
    toastEl.innerHTML = '<span></span>';
    toastEl.firstChild.textContent = text;
    if (action) {
      const b = document.createElement('button');
      const shownAt = Date.now();
      b.textContent = action.label;
      // Ignore taps right after it appears: a second tap meant for the button underneath must not undo.
      b.addEventListener('click', () => { if (Date.now() - shownAt < 700) return; hideToast(); action.run(); });
      toastEl.appendChild(b);
    }
    toastEl.hidden = false;
    toastTimer = setTimeout(hideToast, 6000);
  },
};

function hideToast() {
  clearTimeout(toastTimer);
  toastEl.hidden = true;
  toastEl.innerHTML = '';
}

function showError(message) {
  tabs.hidden = true;
  main.innerHTML = '';
  const box = document.createElement('div');
  box.id = 'error-screen';
  box.className = 'card';
  box.innerHTML = '<h1>No pude abrir tus gastos</h1><p class="msg"></p><p>No se borró nada. Si tenés una copia guardada, la podés recuperar acá.</p>';
  box.querySelector('.msg').textContent = message;
  main.appendChild(box);
  box.appendChild(backup.restoreControls(() => null, (restored) => {
    stashDamaged();
    try {
      saveState(restored);
    } catch (e) {
      box.querySelector('.restore-error').textContent = 'No se pudo guardar la copia recuperada.';
      return;
    }
    state = restored;
    tabs.hidden = false;
    ctx.navigate('home');
  }, { light: false }));
}

function onForeground() {
  if (!state || document.visibilityState !== 'visible') return;
  if (renderedDay !== ctx.today()) render();
}
document.addEventListener('visibilitychange', onForeground);
window.addEventListener('pageshow', onForeground);

tabs.addEventListener('click', (e) => {
  const go = e.target.closest('button')?.dataset.go;
  if (go) { hideToast(); ctx.navigate(go); }
});

try {
  state = loadState();
  render();
  requestPersistence();
} catch (e) {
  showError(e instanceof StorageError ? e.message : 'Error inesperado');
}

if ('serviceWorker' in navigator) {
  // When a new version takes over, reload once so she sees it right away (not on the first install).
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded && active !== 'add') { reloaded = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

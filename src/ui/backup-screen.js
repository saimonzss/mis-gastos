import { parseBackup, BackupError } from '../backup.js';

// File picker + validation + in-page confirmation. Calls onRestore(state) only after the user confirms.
export function restoreControls(getCurrentCount, onRestore, { label = 'Recuperar una copia', light = true } = {}) {
  const box = document.createElement('div');
  box.innerHTML = `
    <label class="big file-btn ${light ? 'light' : ''}"><span></span><input class="restore-file" type="file" accept=".json,application/json"></label>
    <p class="restore-error error-text"></p>
    <div class="confirm" hidden>
      <p class="confirm-text"></p>
      <button class="big confirm-yes">Sí, recuperar</button>
      <button class="big light confirm-no">No</button>
    </div>`;
  box.querySelector('label span').textContent = label;
  const input = box.querySelector('.restore-file');
  const error = box.querySelector('.restore-error');
  const confirm = box.querySelector('.confirm');
  let pending = null;
  input.addEventListener('change', async () => {
    error.textContent = '';
    confirm.hidden = true;
    const f = input.files[0];
    input.value = '';
    if (!f) return;
    try {
      pending = parseBackup(await f.text());
    } catch (e) {
      error.textContent = e instanceof BackupError ? e.message : 'No se pudo leer la copia';
      return;
    }
    const plural = (n) => `${n} ${n === 1 ? 'gasto' : 'gastos'}`;
    box.querySelector('.confirm-text').textContent =
      `Ahora tenés ${plural(getCurrentCount())}. La copia tiene ${plural(pending.expenses.length)}. Si seguís, se reemplazan los de ahora por los de la copia.`;
    confirm.hidden = false;
  });
  box.querySelector('.confirm-no').addEventListener('click', () => { pending = null; confirm.hidden = true; });
  box.querySelector('.confirm-yes').addEventListener('click', () => {
    if (!pending) return;
    const s = pending;
    pending = null;
    confirm.hidden = true;
    onRestore(s);
  });
  return box;
}

// Placeholder screen until Task 8.
export function render(container) {
  container.innerHTML = '<div class="head"><h1>Copia de seguridad</h1></div>';
}

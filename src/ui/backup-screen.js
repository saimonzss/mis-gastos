import { parseBackup, BackupError, exportBackup, backupFileName } from '../backup.js';

// File picker + validation + in-page confirmation. Calls onRestore(state) only after the user confirms.
export function restoreControls(getCurrentCount, onRestore, { label = 'Recuperar una copia', light = true } = {}) {
  const box = document.createElement('div');
  box.innerHTML = `
    <label class="big file-btn ${light ? 'light' : ''}"><span></span><input class="restore-file" type="file"></label>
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
    const current = getCurrentCount();
    box.querySelector('.confirm-text').textContent = current === null
      ? `No pude leer los gastos guardados. La copia tiene ${plural(pending.expenses.length)}. Si seguís, se reemplazan por los de la copia.`
      : `Ahora tenés ${plural(current)}. La copia tiene ${plural(pending.expenses.length)}. Si seguís, se reemplazan los de ahora por los de la copia.`;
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

async function exportFile(state, today) {
  const name = backupFileName(today);
  // text/plain: Chrome on Android only shares an allowlist of file types, and JSON is not on it.
  const f = new File([exportBackup(state)], name, { type: 'text/plain' });
  if (navigator.canShare?.({ files: [f] })) {
    await navigator.share({ files: [f], title: 'Copia de Mis Gastos' }); // Android: WhatsApp, Drive…
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function lastBackupText(iso, now) {
  if (!iso) return 'nunca';
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  return `hace ${days} días`;
}

export function render(container, ctx) {
  const state = ctx.getState();
  container.innerHTML = `
    <div class="head"><h1>Copia de seguridad</h1><p class="hint">Para no perder tus gastos si cambiás o se rompe el celular.</p></div>
    <div class="card save-card">
      <p class="body last-backup"><b>Última copia:</b> ${lastBackupText(state.lastBackupAt, new Date())}</p>
      <button class="big export">Guardar una copia</button>
      <p class="export-error error-text"></p>
    </div>
    <div class="card restore-card"><p class="body">Si ya tenés una copia guardada, la podés recuperar acá.</p></div>
    <p class="note-text">La copia se manda por WhatsApp o se guarda en Google Drive. La app te avisa una vez al mes.</p>`;
  const btn = container.querySelector('.export');
  btn.addEventListener('click', async () => {
    const err = container.querySelector('.export-error');
    err.textContent = '';
    btn.disabled = true;
    try {
      await exportFile(ctx.getState(), ctx.today());
      ctx.update((s) => ({ ...s, lastBackupAt: new Date().toISOString() }));
    } catch (e) {
      btn.disabled = false;
      if (e?.name !== 'AbortError') err.textContent = 'No se pudo guardar la copia. Probá de nuevo.';
    }
  });
  container.querySelector('.restore-card').appendChild(restoreControls(
    () => ctx.getState().expenses.length,
    (restored) => {
      ctx.update(() => restored, { rerender: false });
      ctx.navigate('home');
      ctx.toast('Copia recuperada');
    },
  ));
}

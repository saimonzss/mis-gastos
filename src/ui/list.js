import { catByKey } from '../categories.js';
import { formatMoney } from '../money.js';
import { dayLabel } from '../dates.js';
import { removeExpense } from '../expenses.js';
import { CAT_ICONS, esc } from './icons.js';

const title = (x) => (x.note ? x.note : catByKey(x.cat).name);
const subtitle = (x, today) => {
  const c = catByKey(x.cat);
  return x.note ? `${c.kind || c.name} · ${dayLabel(x.date, today)}` : dayLabel(x.date, today);
};

// Expense list with inline delete. Tapping a row toggles "Borrar este gasto"; deleting asks to confirm.
export function renderList(expenses, ctx, { empty = 'Todavía no anotaste gastos este mes.' } = {}) {
  if (!expenses.length) {
    const p = document.createElement('p');
    p.className = 'empty-note';
    p.textContent = empty;
    return p;
  }
  const ul = document.createElement('ul');
  ul.className = 'moves';
  let openId = null;
  let confirming = false;
  const today = ctx.today();

  function draw() {
    ul.innerHTML = expenses.map((x) => {
      const isOpen = x.id === openId;
      const extra = !isOpen ? '' : confirming
        ? '<div class="del"><button data-act="cancel">No, dejarlo</button><button class="danger" data-act="yes">Sí, borrar</button></div>'
        : '<div class="del"><button class="danger" data-act="ask">Borrar este gasto</button></div>';
      return `<li class="move" data-cat="${x.cat}" data-id="${esc(x.id)}">
        <button data-act="open" aria-expanded="${isOpen}">
          <span class="dot">${CAT_ICONS[x.cat]}</span>
          <span class="m-text"><span class="m-name">${esc(title(x))}</span><span class="m-date">${esc(subtitle(x, today))}</span></span>
          <span class="m-amt ${x.cur === 'USD' ? 'usd' : ''}">${formatMoney(x.amount, x.cur)}</span>
        </button>${extra}</li>`;
    }).join('');
  }

  ul.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.closest('.move').dataset.id;
    const act = btn.dataset.act;
    if (act === 'open') { openId = openId === id ? null : id; confirming = false; }
    else if (act === 'ask') confirming = true;
    else if (act === 'cancel') { openId = null; confirming = false; }
    else if (act === 'yes') { ctx.update((s) => removeExpense(s, id)); return; }
    draw();
  });
  draw();
  return ul;
}

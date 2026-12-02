import { monthTotals, recentExpenses } from '../expenses.js';
import { monthName } from '../dates.js';
import { formatMoney } from '../money.js';
import { renderList } from './list.js';

export const cap = (s) => s[0].toUpperCase() + s.slice(1);

export function totalCard(state, key, label) {
  const t = monthTotals(state, key);
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `<p class="total-label"></p><p class="total">${formatMoney(t.ARS, 'ARS')}</p>` +
    (t.USD ? `<p class="usd-total"><span>En dólares</span><span>${formatMoney(t.USD, 'USD')}</span></p>` : '');
  card.querySelector('.total-label').textContent = label;
  return card;
}

export function render(container, ctx) {
  const state = ctx.getState();
  const key = ctx.currentMonth();
  container.innerHTML = `<div class="head"><p class="eyebrow">${cap(monthName(key))}</p><h1>Hola</h1></div>`;
  container.appendChild(totalCard(state, key, 'Gastaste este mes'));

  const add = document.createElement('button');
  add.className = 'big';
  add.dataset.act = 'add';
  add.innerHTML = '<span class="plus" aria-hidden="true">+</span>Anotar un gasto';
  add.addEventListener('click', () => ctx.navigate('add'));
  container.appendChild(add);

  const recent = document.createElement('div');
  recent.className = 'card';
  recent.innerHTML = '<p class="card-title">Últimos gastos</p>';
  recent.appendChild(renderList(recentExpenses(state, key, 4), ctx));
  container.appendChild(recent);

  const all = document.createElement('button');
  all.className = 'big light';
  all.textContent = 'Ver todo el mes';
  all.addEventListener('click', () => ctx.navigate('month'));
  container.appendChild(all);
}

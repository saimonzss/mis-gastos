import { categorySums, expensesForMonth, monthsWithData, monthTotals, prevMonth, nextMonth } from '../expenses.js';
import { monthLabel, monthName } from '../dates.js';
import { catByKey } from '../categories.js';
import { formatMoney } from '../money.js';
import { ICONS } from './icons.js';
import { renderList } from './list.js';
import { totalCard } from './home.js';

function barsCard(state, key, cur, title) {
  const sums = categorySums(state, key, cur);
  if (!sums.length) return null;
  const max = sums[0].amount;
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `<p class="card-title">${title}</p><div class="bars">${sums.map(({ cat, amount }) => `
    <div data-cat="${cat}"><div class="bar-top"><span>${catByKey(cat).name}</span><span>${formatMoney(amount, cur)}</span></div>
    <div class="track"><div class="fill" style="width:${Math.max(2, Math.round((amount / max) * 100))}%"></div></div></div>`).join('')}</div>`;
  return card;
}

export function render(container, ctx, params = {}) {
  const state = ctx.getState();
  const current = ctx.currentMonth();
  const key = params.month && params.month <= current ? params.month : current;
  const prev = prevMonth(state, key, current);
  const next = nextMonth(state, key, current);
  const sub = key === current ? 'Este mes' : '';

  const sw = document.createElement('div');
  sw.className = 'switch';
  sw.innerHTML = `
    <button aria-label="Mes anterior" ${prev ? '' : 'disabled'}>${ICONS.back}</button>
    <div class="mname"><strong>${monthLabel(key)}</strong><span>${sub}</span></div>
    <button aria-label="Mes siguiente" ${next ? '' : 'disabled'}>${ICONS.chev}</button>`;
  sw.children[0].addEventListener('click', () => prev && ctx.navigate('month', { month: prev }));
  sw.children[2].addEventListener('click', () => next && ctx.navigate('month', { month: next }));
  container.appendChild(sw);

  container.appendChild(totalCard(state, key, key === current ? 'Gastaste este mes' : `Gastaste en ${monthName(key)}`));
  for (const card of [
    barsCard(state, key, 'ARS', 'En qué se fue, en pesos'),
    barsCard(state, key, 'USD', 'En qué se fue, en dólares'),
  ]) if (card) container.appendChild(card);

  const list = document.createElement('div');
  list.className = 'card';
  list.innerHTML = `<p class="card-title">Todos los gastos de ${monthName(key)}</p>`;
  list.appendChild(renderList(expensesForMonth(state, key), ctx, { empty: 'No hay gastos anotados en este mes.' }));
  container.appendChild(list);

  const months = document.createElement('div');
  months.className = 'card';
  months.innerHTML = `<p class="card-title">Todos los meses</p><ul class="months">${monthsWithData(state, current).map((k) => {
    const t = monthTotals(state, k);
    return `<li><button data-month="${k}" ${k === key ? 'aria-current="true"' : ''}>
      <span class="mn">${monthLabel(k)}${k === current ? '<small>Este mes</small>' : ''}</span>
      <span class="mt">${formatMoney(t.ARS, 'ARS')}${t.USD ? `<small>${formatMoney(t.USD, 'USD')}</small>` : ''}</span>${ICONS.chev}</button></li>`;
  }).join('')}</ul>`;
  months.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-month]');
    if (b) ctx.navigate('month', { month: b.dataset.month });
  });
  container.appendChild(months);
}

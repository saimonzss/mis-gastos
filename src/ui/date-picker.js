import { calendarGrid, monthLabel, addMonths, monthOf, shiftDays, isFuture } from '../dates.js';
import { ICONS } from './icons.js';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// "¿Qué día fue?": Hoy / Ayer / Otro día (calendar). Calls onPick(iso) or onBack().
export function renderDatePicker(container, { today, selected, showCalendar, calMonth }, { onPick, onBack, onShowCalendar, onCalMonth }) {
  container.innerHTML = `
    <button class="back" data-act="back">${ICONS.back}Volver</button>
    <div class="head"><h1>¿Qué día fue?</h1></div>
    <div class="options">
      <button class="option plain" data-pick="today"><span>Hoy</span>${ICONS.chev}</button>
      <button class="option plain" data-pick="yesterday"><span>Ayer</span>${ICONS.chev}</button>
      <button class="option plain" data-pick="other" aria-expanded="${showCalendar}"><span>Otro día</span>${ICONS.chev}</button>
    </div>`;
  if (showCalendar) {
    const current = monthOf(today);
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="cal-head">
        <button aria-label="Mes anterior">${ICONS.back}</button>
        <strong>${monthLabel(calMonth)}</strong>
        <button aria-label="Mes siguiente" ${calMonth >= current ? 'disabled' : ''}>${ICONS.chev}</button>
      </div>
      <div class="cal">${WEEKDAYS.map((d) => `<span class="wd" aria-hidden="true">${d}</span>`).join('')}${calendarGrid(calMonth).flat().map((iso) =>
        (iso ? `<button data-day="${iso}" ${isFuture(iso, today) ? 'disabled' : ''} aria-pressed="${iso === selected}" class="${iso === today ? 'today' : ''}">${Number(iso.slice(8))}</button>` : '<span></span>')).join('')}</div>`;
    container.appendChild(card);
    requestAnimationFrame(() => card.scrollIntoView?.({ block: 'nearest' }));
    card.querySelector('[aria-label="Mes anterior"]').addEventListener('click', () => onCalMonth(addMonths(calMonth, -1)));
    card.querySelector('[aria-label="Mes siguiente"]').addEventListener('click', () => { if (calMonth < current) onCalMonth(addMonths(calMonth, 1)); });
    card.querySelector('.cal').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-day]');
      if (b && !b.disabled) onPick(b.dataset.day);
    });
  }
  container.querySelector('[data-act="back"]').addEventListener('click', onBack);
  container.querySelector('[data-pick="today"]').addEventListener('click', () => onPick(today));
  container.querySelector('[data-pick="yesterday"]').addEventListener('click', () => onPick(shiftDays(today, -1)));
  container.querySelector('[data-pick="other"]').addEventListener('click', onShowCalendar);
}

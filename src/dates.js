// Dates are local calendar days as 'YYYY-MM-DD'; months as 'YYYY-MM'. Never parse ISO strings with Date (UTC).
const SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const pad = (n) => String(n).padStart(2, '0');
const parts = (iso) => iso.split('-').map(Number);
const fromDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayISO = (now = new Date()) => fromDate(now);

export function shiftDays(iso, n) {
  const [y, m, d] = parts(iso);
  return fromDate(new Date(y, m - 1, d + n));
}

export const monthOf = (iso) => iso.slice(0, 7);

export function addMonths(key, n) {
  const [y, m] = parts(key);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export const isFuture = (iso, today) => iso > today;

export function dayLabel(iso, today) {
  if (iso === today) return 'Hoy';
  if (iso === shiftDays(today, -1)) return 'Ayer';
  const [y, m, d] = parts(iso);
  return `${d} ${SHORT[m - 1]}` + (y !== parts(today)[0] ? ` ${y}` : '');
}

export function longDateLabel(iso, today) {
  if (iso === today) return 'Hoy';
  if (iso === shiftDays(today, -1)) return 'Ayer';
  const [y, m, d] = parts(iso);
  return `${d} de ${LONG[m - 1]}` + (y !== parts(today)[0] ? ` de ${y}` : '');
}

export function monthName(key) {
  return LONG[parts(key)[1] - 1];
}

export function monthLabel(key) {
  const name = monthName(key);
  return name[0].toUpperCase() + name.slice(1) + ' ' + parts(key)[0];
}

export function calendarGrid(key) {
  const [y, m] = parts(key);
  const days = new Date(y, m, 0).getDate();
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday = 0
  const cells = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) cells.push(`${key}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

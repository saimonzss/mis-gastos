// Amounts are integers: pesos for ARS, cents for USD. Keypad entries are strings like "12,99".
const MAX_DIGITS = 8;

const group = (digits) => String(digits).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const prefix = (cur) => (cur === 'USD' ? 'US$ ' : '$ ');

export function formatMoney(amount, cur) {
  if (cur !== 'USD') return prefix(cur) + group(amount);
  const whole = Math.floor(amount / 100);
  const cents = amount % 100;
  return prefix(cur) + group(whole) + (cents ? ',' + String(cents).padStart(2, '0') : '');
}

export function pressKey(entry, key, cur) {
  if (key === 'back') return entry.slice(0, -1);
  if (key === ',') {
    if (cur !== 'USD' || entry.includes(',')) return entry;
    return (entry || '0') + ',';
  }
  if (key === '000' && cur === 'USD') return entry;
  const [, dec] = entry.split(',');
  if (dec !== undefined) return dec.length + key.length > 2 ? entry : entry + key;
  const next = (entry + key).replace(/^0+/, '');
  return next.length > MAX_DIGITS ? entry : next;
}

export function entryToAmount(entry, cur) {
  if (!entry) return 0;
  const [int, dec = ''] = entry.split(',');
  const whole = Number(int || 0);
  if (cur !== 'USD') return whole;
  return whole * 100 + Number((dec + '00').slice(0, 2));
}

export function amountToEntry(amount, cur) {
  if (cur !== 'USD') return String(amount);
  const whole = Math.floor(amount / 100);
  const cents = amount % 100;
  if (!cents) return String(whole);
  return whole + ',' + String(cents).padStart(2, '0').replace(/0$/, '');
}

export function formatEntry(entry, cur) {
  if (!entry) return prefix(cur) + '0';
  const [int, dec] = entry.split(',');
  return prefix(cur) + group(Number(int || 0)) + (dec !== undefined ? ',' + dec : '');
}

export function switchCurrency(entry, to) {
  if (to === 'USD') return entry;
  const int = entry.split(',')[0];
  return int === '0' ? '' : int;
}

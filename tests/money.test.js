import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, pressKey, entryToAmount, amountToEntry, formatEntry, switchCurrency } from '../src/money.js';

test('formatMoney groups pesos with dots', () => {
  assert.equal(formatMoney(12300, 'ARS'), '$ 12.300');
  assert.equal(formatMoney(1234567, 'ARS'), '$ 1.234.567');
  assert.equal(formatMoney(500, 'ARS'), '$ 500');
});

test('formatMoney shows dollars from cents, hiding ,00', () => {
  assert.equal(formatMoney(199, 'USD'), 'US$ 1,99');
  assert.equal(formatMoney(2500, 'USD'), 'US$ 25');
  assert.equal(formatMoney(2550, 'USD'), 'US$ 25,50');
  assert.equal(formatMoney(123456, 'USD'), 'US$ 1.234,56');
});

test('pressKey in pesos: no leading zeros, 000, 8-digit cap, no comma', () => {
  assert.equal(pressKey('', '0', 'ARS'), '');
  assert.equal(pressKey('5', '000', 'ARS'), '5000');
  assert.equal(pressKey('12345678', '9', 'ARS'), '12345678');
  assert.equal(pressKey('12345', '000', 'ARS'), '12345000');
  assert.equal(pressKey('123456', '000', 'ARS'), '123456');
  assert.equal(pressKey('5', ',', 'ARS'), '5');
  assert.equal(pressKey('', '000', 'ARS'), '');
});

test('pressKey in dollars: comma once, max 2 decimals, backspace', () => {
  assert.equal(pressKey('', ',', 'USD'), '0,');
  assert.equal(pressKey('12,9', '9', 'USD'), '12,99');
  assert.equal(pressKey('12,99', '9', 'USD'), '12,99');
  assert.equal(pressKey('12,', ',', 'USD'), '12,');
  assert.equal(pressKey('12,9', 'back', 'USD'), '12,');
  assert.equal(pressKey('', 'back', 'USD'), '');
});

test('entryToAmount converts to pesos or cents', () => {
  assert.equal(entryToAmount('12,9', 'USD'), 1290);
  assert.equal(entryToAmount('12,', 'USD'), 1200);
  assert.equal(entryToAmount('12,99', 'USD'), 1299);
  assert.equal(entryToAmount('', 'ARS'), 0);
  assert.equal(entryToAmount('15000', 'ARS'), 15000);
});

test('amountToEntry is the inverse for prefill', () => {
  assert.equal(amountToEntry(199, 'USD'), '1,99');
  assert.equal(amountToEntry(2500, 'USD'), '25');
  assert.equal(amountToEntry(2550, 'USD'), '25,5');
  assert.equal(amountToEntry(8900, 'ARS'), '8900');
});

test('formatEntry shows what is being typed', () => {
  assert.equal(formatEntry('1234,5', 'USD'), 'US$ 1.234,5');
  assert.equal(formatEntry('0,', 'USD'), 'US$ 0,');
  assert.equal(formatEntry('', 'ARS'), '$ 0');
  assert.equal(formatEntry('', 'USD'), 'US$ 0');
  assert.equal(formatEntry('15000', 'ARS'), '$ 15.000');
});

test('switchCurrency drops decimals when going to pesos', () => {
  assert.equal(switchCurrency('12,99', 'ARS'), '12');
  assert.equal(switchCurrency('0,5', 'ARS'), '');
  assert.equal(switchCurrency('12', 'USD'), '12');
});

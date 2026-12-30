import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, ema, rsi, levels } from '../lib/analysis.js';
import { closedCandles, blockReason, parseCandles } from '../lib/market.js';

// Synthetic candles, for tests only.
const series = (f, length = 300) => Array.from({ length }, (_, i) => {
  const close = f(i);
  return { time: i * 60000, open: close, high: close + 0.0002, low: close - 0.0002, close };
});

test('indicators', () => {
  assert.equal(ema([1, 2, 3, 4, 5], 3), 4);
  assert.equal(rsi(Array.from({ length: 20 }, (_, i) => i)), 100);
  assert.equal(rsi(Array(20).fill(1)), 50);
});

test('levels sit on each side of price', () => {
  const l = levels(series(i => 1 + 0.01 * Math.sin(i / 5)));
  const price = 1 + 0.01 * Math.sin(299 / 5);
  assert.ok(l.support < price && l.resistance > price);
});

test('BUY in a steady uptrend, SELL in a downtrend', () => {
  const wave = i => [0, 5, 9, 4, 2][i % 5] * 0.0001;
  assert.equal(analyze(series(i => 1 + i * 0.0001 + wave(i), 298)).signal, 'BUY');
  assert.equal(analyze(series(i => 2 - i * 0.0001 - wave(i), 298)).signal, 'SELL');
});

test('NO TRADE when flat, overbought, or short of data', () => {
  assert.equal(analyze(series(() => 1)).signal, 'NO TRADE');
  assert.equal(analyze(series(i => 1 + i * 0.001)).signal, 'NO TRADE');
  assert.equal(analyze(series(() => 1).slice(0, 50)).signal, 'NO TRADE');
});

test('forming candle is dropped; stale and weekend data are blocked', () => {
  const c = parseCandles([{ datetime: '2026-12-30 06:00:00', open: '1', high: '1', low: '1', close: '1' }]);
  assert.equal(closedCandles(c, 60, c[0].time + 30000).length, 0);
  assert.equal(blockReason(c, 60, c[0].time + 90000), null);
  assert.match(blockReason(c, 60, c[0].time + 3600000), /too old/);
  assert.match(blockReason(c, 60, Date.parse('2027-01-02T12:00:00Z')), /weekend/);
});

// Rule-based reading of closed candles. Candles: [{time,open,high,low,close}], oldest first.
export function ema(values, period) {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let e = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (const v of values.slice(period)) e += (v - e) * k;
  return e;
}

// Wilder's RSI
export function rsi(closes, period = 14) {
  if (closes.length <= period) return null;
  let gain = 0, loss = 0;
  for (let i = 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    const up = Math.max(d, 0), down = Math.max(-d, 0);
    if (i <= period) { gain += up / period; loss += down / period; }
    else { gain = (gain * (period - 1) + up) / period; loss = (loss * (period - 1) + down) / period; }
  }
  if (loss === 0) return gain === 0 ? 50 : 100;
  return 100 - 100 / (1 + gain / loss);
}

// Average true range (Wilder)
export function atr(candles, period = 14) {
  if (candles.length <= period) return null;
  let a = 0;
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i], prev = candles[i - 1].close;
    const tr = Math.max(c.high - c.low, Math.abs(c.high - prev), Math.abs(c.low - prev));
    a = i <= period ? a + tr / period : (a * (period - 1) + tr) / period;
  }
  return a;
}

// Nearest swing low below and swing high above the last close, over the last `lookback` candles.
export function levels(candles, lookback = 100, wing = 3) {
  const c = candles.slice(-lookback);
  const price = c[c.length - 1].close;
  let support = null, resistance = null;
  for (let i = wing; i < c.length - wing; i++) {
    const near = c.slice(i - wing, i + wing + 1);
    const { high, low } = c[i];
    if (low === Math.min(...near.map(x => x.low)) && low < price && (support === null || low > support)) support = low;
    if (high === Math.max(...near.map(x => x.high)) && high > price && (resistance === null || high < resistance)) resistance = high;
  }
  return { support, resistance };
}

export const MIN_CANDLES = 200;

export function analyze(candles) {
  if (candles.length < MIN_CANDLES) {
    return { signal: 'NO TRADE', trend: null, reasons: [`Only ${candles.length} closed candles available; ${MIN_CANDLES} are needed.`] };
  }
  const closes = candles.map(c => c.close);
  const price = closes[closes.length - 1];
  const ema20 = ema(closes, 20), ema50 = ema(closes, 50), ema200 = ema(closes, 200);
  const r = rsi(closes), range = atr(candles);
  const { support, resistance } = levels(candles);

  const trend = ema20 > ema50 && price > ema50 ? 'UPTREND'
    : ema20 < ema50 && price < ema50 ? 'DOWNTREND' : 'SIDEWAYS';
  const out = { price, trend, support, resistance, rsi: r, ema20, ema50, ema200, atr: range };

  if (trend === 'SIDEWAYS') {
    return { ...out, signal: 'NO TRADE', reasons: ['No clear trend: EMA 20, EMA 50 and price do not line up.'] };
  }

  const up = trend === 'UPTREND';
  const level = up ? resistance : support;
  const levelName = up ? 'resistance' : 'support';
  const checks = [
    [true, up ? 'Trend is up: EMA 20 is above EMA 50 and price is above EMA 50.' : 'Trend is down: EMA 20 is below EMA 50 and price is below EMA 50.'],
    [up ? price > ema200 : price < ema200, `Price is ${price > ema200 ? 'above' : 'below'} EMA 200 (longer trend).`],
    [up ? price > ema20 : price < ema20, `Price is ${price > ema20 ? 'above' : 'below'} EMA 20 (short-term momentum).`],
    [up ? r >= 50 && r < 70 : r > 30 && r <= 50, `RSI is ${r.toFixed(1)}; a ${up ? 'BUY needs 50 to 70' : 'SELL needs 30 to 50'}.`],
    [level === null || Math.abs(level - price) >= range,
      level === null ? `No nearby ${levelName} found in the last 100 candles.`
        : `Nearest ${levelName} is ${(Math.abs(level - price) / range).toFixed(1)} ATR away; at least 1 is needed.`],
  ];
  const pass = checks.every(([ok]) => ok);
  return {
    ...out,
    signal: pass ? (up ? 'BUY' : 'SELL') : 'NO TRADE',
    reasons: checks.map(([ok, text]) => `${ok ? '✓' : '✗'} ${text}`),
  };
}

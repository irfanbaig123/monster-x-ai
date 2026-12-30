export const PAIRS = ['EUR/USD','GBP/USD','USD/JPY','USD/CHF','USD/CAD','AUD/USD','NZD/USD','EUR/GBP','EUR/JPY','EUR/CHF','EUR/CAD','EUR/AUD','EUR/NZD','GBP/JPY','GBP/CHF','GBP/CAD','GBP/AUD','GBP/NZD','AUD/JPY','AUD/CAD','AUD/CHF','AUD/NZD','NZD/JPY','CAD/JPY','CHF/JPY'];

// page timeframe value -> [Twelve Data interval, length in seconds, cache seconds]
export const TIMEFRAMES = {
  1: ['1min', 60, 60], 5: ['5min', 300, 120], 15: ['15min', 900, 180], 30: ['30min', 1800, 300],
  60: ['1h', 3600, 300], 240: ['4h', 14400, 600], D: ['1day', 86400, 900],
};

export function parseCandles(values) {
  return values
    .map(v => ({
      time: Date.parse((v.datetime.length === 10 ? `${v.datetime}T00:00:00` : v.datetime.replace(' ', 'T')) + 'Z'),
      open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close),
    }))
    .filter(c => [c.time, c.open, c.high, c.low, c.close].every(Number.isFinite))
    .sort((a, b) => a.time - b.time);
}

// Drops the candle that is still forming.
export function closedCandles(candles, seconds, now = Date.now()) {
  return candles.filter(c => c.time + seconds * 1000 <= now);
}

// Why the data must not be used for a signal, or null.
export function blockReason(candles, seconds, now = Date.now()) {
  const d = new Date(now), day = d.getUTCDay(), hour = d.getUTCHours();
  if (day === 6 || (day === 5 && hour >= 21) || (day === 0 && hour < 22)) return 'The Forex market is closed for the weekend.';
  if (!candles.length) return 'The data provider returned no closed candles.';
  const age = (now - candles[candles.length - 1].time) / 1000 - seconds;
  const limit = seconds === 86400 ? 3 * 86400 : Math.max(2 * seconds, 300);
  return age > limit ? 'The latest candle is too old to be treated as live.' : null;
}

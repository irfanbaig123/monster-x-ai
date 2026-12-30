import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { analyze } from './lib/analysis.js';
import { PAIRS, TIMEFRAMES, parseCandles, closedCandles, blockReason } from './lib/market.js';

const KEY = process.env.TWELVEDATA_API_KEY;
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/analysis-panel.js': ['public/analysis-panel.js', 'text/javascript; charset=utf-8'],
};
const cache = new Map();

async function fetchCandles(pair, interval) {
  const url = new URL('https://api.twelvedata.com/time_series');
  url.search = new URLSearchParams({ symbol: pair, interval, outputsize: '400', timezone: 'UTC', apikey: KEY });
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  const body = await res.json();
  if (body.status === 'error' || !Array.isArray(body.values)) throw new Error(body.message || `HTTP ${res.status}`);
  return parseCandles(body.values);
}

// One upstream request per pair and timeframe per cache period, errors included.
function candlesFor(pair, tf) {
  const [interval, , ttl] = TIMEFRAMES[tf];
  const id = `${pair}|${tf}`;
  const hit = cache.get(id);
  if (hit && hit.expires > Date.now()) return hit.promise;
  const entry = { expires: Date.now() + ttl * 1000 };
  entry.promise = fetchCandles(pair, interval);
  entry.promise.catch(() => { entry.expires = Date.now() + 30_000; });
  cache.set(id, entry);
  return entry.promise;
}

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function api(res, query) {
  const pair = query.get('pair'), tf = query.get('tf');
  if (!PAIRS.includes(pair) || !Object.hasOwn(TIMEFRAMES, tf)) return json(res, 400, { error: 'Unknown pair or timeframe. Only LIVE FX pairs are analysed.' });
  if (!KEY) return json(res, 503, { error: 'TWELVEDATA_API_KEY is not set, so there is no verified data to analyse.' });
  const seconds = TIMEFRAMES[tf][1];
  try {
    const candles = closedCandles(await candlesFor(pair, tf), seconds);
    const blocked = blockReason(candles, seconds);
    const result = blocked ? { signal: 'NO TRADE', trend: null, reasons: [blocked] } : analyze(candles);
    const last = candles.at(-1);
    json(res, 200, { pair, tf, source: 'Twelve Data', candleClosed: last ? new Date(last.time + seconds * 1000).toISOString() : null, ...result });
  } catch (err) {
    const message = String(err.message).replaceAll(KEY, '***');
    console.error(`analysis ${pair} ${tf}: ${message}`);
    json(res, 502, { error: `Live data unavailable: ${message}` });
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/analysis') return api(res, url.searchParams);
  const file = FILES[url.pathname];
  if (!file) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': file[1] });
  res.end(await readFile(new URL(file[0], import.meta.url)));
}).listen(process.env.PORT || 8080, '0.0.0.0');

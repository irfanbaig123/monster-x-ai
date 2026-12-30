// Follows the page's selected market and timeframe; reads mode/chosen/tf from index.html.
(() => {
  const box = document.getElementById('analysis');
  const colors = { BUY: '#39ff88', SELL: '#ff6b6b', 'NO TRADE': '#ffd477' };
  let current = '', request = 0;

  const el = (tag, text, style) => {
    const e = document.createElement(tag);
    e.textContent = text;
    if (style) e.style.cssText = style;
    return e;
  };

  function render(d) {
    const digits = d.pair.endsWith('JPY') ? 3 : 5;
    const price = v => (v == null ? '—' : v.toFixed(digits));
    const grid = el('div', '', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:10px 0');
    for (const [name, value] of [
      ['Trend', d.trend ?? '—'], ['Support', price(d.support)], ['Resistance', price(d.resistance)],
      ['RSI (14)', d.rsi == null ? '—' : d.rsi.toFixed(1)], ['EMA 20', price(d.ema20)], ['EMA 50', price(d.ema50)], ['EMA 200', price(d.ema200)],
    ]) {
      const cell = el('div', '', 'background:#09130d;border:1px solid #1c3827;border-radius:7px;padding:9px');
      cell.append(el('div', name, 'font-size:11px;color:#91aa9a'), el('b', value));
      grid.append(cell);
    }
    const reasons = el('ul', '', 'padding-left:18px;line-height:1.6;margin:8px 0');
    reasons.append(...d.reasons.map(r => el('li', r)));
    box.replaceChildren(
      el('div', d.signal, `font-size:24px;font-weight:bold;color:${colors[d.signal]}`),
      grid, reasons,
      el('div', `${d.pair} · source: ${d.source} · last closed candle: ${d.candleClosed ? d.candleClosed.slice(0, 16).replace('T', ' ') + ' UTC' : 'none'}. Prices can differ slightly from the chart above.`, 'font-size:11px;color:#91aa9a'),
    );
  }

  const message = text => box.replaceChildren(el('div', text, 'color:#ffd477'));

  async function load() {
    const id = ++request;
    if (mode === 'otc') return message('No analysis for OTC: there is no verified OTC data feed.');
    try {
      const res = await fetch(`/api/analysis?${new URLSearchParams({ pair: chosen, tf: tf.value })}`);
      const data = await res.json();
      if (id !== request) return;
      if (res.ok) render(data); else message(data.error);
    } catch {
      if (id === request) message('Could not reach the analysis server. No signal.');
    }
  }

  function changed() {
    const next = `${mode}|${chosen}|${tf.value}`;
    if (next === current) return;
    current = next;
    message('Loading live data…');
    load();
  }

  // The page rebuilds #chart on every market or timeframe change.
  new MutationObserver(changed).observe(document.getElementById('chart'), { childList: true });
  setInterval(() => { if (!document.hidden) load(); }, 60_000);
  changed();
})();

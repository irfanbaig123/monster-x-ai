
(() => {
  const box = document.getElementById('analysis');
  const button = document.getElementById('analyzeBtn');
  let request = 0;
  let timer;

  const el = (tag, text, style) => {
    const e = document.createElement(tag);
    e.textContent = text;
    if (style) e.style.cssText = style;
    return e;
  };

  function message(text) {
    box.replaceChildren(
      el('div', text, 'color:#ffd477;padding:10px')
    );
  }

  function render(d) {
    if (!d || !d.pair) {
      message('Analysis data is incomplete.');
      return;
    }

    const digits = d.pair.endsWith('JPY') ? 3 : 5;
    const price = v => v == null ? '—' :
      Number.isFinite(Number(v)) ? Number(v).toFixed(digits) : '—';

    const grid = el('div', '',
      'display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:10px 0'
    );

    for (const [name, value] of [
      ['Trend', d.trend ?? '—'],
      ['Support', price(d.support)],
      ['Resistance', price(d.resistance)],
      ['RSI (14)', d.rsi == null ? '—' : Number(d.rsi).toFixed(1)],
      ['EMA 20', price(d.ema20)],
      ['EMA 50', price(d.ema50)],
      ['EMA 200', price(d.ema200)]
    ]) {
      const cell = el('div', '',
        'background:#09130d;border:1px solid #1c3827;border-radius:7px;padding:9px'
      );
      cell.append(
        el('div', name, 'font-size:11px;color:#91aa9a'),
        el('b', String(value))
      );
      grid.append(cell);
    }

    const reasons = el('ul', '',
      'padding-left:18px;line-height:1.6;margin:8px 0'
    );

    if (Array.isArray(d.reasons)) {
      d.reasons.forEach(r => reasons.append(el('li', String(r))));
    }

    box.replaceChildren(
      el('div', 'MARKET DATA ANALYSIS',
        'font-size:19px;font-weight:bold;color:#39ff88'),
      grid,
      reasons,
      el('div',
        `${d.pair} · Source: ${d.source || 'unknown'} · Last closed candle: ${
          d.candleClosed
            ? String(d.candleClosed).slice(0,16).replace('T',' ') + ' UTC'
            : 'not available'
        }.`,
        'font-size:11px;color:#91aa9a'
      ),
      el('div',
        'Educational analysis only. This is not a reliable prediction of future prices.',
        'font-size:11px;color:#ffd477;margin-top:10px'
      )
    );
  }

  async function load() {
    const id = ++request;

    if (window.mode === 'otc') {
      message('OTC analysis unavailable: verified Quotex OTC data feed connected nahi hai.');
      return;
    }

    button.disabled = true;
    button.textContent = 'ANALYZING...';
    message('Live market data load ho raha hai...');

    try {
      const params = new URLSearchParams({
        pair: window.chosen,
        tf: document.getElementById('tf').value
      });

      const res = await fetch(`/api/analysis?${params}`, {
        cache: 'no-store'
      });

      const data = await res.json();

      if (id !== request) return;

      if (res.ok) {
        render(data);
      } else {
        message(data.error || 'Analysis data available nahi hai.');
      }
    } catch (error) {
      if (id === request) {
        message('Analysis server tak connection nahi ho saka. Dobara try karo.');
      }
    } finally {
      if (id === request) {
        button.disabled = false;
        button.textContent = '⚡ ANALYZE CHART';
      }
    }
  }

  button.addEventListener('click', load);

  window.addEventListener('market-changed', () => {
    clearTimeout(timer);
    timer = setTimeout(load, 500);
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) load();
  });

  timer = setTimeout(load, 1000);
  setInterval(() => {
    if (!document.hidden) load();
  }, 60000);
})();

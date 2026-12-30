
(() => {
  const box = document.getElementById('analysis');
  const button = document.getElementById('analyzeBtn');
  let request = 0;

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
    const digits = d.pair.endsWith('JPY') ? 3 : 5;
    const price = v => v == null ? '—' : Number(v).toFixed(digits);

    const grid = el('div', '',
      'display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:10px 0'
    );

    const values = [
      ['Trend', d.trend || '—'],
      ['Support', price(d.support)],
      ['Resistance', price(d.resistance)],
      ['RSI (14)', d.rsi == null ? '—' : Number(d.rsi).toFixed(1)],
      ['EMA 20', price(d.ema20)],
      ['EMA 50', price(d.ema50)],
      ['EMA 200', price(d.ema200)]
    ];

    values.forEach(([name, value]) => {
      const cell = el('div', '',
        'background:#09130d;border:1px solid #1c3827;border-radius:7px;padding:10px'
      );
      cell.append(
        el('div', name, 'font-size:11px;color:#91aa9a'),
        el('b', String(value))
      );
      grid.append(cell);
    });

    box.replaceChildren(
      el('div', 'CHART ANALYSIS COMPLETE',
        'font-size:18px;font-weight:bold;color:#39ff88;margin-bottom:10px'),
      grid,
      el('div',
        'Trend aur indicators pichhli closed candles par mabni hain. Yeh future price ki guarantee nahi.',
        'font-size:12px;color:#ffd477;margin-top:10px'),
      el('div',
        `${d.pair} | Source: ${d.source || 'Unknown'} | Last candle: ${
          d.candleClosed || 'Unavailable'
        }`,
        'font-size:11px;color:#91aa9a;margin-top:10px')
    );
  }

  async function load() {
    const id = ++request;

    button.disabled = true;
    button.textContent = 'ANALYZING...';

    try {
      // Read the actual page variables, not window properties.
      if (mode === 'otc') {
        message('OTC ka verified live data available nahi hai.');
        return;
      }

      message('Live market data load ho raha hai...');

      const params = new URLSearchParams({
        pair: chosen,
        tf: tf.value
      });

      const response = await fetch('/api/analysis?' + params.toString(), {
        cache: 'no-store'
      });

      const data = await response.json();

      if (id !== request) return;

      if (!response.ok) {
        message(data.error || 'Analysis data unavailable.');
        return;
      }

      render(data);

    } catch (error) {
      if (id === request) {
        message('Server connection nahi ho saka. Dobara try karo.');
      }
    } finally {
      if (id === request) {
        button.disabled = false;
        button.textContent = '⚡ ANALYZE CHART';
      }
    }
  }

  button.addEventListener('click', load);

  window.addEventListener('market-changed', load);

  load();
})();

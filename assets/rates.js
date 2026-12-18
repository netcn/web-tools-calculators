/* netcn 汇率表 · 10 个币种对任一基准 */
(function () {
  'use strict';

  if (!window.NT || !window.NTFX) return;

  var FX = window.NTFX;
  var baseSel = document.getElementById('ratesBase');
  var body = document.getElementById('ratesBody');
  if (!baseSel || !body) return;

  var statusPill = document.getElementById('statusPill');
  var statusText = document.getElementById('statusText');
  var sourceName = document.getElementById('sourceName');
  var dataDate = document.getElementById('dataDate');
  var refreshBtn = document.getElementById('ratesRefresh');
  var formula = document.getElementById('ratesFormula');

  var state = { rates: null, date: '', source: '', loading: true, error: false };

  function t(zh, en) { return NT.t(zh, en); }

  function setStatus() {
    if (statusPill) {
      statusPill.setAttribute('data-state', state.loading ? 'loading' : state.error ? 'error' : 'ready');
    }
    if (statusText) {
      statusText.textContent = state.loading
        ? t('正在获取最新汇率…', 'Fetching the latest rates…')
        : state.error
          ? t('数据获取失败', 'Data fetch failed')
          : t('在线参考价', 'Live reference');
    }
    if (sourceName) sourceName.textContent = state.source || '—';
    if (dataDate) dataDate.textContent = state.date || '—';
    if (refreshBtn) {
      refreshBtn.disabled = state.loading;
      refreshBtn.classList.toggle('is-loading', state.loading);
    }
  }

  function render() {
    var base = baseSel.value;
    Array.prototype.forEach.call(body.querySelectorAll('tr[data-code]'), function (row) {
      var code = row.getAttribute('data-code');
      var rate = FX.rateFor(state.rates, base, code);
      var one = row.querySelector('[data-rate]');
      var inverse = row.querySelector('[data-inverse]');
      if (one) one.textContent = rate == null ? '—' : FX.formatRate(rate, NT.locale());
      if (inverse) inverse.textContent = rate == null || rate === 0 ? '—' : FX.formatRate(1 / rate, NT.locale());
    });
    if (formula) {
      formula.textContent = state.error
        ? t('数据获取失败：未显示任何汇率。', 'Data fetch failed: no rates are shown.')
        : t('基准币种：' + base + ' · 参考价，非交易价', 'Base currency: ' + base + ' · reference rates, not transaction rates');
    }
    setStatus();
  }

  async function load() {
    state.loading = true;
    state.error = false;
    setStatus();
    try {
      var next = await FX.loadRates();
      state.rates = next.rates;
      state.date = next.date;
      state.source = next.source;
      state.loading = false;
      state.error = false;
    } catch (e) {
      state.rates = null;
      state.date = '';
      state.source = '';
      state.loading = false;
      state.error = true;
    }
    render();
  }

  baseSel.addEventListener('change', render);
  if (refreshBtn) refreshBtn.addEventListener('click', load);

  if (!baseSel.value) baseSel.value = 'CNY';
  setStatus();
  load();
})();

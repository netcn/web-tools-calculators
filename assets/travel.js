/* netcn 旅行预算 · 在线参考汇率 + 本地预算计算 */
(function () {
  'use strict';

  if (!window.NT || !window.NTFX) return;

  var FX = window.NTFX;
  var home = document.getElementById('homeCurrency');
  var dest = document.getElementById('destCurrency');
  var daily = document.getElementById('dailyBudget');
  var days = document.getElementById('travelDays');
  var fixed = document.getElementById('fixedCosts');
  if (!home || !dest || !daily || !days || !fixed) return;

  var statusPill = document.getElementById('statusPill');
  var statusText = document.getElementById('statusText');
  var sourceName = document.getElementById('sourceName');
  var dataDate = document.getElementById('dataDate');
  var refreshBtn = document.getElementById('travelRefresh');
  var error = document.getElementById('travelError');

  var state = { rates: null, date: '', source: '', loading: true, error: false };

  function t(zh, en) { return NT.t(zh, en); }
  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function setError(message) {
    if (!error) return;
    error.textContent = message || '';
    error.hidden = !message;
  }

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

  function compute() {
    var dailyValue = parseFloat(daily.value);
    var dayValue = parseFloat(days.value);
    var fixedValue = parseFloat(fixed.value) || 0;
    var valid = isFinite(dailyValue) && dailyValue >= 0 && isFinite(dayValue) && dayValue >= 1 && fixedValue >= 0;

    if (!valid) {
      ['totalHome', 'totalDest', 'dailyHome', 'perDayAll', 'travelRate', 'fixedHome'].forEach(function (id) { setText(id, '—'); });
      setError(t('请输入有效的每日预算、天数和固定费用。', 'Enter a valid daily budget, number of days and fixed costs.'));
      return;
    }
    setError('');

    if (state.error || !state.rates) {
      ['totalHome', 'totalDest', 'dailyHome', 'perDayAll', 'travelRate', 'fixedHome'].forEach(function (id) { setText(id, '—'); });
      setError(t('数据获取失败，无法计算预算。请稍后刷新。', 'Data fetch failed; the budget cannot be calculated. Try refreshing later.'));
      return;
    }

    var rate = FX.rateFor(state.rates, dest.value, home.value);
    if (rate == null) {
      ['totalHome', 'totalDest', 'dailyHome', 'perDayAll', 'travelRate', 'fixedHome'].forEach(function (id) { setText(id, '—'); });
      setError(t('缺少该币种的在线汇率，无法计算。', 'The online rate for this currency is missing; cannot calculate.'));
      return;
    }

    var totalDest = dailyValue * dayValue;
    var totalHome = totalDest * rate + fixedValue;
    var perDayAll = totalHome / dayValue;

    setText('totalHome', FX.formatMoney(totalHome, home.value, NT.locale()));
    setText('totalHomeCode', home.value);
    setText('totalDest', FX.formatMoney(totalDest, dest.value, NT.locale()) + ' ' + dest.value);
    setText('dailyHome', FX.formatMoney(dailyValue * rate, home.value, NT.locale()) + ' ' + home.value);
    setText('perDayAll', FX.formatMoney(perDayAll, home.value, NT.locale()) + ' ' + home.value);
    setText('fixedHome', FX.formatMoney(fixedValue, home.value, NT.locale()) + ' ' + home.value);
    setText('travelRate', '1 ' + dest.value + ' = ' + FX.formatRate(rate, NT.locale()) + ' ' + home.value);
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
    compute();
    setStatus();
  }

  [daily, days, fixed].forEach(function (el) { el.addEventListener('input', compute); });
  [home, dest].forEach(function (el) { el.addEventListener('change', compute); });
  if (refreshBtn) refreshBtn.addEventListener('click', load);

  compute();
  load();
})();

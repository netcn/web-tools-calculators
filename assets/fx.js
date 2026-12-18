(function () {
  'use strict';

  if (!window.NT || !window.NTFX) return;

  var FX = window.NTFX;
  var CURRENCIES = FX.CURRENCIES;

  /* 汇率是重要数据：不使用本地快照、离线示例或旧缓存兜底。
     所有在线数据源都失败时，页面必须明确提示“数据获取失败”，不给出换算结果。 */
  var FX_CONFIG = { from: 'USD', to: 'CNY' };
  try {
    var fxConfigEl = document.getElementById('fx-config');
    if (fxConfigEl) {
      var parsed = JSON.parse(fxConfigEl.textContent);
      if (parsed && parsed.from && parsed.to) FX_CONFIG = parsed;
    }
  } catch (e) {}

  var state = {
    rates: null,
    date: '',
    source: '',
    loading: true,
    error: false
  };

  var ids = FX.ids;
  var fromSel = document.getElementById('fromCurrency');
  var toSel = document.getElementById('toCurrency');
  var amount = document.getElementById('amount');
  var resultValue = document.getElementById('resultValue');
  var resultCurrency = document.getElementById('resultCurrency');
  var leadRate = document.getElementById('leadRate');
  var rateNow = document.getElementById('rateNow');
  var inverseRate = document.getElementById('inverseRate');
  var boardRate = document.getElementById('boardRate');
  var boardInverse = document.getElementById('boardInverse');
  var boardBase = document.getElementById('boardBase');
  var board100 = document.getElementById('board100');
  var statusPill = document.getElementById('statusPill');
  var statusText = document.getElementById('statusText');
  var sourceName = document.getElementById('sourceName');
  var dataDate = document.getElementById('dataDate');
  var table = document.getElementById('fxTable');
  var tbody = table ? table.querySelector('tbody') : null;
  var thFrom = document.getElementById('fxThFrom');
  var thTo = document.getElementById('fxThTo');
  var tablePair = document.getElementById('fxTablePair');
  var refreshBtn = document.getElementById('refreshBtn');
  var copyBtn = document.getElementById('copyBtn');
  var chartBody = document.getElementById('chartBody');
  var chartEmpty = document.getElementById('chartEmpty');
  var chartRange = document.getElementById('chartRange');
  var chartLegend = document.getElementById('chartLegend');
  var chartPair = document.getElementById('chartPair');

  var chartEntries = null;
  var chartState = 'loading';
  var chartRequest = 0;

  if (!fromSel || !toSel || !amount || !resultValue) return;

  function t(zh, en) { return NT.t(zh, en); }

  function currencyName(code) {
    var c = CURRENCIES[code];
    return c ? NT.t(c.zh, c.en) : code;
  }

  function currencyLabel(code) {
    return code + ' · ' + currencyName(code);
  }

  function formatRate(value) {
    if (typeof value !== 'number' || !isFinite(value)) return '—';
    return new Intl.NumberFormat(NT.locale(), {
      minimumFractionDigits: 4,
      maximumFractionDigits: 6
    }).format(value);
  }

  function formatMoney(value, code) {
    if (typeof value !== 'number' || !isFinite(value)) return '—';
    var decimals = CURRENCIES[code] ? CURRENCIES[code].decimals : 2;
    return new Intl.NumberFormat(NT.locale(), {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(value);
  }

  function rateFor(from, to) {
    if (from === to) return 1;
    var r = state.rates;
    if (!r || typeof r[from] !== 'number' || typeof r[to] !== 'number') return null;
    return r[to] / r[from];
  }

  function fillSelect(select, selected) {
    select.innerHTML = ids.map(function (code) {
      return '<option value="' + code + '">' + currencyLabel(code) + '</option>';
    }).join('');
    select.value = ids.indexOf(selected) !== -1 ? selected : (select === toSel ? 'CNY' : 'USD');
  }

  function fillSelects() {
    var from = fromSel.value || FX_CONFIG.from || 'USD';
    var to = toSel.value || FX_CONFIG.to || 'CNY';
    fillSelect(fromSel, from);
    fillSelect(toSel, to);
  }

  function updateStatus() {
    if (!statusPill) return;
    if (state.loading) {
      statusPill.setAttribute('data-state', 'loading');
      if (statusText) statusText.textContent = t('正在获取最新汇率…', 'Fetching the latest rate…');
    } else if (state.error) {
      statusPill.setAttribute('data-state', 'error');
      if (statusText) statusText.textContent = t('数据获取失败', 'Data fetch failed');
    } else {
      statusPill.setAttribute('data-state', 'ready');
      if (statusText) statusText.textContent = t('在线参考价', 'Live reference');
    }
    if (sourceName) sourceName.textContent = state.source || '—';
    if (dataDate) dataDate.textContent = state.date || '—';
  }

  function update() {
    var from = fromSel.value;
    var to = toSel.value;
    var rate = rateFor(from, to);
    var value = parseFloat(amount.value);
    var converted = rate != null && isFinite(value) ? value * rate : null;

    if (resultValue) resultValue.textContent = converted == null ? '—' : formatMoney(converted, to);
    if (resultCurrency) resultCurrency.textContent = to;

    var pageRate = rateFor(FX_CONFIG.from, FX_CONFIG.to);
    if (leadRate) leadRate.textContent = pageRate == null ? '—' : formatRate(pageRate);

    if (rateNow) {
      rateNow.textContent = '1 ' + from + ' = ' +
        (rate == null ? '—' : formatRate(rate)) + ' ' + to;
    }
    if (inverseRate) {
      inverseRate.textContent = rate == null
        ? '1 ' + to + ' = — ' + from
        : '1 ' + to + ' = ' + formatRate(1 / rate) + ' ' + from;
    }
    if (boardRate) {
      boardRate.textContent = rate == null
        ? '1 ' + from + ' = — ' + to
        : '1 ' + from + ' = ' + formatRate(rate) + ' ' + to;
    }
    if (boardInverse) {
      boardInverse.textContent = rate == null
        ? '1 ' + to + ' = — ' + from
        : '1 ' + to + ' = ' + formatRate(1 / rate) + ' ' + from;
    }
    if (boardBase) {
      boardBase.textContent = '100 ' + from;
    }
    if (board100) {
      board100.textContent = rate == null ? '—' : formatMoney(100 * rate, to) + ' ' + to;
    }

    if (thFrom) thFrom.textContent = from;
    if (thTo) thTo.textContent = to;
    if (tablePair) tablePair.textContent = from + ' → ' + to;

    if (tbody) {
      var rows = [1, 10, 50, 100, 500, 1000, 5000];
      tbody.innerHTML = rows.map(function (v) {
        return '<tr><td>' + formatMoney(v, from) + '</td><td>' +
          (rate == null ? '—' : formatMoney(v * rate, to)) + '</td></tr>';
      }).join('');
    }

    if (chartPair) {
      chartPair.textContent = from + '/' + to + ' · ' +
        t('1 ' + from + ' 兑 ' + to, '1 ' + from + ' in ' + to);
    }

    updateStatus();
  }

  function setLoading(loading) {
    state.loading = loading;
    if (loading) state.error = false;
    if (refreshBtn) {
      refreshBtn.disabled = loading;
      refreshBtn.classList.toggle('is-loading', loading);
    }
    updateStatus();
  }

  async function load() {
    setLoading(true);
    var next = null;
    try {
      next = await FX.loadRates();
    } catch (e) {
      next = null;
    }

    if (next) {
      state.rates = next.rates;
      state.date = next.date;
      state.source = next.source;
      state.error = false;
      setLoading(false);
      update();
      loadChart();
    } else {
      /* 不在失败时使用任何本地快照或旧汇率；清空数据并明确报错。 */
      state.rates = null;
      state.date = '';
      state.source = '';
      state.error = true;
      setLoading(false);
      update();
      showChartEmpty(t('数据获取失败，无法显示走势', 'Data fetch failed; chart unavailable'), 'no-data');
    }
  }

  function parseDate(value) {
    var d = new Date((value || '') + 'T00:00:00Z');
    return isNaN(d.getTime()) ? new Date() : d;
  }

  function shortDate(value) {
    return value ? value.slice(5) : '';
  }

  function renderChart(entries) {
    if (!chartBody || !entries || entries.length < 2) return;

    var w = 760;
    var h = 220;
    var padL = 48;
    var padR = 16;
    var padT = 18;
    var padB = 28;
    var values = entries.map(function (e) { return e[1]; });
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    var span = max - min;
    if (!span) span = Math.max(Math.abs(max) * 0.01, 0.0001);
    var low = min - span * 0.12;
    var high = max + span * 0.12;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    function x(i) { return padL + (plotW * i) / (entries.length - 1); }
    function y(v) { return padT + ((high - v) / (high - low)) * plotH; }

    var line = entries.map(function (e, i) {
      return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(e[1]).toFixed(1);
    }).join(' ');

    var area = line + ' L' + x(entries.length - 1).toFixed(1) + ' ' + (h - padB) +
      ' L' + x(0).toFixed(1) + ' ' + (h - padB) + ' Z';

    var grid = '';
    for (var g = 1; g <= 3; g++) {
      var value = high - ((high - low) * g) / 4;
      var gy = padT + (plotH * g) / 4;
      grid += '<line class="chart-grid" x1="' + padL + '" y1="' + gy.toFixed(1) +
        '" x2="' + (w - padR) + '" y2="' + gy.toFixed(1) + '"/>' +
        '<text class="chart-axis" x="' + (padL - 8) + '" y="' + (gy + 3.5).toFixed(1) +
        '" text-anchor="end">' + formatRate(value) + '</text>';
    }

    var first = entries[0][0];
    var last = entries[entries.length - 1][0];
    var mid = entries[Math.floor(entries.length / 2)][0];
    var xLabels =
      '<text class="chart-axis" x="' + padL + '" y="' + (h - 8) + '" text-anchor="start">' + shortDate(first) + '</text>' +
      '<text class="chart-axis" x="' + (w / 2) + '" y="' + (h - 8) + '" text-anchor="middle">' + shortDate(mid) + '</text>' +
      '<text class="chart-axis" x="' + (w - padR) + '" y="' + (h - 8) + '" text-anchor="end">' + shortDate(last) + '</text>';

    var svg = '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' +
      (fromSel.value + '/' + toSel.value + ' ' + t('近 30 天走势', 'last 30 days trend')) + '">' +
      '<defs><linearGradient id="fxGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="var(--accent)" stop-opacity=".18"/>' +
      '<stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      grid +
      '<path class="chart-area" d="' + area + '"/>' +
      '<path class="chart-line" d="' + line + '"/>' +
      '<circle class="chart-dot" cx="' + x(entries.length - 1).toFixed(1) +
      '" cy="' + y(values[values.length - 1]).toFixed(1) + '" r="3.5"/>' +
      xLabels +
      '</svg>';

    chartBody.innerHTML = svg;
    chartState = 'ready';
    if (chartEmpty) chartEmpty.style.display = 'none';
    if (chartRange) chartRange.textContent = shortDate(first) + ' → ' + shortDate(last);
    if (chartLegend) {
      chartLegend.innerHTML =
        '<span>' + t('最低', 'Low') + ' <strong>' + formatRate(min) + '</strong></span>' +
        '<span>' + t('最高', 'High') + ' <strong>' + formatRate(max) + '</strong></span>' +
        '<span>' + t('最新', 'Latest') + ' <strong>' + formatRate(values[values.length - 1]) + '</strong></span>';
    }
  }

  function showChartEmpty(message, state) {
    chartEntries = null;
    chartState = state || 'error';
    if (chartBody) {
      var svg = chartBody.querySelector('svg');
      if (svg) svg.remove();
    }
    if (chartEmpty) {
      chartEmpty.style.display = 'grid';
      chartEmpty.textContent = message || t('走势暂不可用', 'Chart unavailable');
    }
    if (chartRange) chartRange.textContent = '—';
    if (chartLegend) chartLegend.textContent = '';
  }

  async function loadChart() {
    if (!chartBody) return;
    var request = ++chartRequest;
    var from = fromSel.value;
    var to = toSel.value;
    if (from === to) {
      showChartEmpty(t('同一币种无需走势', 'Same currency — no trend'), 'same');
      return;
    }
    chartState = 'loading';
    chartEntries = null;
    if (chartEmpty) {
      chartEmpty.style.display = 'grid';
      chartEmpty.textContent = t('正在获取走势…', 'Loading chart…');
    }
    var svg = chartBody.querySelector('svg');
    if (svg) svg.remove();

    var endDate = parseDate(state.date);
    var startDate = new Date(endDate.getTime() - 30 * 86400000);
    var end = endDate.toISOString().slice(0, 10);
    var start = startDate.toISOString().slice(0, 10);

    try {
      var data = await fetchJson(
        'https://api.frankfurter.dev/v1/' + start + '..' + end +
        '?from=' + from + '&to=' + to,
        8000
      );
      if (request !== chartRequest) return;
      var rows = Object.keys(data.rates || {}).map(function (date) {
        var obj = data.rates[date];
        return [date, obj && obj[to]];
      }).filter(function (row) {
        return typeof row[1] === 'number';
      }).sort(function (a, b) {
        return a[0].localeCompare(b[0]);
      });
      if (rows.length < 2) throw new Error('not enough points');
      chartEntries = rows;
      renderChart(rows);
    } catch (e) {
      if (request !== chartRequest) return;
      showChartEmpty(t('走势暂不可用，汇率换算仍可使用', 'Chart unavailable; conversion still works'), 'error');
    }
  }

  fillSelects();
  update();
  load();

  amount.addEventListener('input', update);
  fromSel.addEventListener('change', function () {
    update();
    loadChart();
  });
  toSel.addEventListener('change', function () {
    update();
    loadChart();
  });

  var swapBtn = document.getElementById('swapBtn');
  if (swapBtn) {
    swapBtn.addEventListener('click', function () {
      var from = fromSel.value;
      var to = toSel.value;
      var rate = rateFor(from, to);
      var value = parseFloat(amount.value);
      fromSel.value = to;
      toSel.value = from;
      if (rate != null && isFinite(value)) {
        var decimals = CURRENCIES[from] ? CURRENCIES[from].decimals : 2;
        amount.value = (value * rate).toFixed(decimals);
      }
      swapBtn.classList.toggle('is-spinning');
      update();
      loadChart();
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', load);
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var text = resultValue.textContent + ' ' + (resultCurrency ? resultCurrency.textContent : '');
      var label = copyBtn.querySelector('span');
      function done() {
        if (!label) return;
        label.textContent = t('已复制', 'Copied');
        setTimeout(function () { label.textContent = t('复制结果', 'Copy result'); }, 1400);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {});
      } else {
        var area = document.createElement('textarea');
        area.value = text;
        document.body.appendChild(area);
        area.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
        area.remove();
      }
    });
  }

  document.addEventListener('nt:lang', function () {
    fillSelects();
    update();
    if (chartEntries) renderChart(chartEntries);
    else if (chartEmpty) {
      chartEmpty.textContent = chartState === 'no-data'
        ? t('数据获取失败，无法显示走势', 'Data fetch failed; chart unavailable')
        : chartState === 'error'
          ? t('走势暂不可用，汇率换算仍可使用', 'Chart unavailable; conversion still works')
          : chartState === 'same'
            ? t('同一币种无需走势', 'Same currency — no trend')
            : t('正在获取走势…', 'Loading chart…');
    }
  });
})();

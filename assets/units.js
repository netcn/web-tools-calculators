(function () {
  'use strict';

  if (!window.NT) return;

  var configEl = document.getElementById('unit-config');
  if (!configEl) return;

  var config;
  try { config = JSON.parse(configEl.textContent); } catch (e) { return; }
  if (!config || !config.units || !config.from || !config.to) return;

  var fromSel = document.getElementById('fromUnit');
  var toSel = document.getElementById('toUnit');
  var input = document.getElementById('fromValue');
  var output = document.getElementById('toValue');
  var formula = document.getElementById('formula');
  var formulaBox = document.getElementById('formulaBox');
  var table = document.getElementById('conversionTable');
  var tbody = table ? table.querySelector('tbody') : null;
  var thFrom = document.getElementById('thFrom');
  var thTo = document.getElementById('thTo');
  var tablePair = document.getElementById('tablePair');
  var copyBtn = document.getElementById('copyBtn');
  var swapBtn = document.getElementById('swapBtn');
  var precision = config.precision || 4;

  function lang() { return NT.getLang(); }
  function locale() { return NT.locale(); }

  function unitName(u) {
    return u && u.name ? (lang() === 'zh' ? u.name.zh : u.name.en) : '';
  }

  function unitLabel(u) {
    return unitName(u) + ' (' + u.symbol + ')';
  }

  function format(value, digits) {
    if (typeof value !== 'number' || !isFinite(value)) return '—';
    var abs = Math.abs(value);
    if (abs !== 0 && abs < Math.pow(10, -digits)) {
      return value.toExponential(Math.min(8, Math.max(2, digits)));
    }
    return new Intl.NumberFormat(locale(), {
      maximumFractionDigits: digits,
      minimumFractionDigits: 0
    }).format(value);
  }

  function fillSelect(select, selected) {
    select.innerHTML = config.units.map(function (u) {
      return '<option value="' + u.id + '">' + unitLabel(u) + '</option>';
    }).join('');
    select.value = selected;
  }

  function toCelsius(value, unitId) {
    if (unitId === 'c') return value;
    if (unitId === 'f') return (value - 32) * 5 / 9;
    if (unitId === 'k') return value - 273.15;
    return NaN;
  }

  function fromCelsius(value, unitId) {
    if (unitId === 'c') return value;
    if (unitId === 'f') return value * 9 / 5 + 32;
    if (unitId === 'k') return value + 273.15;
    return NaN;
  }

  function fuelToL100(value, id) {
    if (!(value > 0)) return NaN;
    if (id === 'l100') return value;
    if (id === 'kml') return 100 / value;
    if (id === 'mpg_us') return 235.214583333 / value;
    if (id === 'mpg_uk') return 282.480936 / value;
    return NaN;
  }

  function fuelFromL100(value, id) {
    if (!(value > 0)) return NaN;
    if (id === 'l100') return value;
    if (id === 'kml') return 100 / value;
    if (id === 'mpg_us') return 235.214583333 / value;
    if (id === 'mpg_uk') return 282.480936 / value;
    return NaN;
  }

  function fuelFormula(fromUnit, toUnit) {
    var key = fromUnit.id + '-' + toUnit.id;
    var map = {
      'l100-mpg_us': 'MPG US = 235.214583 ÷ (L/100km)',
      'mpg_us-l100': 'L/100km = 235.214583 ÷ MPG US',
      'l100-mpg_uk': 'MPG UK = 282.480936 ÷ (L/100km)',
      'mpg_uk-l100': 'L/100km = 282.480936 ÷ MPG UK',
      'l100-kml': 'km/L = 100 ÷ (L/100km)',
      'kml-l100': 'L/100km = 100 ÷ (km/L)'
    };
    return map[key] || ('1 ' + fromUnit.symbol + ' = ' + format(convert(1, fromUnit, toUnit), 6) + ' ' + toUnit.symbol + (lang() === 'zh' ? '（非线性）' : ' (non-linear)'));
  }

  function convert(value, fromUnit, toUnit) {
    if (config.type === 'temperature') {
      return fromCelsius(toCelsius(value, fromUnit.id), toUnit.id);
    }
    if (config.type === 'fuel') {
      return fuelFromL100(fuelToL100(value, fromUnit.id), toUnit.id);
    }
    return value * fromUnit.factor / toUnit.factor;
  }

  function unitById(id) {
    return config.units.find(function (u) { return u.id === id; });
  }

  function currentFrom() { return unitById(fromSel.value) || config.from; }
  function currentTo() { return unitById(toSel.value) || config.to; }

  function tempFormula(fromUnit, toUnit) {
    var key = fromUnit.id + toUnit.id;
    var map = {
      cf: '°F = °C × 9/5 + 32',
      fc: '°C = (°F - 32) × 5/9',
      ck: 'K = °C + 273.15',
      kc: '°C = K - 273.15',
      fk: 'K = (°F - 32) × 5/9 + 273.15',
      kf: '°F = (K - 273.15) × 9/5 + 32'
    };
    return map[key] || '';
  }

  function formulaText(fromUnit, toUnit) {
    if (config.type === 'temperature') return tempFormula(fromUnit, toUnit);
    if (config.type === 'fuel') return fuelFormula(fromUnit, toUnit);
    var factor = fromUnit.factor / toUnit.factor;
    return '1 ' + unitName(fromUnit) + ' = ' + format(factor, 6) + ' ' + unitName(toUnit);
  }

  function formulaBoxText(fromUnit, toUnit) {
    if (config.type === 'temperature') return tempFormula(fromUnit, toUnit);
    if (config.type === 'fuel') return fuelFormula(fromUnit, toUnit);
    var factor = fromUnit.factor / toUnit.factor;
    return '1 ' + fromUnit.symbol + ' = ' + format(factor, 8) + ' ' + toUnit.symbol + '\n' +
      '1 ' + toUnit.symbol + ' = ' + format(1 / factor, 8) + ' ' + fromUnit.symbol;
  }

  function rowsFor(fromUnit, toUnit) {
    var values = config.tableValues || [1, 2, 5, 10, 20, 50, 100];
    return values.map(function (v) {
      return [format(v, 4), format(convert(v, fromUnit, toUnit), precision)];
    });
  }

  function update() {
    var fromUnit = currentFrom();
    var toUnit = currentTo();
    var value = parseFloat(input.value);
    var result = isFinite(value) ? convert(value, fromUnit, toUnit) : null;

    output.textContent = result == null ? '—' : format(result, precision);
    if (formula) formula.textContent = formulaText(fromUnit, toUnit);
    if (formulaBox) formulaBox.textContent = formulaBoxText(fromUnit, toUnit);
    if (thFrom) thFrom.textContent = unitName(fromUnit) + ' (' + fromUnit.symbol + ')';
    if (thTo) thTo.textContent = unitName(toUnit) + ' (' + toUnit.symbol + ')';
    if (tablePair) tablePair.textContent = fromUnit.symbol + ' → ' + toUnit.symbol;
    if (tbody) {
      tbody.innerHTML = rowsFor(fromUnit, toUnit).map(function (row) {
        return '<tr><td>' + row[0] + '</td><td>' + row[1] + '</td></tr>';
      }).join('');
    }
  }

  fillSelect(fromSel, config.from.id);
  fillSelect(toSel, config.to.id);
  update();

  input.addEventListener('input', update);
  fromSel.addEventListener('change', update);
  toSel.addEventListener('change', update);

  if (swapBtn) {
    swapBtn.addEventListener('click', function () {
      var fromUnit = currentFrom();
      var toUnit = currentTo();
      var value = parseFloat(input.value);
      var result = isFinite(value) ? convert(value, fromUnit, toUnit) : null;
      var oldFrom = fromSel.value;
      fromSel.value = toSel.value;
      toSel.value = oldFrom;
      if (result != null) input.value = format(result, precision).replace(/,/g, '');
      swapBtn.classList.toggle('is-spinning');
      update();
    });
  }

  document.querySelectorAll('[data-precision]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      precision = parseInt(btn.getAttribute('data-precision'), 10) || 4;
      document.querySelectorAll('[data-precision]').forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      update();
    });
  });

  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var target = currentTo();
      var text = output.textContent + ' ' + target.symbol;
      var label = copyBtn.querySelector('span');
      function done() {
        if (!label) return;
        label.textContent = NT.t('已复制', 'Copied');
        setTimeout(function () { label.textContent = NT.t('复制结果', 'Copy result'); }, 1400);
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
    var a = fromSel.value;
    var b = toSel.value;
    fillSelect(fromSel, a);
    fillSelect(toSel, b);
    update();
  });
})();

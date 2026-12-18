/* netcn 通用计算器 · 贷款/复利/折扣/单价/BMI/BMR/体脂/预产期/百分比/涂料 */
(function () {
  'use strict';

  if (!window.NT) return;

  var CC = window.CalcCore;
  var configEl = document.getElementById('calc-config');
  if (!configEl) return;
  var config;
  try { config = JSON.parse(configEl.textContent); } catch (e) { return; }
  if (!config || !config.tool) return;

  var tool = config.tool;
  var root = document.querySelector('[data-calc-tool="' + tool + '"]');
  if (!root) return;

  function $(id) { return document.getElementById(id); }
  function t(zh, en) { return NT.t(zh, en); }
  function isEn() { return NT.getLang() === 'en'; }
  function setText(id, value) { var el = $(id); if (el) el.textContent = value; }
  function setError(id, message) {
    var el = $(id);
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }
  function num(id) { var el = $(id); return el ? parseFloat(el.value) : NaN; }
  function fmt(value, digits) {
    if (!isFinite(value)) return '—';
    return new Intl.NumberFormat(NT.locale(), { maximumFractionDigits: digits == null ? 2 : digits }).format(value);
  }
  function money(value) { return '¥' + fmt(value, 0); }
  function money2(value) { return '¥' + fmt(value, 2); }
  function pct(value) { return fmt(value, 2) + '%'; }
  function readAll(ids, handler) {
    ids.forEach(function (id) {
      var el = $(id);
      if (el) {
        el.addEventListener('input', handler);
        el.addEventListener('change', handler);
      }
    });
    handler();
  }

  function initLoan() {
    if (!$('loanAmount')) return;
    function update() {
      var P = num('loanAmount');
      var annual = num('loanRate') / 100;
      var years = num('loanYears');
      var method = $('loanMethod') ? $('loanMethod').value : 'equal-payment';
      if (!(P > 0) || !(annual >= 0) || !(years > 0)) {
        setError('loanError', t('请输入有效的贷款金额、利率和期限。', 'Enter a valid loan amount, rate and term.'));
        return;
      }
      setError('loanError', '');
      var L = CC.loan(P, annual, years, method);
      var n = L.n;
      var r = L.r;
      var monthly = L.monthly, totalInterest = L.totalInterest, total = L.total;
      setText('loanMonthly', money(monthly));
      setText('loanTotalInterest', money(totalInterest));
      setText('loanTotal', money(total));
      setText('loanFirstLast', method === 'equal-payment' ? money(monthly) : money(monthly) + ' / ' + money(P / n + P / n * r));

      var rows = [];
      var balance = P;
      var yearPaid = 0, yearPrincipal = 0, yearInterest = 0;
      for (var m = 1; m <= n; m++) {
        var interest = balance * r;
        var pay, principal;
        if (method === 'equal-payment') { pay = monthly; principal = pay - interest; }
        else { principal = P / n; pay = principal + interest; }
        balance -= principal;
        if (balance < 0) balance = 0;
        yearPaid += pay;
        yearPrincipal += principal;
        yearInterest += interest;
        if (m % 12 === 0 || m === n) {
          rows.push('<tr><td>' + (Math.ceil(m / 12)) + '</td><td>' + money(yearPaid) + '</td><td>' + money(yearPrincipal) + '</td><td>' + money(yearInterest) + '</td><td>' + money(balance) + '</td></tr>');
          yearPaid = yearPrincipal = yearInterest = 0;
        }
      }
      var tbody = $('loanTable');
      if (tbody) tbody.innerHTML = rows.join('');
    }
    readAll(['loanAmount', 'loanRate', 'loanYears', 'loanMethod'], update);
  }

  function initCompound() {
    if (!$('compInitial')) return;
    function update() {
      var initial = num('compInitial');
      var pmt = num('compMonthly');
      var annual = num('compRate') / 100;
      var years = num('compYears');
      var freq = parseInt($('compFreq') ? $('compFreq').value : '12', 10) || 12;
      if (!(initial >= 0) || !(pmt >= 0) || !(annual >= 0) || !(years > 0)) {
        setError('compError', t('请输入有效的本金、利率和年限。', 'Enter valid principal, rate and years.'));
        return;
      }
      setError('compError', '');
      var C = CC.compound(initial, pmt, annual, years, freq);
      var monthlyRate = C.monthlyRate;
      var n = C.n;
      var balance = initial;
      var contributed = initial;
      var rows = [];
      for (var m = 1; m <= n; m++) {
        balance = balance * (1 + monthlyRate) + pmt;
        contributed += pmt;
        if (m % 12 === 0) {
          rows.push('<tr><td>' + (m / 12) + '</td><td>' + money(contributed) + '</td><td>' + money(balance) + '</td><td>' + money(balance - contributed) + '</td></tr>');
        }
      }
      setText('compFinal', money(C.balance));
      setText('compContrib', money(C.contributed));
      setText('compInterest', money(C.interest));
      setText('compMultiple', C.multiple != null ? C.multiple.toFixed(2) + '×' : '—');
      var tbody = $('compTable');
      if (tbody) tbody.innerHTML = rows.join('');
    }
    readAll(['compInitial', 'compMonthly', 'compRate', 'compYears', 'compFreq'], update);
  }

  function initDiscount() {
    if (!$('discPrice')) return;
    function update() {
      var price = num('discPrice');
      var off = num('discPercent');
      var coupon = num('discCoupon') || 0;
      var people = num('discPeople');
      if (!(price >= 0) || !(off >= 0 && off <= 100) || !(coupon >= 0) || !(people >= 1)) {
        setError('discError', t('请输入有效的原价、折扣、优惠券和人数。', 'Enter a valid price, discount, coupon and number of people.'));
        return;
      }
      setError('discError', '');
      var D = CC.discount(price, off, coupon, people);
      setText('discFinal', money2(D.finalPrice));
      setText('discSaved', money2(D.saved));
      setText('discPaidRatio', D.paidRatio != null ? pct(D.paidRatio) : '—');
      setText('discPerPerson', money2(D.perPerson));
    }
    readAll(['discPrice', 'discPercent', 'discCoupon', 'discPeople'], update);
  }

  function initUnitPrice() {
    if (!$('upPriceA')) return;
    function update() {
      var pa = num('upPriceA'), qa = num('upQtyA'), pb = num('upPriceB'), qb = num('upQtyB');
      if (!(pa >= 0) || !(pb >= 0) || !(qa > 0) || !(qb > 0)) {
        setError('upError', t('请输入有效的价格和数量。', 'Enter valid prices and quantities.'));
        return;
      }
      setError('upError', '');
      var U = CC.unitPrice(pa, qa, pb, qb);
      setText('upUnitA', '¥' + fmt(U.ua, 4));
      setText('upUnitB', '¥' + fmt(U.ub, 4));
      var cheaper = U.cheaper === 'same' ? t('两者单价相同', 'Same unit price') : U.cheaper === 'a' ? t('A 更便宜', 'A is cheaper') : t('B 更便宜', 'B is cheaper');
      setText('upCheaper', cheaper);
      setText('upDiff', U.cheaper === 'same' ? '0%' : pct(U.diffPct));
    }
    readAll(['upPriceA', 'upQtyA', 'upPriceB', 'upQtyB'], update);
  }

  function initBmi() {
    if (!$('bmiHeight')) return;
    function update() {
      var h = num('bmiHeight') / 100;
      var w = num('bmiWeight');
      if (!(h > 0) || !(w > 0)) {
        setError('bmiError', t('请输入有效的身高和体重。', 'Enter a valid height and weight.'));
        return;
      }
      setError('bmiError', '');
      var B = CC.bmi(num('bmiHeight'), w);
      var bmi = B.bmi;
      var category;
      if (B.band === 'under') category = t('偏瘦', 'Underweight');
      else if (B.band === 'normal') category = t('正常', 'Normal');
      else if (B.band === 'over') category = t('超重', 'Overweight');
      else category = t('肥胖', 'Obese');
      setText('bmiValue', bmi.toFixed(1));
      setText('bmiCategory', category);
      setText('bmiRange', B.rangeMin.toFixed(1) + ' – ' + B.rangeMax.toFixed(1) + ' kg');
    }
    readAll(['bmiHeight', 'bmiWeight'], update);
  }

  function initBmr() {
    if (!$('bmrBmr')) return;
    function update() {
      var gender = $('bmrGender') ? $('bmrGender').value : 'male';
      var age = num('bmrAge'), h = num('bmrHeight'), w = num('bmrWeight');
      var factor = parseFloat($('bmrActivity') ? $('bmrActivity').value : '1.55') || 1.2;
      if (!(age > 0) || !(h > 0) || !(w > 0)) {
        setError('bmrError', t('请输入有效的年龄、身高和体重。', 'Enter valid age, height and weight.'));
        return;
      }
      setError('bmrError', '');
      var M = CC.bmr(gender, age, h, w, factor);
      setText('bmrBmr', Math.round(M.bmr) + ' kcal');
      setText('bmrTdee', Math.round(M.tdee) + ' kcal');
      setText('bmrCut', Math.round(M.cut) + ' kcal');
      setText('bmrMaintain', Math.round(M.tdee) + ' kcal');
      setText('bmrBulk', Math.round(M.bulk) + ' kcal');
    }
    readAll(['bmrGender', 'bmrAge', 'bmrHeight', 'bmrWeight', 'bmrActivity'], update);
  }

  function initBodyFat() {
    if (!$('bfPercent')) return;
    var genderSel = $('bfGender');
    var hipField = $('bfHipField');
    function toggleHip() {
      if (hipField) hipField.hidden = !(genderSel && genderSel.value === 'female');
    }
    if (genderSel) genderSel.addEventListener('change', toggleHip);
    toggleHip();

    function update() {
      var gender = genderSel ? genderSel.value : 'male';
      var h = num('bfHeight'), neck = num('bfNeck'), waist = num('bfWaist'), hip = num('bfHip');
      if (!(h > 0) || !(neck > 0) || !(waist > neck) || (gender === 'female' && !(hip > 0))) {
        setError('bfError', t('请输入有效围度：腰围需大于颈围，女性需填臀围。', 'Enter valid measurements: waist must exceed neck, and women need a hip measurement.'));
        return;
      }
      setError('bfError', '');
      var inches = function (cm) { return cm / 2.54; };
      var bf;
      if (gender === 'male') {
        bf = 86.010 * Math.log10(inches(waist) - inches(neck)) - 70.041 * Math.log10(inches(h)) + 36.76;
      } else {
        bf = 163.205 * Math.log10(inches(waist) + inches(hip) - inches(neck)) - 97.684 * Math.log10(inches(h)) - 78.387;
      }
      bf = Math.max(0, Math.min(70, bf));
      var weight = num('bfWeight');
      setText('bfPercent', bf.toFixed(1));
      setText('bfFatMass', weight > 0 ? (weight * bf / 100).toFixed(1) + ' kg' : '—');
      setText('bfLeanMass', weight > 0 ? (weight * (1 - bf / 100)).toFixed(1) + ' kg' : '—');
      var category;
      if (gender === 'male') {
        category = bf < 6 ? t('偏低', 'Low') : bf < 14 ? t('运动员', 'Athletic') : bf < 18 ? t('健身', 'Fitness') : bf < 25 ? t('平均', 'Average') : t('偏高', 'High');
      } else {
        category = bf < 14 ? t('偏低', 'Low') : bf < 21 ? t('运动员', 'Athletic') : bf < 25 ? t('健身', 'Fitness') : bf < 32 ? t('平均', 'Average') : t('偏高', 'High');
      }
      setText('bfCategory', category);
    }
    readAll(['bfGender', 'bfHeight', 'bfNeck', 'bfWaist', 'bfHip', 'bfWeight'], update);
  }

  function initPregnancy() {
    var lmpInput = $('pregLmp');
    if (!lmpInput) return;
    if (!lmpInput.value) {
      var d = new Date();
      d.setDate(d.getDate() - 56);
      lmpInput.value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function parse(value) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
      if (!m) return null;
      var d = new Date(+m[1], +m[2] - 1, +m[3]);
      return isNaN(d.getTime()) ? null : d;
    }
    function addDays(date, n) {
      var d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
      return d;
    }
    function dayDiff(a, b) {
      return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
    }
    function formatDate(d) {
      return new Intl.DateTimeFormat(isEn() ? 'en-US' : 'zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
    }
    function update() {
      var lmp = parse(lmpInput.value);
      var cycle = num('pregCycle');
      if (!lmp || !(cycle >= 20 && cycle <= 45)) {
        setError('pregError', t('请输入有效的末次月经日期和周期长度。', 'Enter a valid last-period date and cycle length.'));
        return;
      }
      var today = new Date();
      var ageDays = dayDiff(lmp, today);
      if (ageDays < 0) {
        setError('pregError', t('末次月经不能晚于今天。', 'The last period cannot be after today.'));
        return;
      }
      setError('pregError', '');
      var due = addDays(lmp, 280 + (Math.round(cycle) - 28));
      var week = Math.floor(ageDays / 7);
      var day = ageDays % 7;
      var trimester = week < 14 ? t('第一孕期', 'First trimester') : week < 28 ? t('第二孕期', 'Second trimester') : t('第三孕期', 'Third trimester');
      setText('pregDue', formatDate(due));
      setText('pregWeek', week + ' ' + t('周', 'weeks') + ' ' + day + ' ' + t('天', 'days'));
      setText('pregTrimester', trimester);
      setText('pregDaysLeft', dayDiff(today, due) + ' ' + t('天', 'days'));
    }
    readAll(['pregLmp', 'pregCycle'], update);
  }

  function initPercentage() {
    if (!$('pctResultA')) return;
    function update() {
      var a = num('pctA'), b = num('pctB');
      setText('pctResultA', isFinite(a) && isFinite(b) ? fmt(CC.percentOf(a, b), 4) : '—');
      var x = num('pctX'), y = num('pctY');
      var rB = isFinite(x) && isFinite(y) ? CC.whatPercent(x, y) : null;
      setText('pctResultB', rB != null ? pct(rB) : '—');
      var from = num('pctFrom'), to = num('pctTo');
      var rC = isFinite(from) && isFinite(to) ? CC.percentChange(from, to) : null;
      if (rC != null) {
        setText('pctResultC', (rC > 0 ? '+' : '') + pct(rC));
      } else {
        setText('pctResultC', '—');
      }
    }
    readAll(['pctA', 'pctB', 'pctX', 'pctY', 'pctFrom', 'pctTo'], update);
  }

  function initPaint() {
    if (!$('paintLiters')) return;
    function update() {
      var l = num('paintLength'), w = num('paintWidth'), h = num('paintHeight');
      var coats = num('paintCoats'), coverage = num('paintCoverage'), openings = num('paintOpenings') || 0;
      if (!(l > 0) || !(w > 0) || !(h > 0) || !(coats > 0) || !(coverage > 0)) {
        setError('paintError', t('请输入有效的房间尺寸、遍数和涂布率。', 'Enter valid room dimensions, coats and coverage.'));
        return;
      }
      setError('paintError', '');
      var withCeiling = !!($('paintCeiling') && $('paintCeiling').checked);
      var P = CC.paint(l, w, h, coats, coverage, openings, withCeiling);
      setText('paintLiters', P.liters.toFixed(1));
      setText('paintArea', P.area.toFixed(1) + ' m²');
      setText('paintCans', P.cans5l + ' × 5L');
      setText('paintExtra', P.extra.toFixed(1) + ' L');
    }
    readAll(['paintLength', 'paintWidth', 'paintHeight', 'paintCoats', 'paintCoverage', 'paintOpenings', 'paintCeiling'], update);
  }

  function initTip() {
    if (!$('tipAmount')) return;
    function update() {
      var bill = num('tipBill'), rate = num('tipRate'), people = num('tipPeople');
      if (!(bill >= 0) || !(rate >= 0) || !(people >= 1)) {
        setError('tipError', t('请输入有效的账单金额、小费比例和人数。', 'Enter a valid bill, tip rate and number of people.'));
        return;
      }
      setError('tipError', '');
      var T = CC.tip(bill, rate, people);
      setText('tipAmount', money2(T.tip));
      setText('tipTotal', money2(T.total));
      setText('tipPerPerson', money2(T.perPerson));
      setText('tipPercent', pct(rate));
    }
    readAll(['tipBill', 'tipRate', 'tipPeople'], update);
  }

  function initTax() {
    if (!$('taxValue')) return;
    function update() {
      var amount = num('taxAmount'), rate = num('taxRate') / 100;
      var mode = $('taxMode') ? $('taxMode').value : 'add';
      if (!(amount >= 0) || !(rate >= 0)) {
        setError('taxError', t('请输入有效的金额和税率。', 'Enter a valid amount and tax rate.'));
        return;
      }
      setError('taxError', '');
      var X = CC.tax(amount, rate, mode);
      setText('taxValue', money2(X.tax));
      setText('taxNet', money2(X.net));
      setText('taxGross', money2(X.gross));
      setText('taxRateOut', pct(rate * 100));
    }
    readAll(['taxAmount', 'taxRate', 'taxMode'], update);
  }

  function initElectricity() {
    if (!$('elecKwh')) return;
    function update() {
      var watts = num('elecWatts'), hours = num('elecHours'), days = num('elecDays'), price = num('elecPrice');
      if (!(watts > 0) || !(hours >= 0) || !(days > 0) || !(price >= 0)) {
        setError('elecError', t('请输入有效的功率、时长、天数和电价。', 'Enter valid power, hours, days and price.'));
        return;
      }
      setError('elecError', '');
      var E = CC.electricity(watts, hours, days, price);
      setText('elecKwh', fmt(E.kwh, 2));
      setText('elecCost', money2(E.cost));
      setText('elecKwhDay', fmt(E.kwhDay, 2) + ' kWh');
      setText('elecCostDay', money2(E.costDay));
    }
    readAll(['elecWatts', 'elecHours', 'elecDays', 'elecPrice'], update);
  }

  function initFuelCost() {
    if (!$('fuelCost')) return;
    function update() {
      var dist = num('fuelDist'), cons = num('fuelCons'), price = num('fuelPrice');
      if (!(dist > 0) || !(cons >= 0) || !(price >= 0)) {
        setError('fuelError', t('请输入有效的里程、油耗和油价。', 'Enter valid distance, consumption and fuel price.'));
        return;
      }
      setError('fuelError', '');
      var liters = dist * cons / 100;
      var cost = liters * price;
      setText('fuelCost', money2(cost));
      setText('fuelLiters', fmt(liters, 2) + ' L');
      setText('fuelPerKm', '¥' + fmt(cost / dist, 3));
      setText('fuelPer100', money2(cons * price));
    }
    readAll(['fuelDist', 'fuelCons', 'fuelPrice'], update);
  }

  function initPace() {
    if (!$('pacePace')) return;
    function duration(seconds) {
      seconds = Math.round(seconds);
      var h = Math.floor(seconds / 3600);
      var m = Math.floor(seconds % 3600 / 60);
      var s = seconds % 60;
      if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      return m + ':' + String(s).padStart(2, '0');
    }
    function update() {
      var dist = num('paceDist');
      var h = num('paceH') || 0, m = num('paceM') || 0, s = num('paceS') || 0;
      var total = h * 3600 + m * 60 + s;
      if (!(dist > 0) || !(total > 0)) {
        setError('paceError', t('请输入有效的距离和时间。', 'Enter a valid distance and time.'));
        return;
      }
      setError('paceError', '');
      var pace = total / dist;
      var speed = dist / (total / 3600);
      setText('pacePace', duration(pace));
      setText('paceSpeed', fmt(speed, 2) + ' km/h');
      setText('pace5k', duration(pace * 5));
      setText('pace10k', duration(pace * 10));
      setText('paceHalf', duration(pace * 21.0975));
      setText('paceFull', duration(pace * 42.195));
    }
    readAll(['paceDist', 'paceH', 'paceM', 'paceS'], update);
  }

  function initWater() {
    if (!$('waterRange')) return;
    function update() {
      var weight = num('waterWeight');
      var exercise = num('waterExercise') || 0;
      var hot = $('waterClimate') && $('waterClimate').value === 'hot';
      if (!(weight > 0) || !(exercise >= 0)) {
        setError('waterError', t('请输入有效的体重和运动时间。', 'Enter a valid weight and exercise duration.'));
        return;
      }
      setError('waterError', '');
      var low = weight * 0.030 + exercise / 30 * 0.35 + (hot ? 0.5 : 0);
      var high = weight * 0.035 + exercise / 30 * 0.5 + (hot ? 0.7 : 0);
      setText('waterRange', low.toFixed(1) + ' – ' + high.toFixed(1) + ' L');
      setText('waterCups', Math.round(low / 0.25) + ' – ' + Math.round(high / 0.25));
      setText('waterPerKg', '30 – 35 ml/kg');
      setText('waterExerciseExtra', fmt(exercise / 30 * 0.35, 2) + ' – ' + fmt(exercise / 30 * 0.5, 2) + ' L');
    }
    readAll(['waterWeight', 'waterExercise', 'waterClimate'], update);
  }

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var tmp = b; b = a % b; a = tmp; }
    return a;
  }

  function initFraction() {
    if (!$('fracSimplified')) return;
    function update() {
      var n = parseInt($('fracNum') ? $('fracNum').value : '', 10);
      var d = parseInt($('fracDen') ? $('fracDen').value : '', 10);
      if (!isFinite(n) || !isFinite(d) || d === 0) {
        setError('fracError', t('分母不能为 0，且分子分母必须是整数。', 'The denominator cannot be zero, and both values must be integers.'));
        return;
      }
      setError('fracError', '');
      var g = gcd(n, d) || 1;
      var sn = n / g, sd = d / g;
      if (sd < 0) { sn = -sn; sd = -sd; }
      setText('fracSimplified', sn + '/' + sd);
      setText('fracDecimal', fmt(n / d, 8));
      setText('fracPercent', fmt(n / d * 100, 4) + '%');
      setText('fracGcd', String(g));
    }
    readAll(['fracNum', 'fracDen'], update);
  }

  function initStatistics() {
    var input = $('statInput');
    if (!input || !$('statMean')) return;
    function update() {
      var values = input.value.split(/[\s,;]+/).map(function (s) { return parseFloat(s); }).filter(function (v) { return isFinite(v); });
      if (!values.length) {
        setError('statError', t('请输入至少一个数字。', 'Enter at least one number.'));
        ['statMean', 'statCount', 'statSum', 'statMedian', 'statMinMax', 'statSd'].forEach(function (id) { setText(id, '—'); });
        return;
      }
      setError('statError', '');
      var n = values.length;
      var sum = values.reduce(function (a, b) { return a + b; }, 0);
      var mean = sum / n;
      var sorted = values.slice().sort(function (a, b) { return a - b; });
      var median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
      var sd = 0;
      if (n > 1) {
        var variance = values.reduce(function (a, v) { return a + Math.pow(v - mean, 2); }, 0) / (n - 1);
        sd = Math.sqrt(variance);
      }
      setText('statMean', fmt(mean, 4));
      setText('statCount', String(n));
      setText('statSum', fmt(sum, 4));
      setText('statMedian', fmt(median, 4));
      setText('statMinMax', fmt(sorted[0], 4) + ' / ' + fmt(sorted[n - 1], 4));
      setText('statSd', n > 1 ? fmt(sd, 4) : '—');
    }
    input.addEventListener('input', update);
    update();
  }

  function initBase() {
    if (!$('baseBin')) return;
    function update() {
      var raw = ($('baseValue') ? $('baseValue').value : '').trim().toLowerCase();
      var base = parseInt($('baseFrom') ? $('baseFrom').value : '10', 10);
      var negative = raw.charAt(0) === '-';
      var digits = negative ? raw.slice(1) : raw;
      var patterns = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^[0-9]+$/, 16: /^[0-9a-f]+$/ };
      if (!digits || !patterns[base] || !patterns[base].test(digits)) {
        setError('baseError', t('输入包含该进制不允许的字符。', 'The input contains digits not allowed in that base.'));
        ['baseBin', 'baseOct', 'baseDec', 'baseHex'].forEach(function (id) { setText(id, '—'); });
        return;
      }
      setError('baseError', '');
      var n;
      try {
        var prefix = base === 16 ? '0x' : base === 8 ? '0o' : base === 2 ? '0b' : '';
        n = BigInt(prefix + digits);
        if (negative) n = -n;
      } catch (e) {
        setError('baseError', t('数值过大或格式无效。', 'The value is too large or invalid.'));
        return;
      }
      setText('baseBin', n.toString(2));
      setText('baseOct', n.toString(8));
      setText('baseDec', n.toString(10));
      setText('baseHex', n.toString(16));
    }
    readAll(['baseValue', 'baseFrom'], update);
  }

  function initDownloadTime() {
    if (!$('dlTime')) return;
    function duration(seconds) {
      if (!isFinite(seconds)) return '—';
      if (seconds < 1) return '<1 s';
      var h = Math.floor(seconds / 3600);
      var m = Math.floor(seconds % 3600 / 60);
      var s = Math.round(seconds % 60);
      if (h > 0) return h + ' h ' + m + ' min';
      if (m > 0) return m + ' min ' + s + ' s';
      return s + ' s';
    }
    function update() {
      var size = num('dlSize'), sizeUnit = $('dlSizeUnit') ? $('dlSizeUnit').value : 'mb';
      var speed = num('dlSpeed'), speedUnit = $('dlSpeedUnit') ? $('dlSpeedUnit').value : 'mbps';
      if (!(size > 0) || !(speed > 0)) {
        setError('dlError', t('请输入有效的文件大小和网络速度。', 'Enter a valid file size and network speed.'));
        return;
      }
      setError('dlError', '');
      var sizeMb = size * (sizeUnit === 'gb' ? 1000 : 1);
      var speedMb = speedUnit === 'mbps' ? speed / 8 : speed;
      var seconds = sizeMb / speedMb;
      setText('dlTime', duration(seconds));
      setText('dlSpeedMb', fmt(speedMb, 2) + ' MB/s');
      setText('dlTotalMb', fmt(sizeMb, 2) + ' MB');
      setText('dlBits', fmt(sizeMb * 8, 1) + ' Mb');
    }
    readAll(['dlSize', 'dlSizeUnit', 'dlSpeed', 'dlSpeedUnit'], update);
  }

  function initSavingsGoal() {
    if (!$('goalMonths')) return;
    function update() {
      var target = num('goalTarget'), current = num('goalCurrent'), monthly = num('goalMonthly'), rate = num('goalRate') / 100 / 12;
      if (!(target > 0) || !(current >= 0) || !(monthly >= 0) || !(rate >= 0)) {
        setError('goalError', t('请输入有效的目标、当前存款、每月存入和利率。', 'Enter a valid target, current savings, monthly deposit and rate.'));
        return;
      }
      if (target <= current) {
        setError('goalError', '');
        setText('goalMonths', '0');
        setText('goalYears', '0');
        setText('goalContrib', money2(current));
        setText('goalInterest', money2(0));
        return;
      }
      var months;
      if (rate === 0) {
        if (monthly <= 0) {
          setError('goalError', t('没有每月存入且利率为 0，无法达到目标。', 'With no monthly deposit and a 0% rate, the target cannot be reached.'));
          return;
        }
        months = Math.ceil((target - current) / monthly);
      } else {
        months = Math.ceil(Math.log((target + monthly / rate) / (current + monthly / rate)) / Math.log(1 + rate));
      }
      setError('goalError', '');
      var balance = current * Math.pow(1 + rate, months) + (rate === 0 ? monthly * months : monthly * (Math.pow(1 + rate, months) - 1) / rate);
      var contributed = current + monthly * months;
      setText('goalMonths', String(months));
      setText('goalYears', (months / 12).toFixed(1) + ' ' + t('年', 'yr'));
      setText('goalContrib', money2(contributed));
      setText('goalInterest', money2(balance - contributed));
    }
    readAll(['goalTarget', 'goalCurrent', 'goalMonthly', 'goalRate'], update);
  }

  function initInstallment() {
    if (!$('instMonthly')) return;
    function update() {
      var amount = num('instAmount'), down = num('instDown') || 0, months = num('instMonths'), feeRate = num('instFee') / 100;
      if (!(amount > 0) || !(down >= 0) || down >= amount || !(months >= 1) || !(feeRate >= 0)) {
        setError('instError', t('请输入有效的商品金额、首付、期数和月费率。', 'Enter a valid amount, down payment, months and monthly fee.'));
        return;
      }
      setError('instError', '');
      var principal = amount - down;
      var monthlyFee = principal * feeRate;
      var monthly = principal / months + monthlyFee;
      var totalFee = monthlyFee * months;
      setText('instMonthly', money2(monthly));
      setText('instPrincipal', money2(principal));
      setText('instTotalFee', money2(totalFee));
      setText('instTotal', money2(principal + totalFee));
    }
    readAll(['instAmount', 'instDown', 'instMonths', 'instFee'], update);
  }

  function initTile() {
    if (!$('tileCount')) return;
    function update() {
      var area = num('tileArea'), l = num('tileL'), w = num('tileW'), waste = num('tileWaste'), perBox = num('tilePerBox');
      if (!(area > 0) || !(l > 0) || !(w > 0) || !(waste >= 0) || !(perBox >= 1)) {
        setError('tileError', t('请输入有效的面积、瓷砖尺寸、损耗率和每箱片数。', 'Enter a valid area, tile size, waste and tiles per box.'));
        return;
      }
      setError('tileError', '');
      var one = l * w / 10000;
      var count = Math.ceil(area * (1 + waste / 100) / one);
      setText('tileCount', String(count));
      setText('tileBoxes', String(Math.ceil(count / perBox)));
      setText('tileCoverage', (count * one).toFixed(1) + ' m²');
      setText('tileOneArea', one.toFixed(3) + ' m²');
    }
    readAll(['tileArea', 'tileL', 'tileW', 'tileWaste', 'tilePerBox'], update);
  }

  function initWallpaper() {
    if (!$('wpRolls')) return;
    function update() {
      var area = num('wpArea'), width = num('wpWidth'), length = num('wpLength'), waste = num('wpWaste');
      if (!(area > 0) || !(width > 0) || !(length > 0) || !(waste >= 0)) {
        setError('wpError', t('请输入有效的墙面面积、卷规格和损耗率。', 'Enter a valid wall area, roll size and waste.'));
        return;
      }
      setError('wpError', '');
      var perRoll = width * length;
      var rolls = Math.ceil(area * (1 + waste / 100) / perRoll);
      setText('wpRolls', String(rolls));
      setText('wpPerRoll', perRoll.toFixed(2) + ' m²');
      setText('wpTotalArea', (area * (1 + waste / 100)).toFixed(1) + ' m²');
      setText('wpCoverage', (rolls * perRoll).toFixed(1) + ' m²');
    }
    readAll(['wpArea', 'wpWidth', 'wpLength', 'wpWaste'], update);
  }

  function initFloor() {
    if (!$('floorPlanks')) return;
    function update() {
      var area = num('floorArea'), l = num('floorL'), w = num('floorW'), waste = num('floorWaste'), perBox = num('floorPerBox');
      if (!(area > 0) || !(l > 0) || !(w > 0) || !(waste >= 0) || !(perBox >= 1)) {
        setError('floorError', t('请输入有效的面积、地板规格、损耗率和每箱片数。', 'Enter a valid area, plank size, waste and planks per box.'));
        return;
      }
      setError('floorError', '');
      var one = l * w / 10000;
      var planks = Math.ceil(area * (1 + waste / 100) / one);
      setText('floorPlanks', String(planks));
      setText('floorBoxes', String(Math.ceil(planks / perBox)));
      setText('floorCoverage', (planks * one).toFixed(1) + ' m²');
      setText('floorOneArea', one.toFixed(3) + ' m²');
    }
    readAll(['floorArea', 'floorL', 'floorW', 'floorWaste', 'floorPerBox'], update);
  }

  function initCoffee() {
    if (!$('coffeeWater')) return;
    function update() {
      var dose = num('coffeeDose'), ratio = num('coffeeRatio'), cup = num('coffeeCup');
      if (!(dose > 0) || !(ratio > 0) || !(cup > 0)) {
        setError('coffeeError', t('请输入有效的粉量、比例和杯量。', 'Enter a valid dose, ratio and cup size.'));
        return;
      }
      setError('coffeeError', '');
      var water = dose * ratio;
      var cups = water / cup;
      var strength = ratio < 15 ? t('偏浓', 'Strong') : ratio <= 17 ? t('均衡', 'Balanced') : t('偏淡', 'Light');
      setText('coffeeWater', fmt(water, 0));
      setText('coffeeCups', cups.toFixed(1));
      setText('coffeeStrength', strength);
      setText('coffeePerCup', (cup / ratio).toFixed(1) + ' g');
    }
    readAll(['coffeeDose', 'coffeeRatio', 'coffeeCup'], update);
  }

  function initPpi() {
    if (!$('ppiValue')) return;
    function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t2 = b; b = a % b; a = t2; } return a; }
    function update() {
      var diag = num('ppiDiagonal'), w = num('ppiW'), h = num('ppiH');
      if (!(diag > 0) || !(w > 0) || !(h > 0)) {
        setError('ppiError', t('请输入有效的对角线尺寸和分辨率。', 'Enter a valid diagonal and resolution.'));
        return;
      }
      setError('ppiError', '');
      var ppi = Math.sqrt(w * w + h * h) / diag;
      var g = gcd(Math.round(w), Math.round(h)) || 1;
      setText('ppiValue', ppi.toFixed(1));
      setText('ppiPixels', (w * h / 1000000).toFixed(1) + ' MP');
      setText('ppiRatio', (w / g) + ':' + (h / g));
      setText('ppiNote', Math.round(w) + ' × ' + Math.round(h));
    }
    readAll(['ppiDiagonal', 'ppiW', 'ppiH'], update);
  }

  function initColor() {
    var input = $('colorHex');
    if (!input || !$('colorRgb')) return;
    function update() {
      var raw = input.value.trim();
      var hex = raw.replace(/^#/, '');
      if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split('').map(function (c) { return c + c; }).join('');
      if (!/^[0-9a-f]{6}$/i.test(hex)) {
        setError('colorError', t('请输入 3 位或 6 位十六进制颜色，例如 #0e7490。', 'Enter a 3- or 6-digit hex color, such as #0e7490.'));
        return;
      }
      setError('colorError', '');
      var r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
      var rn = r / 255, gn = g / 255, bn = b / 255;
      var max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
      var l = (max + min) / 2;
      var h = 0, s = 0;
      if (max !== min) {
        var d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
        else if (max === gn) h = ((bn - rn) / d + 2) / 6;
        else h = ((rn - gn) / d + 4) / 6;
      }
      var lum = 0.2126 * rn + 0.7152 * gn + 0.0722 * bn;
      var swatch = $('colorSwatch');
      if (swatch) swatch.style.background = '#' + hex;
      setText('colorRgb', 'rgb(' + r + ', ' + g + ', ' + b + ')');
      setText('colorRgbText', '#' + hex.toLowerCase());
      setText('colorHsl', 'hsl(' + Math.round(h * 360) + ', ' + Math.round(s * 100) + '%, ' + Math.round(l * 100) + '%)');
      setText('colorLum', lum.toFixed(3));
    }
    input.addEventListener('input', update);
    update();
  }

  function secureRandom(max) {
    if (!window.crypto || !crypto.getRandomValues) return Math.floor(Math.random() * max);
    var arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % max;
  }

  function initDice() {
    if (!$('diceTotal')) return;
    function roll() {
      var count = Math.max(1, Math.min(10, parseInt($('diceCount').value, 10) || 1));
      var sides = parseInt($('diceSides').value, 10) || 6;
      var mod = parseInt($('diceMod').value, 10) || 0;
      var results = [];
      var total = 0;
      for (var i = 0; i < count; i++) {
        var value = secureRandom(sides) + 1;
        results.push(value);
        total += value;
      }
      setError('diceError', '');
      setText('diceTotal', String(total + mod));
      var box = $('diceResults');
      if (box) box.innerHTML = results.map(function (v) { return '<span class="die">' + v + '</span>'; }).join('') + (mod ? '<span class="die mod">' + (mod > 0 ? '+' : '') + mod + '</span>' : '');
    }
    var button = $('diceRoll');
    if (button) button.addEventListener('click', roll);
    roll();
  }

  function initCoin() {
    if (!$('coinHeads')) return;
    function flip() {
      var count = Math.max(1, Math.min(100, parseInt($('coinCount').value, 10) || 1));
      var heads = 0;
      var list = [];
      for (var i = 0; i < count; i++) {
        var head = secureRandom(2) === 0;
        if (head) heads++;
        if (i < 60) list.push(head ? '正' : '反');
      }
      setError('coinError', '');
      setText('coinHeads', String(heads));
      setText('coinTails', String(count - heads));
      setText('coinRatio', (heads / count * 100).toFixed(1) + '%');
      setText('coinTotal', String(count));
      var box = $('coinResults');
      if (box) box.textContent = list.join(' ') + (count > 60 ? ' …' : '');
    }
    var button = $('coinFlip');
    if (button) button.addEventListener('click', flip);
    flip();
  }

  function initRecipe() {
    var input = $('recipeInput');
    var output = $('recipeOutput');
    if (!input || !output) return;
    function update() {
      var original = num('recipeOriginal'), desired = num('recipeDesired');
      if (!(original > 0) || !(desired > 0)) {
        setError('recipeError', t('请输入有效的原份数和目标份数。', 'Enter valid original and desired servings.'));
        return;
      }
      setError('recipeError', '');
      var factor = desired / original;
      setText('recipeFactor', '×' + fmt(factor, 2));
      output.value = input.value.split(/\n/).map(function (line) {
        return line.replace(/(-?\d+(?:\.\d+)?)/, function (match) {
          var scaled = parseFloat(match) * factor;
          var text = scaled.toFixed(2).replace(/\.?0+$/, '');
          return text;
        });
      }).join('\n');
    }
    readAll(['recipeOriginal', 'recipeDesired', 'recipeInput'], update);
  }

  function initOven() {
    if (!$('ovenC')) return;
    var gasC = [140, 150, 160, 180, 190, 200, 220, 230, 240];
    function update() {
      var value = num('ovenValue');
      var unit = $('ovenUnit') ? $('ovenUnit').value : 'c';
      if (!isFinite(value)) {
        setError('ovenError', t('请输入有效的温度。', 'Enter a valid temperature.'));
        return;
      }
      var c;
      if (unit === 'f') c = (value - 32) * 5 / 9;
      else if (unit === 'gas') {
        var index = Math.max(1, Math.min(9, Math.round(value))) - 1;
        c = gasC[index];
      } else c = value;
      setError('ovenError', '');
      var f = c * 9 / 5 + 32;
      var nearest = 1;
      var best = Infinity;
      gasC.forEach(function (temp, index) {
        var diff = Math.abs(temp - c);
        if (diff < best) { best = diff; nearest = index + 1; }
      });
      setText('ovenC', Math.round(c));
      setText('ovenF', Math.round(f));
      setText('ovenGas', String(nearest));
      setText('ovenFanC', $('ovenFan') && $('ovenFan').checked ? Math.round(c - 20) + ' °C' : '—');
    }
    readAll(['ovenValue', 'ovenUnit', 'ovenFan'], update);
  }

  function initHeartRate() {
    if (!$('hrMax')) return;
    function update() {
      var age = num('hrAge'), rest = num('hrRest');
      if (!(age > 0) || !(rest > 0)) {
        setError('hrError', t('请输入有效的年龄和静息心率。', 'Enter a valid age and resting heart rate.'));
        return;
      }
      setError('hrError', '');
      var max = 220 - age;
      var reserve = max - rest;
      setText('hrMax', String(max));
      var zones = [0.5, 0.6, 0.7, 0.8, 0.9];
      zones.forEach(function (low, index) {
        var high = zones[index + 1] || 1;
        var lo = Math.round(rest + reserve * low);
        var hi = Math.round(rest + reserve * high);
        setText('hrZ' + (index + 1), lo + ' – ' + hi + ' bpm');
      });
    }
    readAll(['hrAge', 'hrRest'], update);
  }

  function initSteps() {
    if (!$('stepsDistance')) return;
    function update() {
      var steps = num('stepsCount'), height = num('stepsHeight'), weight = num('stepsWeight');
      if (!(steps >= 0) || !(height > 0) || !(weight > 0)) {
        setError('stepsError', t('请输入有效的步数、身高和体重。', 'Enter valid steps, height and weight.'));
        return;
      }
      setError('stepsError', '');
      var stride = height * 0.413;
      var km = steps * stride / 100000;
      var calories = steps * weight * 0.0005;
      var minutes = steps / 100;
      var h = Math.floor(minutes / 60);
      var m = Math.round(minutes % 60);
      setText('stepsDistance', km.toFixed(2));
      setText('stepsCalories', Math.round(calories) + ' kcal');
      setText('stepsTime', (h ? h + ' h ' : '') + m + ' min');
      setText('stepsStride', stride.toFixed(1) + ' cm');
    }
    readAll(['stepsCount', 'stepsHeight', 'stepsWeight'], update);
  }

  function initFinalGrade() {
    if (!$('fgNeeded')) return;
    function update() {
      var current = num('fgCurrent'), target = num('fgTarget'), weight = num('fgWeight');
      if (!(current >= 0) || !(target >= 0) || !(weight > 0 && weight <= 100)) {
        setError('fgError', t('请输入有效的当前成绩、目标成绩和期末占比。', 'Enter a valid current grade, target and final weight.'));
        return;
      }
      setError('fgError', '');
      var w = weight / 100;
      var needed = (target - current * (1 - w)) / w;
      setText('fgNeeded', needed.toFixed(1));
      setText('fgCurrentWeight', (100 - weight).toFixed(0) + '%');
      setText('fgGap', (target - current).toFixed(1) + '%');
      setText('fgStatus', needed > 100 ? t('按当前成绩无法达标', 'Not reachable with current grade') : needed <= 0 ? t('已经达标', 'Already reached') : t('可以达标', 'Reachable'));
    }
    readAll(['fgCurrent', 'fgTarget', 'fgWeight'], update);
  }

  function initAspectRatio() {
    if (!$('arRatio')) return;
    function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var temp = b; b = a % b; a = temp; } return a; }
    function update() {
      var w = num('arW'), h = num('arH'), tw = num('arTW');
      if (!(w > 0) || !(h > 0) || !(tw >= 0)) {
        setError('arError', t('请输入有效的原始宽高和目标宽度。', 'Enter valid original dimensions and target width.'));
        return;
      }
      setError('arError', '');
      var g = gcd(Math.round(w), Math.round(h)) || 1;
      setText('arRatio', (w / g) + ' : ' + (h / g));
      setText('arDecimal', (w / h).toFixed(3));
      setText('arTargetH', tw > 0 ? (tw * h / w).toFixed(0) + ' px' : '—');
      setText('arScale', tw > 0 ? (tw / w).toFixed(2) + '×' : '—');
    }
    readAll(['arW', 'arH', 'arTW'], update);
  }

  function initCagr() {
    if (!$('cagrValue')) return;
    function update() {
      var start = num('cagrStart'), end = num('cagrEnd'), years = num('cagrYears');
      if (!(start > 0) || !(end >= 0) || !(years > 0)) {
        setError('cagrError', t('期初值、期末值和年数必须有效，期初和年数需大于 0。', 'Start, end and years must be valid, with start and years greater than zero.'));
        return;
      }
      setError('cagrError', '');
      var multiple = end / start;
      var cagr = Math.pow(multiple, 1 / years) - 1;
      setText('cagrValue', (cagr * 100).toFixed(2));
      setText('cagrTotal', ((multiple - 1) * 100).toFixed(2) + '%');
      setText('cagrMultiple', multiple.toFixed(3) + '×');
      setText('cagrYearsOut', years + ' ' + t('年', 'yr'));
    }
    readAll(['cagrStart', 'cagrEnd', 'cagrYears'], update);
  }

  function initRandomNumber() {
    var output = $('rnOutput');
    var button = $('rnRun');
    if (!output || !button) return;
    button.addEventListener('click', function () {
      var min = parseInt($('rnMin').value, 10);
      var max = parseInt($('rnMax').value, 10);
      var count = parseInt($('rnCount').value, 10);
      var unique = $('rnUnique') && $('rnUnique').checked;
      if (!isFinite(min) || !isFinite(max) || !isFinite(count) || min > max || count < 1) {
        setError('rnError', t('请输入有效范围，最小值不能大于最大值。', 'Enter a valid range; the minimum cannot exceed the maximum.'));
        output.textContent = '';
        return;
      }
      var range = max - min + 1;
      if (unique && count > range) {
        setError('rnError', t('不重复抽取的数量不能超过范围内整数个数。', 'Unique picks cannot exceed the number of integers in the range.'));
        output.textContent = '';
        return;
      }
      setError('rnError', '');
      var values = [];
      if (unique && range <= 100000) {
        var pool = [];
        for (var i = 0; i < range; i++) pool.push(min + i);
        for (var j = 0; j < count; j++) {
          var index = secureRandom(pool.length);
          values.push(pool[index]);
          pool.splice(index, 1);
        }
      } else {
        for (var k = 0; k < count; k++) values.push(min + secureRandom(range));
      }
      output.textContent = values.join('\n');
    });
  }

  function initPicker() {
    var list = $('pickList');
    var output = $('pickResult');
    var button = $('pickRun');
    if (!list || !output || !button) return;
    button.addEventListener('click', function () {
      var options = list.value.split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      var count = parseInt($('pickCount').value, 10) || 1;
      if (!options.length || count < 1 || count > options.length) {
        setError('pickError', t('候选项不足，或抽取数量超过候选数量。', 'Not enough options, or the pick count exceeds the list.'));
        output.textContent = '—';
        return;
      }
      setError('pickError', '');
      for (var i = options.length - 1; i > 0; i--) {
        var j = secureRandom(i + 1);
        var temp = options[i];
        options[i] = options[j];
        options[j] = temp;
      }
      output.textContent = options.slice(0, count).join('\n');
    });
  }

  function initZodiac() {
    var input = $('zodiacDate');
    if (!input || !$('zodiacWestern')) return;
    if (!input.value) {
      var now = new Date();
      input.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }
    function update() {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.value || '');
      if (!m) {
        setError('zodiacError', t('请输入有效的出生日期。', 'Enter a valid birth date.'));
        return;
      }
      setError('zodiacError', '');
      var year = +m[1], month = +m[2], day = +m[3];
      var md = month * 100 + day;
      var signs = [
        { from: 120, zh: '水瓶座', en: 'Aquarius' },
        { from: 219, zh: '双鱼座', en: 'Pisces' },
        { from: 321, zh: '白羊座', en: 'Aries' },
        { from: 420, zh: '金牛座', en: 'Taurus' },
        { from: 521, zh: '双子座', en: 'Gemini' },
        { from: 621, zh: '巨蟹座', en: 'Cancer' },
        { from: 723, zh: '狮子座', en: 'Leo' },
        { from: 823, zh: '处女座', en: 'Virgo' },
        { from: 923, zh: '天秤座', en: 'Libra' },
        { from: 1023, zh: '天蝎座', en: 'Scorpio' },
        { from: 1122, zh: '射手座', en: 'Sagittarius' },
        { from: 1222, zh: '摩羯座', en: 'Capricorn' }
      ];
      var sign = md >= 1222 || md < 120 ? { zh: '摩羯座', en: 'Capricorn' } : null;
      for (var i = signs.length - 1; i >= 0; i--) {
        if (md >= signs[i].from) { sign = signs[i]; break; }
      }
      var animals = [
        { zh: '鼠', en: 'Rat' }, { zh: '牛', en: 'Ox' }, { zh: '虎', en: 'Tiger' }, { zh: '兔', en: 'Rabbit' },
        { zh: '龙', en: 'Dragon' }, { zh: '蛇', en: 'Snake' }, { zh: '马', en: 'Horse' }, { zh: '羊', en: 'Goat' },
        { zh: '猴', en: 'Monkey' }, { zh: '鸡', en: 'Rooster' }, { zh: '狗', en: 'Dog' }, { zh: '猪', en: 'Pig' }
      ];
      var animal = animals[((year - 4) % 12 + 12) % 12];
      setText('zodiacWestern', isEn() ? sign.en : sign.zh);
      setText('zodiacWesternText', isEn() ? sign.en : sign.zh);
      setText('zodiacChinese', isEn() ? animal.en : '属' + animal.zh);
      setText('zodiacYear', String(year));
    }
    input.addEventListener('input', update);
    update();
  }

  function initMacro() {
    if (!$('macroCalories')) return;
    function update() {
      var cal = num('macroCalories'), p = num('macroProteinPct'), c = num('macroCarbsPct'), f = num('macroFatPct'), meals = num('macroMeals');
      var sum = p + c + f;
      if (!(cal > 0) || !(p >= 0) || !(c >= 0) || !(f >= 0) || !(meals >= 1) || Math.abs(sum - 100) > 0.5) {
        setError('macroError', t('请输入有效热量和比例，且蛋白质、碳水、脂肪合计需为 100%。', 'Enter valid calories and percentages that add up to 100%.'));
        return;
      }
      setError('macroError', '');
      var protein = cal * p / 100 / 4;
      var carbs = cal * c / 100 / 4;
      var fat = cal * f / 100 / 9;
      setText('macroProtein', fmt(protein, 0));
      setText('macroCarbs', fmt(carbs, 0) + ' g');
      setText('macroFat', fmt(fat, 0) + ' g');
      setText('macroPerMeal', fmt(protein / meals, 0) + ' g');
      setText('macroCheck', fmt(sum, 0) + '%');
    }
    readAll(['macroCalories', 'macroProteinPct', 'macroCarbsPct', 'macroFatPct', 'macroMeals'], update);
  }

  function initOneRepMax() {
    if (!$('ormWeight')) return;
    function update() {
      var w = num('ormWeight'), reps = Math.round(num('ormReps'));
      var formula = $('ormFormula') ? $('ormFormula').value : 'epley';
      if (!(w > 0) || !(reps >= 1 && reps <= 30)) {
        setError('one-rep-maxError', t('请输入有效重量和 1–30 次的完成次数。', 'Enter a valid weight and 1–30 reps.'));
        return;
      }
      setError('one-rep-maxError', '');
      var epley = reps === 1 ? w : w * (1 + reps / 30);
      var brzycki = reps === 1 ? w : w * 36 / (37 - reps);
      var lombardi = reps === 1 ? w : w * Math.pow(reps, 0.1);
      var selected = formula === 'brzycki' ? brzycki : formula === 'lombardi' ? lombardi : epley;
      setText('ormMax', fmt(selected, 1));
      setText('ormEpley', fmt(epley, 1) + ' kg');
      setText('ormBrzycki', fmt(brzycki, 1) + ' kg');
      setText('ormLombardi', fmt(lombardi, 1) + ' kg');
      setText('ormRatio', fmt(selected / w, 2) + '×');
      var rows = [95, 90, 85, 80, 75, 70, 65, 60].map(function (p) {
        return '<tr><td>' + p + '%</td><td>' + fmt(selected * p / 100, 1) + ' kg</td></tr>';
      });
      var tbody = $('ormTable');
      if (tbody) tbody.innerHTML = rows.join('');
    }
    readAll(['ormWeight', 'ormReps', 'ormFormula'], update);
  }

  function initIdealWeight() {
    if (!$('iwHeight')) return;
    function update() {
      var h = num('iwHeight'), sex = $('iwSex').value;
      if (!(h >= 120 && h <= 250)) {
        setError('ideal-weightError', t('请输入 120–250 cm 之间的身高。', 'Enter a height between 120 and 250 cm.'));
        return;
      }
      setError('ideal-weightError', '');
      var inches = h / 2.54;
      var over = Math.max(0, inches - 60);
      var devine = (sex === 'male' ? 50 : 45.5) + 2.3 * over;
      var robinson = (sex === 'male' ? 52 : 49) + (sex === 'male' ? 1.9 : 1.7) * over;
      var miller = (sex === 'male' ? 56.2 : 53.1) + (sex === 'male' ? 1.41 : 1.36) * over;
      var hamwi = (sex === 'male' ? 48 : 45.5) + (sex === 'male' ? 2.7 : 2.2) * over;
      var m = h / 100;
      setText('iwDevine', fmt(devine, 1));
      setText('iwRobinson', fmt(robinson, 1) + ' kg');
      setText('iwMiller', fmt(miller, 1) + ' kg');
      setText('iwHamwi', fmt(hamwi, 1) + ' kg');
      setText('iwBmiRange', fmt(18.5 * m * m, 1) + '–' + fmt(24 * m * m, 1) + ' kg');
    }
    readAll(['iwHeight', 'iwSex'], update);
  }

  function initWaistHip() {
    if (!$('whWaist')) return;
    function update() {
      var waist = num('whWaist'), hip = num('whHip'), sex = $('whSex').value;
      if (!(waist > 0) || !(hip > 0)) {
        setError('waist-hipError', t('请输入有效的腰围和臀围。', 'Enter a valid waist and hip measurement.'));
        return;
      }
      setError('waist-hipError', '');
      var ratio = waist / hip;
      var threshold = sex === 'male' ? 0.90 : 0.85;
      var risk;
      if (sex === 'male') {
        risk = ratio < 0.90 ? t('低风险', 'Lower risk') : ratio < 1.0 ? t('风险增加', 'Increased risk') : t('高风险', 'High risk');
      } else {
        risk = ratio < 0.85 ? t('低风险', 'Lower risk') : ratio < 0.90 ? t('风险增加', 'Increased risk') : t('高风险', 'High risk');
      }
      var limit = threshold * hip;
      var gap = waist - limit;
      setText('whRatio', ratio.toFixed(2));
      setText('whRisk', risk);
      setText('whThreshold', fmt(limit, 1) + ' cm');
      setText('whGap', (gap > 0 ? '+' : '') + fmt(gap, 1) + ' cm');
    }
    readAll(['whWaist', 'whHip', 'whSex'], update);
  }

  function initSleep() {
    if (!$('sleepTime')) return;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function hhmm(total) {
      var m = ((Math.round(total) % 1440) + 1440) % 1440;
      return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
    }
    function update() {
      var mode = $('sleepMode').value;
      var raw = $('sleepTime').value;
      var fall = num('sleepFall');
      if (!raw || !(fall >= 0)) {
        setError('sleepError', t('请选择时间并填写有效的入睡预留。', 'Choose a time and enter a valid fall-asleep buffer.'));
        return;
      }
      setError('sleepError', '');
      var parts = raw.split(':');
      var base = (+parts[0]) * 60 + (+parts[1]);
      var t6 = mode === 'wake' ? hhmm(base - 6 * 90 - fall) : hhmm(base + 6 * 90 + fall);
      var t5 = mode === 'wake' ? hhmm(base - 5 * 90 - fall) : hhmm(base + 5 * 90 + fall);
      var t4 = mode === 'wake' ? hhmm(base - 4 * 90 - fall) : hhmm(base + 4 * 90 + fall);
      setText('sleepPrimary', t5);
      setText('sleep6', t6);
      setText('sleep4', t4);
      setText('sleepDuration', '7.5 h');
      setText('sleepFallOut', fmt(fall, 0) + ' min');
    }
    readAll(['sleepMode', 'sleepTime', 'sleepFall'], update);
  }

  function initInflation() {
    if (!$('infAmount')) return;
    function update() {
      var amount = num('infAmount'), rate = num('infRate'), years = num('infYears');
      var mode = $('infMode').value;
      if (!(amount >= 0) || !(rate >= 0) || !(years > 0)) {
        setError('inflationError', t('请输入有效金额、通胀率和年数。', 'Enter a valid amount, inflation rate and years.'));
        return;
      }
      setError('inflationError', '');
      var factor = Math.pow(1 + rate / 100, years);
      var value = mode === 'power' ? amount / factor : amount * factor;
      setText('infValue', fmt(value, 0));
      setText('infCumulative', fmt((factor - 1) * 100, 2) + '%');
      setText('infFactor', fmt(factor, 2) + '×');
      setText('infDiff', money(Math.abs(value - amount)));
      setText('infRateOut', fmt(rate, 2) + '%');
    }
    readAll(['infAmount', 'infRate', 'infYears', 'infMode'], update);
  }

  function initRoi() {
    if (!$('roiInitial')) return;
    function update() {
      var initial = num('roiInitial'), finalValue = num('roiFinal'), years = num('roiYears');
      if (!(initial > 0) || !(finalValue >= 0) || !(years > 0)) {
        setError('roiError', t('初始投入和年数需大于 0，最终价值不能为负。', 'Initial investment and years must be positive; final value cannot be negative.'));
        return;
      }
      setError('roiError', '');
      var profit = finalValue - initial;
      var roi = profit / initial * 100;
      var multiple = finalValue / initial;
      var annual = multiple > 0 ? (Math.pow(multiple, 1 / years) - 1) * 100 : -100;
      setText('roiPercent', fmt(roi, 2));
      setText('roiProfit', money(profit));
      setText('roiAnnual', fmt(annual, 2) + '%');
      setText('roiMultiple', fmt(multiple, 3) + '×');
      setText('roiYearsOut', fmt(years, 1) + ' ' + t('年', 'yr'));
    }
    readAll(['roiInitial', 'roiFinal', 'roiYears'], update);
  }

  function initApr() {
    if (!$('aprRate')) return;
    function update() {
      var rate = num('aprRate'), amount = num('aprAmount'), years = num('aprYears');
      var freq = parseInt($('aprFreq').value, 10) || 12;
      if (!(rate >= 0) || !(amount >= 0) || !(years > 0)) {
        setError('aprError', t('请输入有效利率、本金和年数。', 'Enter a valid rate, principal and years.'));
        return;
      }
      setError('aprError', '');
      var periodic = rate / 100 / freq;
      var apy = Math.pow(1 + periodic, freq) - 1;
      var monthly = Math.pow(1 + apy, 1 / 12) - 1;
      var finalValue = amount * Math.pow(1 + periodic, freq * years);
      setText('aprApy', fmt(apy * 100, 2));
      setText('aprPeriodic', fmt(periodic * 100, 4) + '%');
      setText('aprMonthly', fmt(monthly * 100, 4) + '%');
      setText('aprInterest', money(finalValue - amount));
      setText('aprTotal', money(finalValue));
    }
    readAll(['aprRate', 'aprFreq', 'aprAmount', 'aprYears'], update);
  }

  function initDownPayment() {
    if (!$('dpPrice')) return;
    function update() {
      var price = num('dpPrice'), percent = num('dpPercent'), rate = num('dpRate'), years = num('dpYears');
      if (!(price > 0) || !(percent >= 0 && percent < 100) || !(rate >= 0) || !(years > 0)) {
        setError('down-paymentError', t('请输入有效房价、首付比例、利率和年限。', 'Enter a valid price, down-payment percentage, rate and term.'));
        return;
      }
      setError('down-paymentError', '');
      var down = price * percent / 100;
      var loan = price - down;
      var n = Math.round(years * 12);
      var r = rate / 100 / 12;
      var monthly = loan === 0 ? 0 : r === 0 ? loan / n : loan * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
      var totalInterest = monthly * n - loan;
      setText('dpDown', fmt(down, 0));
      setText('dpLoan', money(loan));
      setText('dpMonthly', money(monthly));
      setText('dpInterest', money(totalInterest));
      setText('dpTotal', money(down + monthly * n));
    }
    readAll(['dpPrice', 'dpPercent', 'dpRate', 'dpYears'], update);
  }

  function initDebtPayoff() {
    if (!$('debtBalance')) return;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function update() {
      var balance = num('debtBalance'), apr = num('debtApr'), payment = num('debtPayment');
      if (!(balance > 0) || !(apr >= 0) || !(payment > 0)) {
        setError('debt-payoffError', t('请输入有效欠款、利率和每月还款额。', 'Enter a valid balance, rate and monthly payment.'));
        return;
      }
      var r = apr / 100 / 12;
      if (payment <= balance * r) {
        setError('debt-payoffError', t('每月还款不足以覆盖当期利息，欠款不会减少。', 'The payment does not cover monthly interest, so the balance never falls.'));
        return;
      }
      setError('debt-payoffError', '');
      var b = balance, months = 0, interestTotal = 0;
      while (b > 0.005 && months < 1200) {
        var interest = b * r;
        var principal = payment - interest;
        if (principal <= 0) break;
        b -= principal;
        if (b < 0) b = 0;
        interestTotal += interest;
        months += 1;
      }
      if (b > 0.005) {
        setError('debt-payoffError', t('按此还款额需要超过 100 年，请提高还款额。', 'At this payment the payoff exceeds 100 years; increase the payment.'));
        return;
      }
      var d = new Date();
      d.setMonth(d.getMonth() + months);
      setText('debtMonths', months + ' ' + t('个月', 'months'));
      setText('debtInterest', money(interestTotal));
      setText('debtTotal', money(balance + interestTotal));
      setText('debtPayoffDate', d.getFullYear() + '-' + pad(d.getMonth() + 1));
      setText('debtMonthly', money(payment));
    }
    readAll(['debtBalance', 'debtApr', 'debtPayment'], update);
  }

  function initAcBtu() {
    if (!$('acArea')) return;
    function update() {
      var area = num('acArea'), height = num('acHeight'), people = num('acPeople');
      var floor = $('acFloor').value, sun = $('acSun').value;
      if (!(area > 0) || !(height > 0) || !(people >= 1)) {
        setError('ac-btuError', t('请输入有效面积、层高和人数。', 'Enter a valid area, ceiling height and occupant count.'));
        return;
      }
      setError('ac-btuError', '');
      var heightFactor = Math.max(0.8, height / 2.8);
      var floorFactor = floor === 'top' ? 1.1 : floor === 'ground' ? 0.95 : 1;
      var sunFactor = sun === 'strong' ? 1.15 : sun === 'shaded' ? 0.9 : 1;
      var btu = area * 600 * heightFactor * floorFactor * sunFactor + Math.max(0, people - 2) * 600;
      var kw = btu * 0.293 / 1000;
      var hp = kw / 2.5;
      var tons = btu / 12000;
      setText('acBtu', fmt(Math.round(btu / 100) * 100, 0));
      setText('acHp', fmt(hp, 1) + t(' 匹', ' HP'));
      setText('acKw', fmt(kw, 2) + ' kW');
      setText('acTons', fmt(tons, 2) + t(' 冷吨', ' tons'));
      setText('acRange', fmt(Math.round(btu * 0.9 / 100) * 100, 0) + '–' + fmt(Math.round(btu * 1.1 / 100) * 100, 0) + ' BTU/h');
    }
    readAll(['acArea', 'acHeight', 'acFloor', 'acSun', 'acPeople'], update);
  }

  function initCurtain() {
    if (!$('curWidth')) return;
    function update() {
      var width = num('curWidth'), height = num('curHeight'), fabric = num('curFabric'), repeat = num('curRepeat');
      var fullness = parseFloat($('curFullness').value);
      if (!(width > 0) || !(height > 0) || !(fabric > 0) || !(fullness > 0) || !(repeat >= 0)) {
        setError('curtainError', t('请输入有效窗宽、窗高、布幅和褶皱倍数。', 'Enter a valid window width, height, fabric width and fullness.'));
        return;
      }
      setError('curtainError', '');
      var panelHeight = height + 0.3;
      if (repeat > 0) panelHeight = Math.ceil(panelHeight / repeat) * repeat;
      var panels = Math.ceil(width * fullness * 100 / fabric);
      var total = panels * panelHeight;
      setText('curLength', fmt(total, 2));
      setText('curPanels', panels + t(' 幅', ' panels'));
      setText('curPanelHeight', fmt(panelHeight, 2) + ' m');
      setText('curCoverage', fmt(width * fullness, 2) + ' m');
      setText('curArea', fmt(total * fabric / 100, 1) + ' m²');
    }
    readAll(['curWidth', 'curHeight', 'curFullness', 'curFabric', 'curRepeat'], update);
  }

  function initRug() {
    if (!$('rugLength')) return;
    var standards = [[120, 180], [160, 230], [200, 290], [240, 330], [300, 400]];
    function update() {
      var L = num('rugLength'), W = num('rugWidth'), coverage = num('rugCoverage');
      if (!(L > 0) || !(W > 0) || !(coverage >= 5 && coverage <= 100)) {
        setError('rugError', t('请输入有效房间长宽和 5–100% 的覆盖率。', 'Enter a valid room length, width and 5–100% coverage.'));
        return;
      }
      setError('rugError', '');
      var area = L * W;
      var target = area * coverage / 100;
      var ratio = L / W;
      var rugL = Math.sqrt(target * ratio);
      var rugW = Math.sqrt(target / ratio);
      var near = standards[0];
      var best = Infinity;
      for (var i = 0; i < standards.length; i++) {
        var diff = Math.abs(standards[i][0] * standards[i][1] / 10000 - target);
        if (diff < best) { best = diff; near = standards[i]; }
      }
      setText('rugSize', Math.round(rugW * 100) + ' × ' + Math.round(rugL * 100) + ' cm');
      setText('rugArea', fmt(rugL * rugW, 2) + ' m²');
      setText('rugActual', fmt(rugL * rugW / area * 100, 0) + '%');
      setText('rugClearance', fmt(Math.max(0, (Math.min(L, W) - rugW) / 2 * 100), 0) + ' cm');
      setText('rugNear', near[0] + ' × ' + near[1] + ' cm');
    }
    readAll(['rugLength', 'rugWidth', 'rugCoverage'], update);
  }

  function initPool() {
    if (!$('poolShape')) return;
    function update() {
      var shape = $('poolShape').value;
      var L = num('poolLength'), W = num('poolWidth'), D = num('poolDiameter');
      var shallow = num('poolShallow'), deep = num('poolDeep');
      if (!(shallow > 0) || !(deep > 0) || (shape === 'rect' ? !(L > 0 && W > 0) : !(D > 0))) {
        setError('poolError', t('请输入有效尺寸和水深。', 'Enter valid dimensions and depths.'));
        return;
      }
      setError('poolError', '');
      var area = shape === 'round' ? Math.PI * D * D / 4 : L * W;
      var avg = (shallow + deep) / 2;
      var volume = area * avg;
      setText('poolVolume', fmt(volume, 2));
      setText('poolLiters', fmt(volume * 1000, 0) + ' L');
      setText('poolSalt', fmt(volume * 3, 1) + ' kg');
      setText('poolTons', fmt(volume, 2) + t(' 吨', ' t'));
      setText('poolAvgDepth', fmt(avg, 2) + ' m');
    }
    readAll(['poolShape', 'poolLength', 'poolWidth', 'poolDiameter', 'poolShallow', 'poolDeep'], update);
  }

  function initGpa() {
    if (!$('gpaRows')) return;
    var points = { 'A+': 4.0, 'A': 4.0, 'A-': 3.7, 'B+': 3.3, 'B': 3.0, 'B-': 2.7, 'C+': 2.3, 'C': 2.0, 'C-': 1.7, 'D+': 1.3, 'D': 1.0, 'D-': 0.7, 'F': 0 };
    function update() {
      var lines = $('gpaRows').value.split(/\n/);
      var credits = 0, totalPoints = 0, courses = 0;
      for (var i = 0; i < lines.length; i++) {
        var parts = lines[i].trim().split(/[\s,，\t]+/);
        if (parts.length < 2) continue;
        var credit = parseFloat(parts[0]);
        var grade = parts[1].toUpperCase();
        var gp = Object.prototype.hasOwnProperty.call(points, grade) ? points[grade] : parseFloat(grade);
        if (!(credit > 0) || !isFinite(gp) || gp < 0 || gp > 4.3) continue;
        credits += credit;
        totalPoints += credit * gp;
        courses += 1;
      }
      if (!courses || !(credits > 0)) {
        setError('gpaError', t('没有有效课程。请按“学分 成绩”每行输入，如 3 A。', 'No valid courses. Enter one per line as "credits grade", e.g. 3 A.'));
        return;
      }
      setError('gpaError', '');
      setText('gpaValue', (totalPoints / credits).toFixed(2));
      setText('gpaCredits', fmt(credits, 1));
      setText('gpaCourses', String(courses));
      setText('gpaPoints', fmt(totalPoints, 2));
      setText('gpaScale', '4.0');
    }
    readAll(['gpaRows'], update);
  }

  function initScientific() {
    if (!$('sciValue')) return;
    function update() {
      var value = num('sciValue'), sig = Math.round(num('sciSig'));
      if (!isFinite(value) || !(sig >= 1 && sig <= 10)) {
        setError('scientificError', t('请输入有效数值和 1–10 位有效数字。', 'Enter a valid value and 1–10 significant digits.'));
        return;
      }
      setError('scientificError', '');
      if (value === 0) {
        setText('sciNotation', '0');
        setText('sciE', '0E+0');
        setText('sciEngineering', '0');
        setText('sciRounded', '0');
        setText('sciExponent', '0');
        return;
      }
      var rounded = Number(value.toPrecision(sig));
      var exp = Math.floor(Math.log10(Math.abs(rounded)));
      var mantissa = rounded / Math.pow(10, exp);
      var mantStr = mantissa.toFixed(sig - 1);
      var engExp = exp - (((exp % 3) + 3) % 3);
      var engMant = rounded / Math.pow(10, engExp);
      var engDigits = Math.floor(Math.log10(Math.abs(engMant))) + 1;
      setText('sciNotation', mantStr + ' × 10^' + exp);
      setText('sciE', mantStr + 'E' + (exp >= 0 ? '+' : '') + exp);
      setText('sciEngineering', engMant.toFixed(Math.max(0, sig - engDigits)) + ' × 10^' + engExp);
      setText('sciRounded', String(rounded));
      setText('sciExponent', String(exp));
    }
    readAll(['sciValue', 'sciSig'], update);
  }

  function initQuadratic() {
    if (!$('quadA')) return;
    function update() {
      var a = num('quadA'), b = num('quadB'), c = num('quadC');
      if (!isFinite(a) || !isFinite(b) || !isFinite(c) || a === 0) {
        setError('quadraticError', t('a 不能为 0，请输入有效的 a、b、c。', 'a cannot be zero; enter valid a, b and c.'));
        return;
      }
      setError('quadraticError', '');
      var disc = b * b - 4 * a * c;
      var roots;
      if (disc > 1e-10) {
        var sq = Math.sqrt(disc);
        roots = 'x₁ = ' + fmt((-b + sq) / (2 * a), 4) + ', x₂ = ' + fmt((-b - sq) / (2 * a), 4);
      } else if (disc > -1e-10) {
        roots = 'x = ' + fmt(-b / (2 * a), 4);
      } else {
        var re = -b / (2 * a);
        var im = Math.sqrt(-disc) / (2 * a);
        roots = 'x = ' + fmt(re, 3) + ' ± ' + fmt(Math.abs(im), 3) + 'i';
      }
      var vx = -b / (2 * a);
      var vy = a * vx * vx + b * vx + c;
      setText('quadRoots', roots);
      setText('quadDisc', fmt(disc, 4));
      setText('quadVertex', '(' + fmt(vx, 3) + ', ' + fmt(vy, 3) + ')');
      setText('quadAxis', 'x = ' + fmt(vx, 3));
      setText('quadSumProduct', fmt(-b / a, 3) + ' / ' + fmt(c / a, 3));
    }
    readAll(['quadA', 'quadB', 'quadC'], update);
  }

  function initGcdLcm() {
    if (!$('gcdA')) return;
    function gcd(a, b) {
      a = Math.abs(a); b = Math.abs(b);
      while (b) { var temp = b; b = a % b; a = temp; }
      return a;
    }
    function factorize(n) {
      if (Math.abs(n) < 2) return String(n);
      var x = Math.abs(n), parts = [];
      for (var p = 2; p * p <= x; p++) {
        var e = 0;
        while (x % p === 0) { x /= p; e += 1; }
        if (e) parts.push(p + (e > 1 ? '^' + e : ''));
      }
      if (x > 1) parts.push(String(x));
      return (n < 0 ? '−' : '') + parts.join(' × ');
    }
    function update() {
      var a = Math.round(num('gcdA')), b = Math.round(num('gcdB'));
      if (!isFinite(a) || !isFinite(b) || (a === 0 && b === 0)) {
        setError('gcd-lcmError', t('请输入两个整数，且不能同时为 0。', 'Enter two integers; they cannot both be zero.'));
        return;
      }
      setError('gcd-lcmError', '');
      var g = gcd(a, b);
      var l = a === 0 || b === 0 ? 0 : Math.abs(a * b) / g;
      setText('gcdValue', String(g));
      setText('lcmValue', fmt(l, 0));
      setText('gcdCoprime', g === 1 ? t('是', 'Yes') : t('否', 'No'));
      setText('gcdFactorA', factorize(a));
      setText('gcdFactorB', factorize(b));
    }
    readAll(['gcdA', 'gcdB'], update);
  }

  function initRounding() {
    if (!$('roundValue')) return;
    function roundTo(value, digits, mode) {
      var f = Math.pow(10, digits);
      var x = value * f;
      if (mode === 'ceil') return Math.ceil(x) / f;
      if (mode === 'floor') return Math.floor(x) / f;
      if (mode === 'trunc') return (x < 0 ? Math.ceil(x) : Math.floor(x)) / f;
      var sign = x < 0 ? -1 : 1;
      var ax = Math.abs(x);
      var r;
      if (mode === 'half-even') {
        var floor = Math.floor(ax), diff = ax - floor;
        if (Math.abs(diff - 0.5) < 1e-9) r = floor % 2 === 0 ? floor : floor + 1;
        else r = Math.round(ax);
      } else {
        r = Math.floor(ax + 0.5);
      }
      return sign * r / f;
    }
    function update() {
      var value = num('roundValue'), digits = Math.round(num('roundDigits'));
      var mode = $('roundMode').value;
      if (!isFinite(value) || !(digits >= 0 && digits <= 10)) {
        setError('roundingError', t('请输入有效数值和 0–10 位小数。', 'Enter a valid value and 0–10 decimal places.'));
        return;
      }
      setError('roundingError', '');
      var result = roundTo(value, digits, mode);
      var f = Math.pow(10, digits);
      setText('roundResult', result.toFixed(digits));
      setText('roundUp', (Math.ceil(value * f) / f).toFixed(digits));
      setText('roundDown', (Math.floor(value * f) / f).toFixed(digits));
      setText('roundFixed', value.toFixed(digits));
      var err = Math.abs(result - value);
      setText('roundError', err === 0 ? '0' : err.toPrecision(3));
    }
    readAll(['roundValue', 'roundDigits', 'roundMode'], update);
  }

  function initPermutation() {
    if (!$('permN')) return;
    function fact(n) {
      if (n > 170) return Infinity;
      var r = 1;
      for (var i = 2; i <= n; i++) r *= i;
      return r;
    }
    function perm(n, r) {
      var out = 1;
      for (var i = 0; i < r; i++) out *= n - i;
      return out;
    }
    function comb(n, r) {
      r = Math.min(r, n - r);
      var out = 1;
      for (var i = 1; i <= r; i++) out = out * (n - r + i) / i;
      return Math.round(out);
    }
    function update() {
      var n = Math.round(num('permN')), r = Math.round(num('permR'));
      if (!isFinite(n) || !isFinite(r) || n < 0 || n > 170 || r < 0 || r > n) {
        setError('permutationError', t('请输入 0 ≤ r ≤ n ≤ 170 的整数。', 'Enter integers with 0 ≤ r ≤ n ≤ 170.'));
        return;
      }
      setError('permutationError', '');
      setText('permP', fmt(perm(n, r), 0));
      setText('permC', fmt(comb(n, r), 0));
      setText('permFactN', fmt(fact(n), 0));
      setText('permFactR', fmt(fact(r), 0));
      setText('permFormula', 'P(n,r) = n! / (n−r)!');
    }
    readAll(['permN', 'permR'], update);
  }

  function initLottery() {
    if (!$('lotTotal')) return;
    function comb(n, k) {
      if (k < 0 || k > n) return 0;
      k = Math.min(k, n - k);
      var out = 1;
      for (var i = 1; i <= k; i++) out = out * (n - k + i) / i;
      return Math.round(out);
    }
    function update() {
      var n = Math.round(num('lotTotal')), k = Math.round(num('lotDraw')), m = Math.round(num('lotMatch'));
      if (!isFinite(n) || !isFinite(k) || !isFinite(m) || n < 2 || n > 100 || k < 1 || k > n || m < 0 || m > k) {
        setError('lotteryError', t('请输入有效号码范围，满足 2 ≤ n ≤ 100、1 ≤ k ≤ n、0 ≤ m ≤ k。', 'Enter a valid range with 2 ≤ n ≤ 100, 1 ≤ k ≤ n and 0 ≤ m ≤ k.'));
        return;
      }
      setError('lotteryError', '');
      var total = comb(n, k);
      var exact = comb(k, m) * comb(n - k, k - m);
      var p = exact / total;
      var pct;
      if (p === 0) pct = '0%';
      else if (p * 100 < 0.0001) pct = (p * 100).toExponential(3) + '%';
      else pct = fmt(p * 100, 6) + '%';
      setText('lotProbability', pct);
      setText('lotOneIn', exact > 0 ? '1 / ' + fmt(total / exact, 0) : '—');
      setText('lotCombos', fmt(total, 0));
      setText('lotExactCombos', fmt(exact, 0));
      setText('lotMatchOut', m + ' / ' + k);
    }
    readAll(['lotTotal', 'lotDraw', 'lotMatch'], update);
  }

  function initBirthday() {
    if (!$('bdayDate')) return;
    var weekdaysZh = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    var weekdaysEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    function update() {
      var raw = $('bdayDate').value;
      if (!raw) {
        setText('bdayNext', '—');
        setText('bdayDays', '—');
        setText('bdayAge', '—');
        setText('bdayWeekday', '—');
        setText('bdayMonthDay', '—');
        return;
      }
      var parts = raw.split('-');
      var y = +parts[0], mo = +parts[1], d = +parts[2];
      if (!y || !mo || !d) {
        setError('birthdayError', t('请输入有效的出生日期。', 'Enter a valid birth date.'));
        return;
      }
      setError('birthdayError', '');
      var now = new Date();
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var next = new Date(today.getFullYear(), mo - 1, d);
      if (next.getTime() < today.getTime()) next = new Date(today.getFullYear() + 1, mo - 1, d);
      var days = Math.round((next.getTime() - today.getTime()) / 86400000);
      var age = next.getFullYear() - y;
      var nextText = isEn()
        ? next.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
        : next.getFullYear() + '年' + (next.getMonth() + 1) + '月' + next.getDate() + '日';
      setText('bdayNext', nextText);
      setText('bdayDays', days === 0 ? t('今天', 'Today') : days + ' ' + t('天', 'days'));
      setText('bdayAge', age + ' ' + t('岁', 'years'));
      setText('bdayWeekday', isEn() ? weekdaysEn[next.getDay()] : weekdaysZh[next.getDay()]);
      setText('bdayMonthDay', isEn() ? (next.getMonth() + 1) + '/' + next.getDate() : (next.getMonth() + 1) + '月' + next.getDate() + '日');
    }
    readAll(['bdayDate'], update);
  }

  function initConcrete() {
    if (!$('conLength')) return;
    function update() {
      var L = num('conLength'), W = num('conWidth'), T = num('conThickness'), waste = num('conWaste');
      if (!(L > 0) || !(W > 0) || !(T > 0) || !(waste >= 0)) {
        setError('concreteError', t('请输入有效长度、宽度、厚度和损耗率。', 'Enter a valid length, width, thickness and waste percentage.'));
        return;
      }
      setError('concreteError', '');
      var volume = L * W * (T / 100) * (1 + waste / 100);
      var cement = volume * 370;
      var bags = Math.ceil(cement / 50);
      setText('conVolume', fmt(volume, 2));
      setText('conBags', bags + ' ' + t('袋', 'bags'));
      setText('conCement', fmt(cement, 0) + ' kg');
      setText('conSand', fmt(volume * 0.51, 2) + ' m³');
      setText('conGravel', fmt(volume * 0.77, 2) + ' m³');
    }
    readAll(['conLength', 'conWidth', 'conThickness', 'conWaste'], update);
  }

  function initRps() {
    var buttons = document.querySelectorAll('[data-rps]');
    if (!buttons.length) return;
    var names = ['rock', 'paper', 'scissors'];
    var labels = { rock: ['石头', 'Rock'], paper: ['布', 'Paper'], scissors: ['剪刀', 'Scissors'] };
    var score = { win: 0, draw: 0, lose: 0 };
    function render() {
      setText('rpsScore', score.win + ' / ' + score.draw + ' / ' + score.lose);
    }
    Array.prototype.forEach.call(buttons, function (btn) {
      btn.addEventListener('click', function () {
        var you = btn.getAttribute('data-rps');
        var cpu = names[secureRandom(3)];
        var result;
        if (you === cpu) { result = t('平局', 'Draw'); score.draw += 1; }
        else if ((you === 'rock' && cpu === 'scissors') || (you === 'paper' && cpu === 'rock') || (you === 'scissors' && cpu === 'paper')) {
          result = t('你赢了', 'You win'); score.win += 1;
        } else {
          result = t('你输了', 'You lose'); score.lose += 1;
        }
        setText('rpsResult', result);
        setText('rpsYou', isEn() ? labels[you][1] : labels[you][0]);
        setText('rpsCpu', isEn() ? labels[cpu][1] : labels[cpu][0]);
        render();
      });
    });
    var reset = $('rpsReset');
    if (reset) reset.addEventListener('click', function () {
      score = { win: 0, draw: 0, lose: 0 };
      setText('rpsResult', t('选择出拳', 'Choose a move'));
      setText('rpsYou', '—');
      setText('rpsCpu', '—');
      render();
    });
    render();
  }

  function initMagic8() {
    var button = $('m8Ask'), output = $('m8Answer');
    if (!button || !output) return;
    var answers = [
      { zh: '可以，去做吧。', en: 'Yes, go for it.', type: 'yes' },
      { zh: '毫无疑问。', en: 'Without a doubt.', type: 'yes' },
      { zh: '现在正是时候。', en: 'Now is the right time.', type: 'yes' },
      { zh: '看起来不错。', en: 'It looks promising.', type: 'yes' },
      { zh: '先不要。', en: 'Not now.', type: 'no' },
      { zh: '时机还不成熟。', en: 'The timing is not right.', type: 'no' },
      { zh: '最好不要。', en: 'Better not.', type: 'no' },
      { zh: '先放一放。', en: 'Put it aside for now.', type: 'no' },
      { zh: '再想想。', en: 'Think again.', type: 'unclear' },
      { zh: '答案还不清晰。', en: 'The answer is not clear yet.', type: 'unclear' },
      { zh: '取决于细节。', en: 'It depends on the details.', type: 'unclear' },
      { zh: '问问身边的人。', en: 'Ask someone nearby.', type: 'unclear' },
      { zh: '可能会。', en: 'Possibly.', type: 'unclear' },
      { zh: '有可能，但要谨慎。', en: 'Maybe, but be careful.', type: 'unclear' },
      { zh: '先试试看。', en: 'Try it and see.', type: 'unclear' },
      { zh: '顺其自然。', en: 'Let it unfold naturally.', type: 'unclear' }
    ];
    var count = 0;
    button.addEventListener('click', function () {
      var question = $('m8Question') ? $('m8Question').value.trim() : '';
      if (!question) {
        setError('m8Error', t('先写下你的问题，再摇一摇。', 'Write your question first, then shake.'));
        return;
      }
      setError('m8Error', '');
      var answer = answers[secureRandom(answers.length)];
      output.textContent = isEn() ? answer.en : answer.zh;
      count += 1;
      setText('m8Count', String(count));
      setText('m8Type', answer.type === 'yes' ? t('肯定', 'Yes') : answer.type === 'no' ? t('否定', 'No') : t('不确定', 'Unclear'));
    });
  }

  /* 白噪音：Web Audio 本地生成 */
  function initWhiteNoise() {
    if (!$('wnPlay')) return;
    var ctx = null, source = null, gain = null;
    function makeNoise(type) {
      var bufferSize = 2 * ctx.sampleRate;
      var buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      if (type === 'white') {
        for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      } else if (type === 'pink') {
        var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (var j = 0; j < bufferSize; j++) {
          var white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179; b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520; b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522; b5 = -0.7616 * b5 - white * 0.0168980;
          data[j] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
        }
      } else {
        var last = 0;
        for (var k = 0; k < bufferSize; k++) {
          var w = Math.random() * 2 - 1;
          last = (last + 0.02 * w) / 1.02;
          data[k] = last * 3.5;
        }
      }
      return buffer;
    }
    function stop() {
      if (source) { try { source.stop(); } catch (e) {} source = null; }
      if (gain) { try { gain.disconnect(); } catch (e) {} gain = null; }
      setText('wnState', t('已停止', 'Stopped'));
    }
    function play() {
      setError('wnError', '');
      try {
        if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
        stop();
        var type = $('wnType').value;
        var vol = Math.max(0, Math.min(100, num('wnVolume'))) / 100 * 0.5;
        source = ctx.createBufferSource();
        source.buffer = makeNoise(type);
        source.loop = true;
        gain = ctx.createGain();
        gain.gain.value = vol;
        source.connect(gain); gain.connect(ctx.destination);
        source.start();
        setText('wnState', t('播放中', 'Playing'));
        setText('wnTypeLabel', type === 'white' ? t('白噪音', 'White') : type === 'pink' ? t('粉红噪音', 'Pink') : t('棕色噪音', 'Brown'));
        setText('wnVolLabel', String(Math.round(vol * 200)) + '%');
      } catch (e) { setError('wnError', t('音频不可用', 'Audio unavailable')); }
    }
    var playBtn = $('wnPlay'), stopBtn = $('wnStop');
    if (playBtn) playBtn.addEventListener('click', play);
    if (stopBtn) stopBtn.addEventListener('click', stop);
    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && $('wnPlay') && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); play(); }
    });
    setText('wnState', t('待播放', 'Ready'));
  }

  /* 番茄钟 */
  function initPomodoro() {
    if (!$('pomoStart')) return;
    var timer = null, phase = 'focus', remain = 25 * 60, rounds = 0, totalMin = 0;
    var today = new Date().toISOString().slice(0, 10);
    try { var saved = JSON.parse(localStorage.getItem('pomo-stats') || '{}'); if (saved.date === today) { rounds = saved.rounds || 0; totalMin = saved.totalMin || 0; } } catch (e) {}
    function fmtTime(s) { var m = Math.floor(s / 60), sec = s % 60; return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec; }
    function render() {
      setText('pomoTime', fmtTime(remain));
      setText('pomoPhase', phase === 'focus' ? t('专注', 'Focus') : t('休息', 'Break'));
      setText('pomoRounds', String(rounds));
      setText('pomoTotal', totalMin + (isEn() ? ' min' : ' 分钟'));
    }
    function chime() {
      try {
        var c = new (window.AudioContext || window.webkitAudioContext)();
        var o = c.createOscillator(), g = c.createGain();
        o.connect(g); g.connect(c.destination);
        o.frequency.value = 880; g.gain.value = 0.3;
        o.start(); o.stop(c.currentTime + 0.4);
      } catch (e) {}
    }
    function tick() {
      remain--;
      if (remain <= 0) {
        chime();
        if (phase === 'focus') { rounds++; totalMin += Math.round((phase === 'focus' ? remain : 0)); phase = 'break'; remain = num('pomoBreak') * 60 || 5 * 60; }
        else { phase = 'focus'; remain = num('pomoFocus') * 60 || 25 * 60; }
        try { localStorage.setItem('pomo-stats', JSON.stringify({ date: today, rounds: rounds, totalMin: totalMin })); } catch (e) {}
      }
      render();
    }
    var startBtn = $('pomoStart');
    startBtn.addEventListener('click', function () {
      setError('pomoError', '');
      if (timer) { clearInterval(timer); timer = null; startBtn.textContent = t('开始', 'Start'); return; }
      var preset = $('pomoPreset').value;
      if (preset === '25-5') { $('pomoFocus').value = '25'; $('pomoBreak').value = '5'; }
      else if (preset === '50-10') { $('pomoFocus').value = '50'; $('pomoBreak').value = '10'; }
      phase = 'focus'; remain = (num('pomoFocus') || 25) * 60;
      startBtn.textContent = t('暂停', 'Pause');
      timer = setInterval(tick, 1000);
      render();
    });
    var presetSel = $('pomoPreset');
    if (presetSel) presetSel.addEventListener('change', function () {
      if (presetSel.value === '25-5') { $('pomoFocus').value = '25'; $('pomoBreak').value = '5'; }
      else if (presetSel.value === '50-10') { $('pomoFocus').value = '50'; $('pomoBreak').value = '10'; }
    });
    render();
  }

  /* 农历/节气/干支：内置简化算法（夹具验证） */
  /* 对比度检查（WCAG 2.1） */
  function initColorContrast() {
    if (!$('ccFg')) return;
    function hexToRgb(hex) { var m = hex.replace('#', ''); if (m.length === 3) m = m[0]+m[0]+m[1]+m[1]+m[2]+m[2]; var n = parseInt(m, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    function luminance(r, g, b) { var a = [r, g, b].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
    function contrast(hex1, hex2) { var a = hexToRgb(hex1), b = hexToRgb(hex2); var l1 = luminance(a[0], a[1], a[2]), l2 = luminance(b[0], b[1], b[2]); var hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); }
    function go() {
      setError('ccError', '');
      var fg = $('ccFg').value, bg = $('ccBg').value;
      var ratio = contrast(fg, bg);
      setText('ccRatio', ratio.toFixed(2) + ':1');
      setText('ccAA', ratio >= 4.5 ? (t('达标（正文）', 'Pass (text)')) : (ratio >= 3 ? (t('仅大字', 'Large text only')) : (t('不达标', 'Fail'))));
      setText('ccAAA', ratio >= 7 ? (t('达标（正文）', 'Pass (text)')) : (ratio >= 4.5 ? (t('仅大字', 'Large text only')) : (t('不达标', 'Fail'))));
      var prev = $('ccPreview'), sample = $('ccSample');
      if (prev) prev.style.background = bg;
      if (sample) sample.style.color = fg;
    }
    ['ccFg', 'ccBg'].forEach(function (id) { var el = $(id); if (el) { el.addEventListener('input', go); el.addEventListener('change', go); } });
    go();
  }

  /* 调色板 */
  function initColorPalette() {
    if (!$('palGo')) return;
    function hexToRgb(hex) { var m = hex.replace('#', ''); if (m.length === 3) m = m[0]+m[0]+m[1]+m[1]+m[2]+m[2]; var n = parseInt(m, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    function rgbToHsl(r, g, b) { r/=255; g/=255; b/=255; var max=Math.max(r,g,b), min=Math.min(r,g,b), h=0, s=0, l=(max+min)/2; if(max!==min){var d=max-min; s=l>0.5?d/(2-max-min):d/(max+min); switch(max){case r:h=(g-b)/d+(g<b?6:0);break;case g:h=(b-r)/d+2;break;default:h=(r-g)/d+4;} h/=6;} return [h*360,s*100,l*100]; }
    function hslToHex(h, s, l) { s/=100; l/=100; var c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((h/60)%2-1)), m=l-c/2, r=0,g=0,b=0; if(h<60){r=c;g=x;}else if(h<120){r=x;g=c;}else if(h<180){g=c;b=x;}else if(h<240){g=x;b=c;}else if(h<300){r=x;b=c;}else{r=c;b=x;} var to=function(v){var x=Math.round((v+m)*255).toString(16);return x.length<2?'0'+x:x;}; return '#'+to(r)+to(g)+to(b); }
    function luminance(r,g,b){var a=[r,g,b].map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2];}
    function contrast(hex1, hex2){var a=hexToRgb(hex1),b=hexToRgb(hex2);var l1=luminance(a[0],a[1],a[2]),l2=luminance(b[0],b[1],b[2]);var hi=Math.max(l1,l2),lo=Math.min(l1,l2);return (hi+0.05)/(lo+0.05);}
    function go() {
      setError('palError', '');
      var base = $('palBase').value.trim();
      if (!/^#?[0-9a-fA-F]{3,6}$/.test(base)) { setError('palError', t('请输入有效 HEX', 'Enter a valid HEX')); return; }
      if (base[0] !== '#') base = '#' + base;
      var rgb = hexToRgb(base), hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
      var comp = hslToHex((hsl[0]+180)%360, hsl[1], hsl[2]);
      var ana1 = hslToHex((hsl[0]+30)%360, hsl[1], hsl[2]);
      var ana2 = hslToHex((hsl[0]-30+360)%360, hsl[1], hsl[2]);
      var tri1 = hslToHex((hsl[0]+120)%360, hsl[1], hsl[2]);
      var tri2 = hslToHex((hsl[0]-120+360)%360, hsl[1], hsl[2]);
      setText('palComp', comp); setText('palAnalog', ana1 + ' / ' + ana2); setText('palTriadic', tri1 + ' / ' + tri2);
      var cBlack = contrast(base, '#000000'), cWhite = contrast(base, '#ffffff');
      setText('palContrast', cBlack.toFixed(1) + ' / ' + cWhite.toFixed(1));
      var sw = $('palSwatches');
      if (sw) sw.innerHTML = [base, comp, ana1, ana2, tri1, tri2].map(function (c) { return '<span style="display:inline-block;width:28px;height:28px;border-radius:6px;background:' + c + ';border:1px solid rgba(0,0,0,.2)" title="' + c + '"></span>'; }).join(' ');
    }
    var btn = $('palGo');
    if (btn) btn.addEventListener('click', go);
    var input = $('palBase');
    if (input) input.addEventListener('input', go);
    go();
  }


  /* CSS 渐变 */
  function initGradient() {
    if (!$('gradGo') && !$('gradPreview')) return;
    function render() {
      var type = $('gradType').value, angle = num('gradAngle') || 90;
      var c1 = $('gradC1').value, c2 = $('gradC2').value;
      var css = type === 'linear' ? 'linear-gradient(' + angle + 'deg, ' + c1 + ', ' + c2 + ')'
        : type === 'radial' ? 'radial-gradient(circle, ' + c1 + ', ' + c2 + ')'
        : 'conic-gradient(from ' + angle + 'deg, ' + c1 + ', ' + c2 + ')';
      var pv = $('gradPreview'); if (pv) pv.style.background = css;
      var ta = $('gradCss'); if (ta) ta.value = 'background: ' + css + ';';
    }
    ['gradType','gradAngle','gradC1','gradC2'].forEach(function (id) { var el = $(id); if (el) el.addEventListener('input', render); });
    var copy = $('gradCopy');
    if (copy) copy.addEventListener('click', function () { var ta = $('gradCss'); if (ta) { ta.select(); document.execCommand('copy'); } });
    render();
  }

  /* CSS 阴影 */
  function initShadow() {
    if (!$('shPreview')) return;
    function render() {
      var target = $('shTarget').value;
      var x = num('shX') || 0, y = num('shY') || 0, blur = num('shBlur') || 0, spread = num('shSpread') || 0;
      var color = $('shColor').value, inset = $('shInset').value ? 'inset ' : '';
      var css = inset + x + 'px ' + y + 'px ' + blur + 'px ' + spread + 'px ' + color;
      var box = $('shBox'), text = $('shText');
      if (target === 'box') { if (box) box.style.display = ''; if (text) text.style.display = 'none'; if (box) box.style.boxShadow = css; }
      else { if (box) box.style.display = 'none'; if (text) text.style.display = ''; if (text) text.style.textShadow = css; }
      var ta = $('shCss'); if (ta) ta.value = (target === 'box' ? 'box-shadow: ' : 'text-shadow: ') + css + ';';
    }
    ['shTarget','shX','shY','shBlur','shSpread','shColor','shInset'].forEach(function (id) { var el = $(id); if (el) el.addEventListener('input', render); });
    var copy = $('shCopy');
    if (copy) copy.addEventListener('click', function () { var ta = $('shCss'); if (ta) { ta.select(); document.execCommand('copy'); } });
    render();
  }

  /* 圆角 */
  function initRadius() {
    if (!$('radPreview')) return;
    function render() {
      var tl = num('radTl') || 0, tr = num('radTr') || 0, br = num('radBr') || 0, bl = num('radBl') || 0;
      var css = tl + 'px ' + tr + 'px ' + br + 'px ' + bl + 'px';
      var pv = $('radPreview'); if (pv) pv.style.borderRadius = css;
      var ta = $('radCss'); if (ta) ta.value = 'border-radius: ' + css + ';';
    }
    ['radTl','radTr','radBr','radBl'].forEach(function (id) { var el = $(id); if (el) el.addEventListener('input', render); });
    var copy = $('radCopy');
    if (copy) copy.addEventListener('click', function () { var ta = $('radCss'); if (ta) { ta.select(); document.execCommand('copy'); } });
    render();
  }

  var init = {
    'loan': initLoan,
    'compound': initCompound,
    'discount': initDiscount,
    'unit-price': initUnitPrice,
    'bmi': initBmi,
    'bmr': initBmr,
    'body-fat': initBodyFat,
    'pregnancy': initPregnancy,
    'percentage': initPercentage,
    'paint': initPaint,
    'tip': initTip,
    'tax': initTax,
    'electricity': initElectricity,
    'fuel-cost': initFuelCost,
    'pace': initPace,
    'water': initWater,
    'fraction': initFraction,
    'statistics': initStatistics,
    'base': initBase,
    'download-time': initDownloadTime,
    'savings-goal': initSavingsGoal,
    'installment': initInstallment,
    'tile': initTile,
    'wallpaper': initWallpaper,
    'floor': initFloor,
    'coffee': initCoffee,
    'ppi': initPpi,
    'color': initColor,
    'dice': initDice,
    'coin': initCoin,
    'recipe': initRecipe,
    'oven': initOven,
    'heart-rate': initHeartRate,
    'steps': initSteps,
    'final-grade': initFinalGrade,
    'aspect-ratio': initAspectRatio,
    'cagr': initCagr,
    'random-number': initRandomNumber,
    'picker': initPicker,
    'zodiac': initZodiac,
    'macro': initMacro,
    'one-rep-max': initOneRepMax,
    'ideal-weight': initIdealWeight,
    'waist-hip': initWaistHip,
    'sleep': initSleep,
    'inflation': initInflation,
    'roi': initRoi,
    'apr': initApr,
    'down-payment': initDownPayment,
    'debt-payoff': initDebtPayoff,
    'ac-btu': initAcBtu,
    'curtain': initCurtain,
    'rug': initRug,
    'pool': initPool,
    'gpa': initGpa,
    'scientific': initScientific,
    'quadratic': initQuadratic,
    'gcd-lcm': initGcdLcm,
    'rounding': initRounding,
    'permutation': initPermutation,
    'lottery': initLottery,
    'birthday': initBirthday,
    'concrete': initConcrete,
    'rps': initRps,
    'magic-8': initMagic8,
    'white-noise': initWhiteNoise,
    'pomodoro': initPomodoro,
    'color-palette': initColorPalette,
    'color-contrast': initColorContrast,
    'css-gradient': initGradient,
    'css-shadow': initShadow,
    'css-radius': initRadius
  };

  if (init[tool]) init[tool]();
})();

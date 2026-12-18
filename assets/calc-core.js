/* netcn 计算器内核 · 纯函数，无 DOM
   浏览器挂到 window.CalcCore；Node 可通过 require() 直接用于测试与复验。 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CalcCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function loan(P, annualRate, years, method) {
    var n = Math.round(years * 12);
    var r = annualRate / 12;
    var monthly, totalInterest, total;
    if (method === 'equal-payment') {
      monthly = r === 0 ? P / n : P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
      total = monthly * n;
      totalInterest = total - P;
    } else {
      var principalPart = P / n;
      monthly = principalPart + P * r;
      totalInterest = P * r * (n + 1) / 2;
      total = P + totalInterest;
    }
    return { n: n, r: r, monthly: monthly, totalInterest: totalInterest, total: total };
  }

  function compound(initial, pmt, annualRate, years, freq) {
    freq = freq || 12;
    var monthlyRate = freq === 12 ? annualRate / 12 : Math.pow(1 + annualRate / freq, freq / 12) - 1;
    var n = Math.round(years * 12);
    var balance = initial;
    var contributed = initial;
    for (var m = 1; m <= n; m++) {
      balance = balance * (1 + monthlyRate) + pmt;
      contributed += pmt;
    }
    return { n: n, monthlyRate: monthlyRate, balance: balance, contributed: contributed, interest: balance - contributed, multiple: contributed > 0 ? balance / contributed : null };
  }

  function discount(price, offPercent, coupon, people) {
    var finalPrice = Math.max(0, price * (1 - offPercent / 100) - (coupon || 0));
    return {
      finalPrice: finalPrice,
      saved: price - finalPrice,
      paidRatio: price > 0 ? finalPrice / price * 100 : null,
      perPerson: finalPrice / people
    };
  }

  function unitPrice(pa, qa, pb, qb) {
    var ua = pa / qa, ub = pb / qb;
    var high = Math.max(ua, ub);
    var cheaper = ua === ub ? 'same' : ua < ub ? 'a' : 'b';
    return { ua: ua, ub: ub, cheaper: cheaper, diffPct: high > 0 ? Math.abs(ua - ub) / high * 100 : 0 };
  }

  function bmi(heightCm, weightKg) {
    var h = heightCm / 100;
    var v = weightKg / (h * h);
    var band = v < 18.5 ? 'under' : v < 24 ? 'normal' : v < 28 ? 'over' : 'obese';
    return { bmi: v, band: band, rangeMin: 18.5 * h * h, rangeMax: 23.9 * h * h };
  }

  function bmr(gender, age, heightCm, weightKg, activity) {
    var base = 10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'male' ? 5 : -161);
    var tdee = base * (activity || 1.2);
    return { bmr: base, tdee: tdee, cut: tdee * 0.85, bulk: tdee * 1.1 };
  }

  function percentOf(percent, value) { return percent / 100 * value; }
  function whatPercent(x, y) { return y === 0 ? null : x / y * 100; }
  function percentChange(from, to) { return from === 0 ? null : (to - from) / Math.abs(from) * 100; }

  function tax(amount, rate, mode) {
    var net, gross, taxValue;
    if (mode === 'add') { net = amount; taxValue = amount * rate; gross = amount + taxValue; }
    else { gross = amount; net = amount / (1 + rate); taxValue = gross - net; }
    return { net: net, gross: gross, tax: taxValue };
  }

  function paint(length, width, height, coats, coverage, openings, withCeiling) {
    var walls = 2 * (length + width) * height - (openings || 0);
    var ceiling = withCeiling ? length * width : 0;
    var area = Math.max(0, walls + ceiling);
    var liters = area * coats / coverage;
    return { area: area, liters: liters, cans5l: Math.ceil(liters / 5), extra: liters * 1.1 };
  }

  function tip(bill, ratePercent, people) {
    var tipValue = bill * ratePercent / 100;
    return { tip: tipValue, total: bill + tipValue, perPerson: (bill + tipValue) / people };
  }

  function electricity(watts, hours, days, price) {
    var kwhDay = watts * hours / 1000;
    var kwh = kwhDay * days;
    return { kwhDay: kwhDay, kwh: kwh, cost: kwh * price, costDay: kwhDay * price };
  }

  return {
    loan: loan, compound: compound, discount: discount, unitPrice: unitPrice,
    bmi: bmi, bmr: bmr, percentOf: percentOf, whatPercent: whatPercent,
    percentChange: percentChange, tax: tax, paint: paint, tip: tip,
    electricity: electricity
  };
});
/* netcn 汇率网络层 · 只负责在线数据与格式化
   政策：不使用本地快照、旧缓存或示例汇率；所有在线源失败时抛错，由页面显示失败态。 */
(function (root) {
  'use strict';

  var CURRENCIES = {
    USD: { zh: '美元',        en: 'US dollar',        symbol: '$',   decimals: 2 },
    CNY: { zh: '人民币',      en: 'Chinese yuan',     symbol: '¥',   decimals: 2 },
    EUR: { zh: '欧元',        en: 'Euro',             symbol: '€',   decimals: 2 },
    JPY: { zh: '日元',        en: 'Japanese yen',     symbol: '¥',   decimals: 0 },
    GBP: { zh: '英镑',        en: 'British pound',    symbol: '£',   decimals: 2 },
    HKD: { zh: '港币',        en: 'Hong Kong dollar', symbol: 'HK$', decimals: 2 },
    AUD: { zh: '澳元',        en: 'Australian dollar',symbol: 'A$',  decimals: 2 },
    CAD: { zh: '加元',        en: 'Canadian dollar',  symbol: 'C$',  decimals: 2 },
    CHF: { zh: '瑞士法郎',    en: 'Swiss franc',      symbol: 'CHF', decimals: 2 },
    SGD: { zh: '新加坡元',    en: 'Singapore dollar', symbol: 'S$',  decimals: 2 }
  };
  var ids = Object.keys(CURRENCIES);

  async function fetchJson(url, timeout) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeout || 7000);
    try {
      var response = await fetch(url, {
        signal: controller.signal,
        referrerPolicy: 'no-referrer',
        headers: { 'Accept': 'application/json' }
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchFrankfurter() {
    var data = await fetchJson('https://api.frankfurter.dev/v1/latest?from=USD', 7000);
    if (!data || !data.rates || typeof data.rates.CNY !== 'number') {
      throw new Error('Frankfurter: missing CNY');
    }
    var rates = { USD: 1 };
    ids.forEach(function (code) {
      if (code !== 'USD' && typeof data.rates[code] === 'number') {
        rates[code] = data.rates[code];
      }
    });
    if (!rates.CNY) throw new Error('Frankfurter: incomplete rates');
    return { date: data.date, source: 'ECB / Frankfurter', rates: rates };
  }

  async function fetchCurrencyApi() {
    var data = await fetchJson(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
      7000
    );
    var usd = data && data.usd ? data.usd : null;
    if (!usd || typeof usd.cny !== 'number') throw new Error('currency-api: missing CNY');
    var rates = { USD: 1 };
    ids.forEach(function (code) {
      if (code === 'USD') return;
      var value = usd[code.toLowerCase()];
      if (typeof value === 'number') rates[code] = value;
    });
    if (!rates.CNY) throw new Error('currency-api: incomplete rates');
    return { date: data.date, source: 'currency-api', rates: rates };
  }

  async function loadRates() {
    try {
      return await fetchFrankfurter();
    } catch (first) {
      try {
        return await fetchCurrencyApi();
      } catch (second) {
        throw new Error('fx-unavailable');
      }
    }
  }

  function rateFor(rates, from, to) {
    if (from === to) return 1;
    if (!rates || typeof rates[from] !== 'number' || typeof rates[to] !== 'number') return null;
    return rates[to] / rates[from];
  }

  function formatRate(value, locale) {
    if (typeof value !== 'number' || !isFinite(value)) return '—';
    return new Intl.NumberFormat(locale || 'zh-CN', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 6
    }).format(value);
  }

  function formatMoney(value, code, locale) {
    if (typeof value !== 'number' || !isFinite(value)) return '—';
    var decimals = CURRENCIES[code] ? CURRENCIES[code].decimals : 2;
    return new Intl.NumberFormat(locale || 'zh-CN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(value);
  }

  function currencyName(code, lang) {
    var c = CURRENCIES[code];
    if (!c) return code;
    return lang === 'en' ? c.en : c.zh;
  }

  function currencyLabel(code, lang) {
    return code + ' · ' + currencyName(code, lang);
  }

  root.NTFX = {
    CURRENCIES: CURRENCIES,
    ids: ids,
    loadRates: loadRates,
    rateFor: rateFor,
    formatRate: formatRate,
    formatMoney: formatMoney,
    currencyName: currencyName,
    currencyLabel: currencyLabel
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* netcn 时间计算内核 · 纯函数，无 DOM
   浏览器挂到 window.NTTime；Node 可通过 require() 直接用于校验。 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NTTime = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DAY = 86400000;
  var WEEKDAYS = {
    zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  };
  var WEEKDAYS_SHORT = {
    zh: ['日', '一', '二', '三', '四', '五', '六'],
    en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  };
  var MONTHS = {
    zh: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  function daysInMonth(y, m) {
    return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }

  function parseDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
    return { y: y, m: mo, d: d };
  }

  function parseDateTime(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value || ''));
    if (!m) return null;
    var date = parseDate(m[1] + '-' + m[2] + '-' + m[3]);
    var h = +m[4], mi = +m[5], s = +(m[6] || 0);
    if (!date || h > 23 || mi > 59 || s > 59) return null;
    date.h = h; date.mi = mi; date.s = s;
    return date;
  }

  function toUTC(o) { return Date.UTC(o.y, o.m - 1, o.d); }

  function fromUTC(ms) {
    var d = new Date(ms);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }

  function daysBetween(a, b) { return Math.round((toUTC(b) - toUTC(a)) / DAY); }

  function addDays(o, n) { return fromUTC(toUTC(o) + n * DAY); }

  function addMonths(o, n) {
    var total = o.y * 12 + (o.m - 1) + n;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1;
    return { y: y, m: m, d: Math.min(o.d, daysInMonth(y, m)) };
  }

  function dayOfWeek(o) { return new Date(toUTC(o)).getUTCDay(); }

  function dayOfYear(o) { return daysBetween({ y: o.y, m: 1, d: 1 }, o) + 1; }

  function weekStart(o, startOn) {
    var start = startOn == null ? 1 : startOn;
    var dow = dayOfWeek(o);
    var back = (dow - start + 7) % 7;
    return addDays(o, -back);
  }

  function isoWeek(o) {
    var ms = toUTC(o);
    var dow = (new Date(ms).getUTCDay() + 6) % 7;
    var thursday = new Date(ms + (3 - dow) * DAY);
    var year = thursday.getUTCFullYear();
    var jan1 = Date.UTC(year, 0, 1);
    var week = Math.floor((thursday.getTime() - jan1) / DAY / 7) + 1;
    return { year: year, week: week };
  }

  function diffYMD(a, b) {
    var sign = 1;
    if (daysBetween(a, b) < 0) {
      var tmp = a; a = b; b = tmp; sign = -1;
    }
    var months = (b.y - a.y) * 12 + (b.m - a.m);
    var anchor = addMonths(a, months);
    if (daysBetween(anchor, b) < 0) {
      months -= 1;
      anchor = addMonths(a, months);
    }
    var days = daysBetween(anchor, b);
    return {
      sign: sign,
      years: Math.floor(months / 12),
      months: months % 12,
      days: days,
      totalMonths: months
    };
  }

  /* 工作日：默认包含开始日、不包含结束日；只排除周六周日，不含法定节假日。 */
  function workingDays(a, b) {
    var n = daysBetween(a, b);
    var sign = n < 0 ? -1 : 1;
    if (n < 0) { var tmp = a; a = b; b = tmp; n = -n; }
    var total = 0;
    var cursor = toUTC(a);
    var end = toUTC(b);
    while (cursor < end) {
      var dow = new Date(cursor).getUTCDay();
      if (dow !== 0 && dow !== 6) total += 1;
      cursor += DAY;
    }
    return total * sign;
  }

  function nextBirthday(birth, today) {
    var candidate = { y: today.y, m: birth.m, d: Math.min(birth.d, daysInMonth(today.y, birth.m)) };
    if (daysBetween(today, candidate) < 0) {
      candidate = { y: today.y + 1, m: birth.m, d: Math.min(birth.d, daysInMonth(today.y + 1, birth.m)) };
    }
    return { date: candidate, days: daysBetween(today, candidate) };
  }

  function formatDate(o, lang) {
    if (!o) return '';
    if (lang === 'en') return MONTHS.en[o.m - 1] + ' ' + o.d + ', ' + o.y;
    return o.y + '年' + o.m + '月' + o.d + '日';
  }

  function formatShortDate(o, lang) {
    if (!o) return '';
    if (lang === 'en') return MONTHS.en[o.m - 1] + ' ' + o.d;
    return o.m + '月' + o.d + '日';
  }

  function formatISO(o) {
    return o ? o.y + '-' + pad(o.m) + '-' + pad(o.d) : '';
  }

  function weekdayName(o, lang, short) {
    var names = short ? WEEKDAYS_SHORT : WEEKDAYS;
    var arr = names[lang === 'en' ? 'en' : 'zh'];
    return arr[dayOfWeek(o)];
  }

  function weekdayNameByIndex(dow, lang, short) {
    var names = short ? WEEKDAYS_SHORT : WEEKDAYS;
    return names[lang === 'en' ? 'en' : 'zh'][dow];
  }

  function monthName(m, lang) {
    return MONTHS[lang === 'en' ? 'en' : 'zh'][m - 1];
  }

  function formatOffset(minutes) {
    var sign = minutes < 0 ? '-' : '+';
    var abs = Math.abs(minutes);
    return 'UTC' + sign + pad(Math.floor(abs / 60)) + ':' + pad(abs % 60);
  }

  var zoneFormatters = {};
  function zoneFormatter(timeZone) {
    if (!zoneFormatters[timeZone]) {
      zoneFormatters[timeZone] = new Intl.DateTimeFormat('en-US', {
        timeZone: timeZone,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hourCycle: 'h23'
      });
    }
    return zoneFormatters[timeZone];
  }

  function zonedParts(date, timeZone) {
    var parts = zoneFormatter(timeZone).formatToParts(date);
    var out = {};
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].type !== 'literal') out[parts[i].type] = parts[i].value;
    }
    return {
      y: +out.year, m: +out.month, d: +out.day,
      h: +out.hour % 24, mi: +out.minute, s: +out.second
    };
  }

  function zoneOffsetMinutes(date, timeZone) {
    var p = zonedParts(date, timeZone);
    var asUTC = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
    return Math.round((asUTC - date.getTime()) / 60000);
  }

  /* 把某个时区的墙上时间换算成 UTC 时刻；用迭代处理夏令时。 */
  function wallToUtc(y, m, d, h, mi, timeZone) {
    var desired = Date.UTC(y, m - 1, d, h, mi, 0);
    var guess = desired;
    for (var i = 0; i < 4; i++) {
      var p = zonedParts(new Date(guess), timeZone);
      var actual = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
      var delta = desired - actual;
      if (delta === 0) break;
      guess += delta;
    }
    return new Date(guess);
  }

  function zoneDifferenceMinutes(fromZone, toZone, date) {
    return zoneOffsetMinutes(date, toZone) - zoneOffsetMinutes(date, fromZone);
  }

  return {
    DAY: DAY,
    pad: pad,
    isLeap: isLeap,
    daysInMonth: daysInMonth,
    parseDate: parseDate,
    parseDateTime: parseDateTime,
    toUTC: toUTC,
    fromUTC: fromUTC,
    daysBetween: daysBetween,
    addDays: addDays,
    addMonths: addMonths,
    dayOfWeek: dayOfWeek,
    dayOfYear: dayOfYear,
    weekStart: weekStart,
    isoWeek: isoWeek,
    diffYMD: diffYMD,
    workingDays: workingDays,
    nextBirthday: nextBirthday,
    formatDate: formatDate,
    formatShortDate: formatShortDate,
    formatISO: formatISO,
    weekdayName: weekdayName,
    weekdayNameByIndex: weekdayNameByIndex,
    monthName: monthName,
    formatOffset: formatOffset,
    zonedParts: zonedParts,
    zoneOffsetMinutes: zoneOffsetMinutes,
    wallToUtc: wallToUtc,
    zoneDifferenceMinutes: zoneDifferenceMinutes
  };
});

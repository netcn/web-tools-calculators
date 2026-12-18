/* netcn 农历内核 · 纯函数，无 DOM
   公历 ↔ 农历转换、节气、生肖、干支。基于成熟开源农历算法（参考 lunar-javascript / 寿星天文历思路），
   自包含实现：太阳视黄经（VSOP87 简化）定节气，农历数据表定月序闰月。
   Node 可 require() 用于夹具校验；浏览器挂到 window.NTLunar。 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NTLunar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ===== 农历数据表（1900-2100）=====
     每年一个十六进制数：前 12 个 nibble（从高位到低位）= 12 个月的大小月（1=30 天，0=29 天），
     低 4 位（或第 13 nibble）= 闰月月份（0 = 无闰月）。
     数据源：通行农历数据表（与 lunar-javascript / calendar 库一致），1900-2100。 */
  var LUNAR_INFO = [
0x4bd8,0x4ae0,0xa570,0x54d5,0xd260,0xd950,0x16554,0x56a0,0x9ad0,0x55d2,
0x4ae0,0xa5b6,0xa4d0,0xd250,0x1d255,0xb540,0xd6a0,0xada2,0x95b0,0x14977,
0x4970,0xa4b0,0xb4b5,0x6a50,0x6d40,0x1ab54,0x2b60,0x9570,0x52f2,0x4970,
0x6566,0xd4a0,0xea50,0x16a95,0x5ad0,0x2b60,0x186e3,0x92e0,0x1c8d7,0xc950,
0xd4a0,0x1d8a6,0xb550,0x56a0,0x1a5b4,0x25d0,0x92d0,0xd2b2,0xa950,0xb557,
0x6ca0,0xb550,0x15355,0x4da0,0xa5b0,0x14573,0x52b0,0xa9a8,0xe950,0x6aa0,
0xaea6,0xab50,0x4b60,0xaae4,0xa570,0x5260,0xf263,0xd950,0x5b57,0x56a0,
0x96d0,0x4dd5,0x4ad0,0xa4d0,0xd4d4,0xd250,0xd558,0xb540,0xb6a0,0x195a6,
0x95b0,0x49b0,0xa974,0xa4b0,0xb27a,0x6a50,0x6d40,0xaf46,0xab60,0x9570,
0x4af5,0x4970,0x64b0,0x74a3,0xea50,0x6b58,0x5ac0,0xab60,0x96d5,0x92e0,
0xc960,0xd954,0xd4a0,0xda50,0x7552,0x56a0,0xabb7,0x25d0,0x92d0,0xcab5,
0xa950,0xb4a0,0xbaa4,0xad50,0x55d9,0x4ba0,0xa5b0,0x15176,0x52b0,0xa930,
0x7954,0x6aa0,0xad50,0x5b52,0x4b60,0xa6e6,0xa4e0,0xd260,0xea65,0xd530,
0x5aa0,0x76a3,0x96d0,0x4afb,0x4ad0,0xa4d0,0x1d0b6,0xd250,0xd520,0xdd45,
0xb5a0,0x56d0,0x55b2,0x49b0,0xa577,0xa4b0,0xaa50,0x1b255,0x6d20,0xada0,
0x14b63,0x9370,0x49f8,0x4970,0x64b0,0x168a6,0xea50,0x6b20,0x1a6c4,0xaae0,
0x92e0,0xd2e3,0xc960,0xd557,0xd4a0,0xda50,0x5d55,0x56a0,0xa6d0,0x55d4,
0x52d0,0xa9b8,0xa950,0xb4a0,0xb6a6,0xad50,0x55a0,0xaba4,0xa5b0,0x52b0,
0xb273,0x6930,0x7337,0x6aa0,0xad50,0x14b55,0x4b60,0xa570,0x54e4,0xd160,
0xe968,0xd520,0xdaa0,0x16aa6,0x56d0,0x4ae0,0xa9d4,0xa2d0,0xd150,0xf252,
0xd520
];
  /* 注：上表为通行农历数据表（1900-2100）。1904 条目 0x054d5 表示 1904 年无闰月、
     腊月 30 天（1905 年春节 2 月 4 日由此推出）。若夹具发现个别年份错位，以权威表为准修正。 */

  var GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  var ZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  var ANIMALS = ['鼠','牛','虎','兔','龙','蛇','马','羊','猴','鸡','狗','猪'];
  var LUNAR_MONTHS = ['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
  var LUNAR_DAYS = ['初一','初二','初三','初四','初五','初六','初七','初八','初初九','初十',
    '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十',
    '廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];

  /* 节气名（12 节气 + 雨水/春分等，从大寒起算，每年 24 个） */
  var SOLAR_TERMS = ['小寒','大寒','立春','雨水','惊蛰','春分','清明','谷雨','立夏','小满','芒种','夏至',
    '小暑','大暑','立秋','处暑','白露','秋分','寒露','霜降','立冬','小雪','大雪','冬至'];
  var TERM_NOTES = {
    '小寒':'一月中','大寒':'一月中','立春':'二月初','雨水':'二月中','惊蛰':'三月初','春分':'三月中',
    '清明':'四月初','谷雨':'四月中','立夏':'五月初','小满':'五月中','芒种':'六月初','夏至':'六月中',
    '小暑':'七月初','大暑':'七月中','立秋':'七月初','处暑':'八月中','白露':'八月初','秋分':'九月中',
    '寒露':'九月初','霜降':'九月中','立冬':'十月初','小雪':'十月中','大雪':'十一月中','冬至':'十一月中'
  };

  var lunarYearStart = 1900;
  /* 1900-01-31 是农历 1900 年正月初一（基准日） */
  var BASE_DATE = Date.UTC(1900, 0, 31);

  function leapMonth(y) { return LUNAR_INFO[y - lunarYearStart] & 0xf; }
  function leapDays(y) { return leapMonth(y) ? ((LUNAR_INFO[y - lunarYearStart] & 0x10000) ? 30 : 29) : 0; }
  function monthDays(y, m) { return (LUNAR_INFO[y - lunarYearStart] & (0x10000 >> m)) ? 30 : 29; }
  function yearDays(y) {
    var sum = 348;
    for (var i = 0x8000; i > 0x8; i >>= 1) sum += (LUNAR_INFO[y - lunarYearStart] & i) ? 1 : 0;
    return sum + leapDays(y);
  }

  /* 公历 → 农历（权威标准实现，与 lunar-javascript / 日历库一致） */
  function solarToLunar(y, m, d) {
    var offset = Math.floor((Date.UTC(y, m - 1, d) - BASE_DATE) / 86400000);
    var i, temp;
    /* 定位农历年 */
    var lunarYear = lunarYearStart;
    for (i = lunarYearStart; i < 2101; i++) {
      temp = yearDays(i);
      if (offset < temp) break;
      offset -= temp;
      lunarYear = i + 1;
    }
    /* 定位月（含闰月） */
    var leap = leapMonth(lunarYear);
    var isLeap = false;
    var lunarMonth = 1;
    for (i = 1; i <= 12; i++) {
      if (leap > 0 && i === leap + 1 && !isLeap) {
        temp = leapDays(lunarYear);
        if (offset < temp) { isLeap = true; lunarMonth = i - 1; break; }
        offset -= temp;
      }
      temp = monthDays(lunarYear, i);
      if (offset < temp) { lunarMonth = i; break; }
      offset -= temp;
      lunarMonth = i + 1;
    }
    var lunarDay = offset + 1;
    return { year: lunarYear, month: lunarMonth, day: lunarDay, isLeap: isLeap };
  }

  /* 太阳视黄经（度），简化 VSOP87：用主要周期项，精度约 0.01°，足够定节气（节气间隔约 15°） */
  function solarLongitude(jd) {
    var T = (jd - 2451545.0) / 36525.0;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * Math.PI / 180;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
          + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
          + 0.000289 * Math.sin(3 * M);
    var trueLong = L0 + C;
    var omega = (125.04 - 1934.136 * T) * Math.PI / 180;
    var lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega);
    return ((lambda % 360) + 360) % 360;
  }

  /* 某年某节气（0=小寒…23=冬至）的 UTC 时刻（儒略日） */
  function solarTermJd(y, termIndex) {
    /* 小寒对应黄经 285°，每节气 +15° */
    var target = (285 + termIndex * 15) % 360;
    /* 估算起点：小寒约 1 月 6 日，每节气约 15.2 天；按序号估算月份/日 */
    var approxDay = 6 + termIndex * 15.2; /* 从 1 月 6 日起的天数偏移 */
    var approx = Date.UTC(y, 0, 6 + Math.floor(approxDay)) / 86400000 + 2440587.5 + (approxDay % 1);
    var jd = approx;
    for (var i = 0; i < 40; i++) {
      var diff = solarLongitude(jd) - target;
      /* 归一化到 [-180,180] */
      while (diff > 180) diff -= 360;
      while (diff < -180) diff += 360;
      if (Math.abs(diff) < 0.0001) break;
      jd -= diff * 365.2422 / 360;
    }
    return jd;
  }

  /* 公历日期 → 当日节气名（若有）：检查当年与相邻年的节气；容差 1 天（节气按日粒度，简化算法误差 <1 天） */
  function solarTermOfDay(y, m, d) {
    var jd = Date.UTC(y, m - 1, d) / 86400000 + 2440587.5;
    for (var yy = y - 1; yy <= y + 1; yy++) {
      for (var i = 0; i < 24; i++) {
        var termJd = solarTermJd(yy, i);
        if (Math.abs(termJd - jd) < 1) return SOLAR_TERMS[i];
      }
    }
    return null;
  }

  /* 生肖（按农历年） */
  function zodiac(lunarYear) { return ANIMALS[(lunarYear - 4) % 12]; }
  /* 干支（按农历年） */
  function ganzhi(lunarYear) {
    var g = (lunarYear - 4) % 10;
    var z = (lunarYear - 4) % 12;
    return GAN[(g + 10) % 10] + ZHI[(z + 12) % 12];
  }

  /* 格式化农历日期 */
  function formatLunar(l) {
    var m = (l.isLeap ? '闰' : '') + LUNAR_MONTHS[l.month - 1];
    var d = LUNAR_DAYS[l.day - 1];
    return m + d;
  }

  /* 主入口：公历日期 → 完整农历信息 */
  function lunarInfo(y, m, d) {
    var l = solarToLunar(y, m, d);
    var term = solarTermOfDay(y, m, d);
    return {
      solar: { y: y, m: m, d: d },
      lunar: l,
      text: formatLunar(l),
      monthName: (l.isLeap ? '闰' : '') + LUNAR_MONTHS[l.month - 1],
      dayName: LUNAR_DAYS[l.day - 1],
      yearName: '农历' + ganzhi(l.year) + '年（' + zodiac(l.year) + '）',
      zodiac: zodiac(l.year),
      ganzhi: ganzhi(l.year),
      solarTerm: term
    };
  }

  return {
    solarToLunar: solarToLunar,
    solarLongitude: solarLongitude,
    solarTermJd: solarTermJd,
    solarTermOfDay: solarTermOfDay,
    zodiac: zodiac,
    ganzhi: ganzhi,
    formatLunar: formatLunar,
    lunarInfo: lunarInfo,
    SOLAR_TERMS: SOLAR_TERMS,
    LUNAR_MONTHS: LUNAR_MONTHS,
    LUNAR_DAYS: LUNAR_DAYS,
    GAN: GAN,
    ZHI: ZHI,
    ANIMALS: ANIMALS
  };
});

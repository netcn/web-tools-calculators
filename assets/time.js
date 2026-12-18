/* netcn 日期时间工具 · 8 个页面共用
   纯计算在 time-core.js；这里只负责表单、结果与实时更新。 */
(function () {
  'use strict';

  if (!window.NT || !window.NTTime) return;

  var T = window.NTTime;
  var configEl = document.getElementById('time-config');
  if (!configEl) return;

  var config;
  try { config = JSON.parse(configEl.textContent); } catch (e) { return; }
  if (!config || !config.tool) return;

  var tool = config.tool;
  var root = document.querySelector('[data-time-tool="' + tool + '"]');
  if (!root) return;

  var ZONES = [
    { id: 'Asia/Shanghai', zh: '上海', en: 'Shanghai' },
    { id: 'Asia/Hong_Kong', zh: '香港', en: 'Hong Kong' },
    { id: 'Asia/Taipei', zh: '台北', en: 'Taipei' },
    { id: 'Asia/Tokyo', zh: '东京', en: 'Tokyo' },
    { id: 'Asia/Seoul', zh: '首尔', en: 'Seoul' },
    { id: 'Asia/Singapore', zh: '新加坡', en: 'Singapore' },
    { id: 'Asia/Bangkok', zh: '曼谷', en: 'Bangkok' },
    { id: 'Asia/Kolkata', zh: '新德里', en: 'New Delhi' },
    { id: 'Asia/Dubai', zh: '迪拜', en: 'Dubai' },
    { id: 'Europe/London', zh: '伦敦', en: 'London' },
    { id: 'Europe/Paris', zh: '巴黎', en: 'Paris' },
    { id: 'Europe/Berlin', zh: '柏林', en: 'Berlin' },
    { id: 'Europe/Moscow', zh: '莫斯科', en: 'Moscow' },
    { id: 'America/New_York', zh: '纽约', en: 'New York' },
    { id: 'America/Chicago', zh: '芝加哥', en: 'Chicago' },
    { id: 'America/Denver', zh: '丹佛', en: 'Denver' },
    { id: 'America/Los_Angeles', zh: '洛杉矶', en: 'Los Angeles' },
    { id: 'America/Sao_Paulo', zh: '圣保罗', en: 'São Paulo' },
    { id: 'Australia/Sydney', zh: '悉尼', en: 'Sydney' },
    { id: 'Pacific/Auckland', zh: '奥克兰', en: 'Auckland' },
    { id: 'UTC', zh: 'UTC', en: 'UTC' }
  ];

  var MEETING_ZONES = ['Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Tokyo', 'Asia/Singapore', 'Asia/Dubai', 'Europe/London', 'Europe/Paris', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney'];

  function $(id) { return document.getElementById(id); }
  function lang() { return NT.getLang(); }
  function t(zh, en) { return NT.t(zh, en); }
  function isEn() { return lang() === 'en'; }

  function setText(id, value) {
    var el = $(id);
    if (el) el.textContent = value;
  }

  function setError(id, message) {
    var el = $(id);
    if (!el) return;
    if (message) {
      el.textContent = message;
      el.hidden = false;
    } else {
      el.textContent = '';
      el.hidden = true;
    }
  }

  function nowParts() {
    var d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes() };
  }

  function isoOf(o) { return T.formatISO(o); }

  function isoAdd(o, days) { return isoOf(T.addDays(o, days)); }

  function pad(n) { return T.pad(n); }

  function formatNumber(n) {
    return new Intl.NumberFormat(NT.locale(), { maximumFractionDigits: 0 }).format(n);
  }

  function fillZoneSelect(select, selected) {
    if (!select) return;
    select.innerHTML = ZONES.map(function (z) {
      return '<option value="' + z.id + '">' + z.zh + ' · ' + z.en + '</option>';
    }).join('');
    select.value = selected && ZONES.some(function (z) { return z.id === selected; }) ? selected : 'Asia/Shanghai';
  }

  function zoneById(id) {
    for (var i = 0; i < ZONES.length; i++) if (ZONES[i].id === id) return ZONES[i];
    return { id: id, zh: id, en: id };
  }

  function zoneName(id) {
    var z = zoneById(id);
    return isEn() ? z.en : z.zh;
  }

  function mdYmd(diff) {
    var parts = [];
    if (diff.years) parts.push(diff.years + (isEn() ? ' yr' : ' 年'));
    if (diff.months) parts.push(diff.months + (isEn() ? ' mo' : ' 个月'));
    parts.push(diff.days + (isEn() ? ' d' : ' 天'));
    return parts.join(isEn() ? ' ' : ' ');
  }

  /* ---------- 日期差 ---------- */
  function initDateDiff() {
    var start = $('startDate');
    var end = $('endDate');
    var include = $('includeEnd');
    if (!start || !end) return;

    var now = nowParts();
    if (!start.value) start.value = isoOf(now);
    if (!end.value) end.value = isoAdd(now, 30);

    function update() {
      var a = T.parseDate(start.value);
      var b = T.parseDate(end.value);
      if (!a || !b) {
        ['diffDays', 'diffWeeks', 'diffMonths', 'diffWorkdays', 'diffHours'].forEach(function (id) { setText(id, '—'); });
        setError('diffError', t('请输入有效的开始和结束日期。', 'Enter valid start and end dates.'));
        return;
      }
      setError('diffError', '');
      var extra = include && include.checked ? 1 : 0;
      var days = T.daysBetween(a, b) + extra;
      var abs = Math.abs(days);
      var weeks = Math.floor(abs / 7);
      var rest = abs % 7;
      var work = T.workingDays(a, b);
      if (extra && T.dayOfWeek(b) !== 0 && T.dayOfWeek(b) !== 6) work += 1;
      var diff = T.diffYMD(a, b);
      var sign = days < 0 ? '−' : '';

      setText('diffDays', sign + formatNumber(abs));
      setText('diffWeeks', sign + formatNumber(weeks) + (isEn() ? ' wk ' : ' 周 ') + rest + (isEn() ? ' d' : ' 天'));
      setText('diffMonths', sign + (diff.years ? diff.years + (isEn() ? ' yr ' : ' 年 ') : '') + (diff.months ? diff.months + (isEn() ? ' mo ' : ' 个月 ') : '') + diff.days + (isEn() ? ' d' : ' 天'));
      setText('diffWorkdays', sign + formatNumber(Math.abs(work)));
      setText('diffHours', sign + formatNumber(abs * 24));
    }

    [start, end].forEach(function (el) { el.addEventListener('input', update); });
    if (include) include.addEventListener('change', update);
    update();
  }

  /* ---------- 年龄 ---------- */
  function initAge() {
    var birth = $('birthDate');
    var asOf = $('asOfDate');
    if (!birth || !asOf) return;

    var now = nowParts();
    if (!birth.value) birth.value = '1990-01-01';
    if (!asOf.value) asOf.value = isoOf(now);

    function update() {
      var a = T.parseDate(birth.value);
      var b = T.parseDate(asOf.value);
      if (!a || !b) {
        setText('ageText', '—');
        ['ageDays', 'ageWeeks', 'nextBirthday', 'birthdayIn', 'birthWeekday'].forEach(function (id) { setText(id, '—'); });
        setError('ageError', t('请输入有效的出生日期和计算日期。', 'Enter valid birth and reference dates.'));
        return;
      }
      if (T.daysBetween(a, b) < 0) {
        setText('ageText', '—');
        setError('ageError', t('出生日期不能晚于计算日期。', 'The birth date cannot be later than the reference date.'));
        return;
      }
      setError('ageError', '');
      var diff = T.diffYMD(a, b);
      var total = T.daysBetween(a, b);
      var next = T.nextBirthday(a, b);
      var big = (isEn() ? '' : '') + diff.years + (isEn() ? ' yr ' : ' 岁 ') +
        diff.months + (isEn() ? ' mo ' : ' 个月 ') + diff.days + (isEn() ? ' d' : ' 天');
      setText('ageText', big.trim());
      setText('ageDays', formatNumber(total));
      setText('ageWeeks', formatNumber(Math.floor(total / 7)) + (isEn() ? ' wk ' : ' 周 ') + (total % 7) + (isEn() ? ' d' : ' 天'));
      setText('nextBirthday', T.formatDate(next.date, lang()) + ' · ' + T.weekdayName(next.date, lang()));
      setText('birthdayIn', formatNumber(next.days) + (isEn() ? ' days' : ' 天'));
      setText('birthWeekday', T.weekdayName(a, lang()));
    }

    [birth, asOf].forEach(function (el) { el.addEventListener('input', update); });
    update();
  }

  /* ---------- 时区换算 ---------- */
  function initTimezone() {
    var date = $('tzDate');
    var time = $('tzTime');
    var from = $('tzFrom');
    var to = $('tzTo');
    if (!date || !time || !from || !to) return;

    var now = nowParts();
    if (!date.value) date.value = isoOf(now);
    if (!time.value) time.value = pad(now.h) + ':' + pad(now.mi);
    fillZoneSelect(from, 'Asia/Shanghai');
    fillZoneSelect(to, 'America/New_York');

    function update() {
      var d = T.parseDate(date.value);
      var tm = /^(\d{2}):(\d{2})$/.exec(time.value || '');
      if (!d || !tm) {
        setText('tzTimeOut', '—');
        ['tzDateOut', 'tzOffsetOut', 'tzUtcOut', 'tzDiffOut'].forEach(function (id) { setText(id, '—'); });
        setError('tzError', t('请输入有效的日期和时间。', 'Enter a valid date and time.'));
        return;
      }
      setError('tzError', '');
      var h = +tm[1], mi = +tm[2];
      var utc = T.wallToUtc(d.y, d.m, d.d, h, mi, from.value);
      var p = T.zonedParts(utc, to.value);
      var targetDate = { y: p.y, m: p.m, d: p.d };
      var dayDiff = T.daysBetween(d, targetDate);
      var dayWord = dayDiff === 0 ? t('同日', 'same day') : dayDiff > 0 ? t('次日', 'next day') : t('前一日', 'previous day');
      var fromOffset = T.zoneOffsetMinutes(utc, from.value);
      var toOffset = T.zoneOffsetMinutes(utc, to.value);
      var diff = toOffset - fromOffset;

      setText('tzTimeOut', pad(p.h) + ':' + pad(p.mi));
      setText('tzDateOut', T.formatDate(targetDate, lang()) + ' · ' + T.weekdayName(targetDate, lang()) + ' · ' + dayWord);
      setText('tzOffsetOut', T.formatOffset(toOffset));
      setText('tzUtcOut', utc.toISOString().slice(0, 19).replace('T', ' ') + ' UTC');
      setText('tzDiffOut', (diff === 0 ? '' : diff > 0 ? '+' : '−') + Math.floor(Math.abs(diff) / 60) + (isEn() ? ' h ' : ' 小时 ') + pad(Math.abs(diff) % 60) + (isEn() ? ' min' : ' 分'));
      setText('tzFromName', zoneName(from.value));
      setText('tzToName', zoneName(to.value));
    }

    [date, time, from, to].forEach(function (el) {
      el.addEventListener('input', update);
      el.addEventListener('change', update);
    });
    update();
  }

  /* ---------- 会议时间 ---------- */
  function initMeeting() {
    var date = $('meetingDate');
    var time = $('meetingTime');
    var base = $('meetingBase');
    var body = $('meetingBody');
    if (!date || !time || !base || !body) return;

    var now = nowParts();
    if (!date.value) date.value = isoOf(now);
    if (!time.value) time.value = '09:00';
    fillZoneSelect(base, 'Asia/Shanghai');

    function update() {
      var d = T.parseDate(date.value);
      var tm = /^(\d{2}):(\d{2})$/.exec(time.value || '');
      if (!d || !tm) {
        body.innerHTML = '<tr><td colspan="4">' + t('请输入有效的日期和时间。', 'Enter a valid date and time.') + '</td></tr>';
        setError('meetingError', t('请输入有效的日期和时间。', 'Enter a valid date and time.'));
        return;
      }
      setError('meetingError', '');
      var utc = T.wallToUtc(d.y, d.m, d.d, +tm[1], +tm[2], base.value);
      var rows = [];
      var work = 0;
      MEETING_ZONES.forEach(function (id) {
        var p = T.zonedParts(utc, id);
        var target = { y: p.y, m: p.m, d: p.d };
        var dayDiff = T.daysBetween(d, target);
        var dayBadge = dayDiff === 0 ? '' : dayDiff > 0 ? t('次日', 'next day') : t('前一日', 'previous day');
        var isWork = p.h >= 9 && p.h < 18;
        if (isWork) work += 1;
        var zone = zoneById(id);
        rows.push('<tr class="' + (isWork ? 'is-work' : '') + '"><td><strong>' + (isEn() ? zone.en : zone.zh) + '</strong><span class="row-sub">' + id + '</span></td><td class="meeting-time">' + pad(p.h) + ':' + pad(p.mi) + '</td><td>' + (T.monthName(p.m, lang())) + ' ' + p.d + (dayBadge ? ' <span class="badge">' + dayBadge + '</span>' : '') + '</td><td>' + (isWork ? t('工作时间', 'Working hours') : t('非工作', 'Off hours')) + '</td></tr>');
      });
      body.innerHTML = rows.join('');
      setText('meetingCount', work + ' / ' + MEETING_ZONES.length);
      setText('meetingNote', isEn()
        ? work + ' of ' + MEETING_ZONES.length + ' cities are between 9:00 and 18:00. Highlight does not guarantee availability.'
        : MEETING_ZONES.length + ' 个城市中有 ' + work + ' 个处于 9:00–18:00。高亮不代表所有人都有空。');
    }

    [date, time, base].forEach(function (el) {
      el.addEventListener('input', update);
      el.addEventListener('change', update);
    });
    update();
  }

  /* ---------- 倒计时 ---------- */
  function initCountdown() {
    var target = $('countdownTarget');
    var name = $('countdownName');
    if (!target) return;

    if (!target.value) {
      var n = new Date();
      n.setDate(n.getDate() + 7);
      n.setHours(9, 0, 0, 0);
      target.value = n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()) + 'T09:00';
    }

    function tick() {
      var targetDate = new Date(target.value);
      if (isNaN(targetDate.getTime())) {
        setText('countdownText', '—');
        ['countdownTargetText', 'countdownWeekday', 'countdownHours', 'countdownState'].forEach(function (id) { setText(id, '—'); });
        setError('countdownError', t('请输入有效的目标日期时间。', 'Enter a valid target date and time.'));
        return;
      }
      setError('countdownError', '');
      var diff = targetDate.getTime() - Date.now();
      var past = diff < 0;
      var abs = Math.abs(diff);
      var days = Math.floor(abs / 86400000);
      var hours = Math.floor(abs % 86400000 / 3600000);
      var minutes = Math.floor(abs % 3600000 / 60000);
      var seconds = Math.floor(abs % 60000 / 1000);

      setText('countdownText', (past ? '−' : '') + days + (isEn() ? ' d ' : ' 天 ') + pad(hours) + ':' + pad(minutes) + ':' + pad(seconds));
      var datePart = { y: targetDate.getFullYear(), m: targetDate.getMonth() + 1, d: targetDate.getDate() };
      setText('countdownTargetText', T.formatDate(datePart, lang()) + ' ' + pad(targetDate.getHours()) + ':' + pad(targetDate.getMinutes()));
      setText('countdownWeekday', T.weekdayName(datePart, lang()));
      setText('countdownHours', formatNumber(Math.floor(abs / 3600000)));
      setText('countdownState', past ? t('目标已过去', 'Target passed') : t('倒计时中', 'Counting down'));
      setText('countdownNameOut', name && name.value.trim() ? name.value.trim() : t('我的倒计时', 'My countdown'));
    }

    target.addEventListener('input', tick);
    if (name) name.addEventListener('input', tick);
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Unix 时间戳 ---------- */
  function initTimestamp() {
    var nowOut = $('tsNow');
    var input = $('tsInput');
    var unit = $('tsUnit');
    var dtInput = $('dtInput');
    if (!input || !unit) return;

    if (dtInput && !dtInput.value) {
      var n = new Date();
      dtInput.value = n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()) + 'T' + pad(n.getHours()) + ':' + pad(n.getMinutes());
    }

    function tickNow() {
      setText('tsNow', String(Math.floor(Date.now() / 1000)));
    }

    function updateTs() {
      var raw = input.value.trim();
      if (!raw) {
        ['tsLocal', 'tsUtc', 'tsIso'].forEach(function (id) { setText(id, '—'); });
        setError('tsError', t('输入时间戳后显示日期。', 'Enter a timestamp to see the date.'));
        return;
      }
      var value = parseFloat(raw);
      if (!isFinite(value)) {
        setError('tsError', t('请输入数字时间戳。', 'Enter a numeric timestamp.'));
        return;
      }
      var ms = unit.value === 'ms' ? value : value * 1000;
      var d = new Date(ms);
      if (isNaN(d.getTime())) {
        setError('tsError', t('时间戳超出可表示范围。', 'The timestamp is out of range.'));
        return;
      }
      setError('tsError', '');
      setText('tsLocal', d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()));
      setText('tsUtc', d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + ' UTC');
      setText('tsIso', d.toISOString());
    }

    function updateDt() {
      if (!dtInput) return;
      var d = new Date(dtInput.value);
      if (isNaN(d.getTime())) {
        setText('dtOutputSec', '—');
        setText('dtOutputMs', '—');
        setError('dtError', t('请输入有效的日期时间。', 'Enter a valid date and time.'));
        return;
      }
      setError('dtError', '');
      setText('dtOutputSec', String(Math.floor(d.getTime() / 1000)));
      setText('dtOutputMs', String(d.getTime()));
    }

    input.addEventListener('input', updateTs);
    if (unit) unit.addEventListener('change', updateTs);
    if (dtInput) dtInput.addEventListener('input', updateDt);

    var useNow = $('tsUseNow');
    if (useNow) {
      useNow.addEventListener('click', function () {
        var sec = Math.floor(Date.now() / 1000);
        input.value = unit.value === 'ms' ? String(sec * 1000) : String(sec);
        if (dtInput) {
          var d = new Date();
          dtInput.value = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        }
        updateTs();
        updateDt();
      });
    }

    tickNow();
    setInterval(tickNow, 1000);
    updateTs();
    updateDt();
  }

  /* ---------- 周数 ---------- */
  function initWeekNumber() {
    var date = $('weekDate');
    if (!date) return;
    if (!date.value) date.value = isoOf(nowParts());

    function update() {
      var d = T.parseDate(date.value);
      if (!d) {
        setText('weekNumber', '—');
        ['weekYear', 'weekRange', 'weekWeekday', 'weekDayOfYear', 'weekQuarter'].forEach(function (id) { setText(id, '—'); });
        setError('weekError', t('请输入有效日期。', 'Enter a valid date.'));
        return;
      }
      setError('weekError', '');
      var iso = T.isoWeek(d);
      var start = T.weekStart(d, 1);
      var end = T.addDays(start, 6);
      setText('weekNumber', (isEn() ? 'Week ' : '第 ') + iso.week + (isEn() ? '' : ' 周'));
      setText('weekYear', String(iso.year));
      setText('weekRange', T.formatDate(start, lang()) + (isEn() ? ' – ' : ' 至 ') + T.formatDate(end, lang()));
      setText('weekWeekday', T.weekdayName(d, lang()));
      setText('weekDayOfYear', String(T.dayOfYear(d)));
      setText('weekQuarter', 'Q' + Math.floor((d.m - 1) / 3 + 1));
    }

    date.addEventListener('input', update);
    update();
  }

  /* ---------- 一年第几天 ---------- */
  function initDayOfYear() {
    var date = $('doyDate');
    if (!date) return;
    if (!date.value) date.value = isoOf(nowParts());

    function update() {
      var d = T.parseDate(date.value);
      if (!d) {
        setText('doyNumber', '—');
        ['doyRemaining', 'doyProgress', 'doyWeek', 'doyQuarter'].forEach(function (id) { setText(id, '—'); });
        setError('doyError', t('请输入有效日期。', 'Enter a valid date.'));
        return;
      }
      setError('doyError', '');
      var total = T.isLeap(d.y) ? 366 : 365;
      var day = T.dayOfYear(d);
      var percent = day / total * 100;
      var bar = $('doyBar');
      setText('doyNumber', (isEn() ? 'Day ' : '第 ') + day + (isEn() ? '' : ' 天'));
      setText('doyRemaining', String(total - day));
      setText('doyProgress', percent.toFixed(1) + '%');
      setText('doyWeek', 'W' + T.isoWeek(d).week);
      setText('doyQuarter', 'Q' + Math.floor((d.m - 1) / 3 + 1));
      setText('doyTotal', String(total));
      if (bar) bar.style.width = Math.max(0, Math.min(100, percent)).toFixed(2) + '%';
    }

    date.addEventListener('input', update);
    update();
  }

  function initDateAdd() {
    var base = $('dateAddBase');
    if (!base) return;
    if (!base.value) base.value = isoOf(nowParts());
    function update() {
      var start = T.parseDate(base.value);
      if (!start) {
        setText('dateAddResult', '—');
        setError('dateAddError', t('请输入有效的起始日期。', 'Enter a valid start date.'));
        return;
      }
      setError('dateAddError', '');
      var years = parseInt($('dateAddYears').value, 10) || 0;
      var months = parseInt($('dateAddMonths').value, 10) || 0;
      var weeks = parseInt($('dateAddWeeks').value, 10) || 0;
      var days = parseInt($('dateAddDays').value, 10) || 0;
      var result = T.addDays(T.addMonths(start, years * 12 + months), weeks * 7 + days);
      var iso = T.isoWeek(result);
      setText('dateAddResult', T.formatDate(result, lang()) + ' · ' + T.weekdayName(result, lang()));
      setText('dateAddWeekday', T.weekdayName(result, lang()));
      setText('dateAddWeek', iso.year + ' W' + iso.week);
      var diff = T.daysBetween(nowParts(), result);
      setText('dateAddShift', (diff > 0 ? '+' : '') + diff + t(' 天', ' days'));
    }
    ['dateAddBase', 'dateAddYears', 'dateAddMonths', 'dateAddWeeks', 'dateAddDays'].forEach(function (id) {
      var el = $(id);
      if (el) { el.addEventListener('input', update); el.addEventListener('change', update); }
    });
    update();
  }

  function initDuration() {
    var start = $('durStart');
    var end = $('durEnd');
    if (!start || !end) return;
    if (!start.value) {
      var n = new Date();
      start.value = n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()) + 'T09:00';
    }
    if (!end.value) {
      var m = new Date();
      end.value = m.getFullYear() + '-' + pad(m.getMonth() + 1) + '-' + pad(m.getDate()) + 'T17:00';
    }
    function update() {
      var a = new Date(start.value);
      var b = new Date(end.value);
      if (isNaN(a.getTime()) || isNaN(b.getTime())) {
        setText('durText', '—');
        setError('durError', t('请输入有效的开始和结束时间。', 'Enter valid start and end times.'));
        return;
      }
      setError('durError', '');
      var diff = b.getTime() - a.getTime();
      var sign = diff < 0 ? '−' : '';
      var abs = Math.abs(diff);
      var days = Math.floor(abs / 86400000);
      var hours = Math.floor(abs % 86400000 / 3600000);
      var minutes = Math.floor(abs % 3600000 / 60000);
      setText('durText', sign + days + (isEn() ? ' d ' : ' 天 ') + hours + (isEn() ? ' h ' : ' 小时 ') + minutes + (isEn() ? ' min' : ' 分'));
      setText('durDays', sign + (abs / 86400000).toFixed(2));
      setText('durHours', sign + (abs / 3600000).toFixed(2));
      setText('durMinutes', sign + Math.round(abs / 60000));
    }
    [start, end].forEach(function (el) { el.addEventListener('input', update); el.addEventListener('change', update); });
    update();
  }

  function initLunar() {
    var dateEl = $('lunarDate');
    var goEl = $('lunarGo');
    if (!dateEl || !goEl || !window.NTLunar) return;
    var L = window.NTLunar;
    function update() {
      var v = dateEl.value;
      if (!v) { setError('lunarError', t('请选择日期。', 'Pick a date.')); return; }
      var parts = v.split('-');
      if (parts.length !== 3) { setError('lunarError', t('日期格式无效。', 'Invalid date.')); return; }
      var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10), d = parseInt(parts[2], 10);
      if (isNaN(y) || isNaN(m) || isNaN(d)) { setError('lunarError', t('日期无效。', 'Invalid date.')); return; }
      setError('lunarError', '');
      var info = L.lunarInfo(y, m, d);
      setText('lunarText', info.yearName);
      setText('lunarDateText', info.text);
      setText('lunarTerm', info.solarTerm || (isEn() ? '—' : '无'));
      setText('lunarZodiac', info.zodiac);
      setText('lunarGanzhi', info.ganzhi);
    }
    goEl.addEventListener('click', update);
    dateEl.addEventListener('change', update);
    /* 默认今天 */
    var now = new Date();
    dateEl.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    update();
  }

  var init = {
    'date-diff': initDateDiff,
    'age': initAge,
    'timezone': initTimezone,
    'meeting': initMeeting,
    'countdown': initCountdown,
    'timestamp': initTimestamp,
    'week-number': initWeekNumber,
    'day-of-year': initDayOfYear,
    'date-add': initDateAdd,
    'duration': initDuration,
    'lunar-calendar': initLunar
  };

  if (init[tool]) init[tool]();
})();

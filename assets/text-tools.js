/* netcn 文本工具 · 10 个页面共用；全部在浏览器本地处理 */
(function () {
  'use strict';

  if (!window.NT) return;

  var configEl = document.getElementById('text-config');
  if (!configEl) return;
  var config;
  try { config = JSON.parse(configEl.textContent); } catch (e) { return; }
  if (!config || !config.tool) return;

  var tool = config.tool;
  var root = document.querySelector('[data-text-tool="' + tool + '"]');
  if (!root) return;

  function $(id) { return document.getElementById(id); }
  function t(zh, en) { return NT.t(zh, en); }
  function setText(id, value) {
    var el = $(id);
    if (el) el.textContent = value;
  }
  function setError(id, message) {
    var el = $(id);
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }
  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function copyText(text, button) {
    var label = button ? button.querySelector('span') : null;
    function done() {
      if (!button) return;
      var old = button.textContent;
      button.textContent = t('已复制', 'Copied');
      setTimeout(function () { button.textContent = old; }, 1400);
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
  }

  /* ---------- 字数统计 ---------- */
  function initWordCount() {
    var input = $('wcInput');
    if (!input) return;
    function update() {
      var value = input.value;
      var chars = Array.from(value).length;
      var noSpace = Array.from(value.replace(/\s/g, '')).length;
      var words = (value.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
      var lines = value ? value.split(/\n/).length : 0;
      var cjk = (value.match(/[\u4e00-\u9fff]/g) || []).length;
      var minutes = cjk / 500 + words / 200;
      setText('wcChars', new Intl.NumberFormat(NT.locale()).format(chars));
      setText('wcCharsNoSpace', new Intl.NumberFormat(NT.locale()).format(noSpace));
      setText('wcWords', new Intl.NumberFormat(NT.locale()).format(words));
      setText('wcLines', new Intl.NumberFormat(NT.locale()).format(lines));
      setText('wcReading', minutes === 0 ? '0' : minutes < 1 ? '<1' : String(Math.ceil(minutes)));
    }
    input.addEventListener('input', update);
    update();
  }

  /* ---------- 大小写 ---------- */
  function initCase() {
    var input = $('caseInput');
    var output = $('caseOutput');
    if (!input || !output) return;

    function titleCase(value) {
      var small = /^(a|an|and|as|at|but|by|for|from|in|into|nor|of|on|or|over|per|the|to|up|via|with)$/i;
      return value.split(/\n/).map(function (line) {
        var lower = line.toLowerCase();
        return lower.replace(/[A-Za-z][A-Za-z'’-]*/g, function (word, offset, whole) {
          var first = whole.slice(0, offset).trim() === '';
          var last = whole.slice(offset + word.length).trim() === '';
          if (!first && !last && small.test(word)) return word;
          return word.charAt(0).toUpperCase() + word.slice(1);
        });
      }).join('\n');
    }

    function render(mode) {
      var value = input.value;
      if (mode === 'upper') output.value = value.toUpperCase();
      else if (mode === 'lower') output.value = value.toLowerCase();
      else if (mode === 'title') output.value = titleCase(value);
      else output.value = value.toLowerCase().replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, function (m) {
        return m.toUpperCase();
      });
    }

    root.querySelectorAll('[data-case]').forEach(function (button) {
      button.addEventListener('click', function () { render(button.getAttribute('data-case')); });
    });
    var copy = $('caseCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.value, copy); });
  }

  /* ---------- JSON ---------- */
  function initJson() {
    var input = $('jsonInput');
    var output = $('jsonOutput');
    var indent = $('jsonIndent');
    if (!input || !output) return;

    function run(mode) {
      var raw = input.value.trim();
      if (!raw) {
        output.textContent = '';
        setError('jsonError', t('请输入 JSON。', 'Enter JSON.'));
        return;
      }
      var parsed;
      try { parsed = JSON.parse(raw); }
      catch (e) {
        output.textContent = '';
        setError('jsonError', t('JSON 无效：', 'Invalid JSON: ') + e.message);
        return;
      }
      setError('jsonError', '');
      if (mode === 'validate') {
        output.textContent = t('✓ JSON 语法有效', '✓ Valid JSON syntax');
        return;
      }
      var spaces = mode === 'minify' ? 0 : parseInt(indent ? indent.value : '2', 10);
      output.textContent = JSON.stringify(parsed, null, spaces);
    }

    root.querySelectorAll('[data-json]').forEach(function (button) {
      button.addEventListener('click', function () { run(button.getAttribute('data-json')); });
    });
    if (indent) indent.addEventListener('change', function () { run('format'); });
    var copy = $('jsonCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.textContent, copy); });
  }

  /* ---------- JSON ↔ CSV ---------- */
  function parseCsv(text) {
    var rows = [];
    var row = [];
    var field = '';
    var quoted = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else quoted = false;
        } else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (ch !== '\r') field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1 || (r[0] && r[0].trim() !== ''); });
  }

  function csvCell(value) {
    var s = value == null ? '' : String(value);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function initJsonCsv() {
    var input = $('jcInput');
    var output = $('jcOutput');
    if (!input || !output) return;

    function json2csv() {
      var parsed;
      try { parsed = JSON.parse(input.value); }
      catch (e) {
        output.value = '';
        setError('jcError', t('JSON 无效：', 'Invalid JSON: ') + e.message);
        return;
      }
      if (!Array.isArray(parsed) || !parsed.length) {
        output.value = '';
        setError('jcError', t('JSON 顶层必须是非空数组。', 'The JSON top level must be a non-empty array.'));
        return;
      }
      if (parsed.some(function (item) { return !item || typeof item !== 'object' || Array.isArray(item); })) {
        output.value = '';
        setError('jcError', t('数组中的每一项都必须是对象。', 'Every item in the array must be an object.'));
        return;
      }
      var headers = [];
      parsed.forEach(function (item) {
        Object.keys(item).forEach(function (key) { if (headers.indexOf(key) === -1) headers.push(key); });
      });
      var lines = [headers.map(csvCell).join(',')];
      parsed.forEach(function (item) {
        lines.push(headers.map(function (key) {
          var value = item[key];
          if (value && typeof value === 'object') return csvCell(JSON.stringify(value));
          return csvCell(value);
        }).join(','));
      });
      output.value = lines.join('\n');
      setError('jcError', '');
    }

    function csv2json() {
      var rows = parseCsv(input.value);
      if (rows.length < 2) {
        output.value = '';
        setError('jcError', t('CSV 至少需要表头和一行数据。', 'CSV needs a header row and at least one data row.'));
        return;
      }
      var headers = rows[0].map(function (h) { return h.trim(); });
      var result = rows.slice(1).map(function (row) {
        var item = {};
        headers.forEach(function (key, index) { item[key || ('column' + (index + 1))] = row[index] == null ? '' : row[index]; });
        return item;
      });
      output.value = JSON.stringify(result, null, 2);
      setError('jcError', '');
    }

    root.querySelectorAll('[data-jc]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (button.getAttribute('data-jc') === 'json2csv') json2csv();
        else csv2json();
      });
    });
    var copy = $('jcCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.value, copy); });
  }

  /* ---------- Base64 ---------- */
  function initBase64() {
    var input = $('b64Input');
    var output = $('b64Output');
    if (!input || !output) return;

    function encode() {
      try {
        var bytes = new TextEncoder().encode(input.value);
        var binary = '';
        for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        output.value = btoa(binary);
        setError('b64Error', '');
      } catch (e) {
        output.value = '';
        setError('b64Error', t('编码失败：', 'Encoding failed: ') + e.message);
      }
    }

    function decode() {
      try {
        var clean = input.value.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
        while (clean.length % 4) clean += '=';
        var binary = atob(clean);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        output.value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        setError('b64Error', '');
      } catch (e) {
        output.value = '';
        setError('b64Error', t('解码失败：不是有效的 Base64 或不是 UTF-8 文本。', 'Decode failed: invalid Base64 or non-UTF-8 text.'));
      }
    }

    root.querySelectorAll('[data-b64]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (button.getAttribute('data-b64') === 'encode') encode();
        else decode();
      });
    });
    var copy = $('b64Copy');
    if (copy) copy.addEventListener('click', function () { copyText(output.value, copy); });
  }

  /* ---------- URL ---------- */
  function initUrl() {
    var input = $('urlInput');
    var output = $('urlOutput');
    if (!input || !output) return;

    function run(mode) {
      try {
        output.value = mode === 'encode' ? encodeURIComponent(input.value) : decodeURIComponent(input.value);
        setError('urlError', '');
      } catch (e) {
        output.value = '';
        setError('urlError', t('解码失败：包含无效的百分号编码。', 'Decode failed: invalid percent-encoding.'));
      }
    }

    root.querySelectorAll('[data-url]').forEach(function (button) {
      button.addEventListener('click', function () { run(button.getAttribute('data-url')); });
    });
    var copy = $('urlCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.value, copy); });
  }

  /* ---------- 哈希 ---------- */
  function initHash() {
    var input = $('hashInput');
    var algo = $('hashAlgo');
    var output = $('hashOutput');
    var runBtn = $('hashRun');
    if (!input || !algo || !output) return;

    async function run() {
      if (!window.crypto || !window.crypto.subtle) {
        setError('hashError', t('当前环境不支持 Web Crypto。请使用 HTTPS 或 localhost。', 'Web Crypto is unavailable. Use HTTPS or localhost.'));
        return;
      }
      try {
        var bytes = new TextEncoder().encode(input.value);
        var buffer = await crypto.subtle.digest(algo.value, bytes);
        output.textContent = Array.prototype.map.call(new Uint8Array(buffer), function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
        setError('hashError', '');
      } catch (e) {
        output.textContent = '';
        setError('hashError', t('计算失败：', 'Hash failed: ') + e.message);
      }
    }

    if (runBtn) runBtn.addEventListener('click', run);
    var copy = $('hashCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.textContent, copy); });
  }

  /* ---------- UUID ---------- */
  function initUuid() {
    var count = $('uuidCount');
    var upper = $('uuidUpper');
    var output = $('uuidOutput');
    var runBtn = $('uuidRun');
    if (!count || !output) return;

    function uuidv4() {
      if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
      var bytes = new Uint8Array(16);
      if (!window.crypto || !crypto.getRandomValues) throw new Error('no crypto');
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      var hex = Array.prototype.map.call(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    }

    function run() {
      try {
        var list = [];
        for (var i = 0; i < parseInt(count.value, 10); i++) {
          var value = uuidv4();
          list.push(upper && upper.checked ? value.toUpperCase() : value);
        }
        output.textContent = list.join('\n');
        setError('uuidError', '');
      } catch (e) {
        output.textContent = '';
        setError('uuidError', t('当前浏览器不支持安全随机数，无法生成 UUID。', 'This browser does not support secure random values, so UUIDs cannot be generated.'));
      }
    }

    if (runBtn) runBtn.addEventListener('click', run);
    var copy = $('uuidCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.textContent, copy); });
    run();
  }

  /* ---------- 正则 ---------- */
  function initRegex() {
    var pattern = $('regexPattern');
    var text = $('regexText');
    var output = $('regexOutput');
    if (!pattern || !text || !output) return;

    function run() {
      var flags = Array.prototype.map.call(root.querySelectorAll('.regex-flags input:checked'), function (x) { return x.value; }).join('');
      if (!pattern.value) {
        output.textContent = '';
        setText('regexCount', '0');
        setError('regexError', '');
        return;
      }
      var re;
      try { re = new RegExp(pattern.value, flags); }
      catch (e) {
        output.textContent = '';
        setText('regexCount', '0');
        setError('regexError', t('正则无效：', 'Invalid regex: ') + e.message);
        return;
      }
      setError('regexError', '');
      var source = text.value;
      var matches = [];
      if (flags.indexOf('g') !== -1) {
        var m;
        var guard = 0;
        re.lastIndex = 0;
        while ((m = re.exec(source)) !== null) {
          matches.push({ index: m.index, text: m[0] });
          if (m[0] === '') re.lastIndex += 1;
          if (++guard > 10000) break;
        }
      } else {
        var one = re.exec(source);
        if (one) matches.push({ index: one.index, text: one[0] });
      }
      setText('regexCount', String(matches.length));
      var html = '';
      var cursor = 0;
      matches.forEach(function (match) {
        if (match.index < cursor) return;
        html += escapeHtml(source.slice(cursor, match.index));
        if (match.text) html += '<mark class="match">' + escapeHtml(match.text) + '</mark>';
        else html += '<mark class="match match-zero">∅</mark>';
        cursor = match.index + match.text.length;
      });
      html += escapeHtml(source.slice(cursor));
      output.innerHTML = html;
    }

    pattern.addEventListener('input', run);
    text.addEventListener('input', run);
    root.querySelectorAll('.regex-flags input').forEach(function (box) { box.addEventListener('change', run); });
    run();
  }

  /* ---------- 文本对比 ---------- */
  function initDiff() {
    var a = $('diffA');
    var b = $('diffB');
    var output = $('diffOutput');
    var runBtn = $('diffRun');
    if (!a || !b || !output) return;

    function run() {
      var left = a.value.split(/\r?\n/);
      var right = b.value.split(/\r?\n/);
      if (left.length > 500 || right.length > 500) {
        setError('diffError', t('文本过长：请把每段控制在 500 行以内。', 'Text is too long: keep each side under 500 lines.'));
        output.textContent = '';
        return;
      }
      setError('diffError', '');
      var m = left.length, n = right.length;
      var dp = [];
      for (var i = 0; i <= m; i++) dp.push(new Uint32Array(n + 1));
      for (i = m - 1; i >= 0; i--) {
        for (var j = n - 1; j >= 0; j--) {
          dp[i][j] = left[i] === right[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
      var lines = [];
      i = 0;
      var j2 = 0;
      while (i < m && j2 < n) {
        if (left[i] === right[j2]) { lines.push(['same', left[i]]); i++; j2++; }
        else if (dp[i + 1][j2] >= dp[i][j2 + 1]) { lines.push(['del', left[i]]); i++; }
        else { lines.push(['add', right[j2]]); j2++; }
      }
      while (i < m) { lines.push(['del', left[i]]); i++; }
      while (j2 < n) { lines.push(['add', right[j2]]); j2++; }
      output.innerHTML = lines.map(function (line) {
        var sign = line[0] === 'add' ? '+' : line[0] === 'del' ? '−' : ' ';
        return '<span class="diff-line ' + line[0] + '">' + sign + ' ' + escapeHtml(line[1]) + '</span>';
      }).join('');
    }

    if (runBtn) runBtn.addEventListener('click', run);
    run();
  }

  function initDedupe() {
    var input = $('dedupeInput');
    var output = $('dedupeOutput');
    var run = $('dedupeRun');
    if (!input || !output || !run) return;
    run.addEventListener('click', function () {
      var ignoreCase = $('dedupeIgnoreCase') && $('dedupeIgnoreCase').checked;
      var trim = $('dedupeTrim') && $('dedupeTrim').checked;
      var seen = new Set();
      var lines = input.value.split(/\n/);
      var kept = [];
      lines.forEach(function (line) {
        var key = trim ? line.trim() : line;
        if (ignoreCase) key = key.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          kept.push(line);
        }
      });
      output.value = kept.join('\n');
      setText('dedupeStats', t('原 ' + lines.length + ' 行，保留 ' + kept.length + ' 行，删除 ' + (lines.length - kept.length) + ' 行。', lines.length + ' lines in, ' + kept.length + ' kept, ' + (lines.length - kept.length) + ' removed.'));
      setError('dedupeError', '');
    });
  }

  function initSort() {
    var input = $('sortInput');
    var output = $('sortOutput');
    var run = $('sortRun');
    if (!input || !output || !run) return;
    run.addEventListener('click', function () {
      var lines = input.value.split(/\n/);
      var mode = $('sortMode') ? $('sortMode').value : 'asc';
      if (mode === 'asc') lines.sort(function (a, b) { return a.localeCompare(b); });
      else if (mode === 'desc') lines.sort(function (a, b) { return b.localeCompare(a); });
      else if (mode === 'num') {
        lines.sort(function (a, b) {
          var na = parseFloat(a), nb = parseFloat(b);
          var fa = isFinite(na), fb = isFinite(nb);
          if (fa && fb) return na - nb;
          if (fa) return -1;
          if (fb) return 1;
          return a.localeCompare(b);
        });
      } else lines.sort(function (a, b) { return a.length - b.length || a.localeCompare(b); });
      output.value = lines.join('\n');
      setText('sortStats', t('共 ' + lines.length + ' 行。', lines.length + ' lines.'));
      setError('sortError', '');
    });
  }

  function initTrim() {
    var input = $('trimInput');
    var output = $('trimOutput');
    var run = $('trimRun');
    if (!input || !output || !run) return;
    run.addEventListener('click', function () {
      var lines = input.value.split(/\n/).map(function (line) {
        var value = line.trim();
        if ($('trimSpaces') && $('trimSpaces').checked) value = value.replace(/[ \t]+/g, ' ');
        return value;
      });
      if ($('trimLines') && $('trimLines').checked) {
        lines = lines.filter(function (line) { return line !== ''; });
      }
      output.value = lines.join('\n');
    });
  }

  function initReverse() {
    var input = $('reverseInput');
    var output = $('reverseOutput');
    if (!input || !output) return;
    root.querySelectorAll('[data-reverse]').forEach(function (button) {
      button.addEventListener('click', function () {
        var mode = button.getAttribute('data-reverse');
        var value = input.value;
        if (mode === 'chars') output.value = Array.from(value).reverse().join('');
        else if (mode === 'words') output.value = value.split(/\s+/).reverse().join(' ');
        else output.value = value.split(/\n/).reverse().join('\n');
      });
    });
  }

  function initSlug() {
    var input = $('slugInput');
    var output = $('slugOutput');
    if (!input || !output) return;
    function update() {
      var value = input.value.trim().toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '');
      output.textContent = value || '—';
    }
    input.addEventListener('input', update);
    var copy = $('slugCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.textContent, copy); });
    update();
  }

  function initLorem() {
    var output = $('loremOutput');
    var run = $('loremRun');
    if (!output || !run) return;
    var words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat'.split(' ');
    function sentence() {
      var count = 8 + secureRandom(10);
      var parts = [];
      for (var i = 0; i < count; i++) parts.push(words[secureRandom(words.length)]);
      var text = parts.join(' ');
      return text.charAt(0).toUpperCase() + text.slice(1) + '.';
    }
    run.addEventListener('click', function () {
      var count = Math.max(1, parseInt($('loremCount').value, 10) || 1);
      var type = $('loremType') ? $('loremType').value : 'paragraphs';
      var result = '';
      if (type === 'words') {
        var list = [];
        for (var i = 0; i < count; i++) list.push(words[secureRandom(words.length)]);
        result = list.join(' ');
      } else if (type === 'sentences') {
        var sentences = [];
        for (var j = 0; j < count; j++) sentences.push(sentence());
        result = sentences.join(' ');
      } else {
        var paragraphs = [];
        for (var k = 0; k < count; k++) {
          var parts = [];
          var n = 3 + secureRandom(4);
          for (var m = 0; m < n; m++) parts.push(sentence());
          paragraphs.push(parts.join(' '));
        }
        result = paragraphs.join('\n\n');
      }
      output.value = result;
    });
    var copy = $('loremCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.value, copy); });
  }

  function secureRandom(max) {
    if (!window.crypto || !crypto.getRandomValues) return Math.floor(Math.random() * max);
    var arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % max;
  }

  function initPassword() {
    var output = $('pwOutput');
    var run = $('pwRun');
    if (!output || !run) return;
    var length = $('pwLength');
    if (length) length.addEventListener('input', function () { setText('pwLengthVal', length.value); });
    run.addEventListener('click', function () {
      var len = parseInt($('pwLength').value, 10) || 16;
      var count = Math.max(1, Math.min(20, parseInt($('pwCount').value, 10) || 1));
      var sets = [];
      if ($('pwLower') && $('pwLower').checked) sets.push('abcdefghijkmnopqrstuvwxyz');
      if ($('pwUpper') && $('pwUpper').checked) sets.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
      if ($('pwDigits') && $('pwDigits').checked) sets.push('23456789');
      if ($('pwSymbols') && $('pwSymbols').checked) sets.push('!@#$%^&*()-_=+[]{};:,.?');
      if (!sets.length) {
        setError('pwError', t('请至少选择一种字符类型。', 'Choose at least one character type.'));
        return;
      }
      setError('pwError', '');
      var pool = sets.join('');
      var results = [];
      for (var c = 0; c < count; c++) {
        var chars = sets.map(function (set) { return set[secureRandom(set.length)]; });
        while (chars.length < len) chars.push(pool[secureRandom(pool.length)]);
        for (var i = chars.length - 1; i > 0; i--) {
          var j = secureRandom(i + 1);
          var temp = chars[i]; chars[i] = chars[j]; chars[j] = temp;
        }
        results.push(chars.join(''));
      }
      output.value = results.join('\n');
    });
    var copy = $('pwCopy');
    if (copy) copy.addEventListener('click', function () { copyText(output.value, copy); });
  }

  function initPasswordStrength() {
    var input = $('pwsInput');
    if (!input || !$('pwsBits')) return;
    function update() {
      var value = input.value;
      var pool = 0;
      if (/[a-z]/.test(value)) pool += 26;
      if (/[A-Z]/.test(value)) pool += 26;
      if (/[0-9]/.test(value)) pool += 10;
      if (/[^a-zA-Z0-9]/.test(value)) pool += 33;
      var bits = value.length && pool ? value.length * Math.log2(pool) : 0;
      var label = bits < 40 ? t('较弱', 'Weak') : bits < 60 ? t('一般', 'Fair') : bits < 80 ? t('较强', 'Strong') : t('很强', 'Very strong');
      var seconds = Math.pow(2, Math.max(0, bits - 1)) / 1e10;
      var crack;
      if (seconds < 1) crack = '<1 s';
      else if (seconds < 3600) crack = Math.round(seconds) + ' s';
      else if (seconds < 86400) crack = (seconds / 3600).toFixed(1) + ' h';
      else if (seconds < 31557600) crack = (seconds / 86400).toFixed(1) + ' d';
      else crack = (seconds / 31557600).toFixed(1) + ' y';
      setText('pwsBits', bits.toFixed(1));
      setText('pwsLabel', label);
      setText('pwsCharset', String(pool));
      setText('pwsCrack', crack);
    }
    input.addEventListener('input', update);
    update();
  }

  function initRoman() {
    var input = $('romanInput');
    var output = $('romanOutput');
    var run = $('romanRun');
    if (!input || !output || !run) return;
    var map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    function toRoman(n) {
      var result = '';
      map.forEach(function (pair) {
        while (n >= pair[0]) { result += pair[1]; n -= pair[0]; }
      });
      return result;
    }
    function fromRoman(text) {
      var upper = text.toUpperCase();
      if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(upper) || !upper) return null;
      var values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
      var total = 0;
      for (var i = 0; i < upper.length; i++) {
        var current = values[upper[i]];
        var next = values[upper[i + 1]] || 0;
        total += current < next ? -current : current;
      }
      return total;
    }
    run.addEventListener('click', function () {
      var mode = $('romanMode') ? $('romanMode').value : 'toRoman';
      setError('romanError', '');
      if (mode === 'toRoman') {
        var n = parseInt(input.value, 10);
        if (!isFinite(n) || n < 1 || n > 3999) {
          setError('romanError', t('请输入 1–3999 的整数。', 'Enter an integer from 1 to 3999.'));
          output.textContent = '—';
          return;
        }
        output.textContent = toRoman(n);
      } else {
        var value = fromRoman(input.value.trim());
        if (value == null) {
          setError('romanError', t('请输入有效的罗马数字。', 'Enter a valid Roman numeral.'));
          output.textContent = '—';
          return;
        }
        output.textContent = String(value);
      }
    });
  }

  function initMorse() {
    var input = $('morseInput');
    var output = $('morseOutput');
    if (!input || !output) return;
    var map = {
      A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
      K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
      U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
      0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
      '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.'
    };
    var reverse = {};
    Object.keys(map).forEach(function (key) { reverse[map[key]] = key; });
    root.querySelectorAll('[data-morse]').forEach(function (button) {
      button.addEventListener('click', function () {
        var mode = button.getAttribute('data-morse');
        setError('morseError', '');
        if (mode === 'encode') {
          var text = input.value.toUpperCase();
          var encoded = text.split(/\s+/).map(function (word) {
            return Array.from(word).map(function (ch) { return map[ch] || '?'; }).join(' ');
          }).join(' / ');
          output.value = encoded;
        } else {
          var decoded = input.value.replace(/·/g, '.').replace(/—/g, '-').split(/\s*\/\s*/).map(function (word) {
            return word.trim().split(/\s+/).map(function (code) { return reverse[code] || '?'; }).join('');
          }).join(' ');
          output.value = decoded;
        }
      });
    });
  }


  function initQr() {
    if (!$('qrGo')) return;
    function gen() {
      setError('qrError', '');
      var text = $('qrText').value.trim();
      if (!text) { setError('qrError', t('请输入文本', 'Enter text')); return; }
      try {
        var qr = qrcode(0, 'M');
        qr.addData(text);
        qr.make();
        var wrap = $('qrWrap');
        if (wrap) {
          var cell = qr.getModuleCount();
          var scale = Math.max(2, Math.floor(240 / cell));
          var svg = qr.createSvgTag({ cellSize: scale, margin: 2, scalable: true });
          wrap.innerHTML = svg;
          var svgEl = wrap.querySelector('svg');
          if (svgEl) { svgEl.setAttribute('width', '240'); svgEl.setAttribute('height', '240'); }
        }
        setText('qrVersion', String(qr.getModuleCount()));
        setText('qrEc', 'M');
      } catch (e) { setError('qrError', t('生成失败', 'Generation failed')); }
    }
    var goBtn = $('qrGo');
    if (goBtn) goBtn.addEventListener('click', gen);
    var pngBtn = $('qrPng');
    if (pngBtn) pngBtn.addEventListener('click', function () {
      var wrap = $('qrWrap');
      var svg = wrap && wrap.querySelector('svg');
      if (!svg) { setError('qrError', t('先生成二维码', 'Generate first')); return; }
      var svgStr = new XMLSerializer().serializeToString(svg);
      var img = new Image();
      img.onload = function () {
        var canvas = document.createElement('canvas');
        canvas.width = 480; canvas.height = 480;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 480, 480);
        ctx.drawImage(img, 0, 0, 480, 480);
        var a = document.createElement('a');
        a.download = 'qrcode.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      };
      img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgStr)));
    });
    var svgBtn = $('qrSvg');
    if (svgBtn) svgBtn.addEventListener('click', function () {
      var wrap = $('qrWrap');
      var svg = wrap && wrap.querySelector('svg');
      if (!svg) { setError('qrError', t('先生成二维码', 'Generate first')); return; }
      var svgStr = new XMLSerializer().serializeToString(svg);
      var blob = new Blob([svgStr], { type: 'image/svg+xml' });
      var a = document.createElement('a');
      a.download = 'qrcode.svg';
      a.href = URL.createObjectURL(blob);
      a.click();
    });
  }

  var init = {
    'word-count': initWordCount,
    'case': initCase,
    'json': initJson,
    'json-csv': initJsonCsv,
    'base64': initBase64,
    'url': initUrl,
    'hash': initHash,
    'uuid': initUuid,
    'regex': initRegex,
    'diff': initDiff,
    'dedupe': initDedupe,
    'sort-lines': initSort,
    'trim': initTrim,
    'reverse': initReverse,
    'slug': initSlug,
    'lorem': initLorem,
    'password': initPassword,
    'password-strength': initPasswordStrength,
    'roman': initRoman,
    'morse': initMorse,
    'qr-code': initQr
  };

  if (init[tool]) init[tool]();
})();

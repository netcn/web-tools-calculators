(function () {
  'use strict';

  var input = document.getElementById('searchInput');
  var results = document.getElementById('searchResults');
  var empty = document.getElementById('searchEmpty');
  var status = document.getElementById('searchStatus');
  var browse = document.getElementById('searchBrowse');
  if (!input || !results) return;

  var lang = (document.documentElement.lang || '').indexOf('zh') === 0 ? 'zh' : 'en';
  var isEn = lang === 'en';
  var index = null;
  var loaded = false;

  function setBrowse(show) {
    if (browse) browse.hidden = !show;
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setStatus(text) {
    if (status) status.textContent = text;
  }

  function loadIndex() {
    if (loaded) return Promise.resolve(index);
    return fetch('/search-index.json', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('index');
        return r.json();
      })
      .then(function (data) {
        index = data && Array.isArray(data.entries) ? data.entries : [];
        loaded = true;
        return index;
      });
  }

  function haystack(entry) {
    var b = entry[lang] || {};
    return [
      b.title || '',
      b.desc || '',
      (b.aliases || []).join(' ')
    ].join(' ').toLowerCase();
  }

  function render(entries, query) {
    var tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    var matches = entries.filter(function (entry) {
      var h = haystack(entry);
      return tokens.every(function (token) { return h.indexOf(token) !== -1; });
    }).sort(function (a, b) {
      if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
      var at = (a[lang] && a[lang].title) || '';
      var bt = (b[lang] && b[lang].title) || '';
      return at.localeCompare(bt);
    }).slice(0, 40);

    results.innerHTML = matches.map(function (entry) {
      var b = entry[lang] || {};
      var title = esc(b.title || '');
      var desc = esc(b.desc || '');
      if (entry.status === 'live' && b.url) {
        return '<a class="tool-card" href="' + esc(b.url) + '"><h3>' + title + '</h3><p>' + desc + '</p><div class="tool-foot"><span class="badge live">' + (isEn ? 'Live' : '可用') + '</span><span class="tool-arrow">→</span></div></a>';
      }
      return '<button class="tool-card is-soon" type="button" data-coming><h3>' + title + '</h3><p>' + desc + '</p><div class="tool-foot"><span class="badge soon">' + (isEn ? 'Planned' : '建设中') + '</span><span class="tool-arrow">→</span></div></button>';
    }).join('');

    setBrowse(false);
    if (empty) empty.classList.toggle('show', matches.length === 0);
    setStatus((isEn ? matches.length + ' result(s) for ' : '找到 ' + matches.length + ' 个结果：') + '“' + query + '”');
  }

  function run() {
    var query = (input.value || '').trim();
    if (!query) {
      results.innerHTML = '';
      if (empty) empty.classList.remove('show');
      setBrowse(true);
      setStatus(isEn ? 'Browse all tools below, or type a keyword to search.' : '下方可直接按分类浏览全部工具，输入关键词即可搜索。');
      return;
    }
    setBrowse(false);
    loadIndex().then(function (entries) {
      render(entries, query);
    }).catch(function () {
      results.innerHTML = '';
      if (empty) empty.classList.add('show');
      setStatus(isEn ? 'Search index could not be loaded. Try refreshing.' : '搜索索引加载失败，请刷新重试。');
    });
  }

  var q = '';
  try { q = new URLSearchParams(location.search).get('q') || ''; } catch (e) {}
  if (q) input.value = q;
  run();

  var timer = null;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  });
})();

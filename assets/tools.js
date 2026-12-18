(function () {
  'use strict';

  var root = document.documentElement;
  var LANG_KEY = 'lang';

  function getLang() {
    return root.lang && root.lang.indexOf('zh') === 0 ? 'zh' : 'en';
  }

  function t(zh, en) {
    return getLang() === 'zh' ? zh : en;
  }

  function locale() {
    return getLang() === 'zh' ? 'zh-CN' : 'en-US';
  }

  function applyLang(lang) {
    lang = lang === 'en' ? 'en' : 'zh';
    root.lang = lang === 'zh' ? 'zh-CN' : 'en';
    root.setAttribute('data-lang', lang);

    document.querySelectorAll('[data-zh]').forEach(function (el) {
      var value = el.getAttribute('data-' + lang);
      if (value != null) el.textContent = value;
    });

    document.querySelectorAll('[data-zh-ph]').forEach(function (el) {
      var value = el.getAttribute('data-' + lang + '-ph');
      if (value != null) el.setAttribute('placeholder', value);
    });

    document.querySelectorAll('[data-zh-aria]').forEach(function (el) {
      var value = el.getAttribute('data-' + lang + '-aria');
      if (value != null) el.setAttribute('aria-label', value);
    });

    var titleEl = document.querySelector('[data-title-zh]');
    if (titleEl) {
      var title = titleEl.getAttribute('data-title-' + lang);
      if (title) document.title = title;
    }

    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}

    document.dispatchEvent(new CustomEvent('nt:lang', { detail: { lang: lang } }));
  }

  // 主题由 netcn 壳层统一管理；这里只处理内容语言。
  // 壳层切换语言后会派发 ncn:lang，内容层跟着重渲染。
  document.addEventListener('ncn:lang', function (event) {
    applyLang(event && event.detail && event.detail.lang === 'en' ? 'en' : 'zh');
  });

  // 初次进入：先按本地记忆渲染，等壳层初始化后再对齐一次最终语言。
  var lang = '';
  try { lang = localStorage.getItem(LANG_KEY) || ''; } catch (e) {}
  if (lang !== 'zh' && lang !== 'en') {
    var query = (location.search.match(/[?&]lang=(zh|en)\b/) || [])[1];
    lang = query || 'zh';
  }
  applyLang(lang);

  // 壳层是明暗主题的唯一真源；这里只把最终状态同步到 <html> 与壳层按钮，
  // 防止旧缓存 / 跨站 cookie 造成“页面是深色、按钮却说切深色”的错位。
  function syncTheme(preferred) {
    var theme = preferred === 'dark' || preferred === 'light' ? preferred : '';
    if (!theme) {
      try {
        var m = (document.cookie || '').match(/(?:^|; )ncn_theme=(dark|light)/g);
        if (m && m.length) theme = m[m.length - 1].split('=')[1] || '';
      } catch (e) {}
    }
    if (theme !== 'dark' && theme !== 'light') {
      try { theme = localStorage.getItem('theme') || ''; } catch (e) {}
    }
    if (theme !== 'dark' && theme !== 'light') {
      theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    var btn = document.getElementById('ncTheme');
    if (btn) {
      btn.textContent = theme === 'dark' ? '☀' : '☾';
      btn.setAttribute('aria-label', getLang() === 'zh'
        ? (theme === 'dark' ? '切换为浅色' : '切换为深色')
        : (theme === 'dark' ? 'Switch to light' : 'Switch to dark'));
    }
    try { localStorage.setItem('theme', theme); } catch (e) {}
  }

  document.addEventListener('ncn:theme', function (event) {
    syncTheme(event && event.detail && event.detail.theme);
  });

  document.addEventListener('DOMContentLoaded', function () {
    applyLang((document.documentElement.lang || '').indexOf('zh') === 0 ? 'zh' : 'en');
    syncTheme();
  });

  // 生成页使用 /en/ 独立 URL；壳层语言按钮改为跳转到对应语言页，
  // 而不是只切 UI 文案。404/旧页面没有 data-alt-href 时保持原行为。
  var altHref = root.getAttribute('data-alt-href');
  var shellLangBtn = document.getElementById('ncLang');
  if (altHref && shellLangBtn) {
    shellLangBtn.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      location.href = altHref;
    }, true);
  }

  function showToast(message) {
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      el.classList.remove('show');
    }, 2800);
  }

  document.addEventListener('click', function (event) {
    var el = event.target.closest('[data-coming]');
    if (!el) return;
    event.preventDefault();
    showToast(t(
      '这个工具还在规划中。当前先看已开放的 3 个页面：首页、英寸/厘米、USD/CNY。',
      'This tool is planned. Start with the 3 live pages: home, inches/centimeters, and USD/CNY.'
    ));
  });

  var initialQ = '';
  try { initialQ = new URLSearchParams(location.search).get('q') || ''; } catch (e) {}
  var shellSearch = document.querySelector('.nc-search input');
  if (initialQ && shellSearch) shellSearch.value = initialQ;

  var search = document.getElementById('toolSearch');
  var grid = document.getElementById('toolGrid');
  if (search && grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-search]'));
    var empty = document.getElementById('emptyState');

    function applySearch() {
      var query = (search.value || '').trim().toLowerCase();
      var tokens = query ? query.split(/\s+/) : [];
      var visible = 0;
      cards.forEach(function (card) {
        var haystack = (card.getAttribute('data-search') || '').toLowerCase();
        var match = tokens.every(function (token) {
          return haystack.indexOf(token) !== -1;
        });
        card.hidden = !match;
        if (match) visible++;
      });
      if (empty) empty.classList.toggle('show', visible === 0);
    }

    if (initialQ) {
      search.value = initialQ;
      applySearch();
    }

    search.addEventListener('input', applySearch);
    search.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        search.value = '';
        applySearch();
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        var popular = document.getElementById('popular');
        if (popular) popular.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    var go = document.getElementById('searchGo');
    if (go) {
      go.addEventListener('click', function () {
        var popular = document.getElementById('popular');
        if (popular) popular.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    document.addEventListener('keydown', function (event) {
      var tag = document.activeElement ? document.activeElement.tagName : '';
      if (event.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) {
        event.preventDefault();
        search.focus();
      }
    });
  }

  window.NT = {
    getLang: getLang,
    locale: locale,
    t: t,
    applyLang: applyLang,
    toast: showToast
  };
})();

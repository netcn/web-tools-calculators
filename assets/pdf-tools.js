/* netcn PDF 工具 · 本地处理，依赖本地 pdf-lib（MIT） */
(function () {
  'use strict';

  if (!window.NT) return;

  var configEl = document.getElementById('pdf-config');
  if (!configEl) return;
  var config;
  try { config = JSON.parse(configEl.textContent); } catch (e) { return; }
  if (!config || !config.tool) return;

  var tool = config.tool;
  var root = document.querySelector('[data-pdf-tool="' + tool + '"]');
  if (!root) return;

  /* pdf-lib（~512 KB）不再随页面同步加载：悬停/聚焦/触摸工具区即预取，
     真正选择文件或开始处理时再 await，首屏省掉这条大脚本。 */
  var PDFDocument, degrees, StandardFonts, rgb, libPromise = null;
  function bindLib() {
    PDFDocument = PDFLib.PDFDocument;
    degrees = PDFLib.degrees;
    StandardFonts = PDFLib.StandardFonts;
    rgb = PDFLib.rgb;
  }
  function ensureLib() {
    if (window.PDFLib && PDFDocument) return Promise.resolve();
    if (libPromise) return libPromise;
    libPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = config.lib || '/assets/vendor/pdf-lib.min.js';
      s.async = true;
      s.onload = function () {
        if (!window.PDFLib) { libPromise = null; reject(new Error('pdf-lib')); return; }
        bindLib();
        resolve();
      };
      s.onerror = function () { libPromise = null; reject(new Error('pdf-lib')); };
      document.head.appendChild(s);
    });
    return libPromise;
  }
  function warmLib() { ensureLib().catch(function () {}); }
  root.addEventListener('pointerenter', warmLib, { once: true });
  root.addEventListener('focusin', warmLib, { once: true });
  root.addEventListener('touchstart', warmLib, { once: true, passive: true });

  function $(id) { return document.getElementById(id); }
  function t(zh, en) { return NT.t(zh, en); }
  function setText(id, value) { var el = $(id); if (el) el.textContent = value; }
  function setError(message) {
    var el = $('pdfError');
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }
  function formatBytes(bytes) {
    if (!isFinite(bytes)) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(2) + ' MB';
  }
  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function baseName(file) {
    return (file && file.name ? file.name : 'document').replace(/\.[^.]+$/, '');
  }

  var state = { blob: null, name: '', busy: false };
  var downloadBtn = $('pdfDownload');
  var runBtn = $('pdfRun');

  function setBusy(busy) {
    state.busy = busy;
    if (runBtn) {
      runBtn.disabled = busy;
      runBtn.classList.toggle('is-loading', busy);
    }
  }

  function result(blob, name, meta) {
    state.blob = blob;
    state.name = name;
    setText('pdfOutMeta', meta + ' · ' + formatBytes(blob.size));
    if (downloadBtn) downloadBtn.disabled = false;
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', function () {
      if (!state.blob) return;
      var url = URL.createObjectURL(state.blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = state.name || 'document.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }

  function parseRange(text, max) {
    var set = new Set();
    String(text || '').split(',').forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = /^(\d+)\s*-\s*(\d+)$/.exec(part);
      if (m) {
        var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
        if (a > b) { var tmp = a; a = b; b = tmp; }
        for (var i = Math.max(1, a); i <= Math.min(max, b); i++) set.add(i);
      } else if (/^\d+$/.test(part)) {
        var n = parseInt(part, 10);
        if (n >= 1 && n <= max) set.add(n);
      }
    });
    return Array.from(set).sort(function (x, y) { return x - y; });
  }

  function renderList(files, list) {
    if (!list) return;
    list.innerHTML = files.map(function (file, index) {
      return '<li><span class="file-name">' + escapeHtml(file.name) + '</span><span class="file-size">' + formatBytes(file.size) + '</span><span class="file-actions"><button type="button" data-move="up" data-i="' + index + '" aria-label="' + t('上移', 'Move up') + '">↑</button><button type="button" data-move="down" data-i="' + index + '" aria-label="' + t('下移', 'Move down') + '">↓</button><button type="button" data-remove="' + index + '" aria-label="' + t('移除', 'Remove') + '">×</button></span></li>';
    }).join('');
  }

  function bindList(files, list, onChange) {
    if (!list) return;
    list.addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (!button) return;
      var index = parseInt(button.getAttribute('data-i') || button.getAttribute('data-remove'), 10);
      if (button.hasAttribute('data-remove')) {
        files.splice(index, 1);
      } else if (button.getAttribute('data-move') === 'up' && index > 0) {
        var item = files.splice(index, 1)[0];
        files.splice(index - 1, 0, item);
      } else if (button.getAttribute('data-move') === 'down' && index < files.length - 1) {
        var down = files.splice(index, 1)[0];
        files.splice(index + 1, 0, down);
      }
      renderList(files, list);
      if (onChange) onChange();
    });
  }

  function pdfDocToBlob(doc) {
    return doc.save().then(function (bytes) {
      return new Blob([bytes], { type: 'application/pdf' });
    });
  }

  /* ---------- 合并 ---------- */
  function initMerge() {
    var input = $('pdfFiles');
    var list = $('pdfList');
    var files = [];
    if (!input || !list) return;

    input.addEventListener('change', function () {
      Array.prototype.forEach.call(input.files, function (file) {
        if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) files.push(file);
      });
      input.value = '';
      renderList(files, list);
      setError('');
    });
    bindList(files, list);

    var clear = $('pdfClear');
    if (clear) clear.addEventListener('click', function () {
      files.length = 0;
      renderList(files, list);
      setText('pdfOutMeta', '—');
      if (downloadBtn) downloadBtn.disabled = true;
      setText('pdfMeta', t('尚未选择文件', 'No file selected'));
    });

    if (runBtn) runBtn.addEventListener('click', async function () {
      if (state.busy) return;
      if (files.length < 2) {
        setError(t('请至少选择两个 PDF 文件。', 'Choose at least two PDF files.'));
        return;
      }
      setBusy(true);
      setError('');
      try {
        await ensureLib();
        var out = await PDFDocument.create();
        var total = 0;
        for (var i = 0; i < files.length; i++) {
          var doc = await PDFDocument.load(await files[i].arrayBuffer());
          var pages = await out.copyPages(doc, doc.getPageIndices());
          pages.forEach(function (page) { out.addPage(page); });
          total += pages.length;
        }
        var blob = await pdfDocToBlob(out);
        result(blob, 'merged-' + Date.now() + '.pdf', files.length + ' ' + t('个文件', 'files') + ' · ' + total + ' ' + t('页', 'pages'));
        setText('pdfMeta', files.length + ' ' + t('个文件 · ', 'files · ') + total + ' ' + t('页', 'pages'));
      } catch (e) {
        setError(t('合并失败：文件可能加密、损坏或过大。', 'Merge failed: a file may be encrypted, damaged or too large.'));
      } finally {
        setBusy(false);
      }
    });
  }

  /* ---------- 单文件工具 ---------- */
  function initSingle(mode) {
    var input = $('pdfFile');
    if (!input) return;
    var file = null;
    var pageCount = 0;

    input.addEventListener('change', async function () {
      file = input.files && input.files[0] || null;
      pageCount = 0;
      setError('');
      if (!file) {
        setText('pdfMeta', t('尚未选择文件', 'No file selected'));
        return;
      }
      try {
        await ensureLib();
        var doc = await PDFDocument.load(await file.arrayBuffer());
        pageCount = doc.getPageCount();
        setText('pdfMeta', file.name + ' · ' + pageCount + ' ' + t('页', 'pages') + ' · ' + formatBytes(file.size));
        if (mode === 'split' && !$('pdfRange').value) $('pdfRange').value = '1-' + pageCount;
        if (mode === 'remove') setError('');
      } catch (e) {
        setError(t('无法读取 PDF：可能加密或已损坏。', 'Could not read the PDF: it may be encrypted or damaged.'));
        setText('pdfMeta', file.name);
      }
    });

    if (runBtn) runBtn.addEventListener('click', async function () {
      if (state.busy) return;
      if (!file) {
        setError(t('请先选择一个 PDF 文件。', 'Choose a PDF file first.'));
        return;
      }
      setBusy(true);
      setError('');
      try {
        await ensureLib();
        var src = await PDFDocument.load(await file.arrayBuffer());
        var total = src.getPageCount();
        var out = await PDFDocument.create();

        if (mode === 'page-numbers') {
          var numberPages = await out.copyPages(src, src.getPageIndices());
          numberPages.forEach(function (page) { out.addPage(page); });
          var font = await out.embedFont(StandardFonts.Helvetica);
          var start = Math.max(1, parseInt(($('pdfStart') && $('pdfStart').value) || '1', 10) || 1);
          var position = ($('pdfPos') && $('pdfPos').value) || 'bc';
          var last = start + total - 1;
          out.getPages().forEach(function (page, index) {
            var text = (start + index) + ' / ' + last;
            var size = 10;
            var w = page.getWidth();
            var h = page.getHeight();
            var tw = font.widthOfTextAtSize(text, size);
            var x = position === 'br' ? w - 36 - tw : (w - tw) / 2;
            var y = position === 'tc' ? h - 36 : 24;
            page.drawText(text, { x: x, y: y, size: size, font: font, color: rgb(0.35, 0.35, 0.35) });
          });
          var numbered = await pdfDocToBlob(out);
          result(numbered, baseName(file) + '-numbered.pdf', total + ' ' + t('页', 'pages'));
        } else if (mode === 'watermark') {
          var markPages = await out.copyPages(src, src.getPageIndices());
          markPages.forEach(function (page) { out.addPage(page); });
          var markFont = await out.embedFont(StandardFonts.HelveticaBold);
          var markText = ($('pdfWmText') && $('pdfWmText').value) || 'CONFIDENTIAL';
          var opacity = parseInt(($('pdfWmOpacity') && $('pdfWmOpacity').value) || '15', 10) / 100;
          var markSize = parseInt(($('pdfWmSize') && $('pdfWmSize').value) || '48', 10);
          out.getPages().forEach(function (page) {
            var w = page.getWidth();
            var h = page.getHeight();
            var tw = markFont.widthOfTextAtSize(markText, markSize);
            page.drawText(markText, {
              x: Math.max(12, (w - tw) / 2),
              y: Math.max(12, (h - markSize) / 2),
              size: markSize,
              font: markFont,
              color: rgb(0.5, 0.5, 0.5),
              opacity: opacity,
              rotate: degrees(45)
            });
          });
          var marked = await pdfDocToBlob(out);
          result(marked, baseName(file) + '-watermark.pdf', total + ' ' + t('页', 'pages'));
        } else if (mode === 'rotate') {
          var angle = parseInt(($('pdfAngle') && $('pdfAngle').value) || '90', 10);
          var pages = await out.copyPages(src, src.getPageIndices());
          pages.forEach(function (page) {
            page.setRotation(degrees((page.getRotation().angle + angle) % 360));
            out.addPage(page);
          });
          var rotated = await pdfDocToBlob(out);
          result(rotated, baseName(file) + '-rotated.pdf', total + ' ' + t('页', 'pages') + ' · ' + angle + '°');
        } else {
          var range = parseRange($('pdfRange') && $('pdfRange').value, total);
          if (!range.length) {
            setError(t('页码范围无效，请检查页码。', 'Invalid page range; check the page numbers.'));
            setBusy(false);
            return;
          }
          if (mode === 'split') {
            var copied = await out.copyPages(src, range.map(function (n) { return n - 1; }));
            copied.forEach(function (page) { out.addPage(page); });
            var splitBlob = await pdfDocToBlob(out);
            result(splitBlob, baseName(file) + '-pages.pdf', range.length + ' ' + t('页', 'pages'));
          } else {
            var keep = [];
            for (var i = 1; i <= total; i++) if (range.indexOf(i) === -1) keep.push(i - 1);
            if (!keep.length) {
              setError(t('不能删除所有页面，至少保留一页。', 'You cannot delete every page; keep at least one.'));
              setBusy(false);
              return;
            }
            var keepPages = await out.copyPages(src, keep);
            keepPages.forEach(function (page) { out.addPage(page); });
            var removedBlob = await pdfDocToBlob(out);
            result(removedBlob, baseName(file) + '-removed.pdf', keep.length + ' ' + t('页', 'pages'));
          }
        }
      } catch (e) {
        setError(t('处理失败：文件可能加密、损坏或过大。', 'Processing failed: the file may be encrypted, damaged or too large.'));
      } finally {
        setBusy(false);
      }
    });
  }

  /* ---------- 图片转 PDF ---------- */
  function initImagesToPdf() {
    var input = $('pdfImages');
    var list = $('pdfList');
    var files = [];
    if (!input || !list) return;

    input.addEventListener('change', function () {
      Array.prototype.forEach.call(input.files, function (file) {
        if (/^image\//.test(file.type)) files.push(file);
      });
      input.value = '';
      renderList(files, list);
      setError('');
    });
    bindList(files, list);

    var clear = $('pdfClear');
    if (clear) clear.addEventListener('click', function () {
      files.length = 0;
      renderList(files, list);
      setText('pdfOutMeta', '—');
      if (downloadBtn) downloadBtn.disabled = true;
    });

    function loadImage(file) {
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () { resolve({ img: img, url: url }); };
        img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
        img.src = url;
      });
    }

    function imageJpeg(file) {
      return loadImage(file).then(function (item) {
        var canvas = document.createElement('canvas');
        canvas.width = item.img.naturalWidth;
        canvas.height = item.img.naturalHeight;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(item.img, 0, 0);
        URL.revokeObjectURL(item.url);
        return new Promise(function (resolve, reject) {
          canvas.toBlob(function (blob) {
            if (!blob) reject(new Error('encode'));
            else blob.arrayBuffer().then(resolve);
          }, 'image/jpeg', 0.92);
        });
      });
    }

    if (runBtn) runBtn.addEventListener('click', async function () {
      if (state.busy) return;
      if (!files.length) {
        setError(t('请先选择至少一张图片。', 'Choose at least one image first.'));
        return;
      }
      setBusy(true);
      setError('');
      try {
        await ensureLib();
        var doc = await PDFDocument.create();
        var size = ($('pdfPageSize') && $('pdfPageSize').value) || 'a4';
        var marginMm = parseInt(($('pdfMargin') && $('pdfMargin').value) || '0', 10) || 0;
        var margin = marginMm * 72 / 25.4;
        var base = size === 'a4' ? [595.28, 841.89] : size === 'letter' ? [612, 792] : null;

        for (var i = 0; i < files.length; i++) {
          var bytes = await imageJpeg(files[i]);
          var image = await doc.embedJpg(bytes);
          var iw = image.width;
          var ih = image.height;
          var pw = base ? base[0] : iw;
          var ph = base ? base[1] : ih;
          var page = doc.addPage([pw, ph]);
          var maxW = pw - margin * 2;
          var maxH = ph - margin * 2;
          var scale = Math.min(maxW / iw, maxH / ih);
          var dw = iw * scale;
          var dh = ih * scale;
          page.drawImage(image, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
        }
        var blob = await pdfDocToBlob(doc);
        result(blob, 'images-' + Date.now() + '.pdf', files.length + ' ' + t('张图片', 'images') + ' · ' + files.length + ' ' + t('页', 'pages'));
      } catch (e) {
        setError(t('生成失败：有图片无法读取或编码。', 'Creation failed: an image could not be read or encoded.'));
      } finally {
        setBusy(false);
      }
    });
  }

  if (tool === 'pdf-merge') initMerge();
  else if (tool === 'image-to-pdf') initImagesToPdf();
  else if (tool === 'pdf-split') initSingle('split');
  else if (tool === 'pdf-rotate') initSingle('rotate');
  else if (tool === 'pdf-remove-pages') initSingle('remove');
  else if (tool === 'pdf-page-numbers') initSingle('page-numbers');
  else if (tool === 'pdf-watermark') initSingle('watermark');
})();

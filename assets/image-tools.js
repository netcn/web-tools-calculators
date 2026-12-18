/* netcn 图片工具 · 5 个页面共用；Canvas 本地处理，不上传 */
(function () {
  'use strict';

  if (!window.NT) return;

  var configEl = document.getElementById('image-config');
  if (!configEl) return;
  var config;
  try { config = JSON.parse(configEl.textContent); } catch (e) { return; }
  if (!config || !config.tool) return;

  var tool = config.tool;
  var root = document.querySelector('[data-image-tool="' + tool + '"]');
  if (!root) return;

  function $(id) { return document.getElementById(id); }
  function t(zh, en) { return NT.t(zh, en); }
  function setText(id, value) { var el = $(id); if (el) el.textContent = value; }
  function setError(message) {
    var el = $('imgError');
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }
  function formatBytes(bytes) {
    if (!isFinite(bytes)) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(2) + ' MB';
  }
  function extFor(type) {
    return type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  }

  var fileInput = $('imgFile');
  var preview = $('imgPreview');
  var meta = $('imgMeta');
  var outMeta = $('imgOutMeta');
  var downloadBtn = $('imgDownload');
  if (!fileInput || !preview) return;

  var state = { file: null, img: null, url: '', angle: 0, flipH: false, flipV: false, blob: null };

  function baseName() {
    return (state.file && state.file.name ? state.file.name : 'image').replace(/\.[^.]+$/, '');
  }

  function selectedFormat() {
    var select = $('imgFormat');
    return select ? select.value : 'jpeg';
  }

  function qualityValue() {
    var range = $('imgQuality');
    return range ? Math.max(0.1, Math.min(1, parseInt(range.value, 10) / 100)) : 0.9;
  }

  function makeCanvas(w, h, format) {
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    var ctx = canvas.getContext('2d');
    if (format === 'jpeg') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    return { canvas: canvas, ctx: ctx };
  }

  function drawScaled(source, targetW, targetH, format) {
    var made = makeCanvas(targetW, targetH, format);
    made.ctx.imageSmoothingEnabled = true;
    made.ctx.imageSmoothingQuality = 'high';
    made.ctx.drawImage(source, 0, 0, made.canvas.width, made.canvas.height);
    return made.canvas;
  }

  function drawRotated() {
    var img = state.img;
    var angle = state.angle * Math.PI / 180;
    var sin = Math.abs(Math.sin(angle));
    var cos = Math.abs(Math.cos(angle));
    var w = img.naturalWidth;
    var h = img.naturalHeight;
    var cw = Math.round(w * cos + h * sin);
    var ch = Math.round(w * sin + h * cos);
    var made = makeCanvas(cw, ch, selectedFormat());
    var ctx = made.ctx;
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate(angle);
    if (state.flipH) ctx.scale(-1, 1);
    if (state.flipV) ctx.scale(1, -1);
    ctx.drawImage(img, -w / 2, -h / 2);
    return made.canvas;
  }

  function drawFiltered() {
    var img = state.img;
    var made = makeCanvas(img.naturalWidth, img.naturalHeight, selectedFormat());
    var ctx = made.ctx;
    ctx.drawImage(img, 0, 0);
    var preset = ($('imgPreset') && $('imgPreset').value) || 'none';
    var brightness = ($('imgBrightness') ? parseInt($('imgBrightness').value, 10) : 100) / 100;
    var contrast = ($('imgContrast') ? parseInt($('imgContrast').value, 10) : 100) / 100;
    if (preset === 'none' && brightness === 1 && contrast === 1) return made.canvas;

    var data = ctx.getImageData(0, 0, made.canvas.width, made.canvas.height);
    var pixels = data.data;
    for (var i = 0; i < pixels.length; i += 4) {
      var r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      r = (r / 255 - 0.5) * contrast + 0.5;
      g = (g / 255 - 0.5) * contrast + 0.5;
      b = (b / 255 - 0.5) * contrast + 0.5;
      r *= brightness;
      g *= brightness;
      b *= brightness;
      if (preset === 'grayscale') {
        var gray = 0.299 * r + 0.587 * g + 0.114 * b;
        r = g = b = gray;
      } else if (preset === 'sepia') {
        var sr = 0.393 * r + 0.769 * g + 0.189 * b;
        var sg = 0.349 * r + 0.686 * g + 0.168 * b;
        var sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r = sr; g = sg; b = sb;
      } else if (preset === 'invert') {
        r = 1 - r; g = 1 - g; b = 1 - b;
      }
      pixels[i] = Math.max(0, Math.min(255, Math.round(r * 255)));
      pixels[i + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      pixels[i + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    }
    ctx.putImageData(data, 0, 0);
    return made.canvas;
  }

  function outputCanvas() {
    var img = state.img;
    if (!img) return null;
    var format = selectedFormat();

    if (tool === 'image-rotate') return drawRotated();
    if (tool === 'image-filter') return drawFiltered();
    if (tool === 'image-compress') {
      var maxWidth = parseInt(($('imgMaxWidth') && $('imgMaxWidth').value) || '0', 10) || 0;
      var w = img.naturalWidth;
      var h = img.naturalHeight;
      if (maxWidth > 0 && w > maxWidth) {
        h = Math.round(h * maxWidth / w);
        w = maxWidth;
      }
      return drawScaled(img, w, h, format);
    }
    if (tool === 'image-resize') {
      var width = parseInt(($('imgWidth') && $('imgWidth').value) || '0', 10) || img.naturalWidth;
      var height = parseInt(($('imgHeight') && $('imgHeight').value) || '0', 10) || img.naturalHeight;
      return drawScaled(img, width, height, format);
    }
    if (tool === 'image-crop') {
      var aspect = ($('imgCropAspect') && $('imgCropAspect').value) || 'original';
      if (aspect === 'original') return drawScaled(img, img.naturalWidth, img.naturalHeight, format);
      var parts = aspect.split(':');
      var target = parseInt(parts[0], 10) / parseInt(parts[1], 10);
      var sw = img.naturalWidth, sh = img.naturalHeight;
      var sourceRatio = sw / sh;
      var sx = 0, sy = 0, cw = sw, ch = sh;
      if (sourceRatio > target) { cw = Math.round(sh * target); sx = Math.round((sw - cw) / 2); }
      else { ch = Math.round(sw / target); sy = Math.round((sh - ch) / 2); }
      var cropped = makeCanvas(cw, ch, format);
      cropped.ctx.drawImage(img, sx, sy, cw, ch, 0, 0, cw, ch);
      return cropped.canvas;
    }
    if (tool === 'image-watermark') {
      var text = ($('imgWmText') && $('imgWmText').value) || '© netcn.org';
      var pos = ($('imgWmPosition') && $('imgWmPosition').value) || 'mc';
      var opacity = parseInt(($('imgWmOpacity') && $('imgWmOpacity').value) || '60', 10) / 100;
      var size = img.naturalWidth * (parseInt(($('imgWmSize') && $('imgWmSize').value) || '5', 10) / 100);
      var color = ($('imgWmColor') && $('imgWmColor').value) || '#ffffff';
      var marked = drawScaled(img, img.naturalWidth, img.naturalHeight, format);
      var mctx = marked.getContext('2d');
      mctx.save();
      mctx.globalAlpha = Math.max(0.05, Math.min(1, opacity));
      mctx.fillStyle = color;
      mctx.font = '600 ' + Math.max(10, size) + 'px system-ui, -apple-system, sans-serif';
      mctx.textBaseline = 'middle';
      var margin = marked.width * 0.03;
      var tw = mctx.measureText(text).width;
      var x = pos.charAt(1) === 'l' ? margin : pos.charAt(1) === 'r' ? marked.width - margin - tw : (marked.width - tw) / 2;
      var y = pos.charAt(0) === 't' ? margin + size / 2 : pos.charAt(0) === 'b' ? marked.height - margin - size / 2 : marked.height / 2;
      mctx.shadowColor = 'rgba(0,0,0,.35)';
      mctx.shadowBlur = Math.max(2, size * 0.12);
      mctx.fillText(text, x, y);
      mctx.restore();
      return marked;
    }
    return drawScaled(img, img.naturalWidth, img.naturalHeight, format);
  }

  function showPreview(canvas) {
    var maxW = 900;
    var maxH = 560;
    var scale = Math.min(1, maxW / canvas.width, maxH / canvas.height);
    preview.width = Math.max(1, Math.round(canvas.width * scale));
    preview.height = Math.max(1, Math.round(canvas.height * scale));
    preview.hidden = false;
    var ctx = preview.getContext('2d');
    ctx.clearRect(0, 0, preview.width, preview.height);
    ctx.drawImage(canvas, 0, 0, preview.width, preview.height);
  }

  function render() {
    if (!state.img) return;
    setError('');
    var canvas = outputCanvas();
    if (!canvas) return;
    var format = selectedFormat();
    var quality = qualityValue();
    if (format === 'png') quality = undefined;
    canvas.toBlob(function (blob) {
      if (!blob) {
        setError(t('当前浏览器不支持该输出格式，请换一种。', 'This browser cannot encode that format; try another.'));
        return;
      }
      state.blob = blob;
      showPreview(canvas);
      var original = state.file ? state.file.size : 0;
      var ratio = original ? (' · ' + (blob.size <= original ? '−' : '+') + Math.abs((1 - blob.size / original) * 100).toFixed(0) + '%') : '';
      setText('imgOutMeta', canvas.width + ' × ' + canvas.height + ' px · ' + formatBytes(blob.size) + ratio);
      setText('imgMeta', (state.file ? state.file.name + ' · ' : '') + (state.img.naturalWidth + ' × ' + state.img.naturalHeight + ' px') + (original ? ' · ' + formatBytes(original) : ''));
      if (downloadBtn) downloadBtn.disabled = false;
    }, 'image/' + format, quality);
  }

  function loadFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setError(t('请选择图片文件（JPG、PNG 或 WebP）。', 'Choose an image file (JPG, PNG or WebP).'));
      return;
    }
    if (state.url) URL.revokeObjectURL(state.url);
    state.file = file;
    state.url = URL.createObjectURL(file);
    state.angle = 0;
    state.flipH = false;
    state.flipV = false;
    var img = new Image();
    img.onload = function () {
      state.img = img;
      if (tool === 'image-resize') {
        var w = $('imgWidth'), h = $('imgHeight');
        if (w) w.value = img.naturalWidth;
        if (h) h.value = img.naturalHeight;
      }
      preview.hidden = false;
      render();
    };
    img.onerror = function () {
      setError(t('无法读取这张图片，请换一张或先转换格式。', 'Could not read this image; try another file or convert it first.'));
    };
    img.src = state.url;
  }

  fileInput.addEventListener('change', function () {
    loadFile(fileInput.files && fileInput.files[0]);
  });

  if (downloadBtn) {
    downloadBtn.addEventListener('click', function () {
      if (!state.blob) return;
      var ext = extFor('image/' + selectedFormat());
      var url = URL.createObjectURL(state.blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = baseName() + '-' + tool.replace('image-', '') + '.' + ext;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }

  /* 控件事件 */
  var range = $('imgQuality');
  if (range) {
    range.addEventListener('input', function () {
      setText('imgQualityVal', range.value + '%');
      render();
    });
  }
  ['imgMaxWidth', 'imgFormat', 'imgPreset', 'imgBrightness', 'imgContrast', 'imgCropAspect', 'imgWmText', 'imgWmPosition', 'imgWmOpacity', 'imgWmSize', 'imgWmColor'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('input', render);
    if (el) el.addEventListener('change', render);
  });
  var bright = $('imgBrightness');
  if (bright) bright.addEventListener('input', function () { setText('imgBrightnessVal', bright.value + '%'); });
  var contrast = $('imgContrast');
  if (contrast) contrast.addEventListener('input', function () { setText('imgContrastVal', contrast.value + '%'); });
  var wmOpacity = $('imgWmOpacity');
  if (wmOpacity) wmOpacity.addEventListener('input', function () { setText('imgWmOpacityVal', wmOpacity.value + '%'); });
  var wmSize = $('imgWmSize');
  if (wmSize) wmSize.addEventListener('input', function () { setText('imgWmSizeVal', wmSize.value + '%'); });

  if (tool === 'image-resize') {
    var widthInput = $('imgWidth');
    var heightInput = $('imgHeight');
    var lock = $('imgLock');
    function fromWidth() {
      if (!state.img || !widthInput) return;
      if (lock && lock.checked && heightInput) {
        heightInput.value = Math.max(1, Math.round(state.img.naturalHeight * (parseInt(widthInput.value, 10) || 1) / state.img.naturalWidth));
      }
      render();
    }
    function fromHeight() {
      if (!state.img || !heightInput) return;
      if (lock && lock.checked && widthInput) {
        widthInput.value = Math.max(1, Math.round(state.img.naturalWidth * (parseInt(heightInput.value, 10) || 1) / state.img.naturalHeight));
      }
      render();
    }
    if (widthInput) widthInput.addEventListener('input', fromWidth);
    if (heightInput) heightInput.addEventListener('input', fromHeight);
    if (lock) lock.addEventListener('change', fromWidth);
  }

  if (tool === 'image-rotate') {
    root.querySelectorAll('[data-rotate]').forEach(function (button) {
      button.addEventListener('click', function () {
        state.angle = (state.angle + parseInt(button.getAttribute('data-rotate'), 10)) % 360;
        render();
      });
    });
    root.querySelectorAll('[data-flip]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (button.getAttribute('data-flip') === 'h') state.flipH = !state.flipH;
        else state.flipV = !state.flipV;
        render();
      });
    });
    var reset = $('imgReset');
    if (reset) reset.addEventListener('click', function () {
      state.angle = 0;
      state.flipH = false;
      state.flipV = false;
      render();
    });
  }
})();

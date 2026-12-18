/* netcn 检测工具 · 屏幕刷新率/坏点/响应时间/浏览器信息/功能支持/性能基准/传感器/网络/DPI/存储 */
(function () {
  'use strict';

  if (!window.NT) return;

  var configEl = document.getElementById('detect-config');
  if (!configEl) return;
  var config;
  try { config = JSON.parse(configEl.textContent); } catch (e) { return; }
  if (!config || !config.tool) return;

  var tool = config.tool;
  var root = document.querySelector('[data-detect-tool="' + tool + '"]');
  if (!root) return;

  function $(id) { return document.getElementById(id); }
  function t(zh, en) { return NT.t(zh, en); }
  function isEn() { return NT.getLang() === 'en'; }
  function setText(id, value) { var el = $(id); if (el) el.textContent = value; }
  function setError(id, message) {
    var el = $(id);
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }
  function on(id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); }

  /* ---------- 屏幕刷新率 ---------- */
  function initScreenRefresh() {
    var raf = null, frames = [], running = false;
    function tick(ts) {
      if (!running) return;
      frames.push(ts);
      if (frames.length > 600) frames.shift();
      raf = requestAnimationFrame(tick);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      if (frames.length < 10) {
        setError('srError', t('采样太少，请重试。', 'Too few samples, retry.'));
        return;
      }
      var gaps = [];
      for (var i = 1; i < frames.length; i++) gaps.push(frames[i] - frames[i - 1]);
      gaps.sort(function (a, b) { return a - b; });
      var median = gaps[Math.floor(gaps.length / 2)];
      var hz = Math.round(1000 / median);
      setText('srHz', String(hz));
      setText('srFrames', String(frames.length));
      setText('srMedian', median.toFixed(2) + ' ms');
      setText('srMin', gaps[0].toFixed(2) + ' ms');
      setText('srMax', gaps[gaps.length - 1].toFixed(2) + ' ms');
      setError('srError', '');
    }
    on('srStart', 'click', function () {
      frames = [];
      running = true;
      setError('srError', '');
      raf = requestAnimationFrame(tick);
      setTimeout(stop, 3000);
    });
    on('srStop', 'click', stop);
  }

  /* ---------- 坏点检测 ---------- */
  function initDeadPixel() {
    var colors = [
      { zh: '红', en: 'Red', hex: '#ff0000' },
      { zh: '绿', en: 'Green', hex: '#00ff00' },
      { zh: '蓝', en: 'Blue', hex: '#0000ff' },
      { zh: '白', en: 'White', hex: '#ffffff' },
      { zh: '黑', en: 'Black', hex: '#000000' }
    ];
    var idx = 0, count = 0, active = false;
    function paint() {
      document.body.style.background = colors[idx].hex;
      setText('dpColor', isEn() ? colors[idx].en : colors[idx].zh);
      setText('dpCount', String(count));
    }
    function next() {
      idx = (idx + 1) % colors.length;
      count++;
      paint();
    }
    function exit() {
      active = false;
      document.body.style.background = '';
      document.removeEventListener('keydown', onKey);
      root.removeEventListener('click', next);
    }
    function onKey(e) { if (e.key === 'Escape') exit(); else next(); }
    on('dpStart', 'click', function () {
      active = true;
      idx = 0; count = 0;
      paint();
      if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
      document.addEventListener('keydown', onKey);
      root.addEventListener('click', next);
    });
  }

  /* ---------- 响应时间 ---------- */
  function initResponse() {
    var raf = null, offset = 0, running = false;
    function makeStripes(dir) {
      var wrap = $('srtWrap');
      if (!wrap) return null;
      var canvas = document.createElement('canvas');
      var w = dir === 'h' ? 320 : 240;
      var h = dir === 'h' ? 240 : 320;
      canvas.width = w; canvas.height = h;
      canvas.style.width = '100%';
      canvas.style.maxWidth = w + 'px';
      canvas.style.imageRendering = 'pixelated';
      wrap.innerHTML = '';
      wrap.appendChild(canvas);
      return { canvas: canvas, ctx: canvas.getContext('2d'), w: w, h: h, dir: dir };
    }
    var stripes = null;
    function draw() {
      if (!stripes || !running) return;
      var s = stripes;
      var speed = parseFloat($('srSpeed') ? $('srSpeed').value : '12') || 12;
      offset = (offset + speed) % 40;
      var band = 20;
      for (var i = -band; i < (s.dir === 'h' ? s.w : s.h) + band; i += band * 2) {
        var pos = i + offset;
        s.ctx.fillStyle = (Math.floor((i + offset) / band) % 2 === 0) ? '#000' : '#fff';
        if (s.dir === 'h') s.ctx.fillRect(pos, 0, band, s.h);
        else s.ctx.fillRect(0, pos, s.w, band);
      }
      raf = requestAnimationFrame(draw);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); }
    on('srtStart', 'click', function () {
      var dir = $('srDir') ? $('srDir').value : 'h';
      stripes = makeStripes(dir);
      if (!stripes) { setError('srtError', t('画布初始化失败。', 'Canvas init failed.')); return; }
      running = true; offset = 0;
      setError('srtError', '');
      raf = requestAnimationFrame(draw);
    });
    on('srtStop', 'click', stop);
  }

  /* ---------- 浏览器信息 ---------- */
  function initBrowserInfo() {
    on('biGo', 'click', function () {
      var ua = navigator.userAgent;
      var browser = 'Unknown', engine = 'Unknown', os = 'Unknown';
      if (/Edg\//.test(ua)) { browser = 'Edge'; engine = 'Blink'; }
      else if (/OPR\//.test(ua)) { browser = 'Opera'; engine = 'Blink'; }
      else if (/Firefox\//.test(ua)) { browser = 'Firefox'; engine = 'Gecko'; }
      else if (/Chrome\//.test(ua)) { browser = 'Chrome'; engine = 'Blink'; }
      else if (/Safari\//.test(ua)) { browser = 'Safari'; engine = 'WebKit'; }
      if (/Windows/.test(ua)) os = 'Windows';
      else if (/Android/.test(ua)) os = 'Android';
      else if (/iPhone|iPad/.test(ua)) os = 'iOS';
      else if (/Mac OS/.test(ua)) os = 'macOS';
      else if (/Linux/.test(ua)) os = 'Linux';
      var ver = (ua.match(/(?:Chrome|Firefox|Safari|Edg|OPR)\/([\d.]+)/) || [])[1] || '';
      setText('biBrowser', browser + (ver ? ' ' + ver : ''));
      setText('biEngine', engine);
      setText('biOS', os);
      setText('biLang', navigator.language || '—');
      setText('biScreen', screen.width + '×' + screen.height);
      setText('biDpr', String(window.devicePixelRatio || 1));
      setText('biCores', String(navigator.hardwareConcurrency || '—'));
      setText('biMemory', navigator.deviceMemory ? '~' + navigator.deviceMemory + ' GB' : '—');
      setText('biTouch', ('ontouchstart' in window) ? t('支持', 'Yes') : t('不支持', 'No'));
      setText('biCookies', navigator.cookieEnabled ? t('启用', 'Enabled') : t('禁用', 'Disabled'));
      setError('biError', '');
    });
  }

  /* ---------- 功能支持 ---------- */
  function initBrowserFeatures() {
    var rows = [
      ['WebGL', function () { return !!window.WebGLRenderingContext; }],
      ['WebGL2', function () { return !!window.WebGL2RenderingContext; }],
      ['WebGPU', function () { return !!navigator.gpu; }],
      ['WebRTC', function () { return !!navigator.mediaDevices || !!window.RTCPeerConnection; }],
      ['Service Worker', function () { return 'serviceWorker' in navigator; }],
      ['Notifications', function () { return 'Notification' in window; }],
      ['Geolocation', function () { return 'geolocation' in navigator; }],
      ['Clipboard', function () { return !!(navigator.clipboard && navigator.clipboard.writeText); }],
      ['Web Audio', function () { return !!(window.AudioContext || window.webkitAudioContext); }],
      ['WebAssembly', function () { return typeof WebAssembly === 'object'; }],
      ['SharedWorker', function () { return 'sharedWorker' in window; }],
      ['BroadcastChannel', function () { return 'BroadcastChannel' in window; }],
      ['Battery', function () { return 'getBattery' in navigator; }],
      ['Network Info', function () { return 'connection' in navigator; }],
      ['Ambient Light', function () { return 'AmbientLightSensor' in window; }],
      ['DeviceMotion', function () { return 'DeviceMotionEvent' in window; }]
    ];
    on('bfGo', 'click', function () {
      var tbody = $('bfTable');
      if (!tbody) return;
      tbody.innerHTML = rows.map(function (r) {
        var ok = false;
        try { ok = r[1](); } catch (e) { ok = false; }
        return '<tr><td>' + r[0] + '</td><td>' + (ok ? '<span style="color:#16a34a">' + t('支持', 'Supported') + '</span>' : '<span style="color:#dc2626">' + t('不支持', 'Unsupported') + '</span>') + '</td><td>' + (ok ? '✓' : '—') + '</td></tr>';
      }).join('');
      setError('bfError', '');
    });
  }

  /* ---------- 性能基准 ---------- */
  function initBrowserPerf() {
    function runInt() {
      var s = 0;
      for (var i = 0; i < 3e7; i++) s += i % 7;
      return s;
    }
    function runFloat() {
      var a = [], n = 2000;
      for (var i = 0; i < n; i++) a.push(Math.random());
      var s = 0;
      for (var j = 0; j < 30; j++) for (var i2 = 0; i2 < n; i2++) s += Math.sqrt(a[i2] * a[(i2 + 1) % n]);
      return s;
    }
    function runStr() {
      var s = '';
      for (var i = 0; i < 2e5; i++) s += 'abc';
      return s.length;
    }
    function runArr() {
      var a = [];
      for (var i = 0; i < 2e5; i++) a.push(Math.random());
      a.sort(function (x, y) { return x - y; });
      return a[0];
    }
    function time(fn) {
      var t0 = performance.now();
      fn();
      return performance.now() - t0;
    }
    on('bpGo', 'click', function () {
      setError('bpError', '');
      var ti = time(runInt), tf = time(runFloat), ts = time(runStr), ta = time(runArr);
      setText('bpInt', ti.toFixed(0) + ' ms');
      setText('bpFloat', tf.toFixed(0) + ' ms');
      setText('bpStr', ts.toFixed(0) + ' ms');
      setText('bpArr', ta.toFixed(0) + ' ms');
      var total = ti + tf + ts + ta;
      setText('bpScore', String(Math.round(1e6 / total)));
    });
  }

  /* ---------- 环境光 ---------- */
  function initSensorLight() {
    var sensor = null;
    on('slStart', 'click', function () {
      if (!('AmbientLightSensor' in window)) {
        setError('slError', t('该浏览器不支持环境光传感器 API。', 'This browser does not support the AmbientLightSensor API.'));
        return;
      }
      try {
        sensor = new AmbientLightSensor({ frequency: 2 });
        sensor.addEventListener('reading', function () {
          setText('slLux', sensor.illuminance.toFixed(1));
          setText('slState', t('读取中', 'Reading'));
          var lux = sensor.illuminance;
          setText('slRange', lux < 10 ? t('很暗', 'Very dark') : lux < 100 ? t('室内', 'Indoor') : lux < 1000 ? t('明亮', 'Bright') : t('强光', 'Very bright'));
        });
        sensor.addEventListener('error', function () {
          setError('slError', t('传感器读取失败（可能需要权限）。', 'Sensor read failed (permission may be required).'));
        });
        sensor.start();
        setError('slError', '');
      } catch (e) {
        setError('slError', t('启动失败：', 'Start failed: ') + e.message);
      }
    });
    on('slStop', 'click', function () { if (sensor) { try { sensor.stop(); } catch (e) {} } });
  }

  /* ---------- 陀螺仪 ---------- */
  function initSensorMotion() {
    function handler(e) {
      var a = e.accelerationIncludingGravity || e.acceleration || { x: 0, y: 0, z: 0 };
      setText('smAccX', (a.x || 0).toFixed(2));
      setText('smAccY', (a.y || 0).toFixed(2));
      setText('smAccZ', (a.z || 0).toFixed(2));
      if (e.alpha != null) setText('smAlpha', e.alpha.toFixed(1) + '°');
      if (e.beta != null) setText('smBeta', e.beta.toFixed(1) + '°');
      if (e.gamma != null) setText('smGamma', e.gamma.toFixed(1) + '°');
    }
    on('smStart', 'click', function () {
      if (!('DeviceMotionEvent' in window)) {
        setError('smError', t('该设备不支持运动传感器。', 'This device does not support motion sensors.'));
        return;
      }
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission().then(function (state) {
          if (state === 'granted') {
            window.addEventListener('devicemotion', handler);
            setError('smError', '');
          } else {
            setError('smError', t('权限被拒绝。', 'Permission denied.'));
          }
        }).catch(function (e) { setError('smError', e.message); });
      } else {
        window.addEventListener('devicemotion', handler);
        setError('smError', '');
      }
    });
    on('smStop', 'click', function () { window.removeEventListener('devicemotion', handler); });
  }

  /* ---------- 电池 ---------- */
  function initSensorBattery() {
    on('sbGo', 'click', function () {
      if (!('getBattery' in navigator)) {
        setError('sbError', t('该浏览器不支持电池 API（台式机无电池属正常）。', 'Battery API unsupported (normal for desktops).'));
        return;
      }
      navigator.getBattery().then(function (b) {
        function update() {
          setText('sbLevel', String(Math.round(b.level * 100)));
          setText('sbCharging', b.charging ? t('充电中', 'Charging') : t('未充电', 'Not charging'));
          setText('sbFull', b.chargingTime === Infinity ? '—' : Math.round(b.chargingTime / 60) + ' min');
          setText('sbEmpty', b.dischargingTime === Infinity ? '—' : Math.round(b.dischargingTime / 60) + ' min');
        }
        update();
        b.addEventListener('levelchange', update);
        b.addEventListener('chargingchange', update);
        setError('sbError', '');
      }).catch(function (e) { setError('sbError', e.message); });
    });
  }

  /* ---------- 网络 ---------- */
  function initSensorNetwork() {
    on('snGo', 'click', function () {
      setText('snOnline', navigator.onLine ? t('在线', 'Online') : t('离线', 'Offline'));
      var c = navigator.connection;
      if (c) {
        setText('snType', c.effectiveType || '—');
        setText('snDown', c.downlink != null ? c.downlink + ' Mbps' : '—');
        setText('snRtt', c.rtt != null ? c.rtt + ' ms' : '—');
        setText('snSave', c.saveData ? t('开启', 'On') : t('关闭', 'Off'));
      } else {
        setText('snType', t('API 不支持', 'API unsupported'));
        setText('snDown', '—');
        setText('snRtt', '—');
        setText('snSave', '—');
      }
      setError('snError', '');
    });
  }

  /* ---------- 屏幕 DPI ---------- */
  function initScreenDpi() {
    on('dpiGo', 'click', function () {
      var diag = parseFloat($('dpiDiag') ? $('dpiDiag').value : '');
      if (!(diag > 0)) { setError('dpiError', t('请输入有效的对角线英寸数。', 'Enter a valid diagonal in inches.')); return; }
      var w = screen.width * (window.devicePixelRatio || 1);
      var h = screen.height * (window.devicePixelRatio || 1);
      var ppi = Math.sqrt(w * w + h * h) / diag;
      setText('dpiPpi', ppi.toFixed(1));
      setText('dpiRes', Math.round(w) + '×' + Math.round(h));
      setText('dpiDpr', String(window.devicePixelRatio || 1));
      setText('dpiCss', screen.width + '×' + screen.height);
      setError('dpiError', '');
    });
  }

  /* ---------- 存储配额 ---------- */
  function initBrowserStorage() {
    on('bsGo', 'click', function () {
      if (!('storage' in navigator) || !navigator.storage.estimate) {
        setError('bsError', t('该浏览器不支持存储估算 API。', 'Storage estimate API unsupported.'));
        return;
      }
      navigator.storage.estimate().then(function (est) {
        var quota = est.quota || 0, usage = est.usage || 0;
        function fmt(b) { return b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(2) + ' MB' : (b / 1e3).toFixed(1) + ' KB'; }
        setText('bsQuota', fmt(quota));
        setText('bsUsage', fmt(usage));
        setText('bsRatio', quota ? (usage / quota * 100).toFixed(2) + '%' : '—');
        setText('bsWriteResult', '—');
        setError('bsError', '');
      }).catch(function (e) { setError('bsError', e.message); });
    });
    on('bsWrite', 'click', function () {
      try {
        var chunk = 'x'.repeat(1e6);
        for (var i = 0; i < 10; i++) localStorage.setItem('nt-test-' + i, chunk);
        setText('bsWriteResult', t('写入成功（10MB）', 'Write OK (10MB)'));
        setError('bsError', '');
      } catch (e) {
        setText('bsWriteResult', t('写入失败', 'Write failed'));
        setError('bsError', e.name === 'QuotaExceededError' ? t('配额已满。', 'Quota exceeded.') : e.message);
      }
    });
  }

  /* ---------- T6 网络检测 ---------- */
  function initNetPing() {
    var targets = {
      cf: { url: 'https://1.1.1.1/cdn-cgi/trace', label: 'Cloudflare' },
      google: { url: 'https://8.8.8.8', label: 'Google' },
      baidu: { url: 'https://www.baidu.com', label: 'Baidu' }
    };
    on('pingGo', 'click', async function () {
      var key = $('pingTarget') ? $('pingTarget').value : 'cf';
      var target = targets[key];
      var times = [], losses = 0;
      setError('pingError', '');
      for (var i = 0; i < 5; i++) {
        var t0 = performance.now();
        try {
          await fetch(target.url + '?t=' + Date.now(), { method: 'HEAD', mode: 'no-cors', cache: 'no-store' });
          times.push(performance.now() - t0);
        } catch (e) { losses++; }
        await new Promise(function (r) { setTimeout(r, 200); });
      }
      if (!times.length) {
        setError('pingError', t('目标不可达，请检查网络。', 'Target unreachable, check your network.'));
        return;
      }
      var avg = times.reduce(function (a, b) { return a + b; }, 0) / times.length;
      var min = Math.min.apply(null, times), max = Math.max.apply(null, times);
      var jitter = times.length > 1 ? Math.sqrt(times.reduce(function (a, b) { return a + (b - avg) * (b - avg); }, 0) / times.length) : 0;
      setText('pingAvg', avg.toFixed(1));
      setText('pingMin', min.toFixed(1) + ' ms');
      setText('pingMax', max.toFixed(1) + ' ms');
      setText('pingJitter', jitter.toFixed(1) + ' ms');
      setText('pingLoss', losses + '/5');
    });
  }

  function initNetDns() {
    on('dnsGo', 'click', async function () {
      var domain = $('dnsDomain') ? $('dnsDomain').value.trim() : '';
      if (!domain) { setError('dnsError', t('请输入域名。', 'Enter a domain.')); return; }
      setError('dnsError', '');
      var t0 = performance.now();
      try {
        var res = await fetch('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(domain) + '&type=A', { headers: { accept: 'application/dns-json' } });
        var data = await res.json();
        var ms = performance.now() - t0;
        var addr = (data.Answer || []).map(function (a) { return a.data; }).join(', ') || t('无记录', 'No records');
        setText('dnsAddr', addr);
        setText('dnsTime', ms.toFixed(0) + ' ms');
        setText('dnsProvider', 'Cloudflare DoH');
      } catch (e) {
        setError('dnsError', t('DoH 接口失败：', 'DoH API failed: ') + e.message);
      }
    });
  }

  function initNetIpv() {
    on('ipvGo', 'click', async function () {
      setError('ipvError', '');
      try {
        var res = await fetch('https://ipapi.co/json/');
        var d = await res.json();
        setText('ipvIp', d.ip || '—');
        setText('ipvType', (d.asn || '') + ' ' + (d.org || ''));
        setText('ipvIsp', d.org || '—');
        setText('ipvLoc', [d.city, d.region, d.country_name].filter(Boolean).join(', ') || '—');
      } catch (e) {
        setError('ipvError', t('IP 查询失败：', 'IP lookup failed: ') + e.message);
      }
    });
  }

  function initNetHttps() {
    on('httpsGo', 'click', function () {
      var proto = location.protocol;
      setText('httpsProto', proto + '//' + location.host);
      setText('httpsSecure', window.isSecureContext ? t('安全上下文', 'Secure context') : t('非安全上下文', 'Not secure'));
      setText('httpsCert', t('见浏览器地址栏证书详情', 'See browser address-bar certificate'));
      setError('httpsError', '');
    });
  }

  function initNetSpeed() {
    on('speedGo', 'click', async function () {
      setError('speedError', '');
      setText('speedMbps', '…');
      try {
        // 公开测试文件：Cloudflare 的 10MB 测试图（可换）
        var url = 'https://speed.cloudflare.com/__down?bytes=10000000';
        var t0 = performance.now();
        var res = await fetch(url, { cache: 'no-store' });
        var buf = await res.arrayBuffer();
        var ms = performance.now() - t0;
        var mbps = (buf.byteLength * 8 / 1e6) / (ms / 1000);
        setText('speedMbps', mbps.toFixed(1));
        setText('speedBytes', (buf.byteLength / 1e6).toFixed(1) + ' MB');
        setText('speedTime', ms.toFixed(0) + ' ms');
      } catch (e) {
        setError('speedError', t('测速文件不可达：', 'Test file unreachable: ') + e.message);
        setText('speedMbps', '—');
      }
    });
  }

  function initNetWebrtc() {
    on('webrtcGo', 'click', function () {
      var tbody = $('webrtcTable');
      if (!tbody) return;
      tbody.innerHTML = '<tr><td colspan="2">' + t('收集中…', 'Collecting…') + '</td></tr>';
      setError('webrtcError', '');
      try {
        var pc = new RTCPeerConnection({ iceServers: [] });
        var ips = [];
        pc.onicecandidate = function (e) {
          if (!e.candidate) {
            pc.close();
            if (!ips.length) {
              tbody.innerHTML = '<tr><td colspan="2">' + t('未收集到候选（可能已隐藏）', 'No candidates collected (may be hidden)') + '</td></tr>';
              return;
            }
            tbody.innerHTML = ips.map(function (ip) {
              return '<tr><td>' + (ip.type || 'host') + '</td><td>' + ip.address + '</td></tr>';
            }).join('');
            return;
          }
          var c = e.candidate;
          var m = c.candidate.match(/\d+\.\d+\.\d+\.\d+/);
          if (m && ips.indexOf(m[0]) < 0) ips.push({ address: m[0], type: c.type });
        };
        pc.createDataChannel('');
        pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).catch(function (e) {
          setError('webrtcError', e.message);
        });
      } catch (e) {
        setError('webrtcError', e.message);
      }
    });
  }

  function initNetConnectivity() {
    var endpoints = [
      { name: 'Cloudflare', url: 'https://1.1.1.1/cdn-cgi/trace' },
      { name: 'Google', url: 'https://www.google.com/generate_204' },
      { name: 'Baidu', url: 'https://www.baidu.com' },
      { name: 'GitHub', url: 'https://github.com/favicon.ico' }
    ];
    on('connGo', 'click', async function () {
      var tbody = $('connTable');
      if (!tbody) return;
      tbody.innerHTML = endpoints.map(function (e) { return '<tr><td>' + e.name + '</td><td>…</td><td>—</td></tr>'; }).join('');
      setError('connError', '');
      var results = await Promise.all(endpoints.map(async function (e) {
        var t0 = performance.now();
        try {
          await fetch(e.url + '?t=' + Date.now(), { method: 'HEAD', mode: 'no-cors', cache: 'no-store' });
          return { name: e.name, ok: true, ms: performance.now() - t0 };
        } catch (err) { return { name: e.name, ok: false, ms: 0 }; }
      }));
      tbody.innerHTML = results.map(function (r) {
        return '<tr><td>' + r.name + '</td><td>' + (r.ok ? '<span style="color:#16a34a">' + t('可达', 'OK') + '</span>' : '<span style="color:#dc2626">' + t('不可达', 'Unreachable') + '</span>') + '</td><td>' + (r.ok ? r.ms.toFixed(0) + ' ms' : '—') + '</td></tr>';
      }).join('');
    });
  }

  /* ---------- T6 性能体验 ---------- */
  function initPerfFrameRate() {
    var raf = null, running = false, frames = [], last = 0, minF = 999, maxF = 0;
    function tick(ts) {
      if (!running) return;
      if (last) {
        var fps = 1000 / (ts - last);
        frames.push(fps);
        if (frames.length > 120) frames.shift();
        if (fps < minF) minF = fps;
        if (fps > maxF) maxF = fps;
      }
      last = ts;
      var avg = frames.reduce(function (a, b) { return a + b; }, 0) / frames.length;
      setText('frFps', fpsNow(frames).toFixed(0));
      setText('frAvg', avg.toFixed(0));
      setText('frMin', minF.toFixed(0));
      setText('frMax', maxF.toFixed(0));
      raf = requestAnimationFrame(tick);
    }
    function fpsNow(arr) {
      if (!arr.length) return 0;
      var recent = arr.slice(-30);
      return recent.reduce(function (a, b) { return a + b; }, 0) / recent.length;
    }
    on('frStart', 'click', function () {
      frames = []; last = 0; minF = 999; maxF = 0; running = true;
      setError('frError', '');
      raf = requestAnimationFrame(tick);
    });
    on('frStop', 'click', function () { running = false; if (raf) cancelAnimationFrame(raf); });
  }

  function initPerfMemory() {
    on('memGo', 'click', function () {
      if (!performance.memory) {
        setError('memError', t('该浏览器不支持 performance.memory（仅 Chromium 系）。', 'performance.memory unsupported (Chromium only).'));
        return;
      }
      var m = performance.memory;
      function fmt(b) { return (b / 1e6).toFixed(1) + ' MB'; }
      setText('memUsed', fmt(m.usedJSHeapSize));
      setText('memTotal', fmt(m.totalJSHeapSize));
      setText('memLimit', fmt(m.jsHeapSizeLimit));
      setError('memError', '');
    });
  }

  function initPerfLongTask() {
    var obs = null, count = 0, total = 0, max = 0, rows = [];
    on('ltStart', 'click', function () {
      if (!('PerformanceObserver' in window)) {
        setError('ltError', t('该浏览器不支持 PerformanceObserver。', 'PerformanceObserver unsupported.'));
        return;
      }
      count = 0; total = 0; max = 0; rows = [];
      try {
        obs = new PerformanceObserver(function (list) {
          list.getEntries().forEach(function (e) {
            count++; total += e.duration;
            if (e.duration > max) max = e.duration;
            rows.unshift({ d: e.duration, s: e.startTime });
            if (rows.length > 20) rows.pop();
            var tbody = $('ltTable');
            if (tbody) tbody.innerHTML = rows.map(function (r, i) {
              return '<tr><td>' + (i + 1) + '</td><td>' + r.d.toFixed(0) + ' ms</td><td>' + r.s.toFixed(0) + ' ms</td></tr>';
            }).join('');
            setText('ltCount', String(count));
            setText('ltTotal', total.toFixed(0) + ' ms');
            setText('ltMax', max.toFixed(0) + ' ms');
          });
        });
        obs.observe({ entryTypes: ['longtask'] });
        setError('ltError', '');
      } catch (e) {
        setError('ltError', t('longtask 不支持：', 'longtask unsupported: ') + e.message);
      }
    });
    on('ltStop', 'click', function () { if (obs) { try { obs.disconnect(); } catch (e) {} } });
  }

  function initPerfNavTiming() {
    on('navGo', 'click', function () {
      var nav = performance.getEntriesByType('navigation')[0];
      if (!nav) { setError('navError', t('无导航计时数据。', 'No navigation timing data.')); return; }
      function ms(x) { return x.toFixed(0) + ' ms'; }
      setText('navDns', ms(nav.domainLookupEnd - nav.domainLookupStart));
      setText('navConnect', ms(nav.connectEnd - nav.connectStart));
      setText('navTtfb', ms(nav.responseStart - nav.requestStart));
      setText('navDom', ms(nav.domContentLoadedEventEnd - nav.domContentLoadedEventStart));
      setText('navLoad', ms(nav.loadEventEnd - nav.loadEventStart));
      setText('navTotal', ms(nav.duration));
      setError('navError', '');
    });
  }

  var init = {
    'screen-refresh': initScreenRefresh,
    'screen-dead-pixel': initDeadPixel,
    'screen-response': initResponse,
    'browser-info': initBrowserInfo,
    'browser-features': initBrowserFeatures,
    'browser-perf': initBrowserPerf,
    'sensor-light': initSensorLight,
    'sensor-device-motion': initSensorMotion,
    'sensor-battery': initSensorBattery,
    'sensor-network': initSensorNetwork,
    'screen-dpi': initScreenDpi,
    'browser-storage': initBrowserStorage,
    'net-ping': initNetPing,
    'net-dns': initNetDns,
    'net-ipv': initNetIpv,
    'net-https': initNetHttps,
    'net-speed': initNetSpeed,
    'net-webrtc': initNetWebrtc,
    'net-connectivity': initNetConnectivity,
    'perf-frame-rate': initPerfFrameRate,
    'perf-memory': initPerfMemory,
    'perf-long-task': initPerfLongTask,
    'perf-nav-timing': initPerfNavTiming
  };

  if (init[tool]) init[tool]();
})();
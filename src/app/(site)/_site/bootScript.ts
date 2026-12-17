/**
 * Runs inline while the HTML is still parsing (before React), so the boot screen shows real
 * progress from the first paint: each file the browser fetches is logged as it finishes, with its
 * size, and the bar counts finished files against the ones the page has asked for so far.
 * `window.__dfBoot.finish()` (called by BootDone once the page is ready) prints the summary.
 */
export const bootScript = `(function () {
  var box = document.getElementById('df-boot');
  var live = box && box.querySelector('.boot-live');
  if (!live) return;
  var t0 = performance.now(), seen = {}, wanted = {}, done = 0, bytes = 0, over = false, MAX = 9;
  var log = document.createElement('div');
  log.className = 'boot-log';
  var bar = document.createElement('p');
  bar.className = 'boot-bar';
  var head = document.createElement('p');
  head.className = 'boot-dim';
  head.textContent = 'fetching ' + location.pathname;
  live.append(head, log, bar);
  var kb = function (n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1024).toFixed(1) + ' kB'; };
  var pad = function (s, n, left) { s = String(s); return left ? (s.length >= n ? s : ' '.repeat(n - s.length) + s) : (s.length >= n ? s.slice(0, n - 1) + '…' : s + ' '.repeat(n - s.length)); };
  // how many characters fit across an element, so lines are cut to fit instead of overflowing
  // (judged generously: the fallback font is narrower than the site font that replaces it)
  function cols(el) {
    var probe = document.createElement('span');
    probe.textContent = '0000000000';
    probe.style.cssText = 'position:absolute;visibility:hidden';
    el.append(probe);
    var fs = parseFloat(getComputedStyle(el).fontSize);
    var w = Math.max(probe.getBoundingClientRect().width / 10, fs * 0.7);
    probe.remove();
    return Math.floor(el.clientWidth / w);
  }
  function scan() {
    document.querySelectorAll('script[src],link[rel=stylesheet],link[rel=preload],img').forEach(function (el) {
      var u = el.currentSrc || el.src || el.href;
      if (u && !/^data:/.test(u)) wanted[u.split('#')[0]] = 1;
    });
  }
  function draw(final) {
    var total = Math.max(done, Object.keys(Object.assign({}, wanted, seen)).length) || 1;
    var p = final ? 100 : Math.min(99, Math.round((done / total) * 100));
    var room = cols(bar);
    var tail = done + '/' + total + ' files · ' + kb(bytes);
    if (room - tail.length - 9 < 8) tail = done + '/' + total; // narrow screens: drop the size
    var W = Math.max(4, Math.min(24, room - tail.length - 9));
    var n = Math.round((p / 100) * W);
    bar.innerHTML = '<span class="boot-ps">[' + '█'.repeat(n) + '</span><span class="boot-dim">' + '·'.repeat(W - n) + '</span><span class="boot-ps">]</span> ' +
      pad(p + '%', 4, true) + '  <span class="boot-dim">' + tail + '</span>';
  }
  function add(e) {
    if (over || seen[e.name] || /fetch|xmlhttprequest|beacon|other/.test(e.initiatorType)) return;
    seen[e.name] = 1;
    done++;
    var size = e.transferSize || e.encodedBodySize || 0;
    bytes += size;
    var name = decodeURIComponent(e.name.split('?')[0].split('/').pop() || e.name);
    var line = document.createElement('p');
    var NAME = Math.max(8, Math.min(30, cols(log) - 17));
    line.textContent = '  ↓ ' + pad(name, NAME) + ' ' + pad(size ? kb(size) : 'cached', 9, true) + '  ✓';
    log.append(line);
    while (log.childElementCount > MAX) log.firstElementChild.remove();
  }
  scan();
  draw();
  try {
    var po = new PerformanceObserver(function (list) { scan(); list.getEntries().forEach(add); draw(); });
    po.observe({ type: 'resource', buffered: true });
  } catch (e) {}
  document.addEventListener('readystatechange', function () { scan(); draw(); });
  window.__dfBoot = {
    finish: function () {
      if (over) return;
      over = true;
      try { po.disconnect(); } catch (e) {}
      draw(true);
      var ok = document.createElement('p');
      ok.innerHTML = '<span class="boot-ps">✓</span> ready in ' + ((performance.now() - t0) / 1000).toFixed(2) + 's';
      live.append(ok);
    },
  };
})();`;

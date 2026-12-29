(function () {
  var fmt = function (n) { return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Count a number up or down to its new value.
  function tween(el, to, pct) {
    var from = parseFloat(el.dataset.v || '0'); el.dataset.v = to;
    var show = function (v) { el.textContent = pct ? Math.round(v * 100) + '%' : fmt(v); };
    if (still || from === to) return show(to);
    var t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / 320); k = 1 - Math.pow(1 - k, 3);
      show(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  // Screenshot tabs.
  document.querySelectorAll('.viewer').forEach(function (v) {
    var img = v.querySelector('.shot img'), tabs = v.querySelectorAll('.tabs button');
    tabs.forEach(function (b) {
      b.addEventListener('click', function () {
        tabs.forEach(function (x) { x.setAttribute('aria-selected', x === b); });
        img.src = b.dataset.src; img.alt = b.dataset.alt;
      });
    });
  });

  // Home page: the ticket fills itself in once.
  var ticket = document.querySelector('.ticket[data-play]');
  if (ticket) {
    var parts = ticket.querySelectorAll('li, .total, .yours div, .stamp');
    parts.forEach(function (el, i) {
      setTimeout(function () {
        el.classList.add('on');
        var n = el.querySelector('[data-to]');
        if (n) tween(n, parseFloat(n.dataset.to), n.hasAttribute('data-pct'));
      }, still ? 0 : 500 + i * 330);
    });
  }

  // Trade page: the calculator.
  var dataEl = document.getElementById('kit-data');
  if (!dataEl) return;
  var data = JSON.parse(dataEl.textContent);
  var $ = function (id) { return document.getElementById(id); };
  var num = function (id) { var v = parseFloat($(id).value); return isFinite(v) && v > 0 ? v : 0; };
  var lastState = '';
  function run() {
    var sub = 0, mins = 0, mats = 0;
    data.services.forEach(function (s, i) { var q = num('q' + i); sub += q * s[2]; mins += q * s[3]; mats += q * s[4]; });
    var price = sub > 0 ? Math.max(sub, num('minimum')) : 0;
    var mph = num('mph') || 30;
    var labor = (mins / 60 + num('miles') / mph) * num('crew') * num('wage');
    var vehicle = num('miles') * num('permile');
    var oh = num('overhead') / 100, target = num('target') / 100;
    var cost = price > 0 ? labor + mats + vehicle + price * oh : 0;
    var profit = price - cost, margin = price > 0 ? profit / price : 0;
    var floor = (1 - oh - target) > 0 ? (labor + mats + vehicle) / (1 - oh - target) : 0;
    tween($('r-price'), price); tween($('r-cost'), cost); tween($('r-profit'), profit); tween($('r-margin'), margin, true);
    var stamp = $('r-stamp'), note = $('r-note');
    var state = price === 0 ? 'none' : margin >= target ? 'ok' : 'low';
    stamp.className = 'stamp ' + (state === 'ok' ? '' : state);
    stamp.textContent = state === 'ok' ? 'Meets target' : 'Below target';
    note.textContent = state === 'none' ? 'Enter a quantity to see what the job earns.'
      : state === 'ok' ? 'This job clears the margin you set.'
      : 'Charge at least ' + fmt(floor) + ' to reach your target margin.';
    if (state !== lastState && state !== 'none' && !still) { stamp.classList.add('thump'); setTimeout(function () { stamp.classList.remove('thump'); }, 400); }
    lastState = state;
  }
  document.querySelectorAll('.calc input').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();

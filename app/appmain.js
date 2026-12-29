/* FairQuote app: quotes, profit check and invoices. All data stays in this browser (localStorage). */
(function () {
  'use strict';
  var TRADES = window.FQ_TRADES, FULL = window.FQ_EDITION === 'full', BUY = window.FQ_BUY || '';
  var KEY = 'fairquote.v1';
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function tradeBy(slug) { return TRADES.filter(function (t) { return t.slug === slug; })[0] || TRADES[0]; }
  function today(plus) { var d = new Date(Date.now() + (plus || 0) * 864e5); return d.toISOString().slice(0, 10); }
  function num(v) { v = parseFloat(v); return isFinite(v) && v > 0 ? v : 0; }

  // ---------- state ----------
  function fresh() {
    var t = TRADES[0];
    return {
      biz: { name: '', address: '', phone: '', email: '', logo: '', currency: '$', terms: 'Payment due within 14 days. Thank you for your business.',
        wage: t.wage, crew: t.crew, permile: 0.7, mph: 30, overhead: 15, target: 20, tax: 0, minimum: t.minimum, costsTouched: false },
      trade: t.slug, books: {}, job: { customer: '', address: '', miles: t.miles, lines: [] },
      next: { quote: 1001, invoice: 1001 }, docs: []
    };
  }
  var S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { S = fresh(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }
  function book() {
    if (!S.books[S.trade]) S.books[S.trade] = tradeBy(S.trade).services.map(function (s) { return s.slice(); });
    return S.books[S.trade];
  }
  function money(n) {
    var neg = n < 0 ? '-' : '';
    return neg + S.biz.currency + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // ---------- the arithmetic (same as the spreadsheet kit) ----------
  function calc() {
    var b = S.biz, byName = {}, sub = 0, mins = 0, mats = 0;
    book().forEach(function (s) { byName[s[0]] = s; });
    S.job.lines.forEach(function (l) {
      var s = byName[l.name]; if (!s) return;
      var q = num(l.qty); sub += q * num(l.price); mins += q * num(s[3]); mats += q * num(s[4]);
    });
    var price = sub > 0 ? Math.max(sub, num(b.minimum)) : 0;
    var miles = num(S.job.miles), mph = num(b.mph) || 30;
    var labor = (mins / 60 + miles / mph) * num(b.crew) * num(b.wage);
    var vehicle = miles * num(b.permile), oh = num(b.overhead) / 100, target = num(b.target) / 100;
    var cost = price > 0 ? labor + mats + vehicle + price * oh : 0;
    var floor = 1 - oh - target > 0 ? (labor + mats + vehicle) / (1 - oh - target) : 0;
    var tax = price * num(b.tax) / 100;
    return { sub: sub, price: price, adj: price - sub, tax: tax, total: price + tax, cost: cost, profit: price - cost,
      margin: price > 0 ? (price - cost) / price : 0, target: target, floor: floor };
  }

  // ---------- views ----------
  var VIEWS = ['job', 'book', 'biz'].concat(FULL ? ['saved'] : []);
  function show(v) {
    ['job', 'book', 'biz', 'saved', 'doc'].forEach(function (x) { $('v-' + x).classList.toggle('on', x === v); });
    document.querySelectorAll('.tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.v === v); });
    if (v === 'job') renderJob(); if (v === 'book') renderBook(); if (v === 'biz') renderBiz(); if (v === 'saved') renderSaved();
    window.scrollTo(0, 0);
  }

  function renderResult() {
    var r = calc(), st = $('stamp'), state = r.price === 0 ? 'none' : r.margin >= r.target ? 'ok' : 'low';
    $('r-total').textContent = money(r.total);
    $('r-price').textContent = money(r.price); $('r-tax').textContent = money(r.tax);
    $('r-cost').textContent = money(r.cost); $('r-profit').textContent = money(r.profit);
    $('r-margin').textContent = Math.round(r.margin * 100) + '%';
    st.className = 'stamp ' + (state === 'ok' ? '' : state);
    st.textContent = state === 'ok' ? 'Meets target' : 'Below target';
    $('r-note').textContent = state === 'none' ? 'Add a line to see what the job earns.'
      : state === 'ok' ? 'This job clears the margin you set.'
      : 'Charge at least ' + money(r.floor) + ' before tax to reach your target margin.';
    $('mk-quote').disabled = $('mk-invoice').disabled = r.price === 0;
  }

  function renderJob() {
    var sel = $('trade'); sel.innerHTML = '';
    TRADES.forEach(function (t) { sel.appendChild(el('option', { value: t.slug, text: t.name, selected: t.slug === S.trade ? '' : false })); });
    $('customer').value = S.job.customer; $('caddress').value = S.job.address; $('miles').value = S.job.miles;
    var body = $('lines'); body.innerHTML = '';
    var b = book();
    S.job.lines.forEach(function (l, i) {
      var pick = el('select', { 'aria-label': 'Service', onchange: function () {
        var s = b.filter(function (x) { return x[0] === pick.value; })[0];
        l.name = pick.value; l.unit = s ? s[1] : ''; l.price = s ? s[2] : 0; save(); renderJob();
      } });
      b.forEach(function (s) { pick.appendChild(el('option', { value: s[0], text: s[0], selected: s[0] === l.name ? '' : false })); });
      var total = el('td', { 'class': 'n', text: money(num(l.qty) * num(l.price)) });
      function upd() { total.textContent = money(num(l.qty) * num(l.price)); save(); renderResult(); }
      body.appendChild(el('tr', {}, [
        el('td', {}, [pick]),
        el('td', { 'class': 'w' }, [el('input', { type: 'number', min: 0, step: 'any', value: l.qty, 'aria-label': 'Quantity', oninput: function (e) { l.qty = e.target.value; upd(); } })]),
        el('td', { text: l.unit || '' }),
        el('td', { 'class': 'w' }, [el('input', { type: 'number', min: 0, step: 'any', value: l.price, 'aria-label': 'Unit price', oninput: function (e) { l.price = e.target.value; upd(); } })]),
        total,
        el('td', { 'class': 'x' }, [el('button', { 'class': 'btn x', type: 'button', 'aria-label': 'Remove line', text: '\u00d7', onclick: function () { S.job.lines.splice(i, 1); save(); renderJob(); } })])
      ]));
    });
    $('no-lines').style.display = S.job.lines.length ? 'none' : '';
    renderResult();
  }

  function renderBook() {
    var body = $('book'); body.innerHTML = '';
    $('book-title').textContent = tradeBy(S.trade).name + ' price book';
    book().forEach(function (s, i) {
      function cell(j, type, label) {
        return el('td', { 'class': type === 'number' ? 'w' : '' }, [el('input', { type: type, value: s[j], step: 'any', min: 0, 'aria-label': label, oninput: function (e) {
          var old = s[0]; s[j] = type === 'number' ? e.target.value : e.target.value;
          if (j === 0) S.job.lines.forEach(function (l) { if (l.name === old) l.name = s[0]; });
          save();
        } })]);
      }
      body.appendChild(el('tr', {}, [cell(0, 'text', 'Service'), cell(1, 'text', 'Unit'), cell(2, 'number', 'Price'), cell(3, 'number', 'Minutes per unit'), cell(4, 'number', 'Material cost per unit'),
        el('td', { 'class': 'x' }, [el('button', { 'class': 'btn x', type: 'button', 'aria-label': 'Remove service', text: '\u00d7', onclick: function () {
          S.job.lines = S.job.lines.filter(function (l) { return l.name !== s[0]; }); book().splice(i, 1); save(); renderBook();
        } })])]));
    });
  }

  var BIZ_FIELDS = ['name', 'address', 'phone', 'email', 'currency', 'terms', 'wage', 'crew', 'permile', 'mph', 'overhead', 'target', 'tax', 'minimum'];
  function renderBiz() {
    BIZ_FIELDS.forEach(function (k) { $('b-' + k).value = S.biz[k]; });
    var box = $('logo-box'); box.innerHTML = '';
    if (!FULL) {
      box.appendChild(el('div', { 'class': 'locked' }, [
        el('strong', { text: 'Your logo on quotes and invoices is part of the full app. ' }),
        el('span', { text: 'The full app also removes the FairQuote line at the bottom of your documents and keeps a history of saved quotes and invoices. ' }),
        BUY ? el('a', { href: BUY, text: 'Get the full app' }) : el('span', { text: 'It will be available to buy soon.' })]));
      return;
    }
    if (S.biz.logo) box.appendChild(el('img', { src: S.biz.logo, alt: 'Your logo' }));
    var file = el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Choose logo image', style: 'max-width:280px', onchange: function () { readLogo(file.files[0]); } });
    box.appendChild(file);
    if (S.biz.logo) box.appendChild(el('button', { 'class': 'btn small line', type: 'button', text: 'Remove logo', onclick: function () { S.biz.logo = ''; save(); renderBiz(); } }));
  }
  function readLogo(f) {
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        S.biz.logo = c.toDataURL('image/png'); save(); renderBiz();
      };
      img.onerror = function () { alert('That file could not be read as an image. Try a PNG or JPG.'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(f);
  }

  // ---------- documents ----------
  function makeDoc(type) {
    var r = calc(); if (r.price === 0) return;
    var lines = S.job.lines.filter(function (l) { return num(l.qty) > 0; }).map(function (l) {
      return { name: l.name, unit: l.unit || '', qty: num(l.qty), price: num(l.price) };
    });
    if (r.adj > 0.005) lines.push({ name: 'Minimum job charge adjustment', unit: '', qty: 1, price: r.adj });
    var d = { id: Date.now(), type: type, no: (type === 'invoice' ? 'INV-' : 'Q-') + S.next[type]++, date: today(), due: today(14),
      customer: S.job.customer, address: S.job.address, lines: lines, price: r.price, taxRate: num(S.biz.tax), tax: r.tax, total: r.total, paid: false };
    if (FULL) S.docs.unshift(d);
    save(); openDoc(d);
  }
  var current = null;
  function openDoc(d) {
    current = d; var b = S.biz, sheet = $('sheet'); sheet.innerHTML = '';
    var rows = d.lines.map(function (l) {
      return el('tr', {}, [el('td', { text: l.name }), el('td', { 'class': 'n', text: String(l.qty) + (l.unit ? ' ' + l.unit : '') }),
        el('td', { 'class': 'n', text: money(l.price) }), el('td', { 'class': 'n', text: money(l.qty * l.price) })]);
    });
    sheet.appendChild(el('div', { 'class': 'head' }, [
      el('div', { 'class': 'biz' }, [FULL && b.logo ? el('img', { src: b.logo, alt: '' }) : null, el('b', { text: b.name || 'Your business name' }),
        el('span', { text: [b.address, b.phone, b.email].filter(Boolean).join('\n') })]),
      el('div', { 'class': 'kind' }, [el('b', { text: d.type === 'invoice' ? 'Invoice' : 'Quote' }), el('span', { text: d.no }), el('span', { text: 'Date: ' + d.date }),
        el('span', { text: (d.type === 'invoice' ? 'Due: ' : 'Valid until: ') + d.due }),
        d.type === 'invoice' && d.paid ? el('span', { 'class': 'paidmark', text: 'PAID' }) : null])]));
    sheet.appendChild(el('div', { 'class': 'to' }, [el('small', { text: d.type === 'invoice' ? 'Bill to' : 'Prepared for' }), el('b', { text: d.customer || 'Customer' }), el('span', { text: d.address || '' })]));
    sheet.appendChild(el('table', {}, [el('thead', {}, [el('tr', {}, [el('th', { text: 'Description' }), el('th', { 'class': 'n', text: 'Qty' }), el('th', { 'class': 'n', text: 'Unit price' }), el('th', { 'class': 'n', text: 'Amount' })])]),
      el('tbody', {}, rows)]));
    sheet.appendChild(el('div', { 'class': 'sum' }, [
      el('div', {}, [el('span', { text: 'Subtotal' }), el('span', { text: money(d.price) })]),
      d.tax > 0 ? el('div', {}, [el('span', { text: 'Tax (' + d.taxRate + '%)' }), el('span', { text: money(d.tax) })]) : null,
      el('div', { 'class': 'tot' }, [el('span', { text: d.type === 'invoice' ? 'Amount due' : 'Total' }), el('span', { text: money(d.paid ? 0 : d.total) })])]));
    if (b.terms) sheet.appendChild(el('p', { 'class': 'terms', text: b.terms }));
    if (!FULL) sheet.appendChild(el('p', { 'class': 'credit', text: 'Made with FairQuote Kits' }));
    $('doc-paid').style.display = FULL && d.type === 'invoice' ? '' : 'none';
    $('doc-paid').textContent = d.paid ? 'Mark as unpaid' : 'Mark as paid';
    $('doc-convert').style.display = d.type === 'quote' ? '' : 'none';
    show('doc');
  }

  function renderSaved() {
    var box = $('saved-list'); box.innerHTML = '';
    if (!S.docs.length) { box.appendChild(el('p', { 'class': 'empty', text: 'Nothing saved yet. Quotes and invoices you create appear here.' })); return; }
    var tb = el('tbody');
    S.docs.forEach(function (d, i) {
      tb.appendChild(el('tr', {}, [el('td', { text: d.no }), el('td', { text: d.date }), el('td', { text: d.customer || 'Customer' }), el('td', { 'class': 'n', text: money(d.total) }),
        el('td', {}, [d.type === 'invoice' ? el('span', { 'class': 'pill' + (d.paid ? ' paid' : ''), text: d.paid ? 'Paid' : 'Unpaid' }) : el('span', { 'class': 'pill', text: 'Quote' })]),
        el('td', { 'class': 'n' }, [el('button', { 'class': 'btn small line', type: 'button', text: 'Open', onclick: function () { openDoc(d); } }),
          el('button', { 'class': 'btn x', type: 'button', 'aria-label': 'Delete ' + d.no, text: '\u00d7', onclick: function () { if (confirm('Delete ' + d.no + '? This cannot be undone.')) { S.docs.splice(i, 1); save(); renderSaved(); } } })])]));
    });
    box.appendChild(el('table', {}, [el('thead', {}, [el('tr', {}, ['Number', 'Date', 'Customer', 'Total', 'Status', ''].map(function (h, i) { return el('th', { 'class': i === 3 ? 'n' : '', text: h }); }))]), tb]));
    var unpaid = S.docs.filter(function (d) { return d.type === 'invoice' && !d.paid; }).reduce(function (a, d) { return a + d.total; }, 0);
    $('unpaid').textContent = 'Unpaid invoices: ' + money(unpaid);
  }

  // ---------- wiring ----------
  function init() {
    var tabs = $('tabs'), names = { job: 'Job', book: 'Price book', biz: 'My business', saved: 'Saved' };
    VIEWS.forEach(function (v) { tabs.appendChild(el('button', { type: 'button', role: 'tab', 'data-v': v, text: names[v], onclick: function () { show(v); } })); });
    $('trade').addEventListener('change', function (e) {
      var t = tradeBy(e.target.value); S.trade = t.slug; S.job.lines = []; S.job.miles = t.miles;
      if (!S.biz.costsTouched) { S.biz.wage = t.wage; S.biz.crew = t.crew; S.biz.minimum = t.minimum; }
      save(); renderJob();
    });
    [['customer', 'customer'], ['caddress', 'address'], ['miles', 'miles']].forEach(function (p) {
      $(p[0]).addEventListener('input', function (e) { S.job[p[1]] = e.target.value; save(); renderResult(); });
    });
    $('add-line').addEventListener('click', function () { var s = book()[0]; if (!s) return; S.job.lines.push({ name: s[0], unit: s[1], qty: 1, price: s[2] }); save(); renderJob(); });
    $('clear-job').addEventListener('click', function () { S.job.lines = []; S.job.customer = ''; S.job.address = ''; save(); renderJob(); });
    $('mk-quote').addEventListener('click', function () { makeDoc('quote'); });
    $('mk-invoice').addEventListener('click', function () { makeDoc('invoice'); });
    $('add-service').addEventListener('click', function () { book().push(['New service', 'each', 0, 0, 0]); save(); renderBook(); });
    $('reset-book').addEventListener('click', function () { if (confirm('Replace this price book with the example prices?')) { delete S.books[S.trade]; S.job.lines = []; save(); renderBook(); } });
    BIZ_FIELDS.forEach(function (k) {
      $('b-' + k).addEventListener('input', function (e) { S.biz[k] = e.target.value; if (['wage', 'crew', 'minimum'].indexOf(k) >= 0) S.biz.costsTouched = true; save(); });
    });
    $('doc-print').addEventListener('click', function () { window.print(); });
    $('doc-back').addEventListener('click', function () { show('job'); });
    $('doc-paid').addEventListener('click', function () { current.paid = !current.paid; save(); openDoc(current); });
    $('doc-convert').addEventListener('click', function () {
      var d = JSON.parse(JSON.stringify(current)); d.id = Date.now(); d.type = 'invoice'; d.no = 'INV-' + S.next.invoice++; d.date = today(); d.due = today(14); d.paid = false;
      if (FULL) S.docs.unshift(d); save(); openDoc(d);
    });
    if (FULL) {
      $('export').addEventListener('click', function () {
        var a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), download: 'fairquote-backup-' + today() + '.json' });
        document.body.appendChild(a); a.click(); a.remove();
      });
      $('import').addEventListener('change', function (e) {
        var f = e.target.files[0]; if (!f) return; var fr = new FileReader();
        fr.onload = function () {
          try { var d = JSON.parse(fr.result); if (!d.biz || !d.job) throw 0; if (confirm('Replace everything in this app with the backup?')) { S = d; save(); show('saved'); } }
          catch (x) { alert('That file is not a FairQuote backup.'); }
        };
        fr.readAsText(f);
      });
    }
    show('job');
    if ('serviceWorker' in navigator && location.protocol === 'https:' && window.FQ_SW) navigator.serviceWorker.register(window.FQ_SW).catch(function () {});
  }
  init();
})();

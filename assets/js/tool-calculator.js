/* 多肽参数计算器 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var W = function (t) { return window.CNSeg ? window.CNSeg.wrap(t) : t; };
  var P = window.Pep;

  function solubility(seq, q) {
    var t, b, warn = [];
    if (q > 0.5) { t = '碱性多肽（净电荷为正）'; b = '先用去离子水溶解。不溶时改用 10%–25% 醋酸；仍不溶，可滴加 10–50 µL TFA 溶开后再稀释到工作浓度。'; }
    else if (q < -0.5) { t = '酸性多肽（净电荷为负）'; b = '先用 pH 7.4 的 PBS 溶解。不溶时滴加少量 0.1 M 碳酸氢铵，再加水稀释。'; }
    else { t = '中性多肽（净电荷接近零，较容易析出）'; b = '先加少量乙腈、甲醇或异丙醇溶开，再缓慢加水稀释。强疏水序列可用少量 DMSO 起溶；有聚集倾向时可试 6 M 盐酸胍或 8 M 尿素，但要确认不影响实验。'; }
    if (seq.indexOf('C') >= 0) warn.push('序列含 Cys：不要用 DMSO（会促进氧化），可改用 DMF，并尽量使用脱气的酸性缓冲液');
    if (seq.indexOf('M') >= 0) warn.push('序列含 Met：容易氧化，不要用 DMSO，也要避免长时间暴露在空气中');
    if (warn.length) b += ' 注意：' + warn.join('；') + '。';
    b += ' 超声会使溶液升温，可能引起降解，尽量少用，并在冰浴中短时间间歇进行。';
    return [t, b];
  }

  function draw(seq, nFree, cFree, pi) {
    var svg = $('chart'), Wd = 520, H = 220, L = 46, R = 12, T = 16, B = 32, mx = 1, qs = [], i, ph, q, d = '', g = '';
    for (i = 0; i <= 140; i++) { ph = i / 10; q = P.charge(seq, ph, nFree, cFree); qs.push([ph, q]); mx = Math.max(mx, Math.abs(q)); }
    mx = Math.ceil(mx);
    var x = function (p) { return L + (p / 14) * (Wd - L - R); };
    var y = function (v) { return T + (1 - (v + mx) / (2 * mx)) * (H - T - B); };
    qs.forEach(function (p, k) { d += (k ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1); });
    for (ph = 0; ph <= 14; ph += 2) g += '<line x1="' + x(ph) + '" y1="' + T + '" x2="' + x(ph) + '" y2="' + (H - B) + '" stroke="#d6dde2"/><text x="' + x(ph) + '" y="' + (H - 20) + '" font-size="13" text-anchor="middle" fill="#566773">' + ph + '</text>';
    svg.setAttribute('viewBox', '0 0 ' + Wd + ' ' + H);
    svg.innerHTML = g +
      '<line x1="' + L + '" y1="' + y(0) + '" x2="' + (Wd - R) + '" y2="' + y(0) + '" stroke="#566773" stroke-dasharray="4 3"/>' +
      '<text x="40" y="' + (y(0) + 4) + '" font-size="13" text-anchor="end" fill="#566773">0</text>' +
      '<text x="40" y="' + (y(mx) + 4) + '" font-size="13" text-anchor="end" fill="#566773">+' + mx + '</text>' +
      '<text x="40" y="' + y(-mx) + '" font-size="13" text-anchor="end" fill="#566773">−' + mx + '</text>' +
      '<text x="' + ((L + Wd - R) / 2) + '" y="' + (H - 2) + '" font-size="13" text-anchor="middle" fill="#566773">pH</text>' +
      '<path d="' + d + '" fill="none" stroke="#2d4150" stroke-width="2.5"/>' +
      '<line x1="' + x(pi) + '" y1="' + T + '" x2="' + x(pi) + '" y2="' + (H - B) + '" stroke="#c44a1c" stroke-width="2"/>' +
      '<circle cx="' + x(pi) + '" cy="' + y(0) + '" r="5" fill="#c44a1c"/>' +
      '<text x="' + (x(pi) + (pi > 9 ? -8 : 8)) + '" y="' + (T + 14) + '" font-size="14" font-weight="700" fill="#c44a1c" text-anchor="' + (pi > 9 ? 'end' : 'start') + '">pI ' + pi.toFixed(2) + '</text>';
  }

  function run() {
    var seq = P.clean($('seq').value), e = $('err'), bad = P.invalid(seq);
    var nt = $('nt').value, ct = $('ct').value;
    if (!seq) { e.textContent = '请输入氨基酸序列（单字母，例如 YGRKKRRQRRR）。'; return; }
    if (bad.length) { e.textContent = '无法识别的字母：' + bad.join('、') + '。B、J、O、U、X、Z 不是标准氨基酸的单字母代码。'; return; }
    e.textContent = '';
    var nFree = P.NT[nt].free, cFree = P.CT[ct].free;
    var m = P.mass(seq, nt, ct), pi = P.pI(seq, nFree, cFree), q7 = P.charge(seq, 7, nFree, cFree);
    var cnt = P.count(seq), gv = P.gravy(seq), eps = P.ext280(seq);
    var mg = parseFloat($('mg').value) || 0, net = parseFloat($('net').value) || 100, mM = parseFloat($('mm').value) || 0;
    if (net > 100) net = 100;
    var pure = mg * net / 100;
    var vol = (pure > 0 && mM > 0) ? (pure / m.avg) / mM * 1000 : 0;  // mL
    var volTxt = vol ? (vol < 1 ? P.fmt(vol * 1000, 0) + ' µL' : P.fmt(vol, 2) + ' mL') : '—';
    var items = [
      ['肽长', seq.length + ' aa'], ['平均分子量', P.fmt(m.avg, 2)], ['单同位素分子量', P.fmt(m.mono, 3)],
      ['等电点 pI（估算）', pi.toFixed(2), 1], ['pH 7.0 净电荷', (q7 >= 0 ? '+' : '−') + Math.abs(q7).toFixed(2)],
      ['ε280（还原态，M⁻¹cm⁻¹）', eps ? eps.toLocaleString('en') : '0'], ['平均疏水性 GRAVY', gv.toFixed(2)],
      ['纯肽质量', P.fmt(pure, 2) + ' mg'], ['需加溶剂体积', volTxt, 1]
    ];
    $('out').innerHTML = items.map(function (it) { return '<div><span>' + it[0] + '</span><b' + (it[2] ? ' class="hot"' : '') + '>' + it[1] + '</b></div>'; }).join('');
    draw(seq, nFree, cFree, pi);
    var s = solubility(seq, P.roughCharge(seq, nFree, cFree));
    $('solv').innerHTML = '<b>' + W(s[0]) + '</b>' + W(s[1]);
    $('chips').innerHTML = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || a.localeCompare(b); })
      .map(function (a) { return '<i>' + a + ' ' + cnt[a] + '（' + (cnt[a] / seq.length * 100).toFixed(0) + '%）</i>'; }).join('') +
      (eps === 0 ? '<i>无 Trp、Tyr，280 nm 几乎没有吸收，建议用氨基酸分析定量</i>' : '');
  }

  function clear() {
    ['out', 'chips', 'solv'].forEach(function (id) { $(id).innerHTML = ''; });
    $('chart').innerHTML = ''; $('err').textContent = ''; $('seq').value = ''; $('seq').focus();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var qs = new URLSearchParams(location.search).get('seq');
    if (qs) $('seq').value = P.clean(qs);
    $('go').addEventListener('click', run);
    $('clr').addEventListener('click', clear);
    ['seq', 'nt', 'ct', 'mg', 'net', 'mm'].forEach(function (id) { $(id).addEventListener('input', run); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-s]'), function (b) {
      b.addEventListener('click', function () { $('seq').value = b.getAttribute('data-s'); run(); });
    });
    run();
  });
})();

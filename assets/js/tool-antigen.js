/* 抗原表位设计助手：用 Hopp-Woods 亲水性滑窗，在蛋白序列里挑适合做免疫原的肽段。仅供参考。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var W = function (t) { return window.CNSeg ? window.CNSeg.wrap(t) : t; };
  var P = window.Pep;
  var HYD = 'WILFMVY';

  function smooth(seq, w) {
    var out = [], half = Math.floor(w / 2), i, j, s, n;
    for (i = 0; i < seq.length; i++) {
      s = 0; n = 0;
      for (j = i - half; j <= i + half; j++) if (j >= 0 && j < seq.length) { s += P.HW[seq[j]]; n++; }
      out.push(s / n);
    }
    return out;
  }
  function hasRun(s, set, n) { var c = 0, i; for (i = 0; i < s.length; i++) { c = set.indexOf(s[i]) >= 0 ? c + 1 : 0; if (c >= n) return true; } return false; }

  function candidates(seq, len) {
    var out = [], i, j, s, sc, flags, pen;
    for (i = 0; i + len <= seq.length; i++) {
      s = seq.slice(i, i + len); sc = 0;
      for (j = 0; j < s.length; j++) sc += P.HW[s[j]];
      sc /= len; flags = []; pen = 0;
      if (/N[^P][ST]/.test(s)) { flags.push('含 N-糖基化位点（N-X-S/T）'); pen += 0.4; }
      if (s.indexOf('C') >= 0) { flags.push('内部含 Cys，会影响偶联方向'); pen += 0.5; }
      if (hasRun(s, HYD, 4)) { flags.push('含连续疏水段，可能难溶'); pen += 0.5; }
      if (s.indexOf('M') >= 0) { flags.push('含 Met，容易氧化'); pen += 0.15; }
      if (s.indexOf('DG') >= 0) { flags.push('含 Asp-Gly，合成时有副反应风险'); pen += 0.2; }
      out.push({ start: i, end: i + len, seq: s, score: sc, adj: sc - pen, flags: flags });
    }
    return out;
  }
  function pick(list, n) {
    var sorted = list.slice().sort(function (a, b) { return b.adj - a.adj; }), chosen = [];
    sorted.forEach(function (c) {
      if (chosen.length >= n) return;
      if (chosen.every(function (x) { return c.end <= x.start || c.start >= x.end; })) chosen.push(c);
    });
    return chosen;
  }

  function plot(prof, chosen) {
    var svg = $('chart'), Wd = 640, H = 220, L = 46, R = 12, T = 14, B = 34, n = prof.length;
    var mn = Math.min.apply(null, prof), mx = Math.max.apply(null, prof), lo = Math.floor(mn), hi = Math.ceil(mx);
    if (hi === lo) hi = lo + 1;
    var x = function (i) { return L + (i / Math.max(1, n - 1)) * (Wd - L - R); };
    var y = function (v) { return T + (1 - (v - lo) / (hi - lo)) * (H - T - B); };
    var d = '', k, g = '', rects = '';
    prof.forEach(function (v, i) { d += (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); });
    chosen.forEach(function (c, idx) {
      rects += '<rect x="' + x(c.start) + '" y="' + T + '" width="' + Math.max(3, x(c.end - 1) - x(c.start)) + '" height="' + (H - T - B) + '" fill="#d4351c" opacity=".14"/>' +
        '<text x="' + ((x(c.start) + x(c.end - 1)) / 2) + '" y="' + (T + 14) + '" font-size="14" font-weight="700" text-anchor="middle" fill="#9f2410">' + (idx + 1) + '</text>';
    });
    for (k = lo; k <= hi; k++) g += '<line x1="' + L + '" y1="' + y(k) + '" x2="' + (Wd - R) + '" y2="' + y(k) + '" stroke="#dcd7cf"/><text x="40" y="' + (y(k) + 4) + '" font-size="13" text-anchor="end" fill="#5a6572">' + k + '</text>';
    var ticks = Math.min(6, n), t = '';
    for (k = 0; k <= ticks; k++) { var pos = Math.round(k * (n - 1) / ticks); t += '<text x="' + x(pos) + '" y="' + (H - 12) + '" font-size="13" text-anchor="middle" fill="#5a6572">' + (pos + 1) + '</text>'; }
    svg.setAttribute('viewBox', '0 0 ' + Wd + ' ' + H);
    svg.innerHTML = g + rects + t +
      '<line x1="' + L + '" y1="' + y(0) + '" x2="' + (Wd - R) + '" y2="' + y(0) + '" stroke="#5a6572" stroke-dasharray="4 3"/>' +
      '<path d="' + d + '" fill="none" stroke="#161d27" stroke-width="2.2"/>';
  }

  function run() {
    var seq = P.clean($('seq').value), e = $('err'), bad = P.invalid(seq);
    var len = parseInt($('len').value, 10) || 15;
    if (!seq) { e.textContent = '请粘贴蛋白质序列（单字母）。'; return; }
    if (bad.length) { e.textContent = '无法识别的字母：' + bad.join('、') + '。'; return; }
    if (seq.length < len + 3) { e.textContent = '序列至少需要比目标肽长度多 3 个氨基酸（当前 ' + seq.length + ' aa）。'; return; }
    e.textContent = '';
    var prof = smooth(seq, 6), list = candidates(seq, len), chosen = pick(list, 5);
    plot(prof, chosen);
    $('res').innerHTML = chosen.map(function (c, i) {
      var hasC = c.seq.indexOf('C') >= 0;
      var conj = hasC ? '内部已有 Cys，建议改用其他偶联方式，或请工程师评估。' : '如需偶联 KLH 或 BSA，可在 C 端加一个 Cys：' + c.seq + 'C';
      return '<li class="lv-' + (c.flags.length ? 'mid' : 'lo') + '"><b>候选 ' + (i + 1) + '：第 ' + (c.start + 1) + '–' + c.end + ' 位，亲水性均值 ' + c.score.toFixed(2) + '</b>' +
        '<span class="seqview">' + c.seq + '</span>' +
        '<span>' + W(c.flags.length ? '需要注意：' + c.flags.join('；') + '。' : '没有发现明显的风险位点。') + '</span>' +
        '<span>' + W(conj) + '</span>' +
        '<span><a href="/tools/peptide-calculator/?seq=' + c.seq + '">查看分子量与等电点</a>　<a href="/tools/synthesis-difficulty/?seq=' + c.seq + '">预估合成难度</a></span></li>';
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('go').addEventListener('click', run);
    ['seq', 'len'].forEach(function (id) { $(id).addEventListener('input', run); });
    run();
  });
})();

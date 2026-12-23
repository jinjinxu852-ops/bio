/* 用量换算器：按实验设计反推需要订购多少毫克多肽。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var W = function (t) { return window.CNSeg ? window.CNSeg.wrap(t) : t; };
  var P = window.Pep;
  var PLATE = { 96: 100, 48: 250, 24: 500, 12: 1000, 6: 2000 };      // 每孔常用培养体积 µL，可手动改
  var SIZES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];            // 常见订购规格 mg（仅作参考）

  function num(id, d) { var v = parseFloat($(id).value); return isFinite(v) ? v : d; }

  function run() {
    var e = $('err'), mw = num('mw', 0), seq = P.clean($('seq').value);
    if (seq) {
      if (P.invalid(seq).length) { e.textContent = '序列里有无法识别的字母。'; return; }
      mw = P.mass(seq, $('nt').value, $('ct').value).avg;
      $('mw').value = mw.toFixed(2);
    }
    var wells = num('wells', 0), vol = num('vol', 0), c = num('conc', 0), net = Math.min(100, num('net', 100)), stock = num('stock', 0), extra = num('extra', 0);
    if (!(mw > 0 && wells > 0 && vol > 0 && c > 0 && net > 0)) { e.textContent = '请填写分子量（或序列）、孔数、每孔体积、终浓度和净肽含量，且都要大于 0。'; return; }
    e.textContent = '';
    var totalL = wells * vol * 1e-6;                  // 总体积 L
    var mol = c * 1e-6 * totalL;                      // mol
    var pure = mol * mw * 1000;                       // 纯肽 mg
    var withExtra = pure * (1 + extra / 100);
    var powder = withExtra / (net / 100);
    var size = SIZES.filter(function (s) { return s >= powder; })[0];
    var perWellUL = stock > 0 ? vol * c / (stock * 1000) : 0;   // 每孔加储存液 µL（c µM，stock mM）
    var stockUL = stock > 0 ? perWellUL * wells * (1 + extra / 100) : 0;
    var items = [
      ['总培养体积', P.fmt(totalL * 1000, 2) + ' mL'],
      ['纯肽理论用量', P.fmt(pure, 3) + ' mg'],
      ['含余量的纯肽', P.fmt(withExtra, 3) + ' mg'],
      ['需要的冻干粉', P.fmt(powder, 3) + ' mg', 1],
      ['参考订购规格', size ? size + ' mg' : '超过 1 g，请咨询', 1]
    ];
    if (stock > 0) { items.push(['每孔加储存液', P.fmt(perWellUL, 2) + ' µL']); items.push(['储存液总量（含余量）', P.fmt(stockUL, 1) + ' µL']); }
    $('out').innerHTML = items.map(function (it) { return '<div><span>' + it[0] + '</span><b' + (it[2] ? ' class="hot"' : '') + '>' + it[1] + '</b></div>'; }).join('');
    var tips = [];
    if (stock > 0 && perWellUL < 0.5) tips.push('每孔加入的储存液不足 0.5 µL，移液误差会很大，建议先做一步中间稀释。');
    if (stock > 0 && perWellUL > vol * 0.01) tips.push('储存液占培养体积超过 1%，如果溶剂是 DMSO 等有机溶剂，请确认细胞可以耐受。');
    if (net === 100) tips.push('净肽含量按 100 计算。实际冻干粉里含有水分和平衡离子，净肽含量通常低于这个数，订购时请向实验室索取，或多留一些余量。');
    $('tips').innerHTML = tips.map(function (t) { return '<li class="lv-lo"><span>' + W(t) + '</span></li>'; }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('plate').addEventListener('change', function () { var v = this.value; if (PLATE[v]) { $('vol').value = PLATE[v]; } run(); });
    ['seq', 'nt', 'ct', 'mw', 'wells', 'vol', 'conc', 'net', 'stock', 'extra'].forEach(function (id) { $(id).addEventListener('input', run); });
    $('go').addEventListener('click', run);
    run();
  });
})();

/* 合成难度预估：按经验规则给出"低/中/高"和原因。仅供参考。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var W = function (t) { return window.CNSeg ? window.CNSeg.wrap(t) : t; };
  var P = window.Pep;
  var HYD = 'WILFMVY';   // 疏水残基（与常见溶解性指南一致）

  function runsOf(seq, test, min) {
    var out = [], i = 0, j;
    while (i < seq.length) {
      if (test(seq[i], i)) { j = i; while (j < seq.length && test(seq[j], j)) j++; if (j - i >= min) out.push([i, j]); i = j; }
      else i++;
    }
    return out;
  }
  function mark(marks, a, b) { for (var i = a; i < b; i++) marks[i] = true; }

  function analyze(seq) {
    var L = seq.length, cnt = P.count(seq), finds = [], score = 0, marks = [], i, f;
    for (i = 0; i < L; i++) marks.push(false);
    function add(lv, pts, title, text) { score += pts; finds.push({ lv: lv, title: title, text: text }); }

    // 长度
    if (L > 40) add('hi', 3, '序列很长（' + L + ' aa）', '每一步偶联都有少量失败，序列越长，缺失肽等杂质越多，纯化也更难。建议先咨询长肽合成方案，或考虑分段合成后连接。');
    else if (L > 30) add('mid', 2, '序列偏长（' + L + ' aa）', '长度超过 30 aa 后，杂质明显增多，一般需要单独评估和报价。');
    else if (L > 20) add('mid', 1, '长度为 ' + L + ' aa', '处于中等长度，通常可以合成，纯度要求高时周期可能更长。');

    // 疏水
    var hn = 0; for (i = 0; i < L; i++) if (HYD.indexOf(seq[i]) >= 0) hn++;
    var frac = hn / L;
    if (frac > 0.5) add('hi', 2, '疏水残基占 ' + Math.round(frac * 100) + '%', 'W、I、L、F、M、V、Y 合计超过一半，多肽往往难溶、容易聚集，纯化和后续配液都可能遇到困难。');
    else if (frac > 0.4) add('mid', 1, '疏水残基占 ' + Math.round(frac * 100) + '%', '疏水残基偏多，溶解性可能较差，配液时需要有机溶剂辅助。');

    var hr = runsOf(seq, function (a) { return HYD.indexOf(a) >= 0; }, 5);
    hr.forEach(function (r) { mark(marks, r[0], r[1]); });
    if (hr.length) {
      var longest = Math.max.apply(null, hr.map(function (r) { return r[1] - r[0]; }));
      add(longest >= 7 ? 'hi' : 'mid', longest >= 7 ? 2 : 1, '连续疏水段（最长 ' + longest + ' 个）',
        '连续的疏水残基容易在树脂上聚集，造成偶联和脱保护不完全。位置：' + hr.map(function (r) { return (r[0] + 1) + '–' + r[1]; }).join('、') + '。');
    }
    // 疏水富集区：任意 10 个残基里有 7 个以上是疏水残基（中间夹着 G、A 也算）
    var dens = [], merged = [], dc, dj;
    for (i = 0; i + 10 <= L; i++) {
      dc = 0; for (dj = i; dj < i + 10; dj++) if ('AVILMFWY'.indexOf(seq[dj]) >= 0) dc++;
      if (dc >= 7) dens.push([i, i + 10]);
    }
    dens.forEach(function (r) { var last = merged[merged.length - 1]; if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push([r[0], r[1]]); });
    merged.forEach(function (r) { mark(marks, r[0], r[1]); });
    if (merged.length) add('hi', 2, '疏水富集区', '连续 10 个残基里有 7 个以上是疏水残基（A、V、I、L、M、F、W、Y），即使中间夹着 G，也容易在树脂上聚集，合成和纯化都会更困难。位置：' + merged.map(function (r) { return (r[0] + 1) + '–' + r[1]; }).join('、') + '。');
    var br = runsOf(seq, function (a) { return 'VIT'.indexOf(a) >= 0; }, 4);
    br.forEach(function (r) { mark(marks, r[0], r[1]); });
    if (br.length) add('mid', 1, 'β-支链残基成串（V、I、T）', '连续的 Val、Ile、Thr 空间位阻大，偶联较慢，也容易形成β折叠聚集。位置：' + br.map(function (r) { return (r[0] + 1) + '–' + r[1]; }).join('、') + '。');

    var rep = [], rm, reRep = /(.)\1{3,}/g;
    while ((rm = reRep.exec(seq)) !== null) rep.push([rm.index, rm.index + rm[0].length]);
    rep.forEach(function (r) { mark(marks, r[0], r[1]); });
    if (rep.length) add('mid', 1, '连续相同残基', '同一个氨基酸连续出现 4 个以上（' + rep.map(function (r) { return seq[r[0]] + '×' + (r[1] - r[0]); }).join('、') + '），偶联可能不完全，需要延长反应或重复偶联。');

    // 半胱氨酸、甲硫氨酸、色氨酸
    if (cnt.C >= 4) add('hi', 2, '含 ' + cnt.C + ' 个 Cys', '多个半胱氨酸会涉及二硫键配对策略，成环或折叠的方案要提前设计。');
    else if (cnt.C >= 2) add('mid', 1, '含 ' + cnt.C + ' 个 Cys', '需要确认是否做二硫键环化。游离巯基容易氧化，保存时要注意。');
    else if (cnt.C === 1) add('lo', 0, '含 1 个 Cys', '游离巯基容易氧化成二聚体，溶解时避免用 DMSO。');
    var mw = (cnt.M || 0) + (cnt.W || 0);
    if (mw >= 3) add('mid', 1, '含 ' + mw + ' 个 Met 或 Trp', '这两种残基容易氧化，合成、切割和保存过程都要控制氧化。');
    else if (mw > 0) add('lo', 0, '含 Met 或 Trp', '容易氧化，建议分装冻存，避免反复冻融。');

    // 易出副反应的位点
    var dg = [], dsn = [], dp = [], ng = [];
    for (i = 0; i < L - 1; i++) {
      var p = seq[i] + seq[i + 1];
      if (p === 'DG') dg.push(i); else if (p === 'DS' || p === 'DN') dsn.push(i); else if (p === 'DP') dp.push(i); else if (p === 'NG') ng.push(i);
    }
    if (dg.length) { dg.forEach(function (k) { mark(marks, k, k + 2); }); add('mid', Math.min(2, dg.length), 'Asp-Gly（DG）位点 ' + dg.length + ' 处', '这一对氨基酸在合成中容易形成天冬酰亚胺，产生难以分离的副产物。位置：' + dg.map(function (k) { return (k + 1) + '–' + (k + 2); }).join('、') + '。'); }
    if (dsn.length) { dsn.forEach(function (k) { mark(marks, k, k + 2); }); add('lo', 0, 'Asp-Ser / Asp-Asn 位点', '也有一定的天冬酰亚胺风险，通常可以通过工艺控制。'); }
    if (dp.length) { dp.forEach(function (k) { mark(marks, k, k + 2); }); add('lo', 0, 'Asp-Pro（DP）位点', '该肽键在酸性条件下较容易断裂，切割和纯化需要注意条件。'); }
    if (ng.length) { ng.forEach(function (k) { mark(marks, k, k + 2); }); add('lo', 0, 'Asn-Gly（NG）位点', '容易发生脱酰胺，保存时避免碱性和高温。'); }
    if (seq[0] === 'Q') add('lo', 0, 'N 端为 Gln', '可能环化成焦谷氨酸，使分子量减少 17 Da。如需保持游离氨基，请提前说明。');
    if (cnt.R >= 4) add('mid', 1, '含 ' + cnt.R + ' 个 Arg', 'Arg 的保护基脱除较慢，需要延长切割时间，收率可能下降。');

    var lvl = score >= 4 ? 'hi' : score >= 2 ? 'mid' : 'lo';
    return { score: score, lvl: lvl, finds: finds, marks: marks, L: L };
  }

  function seqView(seq, marks) {
    var out = '', i;
    for (i = 0; i < seq.length; i++) {
      if (i && i % 10 === 0) out += ' ';
      out += marks[i] ? '<mark>' + seq[i] + '</mark>' : seq[i];
    }
    return out;
  }

  function run() {
    var seq = P.clean($('seq').value), e = $('err'), bad = P.invalid(seq);
    if (!seq) { e.textContent = '请输入氨基酸序列。'; return; }
    if (bad.length) { e.textContent = '无法识别的字母：' + bad.join('、') + '。'; return; }
    if (seq.length < 2) { e.textContent = '序列太短，请至少输入 2 个氨基酸。'; return; }
    e.textContent = '';
    var r = analyze(seq), name = { lo: '难度较低', mid: '难度中等', hi: '难度较高' }[r.lvl];
    var items = r.finds.slice().sort(function (a, b) { return { hi: 0, mid: 1, lo: 2 }[a.lv] - { hi: 0, mid: 1, lo: 2 }[b.lv]; });
    $('res').innerHTML =
      '<div><span class="badge ' + r.lvl + '">' + name + '</span> <span class="hint">经验评分 ' + r.score + ' 分，序列长度 ' + r.L + ' aa</span></div>' +
      '<div class="bar" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(r.score / 6 * 100)) + '%"></i></div>' +
      (items.length ? '<ul class="finds">' + items.map(function (f) { return '<li class="lv-' + f.lv + '"><b>' + W(f.title) + '</b><span>' + W(f.text) + '</span></li>'; }).join('') + '</ul>'
        : '<p>没有发现明显的风险位点，常规工艺即可合成。</p>') +
      '<div><b>序列（高亮为需要关注的片段）</b><div class="seqview">' + seqView(seq, r.marks) + '</div></div>' +
      '<p class="hint">' + W('这是按经验规则做的粗略预估，最终是否可行、周期和报价以工程师评估为准。') + '</p>' +
      '<p><a class="btn btn-blue" href="/ordering/#quote">带着结果去询价</a></p>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var qs = new URLSearchParams(location.search).get('seq');
    if (qs) $('seq').value = P.clean(qs);
    $('go').addEventListener('click', run);
    $('seq').addEventListener('input', run);
    Array.prototype.forEach.call(document.querySelectorAll('[data-s]'), function (b) {
      b.addEventListener('click', function () { $('seq').value = b.getAttribute('data-s'); run(); });
    });
    run();
  });
})();

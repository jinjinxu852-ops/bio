/* 多肽计算的公共函数：分子量、净电荷、等电点、疏水性、亲水性。全部在浏览器本地计算。 */
(function (root) {
  'use strict';

  // 氨基酸残基质量（单同位素 / 平均）
  var MONO = { G: 57.02146, A: 71.03711, S: 87.03203, P: 97.05276, V: 99.06841, T: 101.04768, C: 103.00919, L: 113.08406, I: 113.08406, N: 114.04293, D: 115.02694, Q: 128.05858, K: 128.09496, E: 129.04259, M: 131.04049, H: 137.05891, F: 147.06841, R: 156.10111, Y: 163.06333, W: 186.07931 };
  var AVG = { G: 57.0519, A: 71.0788, S: 87.0782, P: 97.1167, V: 99.1326, T: 101.1051, C: 103.1388, L: 113.1594, I: 113.1594, N: 114.1038, D: 115.0886, Q: 128.1307, K: 128.1741, E: 129.1155, M: 131.1926, H: 137.1411, F: 147.1766, R: 156.1875, Y: 163.1760, W: 186.2132 };
  // Kyte-Doolittle 疏水性
  var KD = { A: 1.8, R: -4.5, N: -3.5, D: -3.5, C: 2.5, Q: -3.5, E: -3.5, G: -0.4, H: -3.2, I: 4.5, L: 3.8, K: -3.9, M: 1.9, F: 2.8, P: -1.6, S: -0.8, T: -0.7, W: -0.9, Y: -1.3, V: 4.2 };
  // Hopp-Woods 亲水性
  var HW = { R: 3.0, K: 3.0, D: 3.0, E: 3.0, S: 0.3, N: 0.2, Q: 0.2, G: 0.0, P: 0.0, T: -0.4, A: -0.5, H: -0.5, C: -1.0, M: -1.3, V: -1.5, I: -1.8, L: -1.8, Y: -2.3, F: -2.5, W: -3.4 };
  var NAME = { A: '丙氨酸 Ala', R: '精氨酸 Arg', N: '天冬酰胺 Asn', D: '天冬氨酸 Asp', C: '半胱氨酸 Cys', Q: '谷氨酰胺 Gln', E: '谷氨酸 Glu', G: '甘氨酸 Gly', H: '组氨酸 His', I: '异亮氨酸 Ile', L: '亮氨酸 Leu', K: '赖氨酸 Lys', M: '甲硫氨酸 Met', F: '苯丙氨酸 Phe', P: '脯氨酸 Pro', S: '丝氨酸 Ser', T: '苏氨酸 Thr', W: '色氨酸 Trp', Y: '酪氨酸 Tyr', V: '缬氨酸 Val' };
  var PKA = { Cterm: 3.65, D: 3.90, E: 4.07, C: 8.18, Y: 10.46, H: 6.04, Nterm: 8.20, K: 10.54, R: 12.48 };

  // 末端：free 表示游离的氨基/羧基（会带电）
  var NT = { H: { avg: 0, mono: 0, free: true }, Ac: { avg: 42.0367, mono: 42.010565, free: false } };
  var CT = { OH: { avg: 0, mono: 0, free: true }, NH2: { avg: -0.9847, mono: -0.984016, free: false } };
  var WATER = { avg: 18.01528, mono: 18.010565 };

  function clean(raw) { return String(raw || '').toUpperCase().replace(/[^A-Z]/g, ''); }
  function invalid(seq) {
    var bad = {}, i;
    for (i = 0; i < seq.length; i++) if (!AVG[seq[i]]) bad[seq[i]] = 1;
    return Object.keys(bad);
  }
  function mass(seq, nt, ct) {
    var n = NT[nt || 'H'], c = CT[ct || 'OH'], avg = WATER.avg + n.avg + c.avg, mono = WATER.mono + n.mono + c.mono, i;
    for (i = 0; i < seq.length; i++) { avg += AVG[seq[i]]; mono += MONO[seq[i]]; }
    return { avg: avg, mono: mono };
  }
  function count(seq) {
    var c = {}, i;
    for (i = 0; i < seq.length; i++) c[seq[i]] = (c[seq[i]] || 0) + 1;
    return c;
  }
  function charge(seq, ph, nFree, cFree) {
    var q = 0, i, a;
    if (nFree) q += 1 / (1 + Math.pow(10, ph - PKA.Nterm));
    if (cFree) q -= 1 / (1 + Math.pow(10, PKA.Cterm - ph));
    for (i = 0; i < seq.length; i++) {
      a = seq[i];
      if (a === 'K' || a === 'R' || a === 'H') q += 1 / (1 + Math.pow(10, ph - PKA[a]));
      else if (a === 'D' || a === 'E' || a === 'C' || a === 'Y') q -= 1 / (1 + Math.pow(10, PKA[a] - ph));
    }
    return q;
  }
  function pI(seq, nFree, cFree) {
    var lo = 0, hi = 14, i, m;
    for (i = 0; i < 60; i++) { m = (lo + hi) / 2; if (charge(seq, m, nFree, cFree) > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  function gravy(seq) {
    var s = 0, i;
    for (i = 0; i < seq.length; i++) s += KD[seq[i]];
    return s / seq.length;
  }
  // 还原态 280 nm 消光系数（M-1 cm-1）；每形成一对二硫键另加 125
  function ext280(seq) {
    var c = count(seq);
    return (c.W || 0) * 5500 + (c.Y || 0) * 1490;
  }
  // 简单的"近似净电荷"：碱性残基和 N 端 +1，酸性残基和 C 端 -1（用于选溶剂）
  function roughCharge(seq, nFree, cFree) {
    var q = nFree ? 1 : 0, i, a;
    if (cFree) q -= 1;
    for (i = 0; i < seq.length; i++) {
      a = seq[i];
      if (a === 'K' || a === 'R' || a === 'H') q += 1;
      else if (a === 'D' || a === 'E') q -= 1;
    }
    return q;
  }
  function fmt(n, d) { return Number(n).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d }); }

  root.Pep = { MONO: MONO, AVG: AVG, KD: KD, HW: HW, NAME: NAME, PKA: PKA, NT: NT, CT: CT, clean: clean, invalid: invalid, mass: mass, count: count, charge: charge, pI: pI, gravy: gravy, ext280: ext280, roughCharge: roughCharge, fmt: fmt };
})(window);

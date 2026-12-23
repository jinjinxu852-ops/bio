/* 中文断词：在词与词之间插入 <wbr>，配合 CSS word-break:keep-all，让标题、描述里的词不会被拆成两行。
   构建脚本（Node）和浏览器（工具的动态文字）共用这一份。 */
(function (root) {
  'use strict';

  var CJK = /[\u3400-\u9fff]/;

  // 必须整体保留的专业词和常用词（分词器可能切碎，或我们希望它们不被拆开）
  var PROTECT = [
    '多肽定制合成', '荧光标记肽', '荧光标记', '荧光素', '生物素', '磷酸化', '乙酰化', '酰胺化', '糖基化', '甲基化',
    '订书肽', '二硫键', '酰胺键', '净肽含量', '等电点', '分子量', '冻干粉', '氨基酸', '同位素', '偶联',
    '穿膜肽', '抗菌肽', '淀粉样肽', '线性肽', '修饰肽', '环肽', '标签肽', '质谱', '色谱', '纯化',
    '定制', '合成', '修饰', '项目', '工程师', '序列', '纯度', '周期', '报告', '检测', '评估', '方案',
    '可行性', '在线询价', '技术文库', '学术展示', '订购指南', '常见问题', '关于我们', '联系我们',
    '目录多肽', '抗体制备', '实验室', '载体蛋白', '间隔臂', '内毒素', '溶解性', '溶解度', '稳定性',
    '疏水性', '亲水性', '表位', '抗原', '免疫原', '多肽', '净电荷', '消光系数', '平衡离子', '细胞实验',
    '动物实验', '质量保证', '隐私政策', '使用条款', '备案', '营业执照',
    '非天然氨基酸', '天然氨基酸', '副反应', '副产物', '天冬酰亚胺', '半胱氨酸', '甲硫氨酸', '色氨酸', '赖氨酸', '精氨酸',
    '组氨酸', '丝氨酸', '苏氨酸', '酪氨酸', '天冬氨酸', '谷氨酸', '谷氨酰胺', '天冬酰胺', '焦谷氨酸', '链霉亲和素', '亲和素',
    '亲和纯化', '外切酶', '蛋白酶', '激酶', '底物', '构象', '蛋白质', '相互作用', '闭环复分解', '烯烃', '侧链', '树脂',
    '冻干', '称量', '配液', '缓冲液', '有机溶剂', '溶剂', '稀释', '氧化', '二聚体', '巯基', '保护基', '脱保护', '切割',
    '抗体', '载体', '免疫', '疏水', '亲水', '聚集', '凝胶', '溶解', '保存', '分装', '冻存', '纯肽', '粗品', '脱盐',
    '荧光', '染料', '淬灭', '磷酸', '环化', '交联', '成环', '螺旋', '折叠', '残基', '氨基', '羧基', '末端', '抗酶解',
    '合成难度', '风险位点', '罗丹明', '可行性', '常规', '随货', '交付', '报价', '询价', '订购'
  ].sort(function (a, b) { return b.length - a.length; });

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  var PROT_RE = new RegExp(PROTECT.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'g');

  // 单字虚词、介词：不放在行尾（要和后面的词在一起）
  var NB_AFTER = new Set('第每各本该此约共近超仅即若如当将把被按由从对为在向经以用与和及或并可需已但且而还又也都就才很更不无未非请应须先再'.split(''));

  var seg = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('zh-CN', { granularity: 'word' }) : null;

  function tokenize(text) {
    var parts = [], last = 0, m;
    PROT_RE.lastIndex = 0;
    while ((m = PROT_RE.exec(text)) !== null) {
      if (m.index > last) parts.push({ t: text.slice(last, m.index), p: false });
      parts.push({ t: m[0], p: true });
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push({ t: text.slice(last), p: false });
    var toks = [];
    parts.forEach(function (p) {
      if (p.p) { toks.push({ s: p.t, w: true, c: true }); return; }
      if (!seg) { toks.push({ s: p.t, w: false, c: false }); return; }
      for (var it of seg.segment(p.t)) {
        toks.push({ s: it.segment, w: !!it.isWordLike, c: CJK.test(it.segment) });
      }
    });
    return toks;
  }

  function len(s) { return Array.from(s).length; }

  // 连词：只和后面的词粘在一起，可以出现在行首（避免整块太长装不下）
  var CONJ = new Set('与和及或并'.split(''));

  function canBreak(a, b) {
    if (len(b.s) === 1 && b.c && !CONJ.has(b.s)) return false;               // 单字（量词、后缀）跟在前一个词后面
    if (len(a.s) === 1 && a.c && NB_AFTER.has(a.s)) return false; // 虚词不放行尾
    return true;
  }

  // 空格也是换行点：虚词和后面的英文/数字之间、英文数字和后面的助词之间，不让它断开
  function glue(text) {
    text = text.replace(/([第每各本该此约共近超仅即若如当将把被按由从对为在向经以用与和及或并可需已但且而还又也都就才很更不无未非请应须先再])[ \t]+(?=[A-Za-z0-9])/g, '$1\u00A0');
    text = text.replace(/([A-Za-z0-9%)\]])[ \t]+(?=[的了着过们吗呢吧啊之等])/g, '$1\u00A0');
    text = text.replace(/([%\u2030)\]])(?=[\u3400-\u9fff])/g, '$1\u2060');  // % 或括号后面紧跟汉字时，浏览器仍会允许断行，用不换行连接符堵住
    text = text.replace(/([A-Za-z0-9])[ \t]+(?=[端位个条种肽孔次倍])/g, '$1\u00A0');                 // N 端、5 位、30 个
    text = text.replace(/([\u3400-\u9fff])[ \t]+(?=[A-Za-z](?![A-Za-z]))/g, '$1\u00A0');       // 罗丹明 B、维生素 C
    text = text.replace(/([\d%])\u2013(?=\d)/g, '$1\u2060\u2013\u2060');                     // 2–3 周、10%–20%
    text = text.replace(/([A-Za-z])\u2013(?=[A-Za-z])/g, '$1\u2060\u2013\u2060');            // Hopp–Woods
    return glue2(text);
  }
  // 数字和单位之间不换行
  function glue2(text) {
    return text.replace(/(\d)[ \t]+(?=(?:mg|kg|g|µg|μg|mL|µL|μL|L|mM|µM|μM|nM|M|nm|kDa|Da|aa|°C|℃|EU)(?![A-Za-z]))/g, '$1\u00A0');
  }

  // 输入纯文本，输出带 <wbr> 的 HTML 片段（已转义）
  function wrap(text) {
    var toks = tokenize(glue(text)), out = '', i, a, b;
    for (i = 0; i < toks.length; i++) {
      b = toks[i]; a = toks[i - 1];
      if (a && a.w && b.w && (a.c || b.c) && canBreak(a, b)) out += '<wbr>';
      out += esc(b.s);
    }
    return out.replace(/\u00A0/g, '&nbsp;');
  }

  root.CNSeg = { wrap: wrap, tokenize: tokenize, PROTECT: PROTECT, NB_AFTER: NB_AFTER };
})(typeof window !== 'undefined' ? window : globalThis);

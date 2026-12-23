/* 询价表单：校验后整理成一封邮件（用户的邮件程序发出），同时提供"复制内容"。
   正式上线后可改为提交到服务器发信。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var TO = 'ablebio@163.com';

  document.addEventListener('DOMContentLoaded', function () {
    var f = $('quote-form'); if (!f) return;
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var err = $('q-err'), name = $('q-name').value.trim(), mail = $('q-mail').value.trim(), tel = $('q-tel').value.trim(), seq = $('q-seq').value.trim();
      if (!name) { err.textContent = '请填写称呼。'; $('q-name').focus(); return; }
      if (!mail && !tel) { err.textContent = '邮箱和电话至少填写一项，方便我们回复。'; $('q-mail').focus(); return; }
      if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { err.textContent = '邮箱格式不正确。'; $('q-mail').focus(); return; }
      if (!seq) { err.textContent = '请填写序列，或写明需求。'; $('q-seq').focus(); return; }
      if (!$('q-agree').checked) { err.textContent = '请先阅读并勾选同意《隐私政策》。'; $('q-agree').focus(); return; }
      err.textContent = '';
      var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
      var id = 'Q' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + Math.floor(1000 + Math.random() * 9000);
      var src = $('q-src').value;
      var lines = [
        '询价编号：' + id, '称呼：' + name, '单位/课题组：' + $('q-org').value.trim(), '邮箱：' + mail, '电话/微信：' + tel, '',
        '序列：' + seq, '修饰要求：' + $('q-mod').value.trim(), '纯度：' + $('q-purity').value, '数量：' + $('q-qty').value.trim(), '用途：' + $('q-use').value, '',
        '备注：' + $('q-note').value.trim(), '',
        '来源：' + (src === '不填' ? '' : src), '来自页面：' + (document.referrer || '直接访问')
      ];
      var text = lines.join('\n'), subject = '多肽询价 ' + id + ' - ' + name;
      $('q-text').textContent = text; $('q-idshow').textContent = id;
      $('q-msg').style.display = 'block';
      window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
    });
    $('q-copy').addEventListener('click', function () {
      var t = $('q-text').textContent, b = this;
      var done = function () { b.textContent = '已复制'; setTimeout(function () { b.textContent = '复制询价内容'; }, 2000); };
      var manual = function () { window.getSelection().selectAllChildren($('q-text')); b.textContent = '已选中，请按 Ctrl+C 复制'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, manual);
      else manual();
    });
  });
})();

/* Страница по ссылке из QR-кода: читает заказ из адреса, собирает PDF и сразу начинает скачивание */
(function () {
  'use strict';
  var page = document.getElementById('page'), url = '';
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function say(h, p) { page.innerHTML = '<h1>' + h + '</h1><p>' + p + '</p>'; }

  function show(o) {
    var name = ('Пиджак ' + o.no + ' ' + o.client).replace(/[\\/:*?"<>|\s]+/g, ' ').trim() + '.pdf';
    page.innerHTML = '<div class="pic">' + window.Draw.svg('front', o, { changed: {} }) + '</div><h1>Заказ № ' + esc(o.no) + '</h1>' + (o.client ? '<p>' + esc(o.client) + '</p>' : '') +
      '<a class="btn" id="get" aria-disabled="true">Готовим PDF…</a><button class="btn alt" id="send" hidden>Отправить или сохранить</button>' +
      '<p class="small" id="hint" hidden>Скачивание начнётся само. Если файл не появился, нажмите кнопку или откройте ссылку в браузере телефона.</p>';
    var a = document.getElementById('get'), send = document.getElementById('send');
    /* Даём странице показаться до тяжёлой отрисовки */
    return new Promise(function (r) { setTimeout(r, 60); }).then(function () { return window.Pdf.make(o); }).then(function (blob) {
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      a.href = url; a.download = name; a.textContent = 'Скачать PDF'; a.removeAttribute('aria-disabled');
      document.getElementById('hint').hidden = false;
      var file = window.File ? new File([blob], name, { type: 'application/pdf' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { send.hidden = false; send.onclick = function () { navigator.share({ files: [file] }).catch(function () {}); }; }
      a.click();
    }, function () { say('PDF не собрался', 'Обновите страницу. Если не поможет, откройте ссылку в другом браузере.'); });
  }
  function start() {
    if (location.hash.length < 2) { say('Спецификация пиджака', 'Откройте эту страницу по QR-коду или ссылке из заказа.'); return; }
    window.Share.decode(location.hash).then(show, function (e) {
      if (e.message === 'old') say('Браузер устарел', 'Обновите его или откройте ссылку на другом устройстве.');
      else say('Ссылка неполная', 'Часть адреса потерялась при пересылке. Попросите отправить ссылку ещё раз или отсканируйте QR-код.');
    });
  }
  window.addEventListener('hashchange', start);
  start();
})();

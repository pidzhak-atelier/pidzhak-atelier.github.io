/*
  Содержание спецификации: что изменено относительно базового пиджака и что попадает в бланк.
  Общий код для программы (печать) и страницы site/ (PDF по ссылке).
*/
(function () {
  'use strict';
  var C = window.CATALOG, BASE = C.base();
  var STATUS = [['new', 'Новый'], ['work', 'В работе'], ['fit', 'Примерка'], ['ready', 'Готов'], ['done', 'Выдан']];
  var MAT = [['fabric', 'Ткань'], ['lining', 'Подкладка'], ['buttons', 'Пуговицы'], ['thread', 'Нить для петель, пуговиц, строчек'], ['deco', 'Ткань для декора'], ['trim', 'Ткань канта'],
    ['buckle', 'Пряжка'], ['stripe', 'Ткань лампаса'], ['belt', 'Модель пояса из каталога'], ['ribbon', 'Лента из каталога Ribbon'], ['pocket', 'Ткань из каталога Pocket'], ['other', 'Другое']];
  var SIZE = [['size', 'Размер'], ['height', 'Рост, см'], ['chest', 'Обхват груди, см'], ['waist', 'Обхват талии, см'], ['hips', 'Обхват бёдер, см'], ['back', 'Ширина спины, см'],
    ['shoulder', 'Длина плеча, см'], ['sleeve', 'Длина рукава, см'], ['length', 'Длина изделия, см']];

  function ruDate(s) { var p = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return p ? p[3] + '.' + p[2] + '.' + p[1] : ''; }
  function stName(id) { return STATUS.filter(function (s) { return s[0] === id; })[0][1]; }
  function same(a, b) { return Array.isArray(a) ? a.slice().sort().join() === b.slice().sort().join() : a === b; }
  function changedMap(o) {
    var r = {};
    Object.keys(BASE).forEach(function (g) { if (!same(o.sel[g], BASE[g])) r[g] = true; });
    return r;
  }
  function optText(g, id) { var o = C.opt(g, id); return (o.sub && (g === 'closing' || g === 'lining' || g === 'stitch') ? o.sub + ': ' : '') + o.name; }
  function detText(o, g, id) { var d = o.details[g + '/' + id]; return d && d.t ? d.t : ''; }
  function col(o, g, id) { var d = o.details[g + '/' + id]; return d && d.c ? d.c : ''; }
  function changes(o) {
    var out = [];
    C.sections.forEach(function (s) {
      s.groups.forEach(function (g) {
        var G = C.groups[g], v = o.sel[g];
        if (G.type === 'many') v.forEach(function (id) { var op = C.opt(g, id); out.push({ sec: s, g: g, id: id, title: G.title, from: '', to: op.name, code: op.code, det: detText(o, g, id), ask: op.ask, c: col(o, g, id) }); });
        else if (v !== BASE[g] || detText(o, g, v)) { var p = C.opt(g, v); out.push({ sec: s, g: g, id: v, title: G.title, from: v !== BASE[g] ? optText(g, BASE[g]) : '', to: optText(g, v), code: p.code, det: detText(o, g, v), ask: p.ask, c: col(o, g, v) }); }
      });
    });
    return out;
  }
  /* Всё, что печатается в бланке, в готовом для вывода виде */
  function model(o) {
    var ch = changedMap(o), std = [];
    var has = function (x) { return x[1]; };
    Object.keys(C.groups).forEach(function (g) {
      var G = C.groups[g], op;
      if (G.type === 'one' && !ch[g] && !C.groupBlock(o.sel, g)) { op = C.opt(g, o.sel[g]); if (op.code) std.push(G.title + ': ' + op.name + ' ' + op.code); }
    });
    return {
      title: 'Бланк заказа: пиджак', changed: ch, rows: changes(o), std: std.length ? std.join('; ') + '.' : '', note: o.note,
      info: [['Номер заказа', o.no], ['Заказчик', o.client], ['Телефон', o.phone], ['Дата заказа', ruDate(o.date)], ['Дата готовности', ruDate(o.due)], ['Специалист', o.master], ['Статус', stName(o.status)]].filter(has),
      mat: MAT.map(function (m) { return [m[1], o.mat[m[0]]]; }).filter(has),
      size: SIZE.map(function (m) { return [m[1], o.size[m[0]]]; }).filter(has)
    };
  }
  window.Spec = { BASE: BASE, STATUS: STATUS, MAT: MAT, SIZE: SIZE, ruDate: ruDate, stName: stName, same: same, changedMap: changedMap, optText: optText, detText: detText, changes: changes, model: model };
})();

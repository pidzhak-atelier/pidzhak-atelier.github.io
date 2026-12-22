/*
  Хранение заказов. Данные лежат только на этом устройстве:
  Windows  — файл orders.json, через WebView2 (chrome.webview)
  Android  — файл orders.json во внутренней памяти приложения (AndroidHost)
  Браузер  — localStorage, только для разработки
*/
(function () {
  'use strict';
  var C = window.CATALOG, KEY = 'jacket-orders';
  var win = window.chrome && window.chrome.webview, droid = window.AndroidHost;
  var wait = {}, seq = 0;

  if (win) win.addEventListener('message', function (e) {
    var m = e.data, w = wait[m.id];
    if (!w) return;
    delete wait[m.id];
    if (m.ok) w[0](m.data); else w[1](new Error(m.data || 'Ошибка приложения'));
  });
  window.hostReply = function (id, ok, data) {
    var w = wait[id]; if (!w) return;
    delete wait[id];
    if (ok) w[0](data); else w[1](new Error(data || 'Ошибка приложения'));
  };
  function call(cmd, a, b) {
    return new Promise(function (res, rej) {
      var id = 'r' + (++seq);
      wait[id] = [res, rej];
      if (win) win.postMessage({ id: id, cmd: cmd, a: a || '', b: b || '' });
      else if (droid) droid.call(id, cmd, a || '', b || '');
      else browser(cmd, a, b).then(function (d) { window.hostReply(id, true, d); }, function (e) { window.hostReply(id, false, e.message); });
    });
  }
  function browser(cmd, a, b) {
    if (cmd === 'load') return Promise.resolve(localStorage.getItem(KEY) || '');
    if (cmd === 'save') { localStorage.setItem(KEY, a); return Promise.resolve('1'); }
    if (cmd === 'print') { window.print(); return Promise.resolve('1'); }
    if (cmd === 'export') {
      var l = document.createElement('a');
      l.href = URL.createObjectURL(new Blob([b], { type: 'application/json' })); l.download = a; l.click();
      return Promise.resolve('1');
    }
    return new Promise(function (res) {
      var i = document.createElement('input'); i.type = 'file';
      i.onchange = function () { i.files[0].text().then(res); };
      i.click();
    });
  }

  function str(v, n) { return typeof v === 'string' ? v.slice(0, n || 2000) : typeof v === 'number' ? String(v) : ''; }
  function map(o) {
    var r = {};
    if (o && typeof o === 'object') Object.keys(o).slice(0, 60).forEach(function (k) { if (/^[a-z0-9]+$/i.test(k)) r[k] = str(o[k]); });
    return r;
  }
  function color(v, d) { return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d; }

  function cleanConfig(src) {
    var sel = C.base(), det = {}, s = (src && src.sel) || {}, d = (src && src.details) || {};
    Object.keys(sel).forEach(function (g) {
      if (C.groups[g].type === 'many') {
        if (Array.isArray(s[g])) sel[g] = s[g].filter(function (id, i) { return C.opt(g, id) && s[g].indexOf(id) === i; });
      } else if (typeof s[g] === 'string' && C.opt(g, s[g])) sel[g] = s[g];
    });
    C.normalize(sel);
    Object.keys(d).forEach(function (k) {
      var p = k.split('/');
      if (C.groups[p[0]] && C.opt(p[0], p[1]) && d[k]) det[k] = { t: str(d[k].t, 300), c: color(d[k].c, '') };
    });
    return { sel: sel, details: det };
  }

  /* Приводит заказ из файла к ожидаемому виду: чужой или повреждённый файл не должен сломать приложение */
  function clean(o) {
    if (!o || typeof o !== 'object') return null;
    var id = str(o.id, 60);
    if (!/^[a-z0-9-]+$/i.test(id)) return null;
    var c = cleanConfig(o), f = o.fabric || {};
    return {
      id: id, no: str(o.no, 60), client: str(o.client, 200), phone: str(o.phone, 100),
      date: str(o.date, 10), due: str(o.due, 10), master: str(o.master, 200),
      status: ['new', 'work', 'fit', 'ready', 'done'].indexOf(o.status) >= 0 ? o.status : 'new',
      note: str(o.note, 8000), mat: map(o.mat), size: map(o.size),
      fabric: { color: color(f.color, '#2c3a55'), pattern: ['solid', 'stripe', 'check', 'glen', 'herring'].indexOf(f.pattern) >= 0 ? f.pattern : 'solid' },
      sel: c.sel, details: c.details,
      created: Number(o.created) || Date.now(), updated: Number(o.updated) || Date.now(),
      history: (Array.isArray(o.history) ? o.history : []).slice(-200).map(function (h) {
        var r = { t: Number(h && h.t) || 0, who: str(h && h.who, 200), items: ((h && h.items) || []).slice(0, 300).map(function (x) { return str(x, 600); }) };
        if (h && h.snap) { r.snap = cleanConfig(h.snap); r.snap.fabric = { color: color((h.snap.fabric || {}).color, '#2c3a55'), pattern: str((h.snap.fabric || {}).pattern, 12) }; }
        return r;
      })
    };
  }

  window.Store = {
    db: { v: 1, orders: [], draft: null },
    clean: clean,
    load: function () {
      var self = this;
      return call('load').then(function (t) {
        if (!t) return;
        var d = JSON.parse(t);
        self.db.orders = (d.orders || []).map(clean).filter(Boolean);
        self.db.draft = d.draft ? clean(d.draft) : null;
      });
    },
    save: function () { return call('save', JSON.stringify(this.db)); },
    exportFile: function (name, orders) {
      return call('export', name, JSON.stringify({ type: 'jacket-orders', v: 1, orders: orders }));
    },
    importFile: function () {
      var self = this;
      return call('import').then(function (t) {
        if (!t) return null;
        var d;
        try { d = JSON.parse(t); } catch (e) { throw new Error('Это не файл заказов: его не удалось прочитать.'); }
        if (!d || d.type !== 'jacket-orders' || !Array.isArray(d.orders)) throw new Error('В этом файле нет заказов пиджаков.');
        var r = { added: 0, updated: 0, skipped: 0, ids: [] };
        d.orders.map(clean).filter(Boolean).forEach(function (o) {
          var i = self.db.orders.findIndex(function (x) { return x.id === o.id; });
          r.ids.push(o.id);
          if (i < 0) { self.db.orders.push(o); r.added++; }
          else if (o.updated > self.db.orders[i].updated) { self.db.orders[i] = o; r.updated++; }
          else r.skipped++;
        });
        return self.save().then(function () { return r; });
      });
    },
    copy: function (text) { return win ? call('copy', text) : navigator.clipboard.writeText(text); },
    print: function (title) { return call('print', title); }
  };
})();

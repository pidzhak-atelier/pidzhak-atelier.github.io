/*
  Ссылка на спецификацию. Заказ целиком записан в самой ссылке после знака #: эту часть
  браузер не отправляет на сервер, страница site/ собирает из неё PDF на устройстве получателя.

  Вид ссылки: SITE#<1 сжато | 0 без сжатия><base64url>z
  Последняя буква нужна, чтобы мессенджеры не отрезали знаки - и _ в конце адреса.
  В ссылке лежат коды каталога, поэтому менять или удалять старые коды в catalog.js нельзя:
  уже отправленные ссылки потеряют эти детали.
*/
(function () {
  'use strict';
  var P = window.Spec;
  var SITE = 'https://pidzhak-atelier.github.io/studio13/';

  function pack(o) {
    var r = { v: 1 }, put = function (k, v) { if (v && (typeof v !== 'object' || Object.keys(v).length)) r[k] = v; };
    var sel = {}, det = {}, filled = function (m) { var q = {}; Object.keys(m).forEach(function (k) { if (m[k]) q[k] = m[k]; }); return q; };
    Object.keys(P.BASE).forEach(function (g) {
      if (!P.same(o.sel[g], P.BASE[g])) sel[g] = o.sel[g];
      [].concat(o.sel[g]).forEach(function (id) { var d = o.details[g + '/' + id]; if (d && (d.t || d.c)) det[g + '/' + id] = [d.t || '', d.c || '']; });
    });
    put('n', o.no); put('c', o.client); put('p', o.phone); put('d', o.date); put('u', o.due); put('m', o.master); put('s', o.status); put('t', o.note);
    put('f', [o.fabric.color, o.fabric.pattern]); put('a', filled(o.mat)); put('z', filled(o.size)); put('x', sel); put('e', det);
    return r;
  }
  function unpack(r) {
    if (!r || r.v !== 1) throw new Error('version');
    var sel = JSON.parse(JSON.stringify(P.BASE)), det = {}, x = r.x || {}, e = r.e || {}, f = r.f || [];
    Object.keys(x).forEach(function (g) { if (g in sel) sel[g] = x[g]; });
    Object.keys(e).forEach(function (k) { det[k] = { t: e[k][0], c: e[k][1] }; });
    return window.Store.clean({ id: 'shared', no: r.n, client: r.c, phone: r.p, date: r.d, due: r.u, master: r.m, status: r.s, note: r.t, fabric: { color: f[0], pattern: f[1] }, mat: r.a, size: r.z, sel: sel, details: det });
  }

  function pipe(bytes, stream) { return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function b64(b) { var s = ''; b.forEach(function (c) { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(t) { return Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }

  window.Share = {
    site: SITE,
    encode: function (o) {
      var raw = new TextEncoder().encode(JSON.stringify(pack(o)));
      if (!window.CompressionStream) return Promise.resolve('0' + b64(raw) + 'z');
      return pipe(raw, new CompressionStream('deflate-raw')).then(function (z) { return z.length < raw.length ? '1' + b64(z) + 'z' : '0' + b64(raw) + 'z'; });
    },
    decode: function (t) {
      var m = /^#?([01])([A-Za-z0-9_-]+)z$/.exec(t);
      if (!m) return Promise.reject(new Error('link'));
      if (m[1] === '1' && !window.DecompressionStream) return Promise.reject(new Error('old'));
      return Promise.resolve().then(function () { var b = unb64(m[2]); return m[1] === '1' ? pipe(b, new DecompressionStream('deflate-raw')) : b; })
        .then(function (b) { return unpack(JSON.parse(new TextDecoder().decode(b))); })
        .then(function (o) { if (!o) throw new Error('link'); return o; });
    },
    link: function (o) { return this.encode(o).then(function (t) { return window.Share.site + '#' + t; }); }
  };
})();

/* PDF-спецификация: страницы A4 рисуются на холсте и складываются в файл PDF. Pdf.make(order) возвращает Promise<Blob> */
(function () {
  'use strict';
  var P = window.Spec, D = window.Draw;
  var W = 1654, H = 2339, M = 110, IN = W - 2 * M, BOTTOM = H - 130; /* 200 точек на дюйм */
  var FONT = '-apple-system, "SF Pro Text", "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif';

  function load(svg, w, h) {
    return new Promise(function (res, rej) {
      var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('draw')); };
      i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg width="' + w + '" height="' + h + '" font-family="Segoe UI, Roboto, Helvetica, Arial, sans-serif" '));
    });
  }
  function box(svg) { var m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg); return [Number(m[1]), Number(m[2])]; }

  function Doc(foot) {
    this.pages = []; this.foot = foot; this.page();
  }
  Doc.prototype.page = function () {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    this.x = c.getContext('2d'); this.x.fillStyle = '#fff'; this.x.fillRect(0, 0, W, H); this.x.textBaseline = 'alphabetic';
    this.pages.push(c); this.y = M;
  };
  Doc.prototype.need = function (h) { if (this.y + h > BOTTOM) { this.page(); return true; } return false; };
  Doc.prototype.font = function (size, weight) { this.x.font = (weight || 400) + ' ' + size + 'px ' + FONT; };
  Doc.prototype.wrap = function (text, w) {
    var x = this.x, out = [];
    String(text).split('\n').forEach(function (par) {
      var line = '';
      par.split(/\s+/).forEach(function (word) {
        var t = line ? line + ' ' + word : word;
        if (x.measureText(t).width <= w) { line = t; return; }
        if (line) out.push(line);
        while (x.measureText(word).width > w) { var n = word.length - 1; while (n > 1 && x.measureText(word.slice(0, n)).width > w) n--; out.push(word.slice(0, n)); word = word.slice(n); }
        line = word;
      });
      out.push(line);
    });
    return out;
  };
  Doc.prototype.lines = function (ls, x, y, lh, color) { var c = this.x; c.fillStyle = color || '#000'; ls.forEach(function (l, i) { c.fillText(l, x, y + lh * i); }); };
  Doc.prototype.rule = function (y, color, w, x0, x1) { this.x.fillStyle = color || '#d8d8dc'; this.x.fillRect(x0 || M, y, (x1 || W - M) - (x0 || M), w || 2); };
  Doc.prototype.h2 = function (t, room) { this.y += 34; this.need(70 + (room || 60)); this.font(36, 600); this.lines([t], M, this.y + 36, 0); this.y += 62; };
  /* Пары «название, значение» в одну или две колонки */
  Doc.prototype.pairs = function (list, w, cols) {
    var self = this, gap = 60, cw = (w - gap * (cols - 1)) / cols;
    for (var i = 0; i < list.length; i += cols) {
      var row = list.slice(i, i + cols).map(function (p) { self.font(25); var a = self.wrap(p[0], cw * 0.42); self.font(27, 600); return [a, self.wrap(p[1], cw * 0.54)]; });
      var h = Math.max.apply(null, row.map(function (r) { return Math.max(r[0].length, r[1].length); })) * 36 + 18;
      this.need(h);
      row.forEach(function (r, k) {
        var x = M + k * (cw + gap);
        self.font(25); self.lines(r[0], x, self.y + 32, 36, '#5c5c61');
        self.font(27, 600); self.lines(r[1], x + cw * 0.45, self.y + 32, 36);
        self.rule(self.y + h - 4, '', 2, x, x + cw);
      });
      this.y += h;
    }
  };
  Doc.prototype.para = function (t, size, color) {
    var lh = Math.round(size * 1.4), self = this;
    this.font(size);
    this.wrap(t, IN).forEach(function (l) { if (self.need(lh)) self.font(size); self.lines([l], M, self.y + size, 0, color); self.y += lh; });
  };

  function table(d, rows) {
    var X = [M, M + 470, W - M - 170], sec = '';
    var head = function () { d.font(25); d.lines(['Деталь'], X[0], d.y + 30, 0, '#5c5c61'); d.lines(['Вариант'], X[1], d.y + 30, 0, '#5c5c61'); d.lines(['Код'], X[2], d.y + 30, 0, '#5c5c61'); d.y += 46; d.rule(d.y - 3, '#000', 3); };
    head();
    rows.forEach(function (r) {
      d.font(27); var a = d.wrap(r.title, X[1] - X[0] - 30), c = r.det || r.c ? d.wrap(r.det || 'Цвет на рисунке', X[2] - X[1] - 70) : [];
      d.font(27, 600); var b = d.wrap(r.to, X[2] - X[1] - 30);
      var h = Math.max(a.length, b.length + c.length) * 37 + 20, s = r.sec.title !== sec;
      if (d.need(h + (s ? 56 : 0))) { head(); s = true; }
      if (s) { sec = r.sec.title; d.x.fillStyle = '#f0f0f2'; d.x.fillRect(M, d.y, IN, 50); d.font(26, 600); d.lines([sec], M + 14, d.y + 35, 0); d.y += 54; }
      d.font(27); d.lines(a, X[0] + 14, d.y + 34, 37);
      d.font(27, 600); d.lines(b, X[1], d.y + 34, 37); d.lines([r.code || ''], X[2], d.y + 34, 37);
      var cy = d.y + 34 + b.length * 37;
      if (r.c) { d.x.beginPath(); d.x.arc(X[1] + 13, cy - 9, 12, 0, 7); d.x.fillStyle = r.c; d.x.fill(); d.x.lineWidth = 2; d.x.strokeStyle = '#8a8a90'; d.x.stroke(); }
      d.font(27); d.lines(c, X[1] + (r.c ? 38 : 0), cy, 37, '#3c3c41');
      d.y += h; d.rule(d.y - 4);
    });
  }

  function layout(o) {
    var m = P.model(o), hero = D.svg('front', o, { changed: {} }), views = ['front', 'back', 'inside', 'detail'].map(function (v) { return D.svg(v, o, { mode: 'tech', changed: m.changed }); });
    var fit = function (svg, w, h) { var b = box(svg), k = Math.min(w / b[0], h / b[1]); return { w: Math.round(b[0] * k), h: Math.round(b[1] * k) }; };
    var hs = fit(hero, 380, 470), vs = views.map(function (s) { return fit(s, IN / 2 - 30, 640); });
    return Promise.all([load(hero, hs.w, hs.h)].concat(views.map(function (s, i) { return load(s, vs[i].w, vs[i].h); }))).then(function (img) {
      var d = new Doc('Заказ № ' + o.no + (o.client ? ', ' + o.client : ''));
      d.font(56, 700); d.lines([m.title], M, d.y + 48, 0); d.y += 78; d.rule(d.y, '#000', 4); d.y += 30;
      var top = d.y;
      d.x.drawImage(img[0], W - M - hs.w, top, hs.w, hs.h);
      d.pairs(m.info, IN - 430, 1);
      d.y = Math.max(d.y, top + hs.h) + 30;
      for (var r = 0; r < 4; r += 2) {
        var h = Math.max(vs[r].h, vs[r + 1].h); d.need(h);
        [r, r + 1].forEach(function (i, k) { d.x.drawImage(img[i + 1], Math.round(M + k * (IN / 2 + 30) + (IN / 2 - 30 - vs[i].w) / 2), d.y, vs[i].w, vs[i].h); });
        d.y += h + 20;
      }
      d.h2('Правки к классическому пиджаку', 170);
      if (m.rows.length) table(d, m.rows); else d.para('Правок нет.', 27);
      if (m.mat.length) { d.h2('Материалы'); d.pairs(m.mat, IN, 2); }
      if (m.size.length) { d.h2('Мерки'); d.pairs(m.size, IN, 2); }
      if (m.note) { d.h2('Примечания'); d.para(m.note, 27); }
      if (m.std) { d.h2('Стандартные детали без изменений'); d.para(m.std, 22, '#3c3c41'); }
      d.pages.forEach(function (c, i) {
        d.x = c.getContext('2d'); d.font(22);
        d.lines([d.wrap(d.foot, IN - 200)[0]], M, H - 70, 0, '#5c5c61');
        var t = (i + 1) + ' из ' + d.pages.length; d.lines([t], W - M - d.x.measureText(t).width, H - 70, 0, '#5c5c61');
      });
      return d.pages;
    });
  }

  function jpeg(c) { return new Promise(function (res, rej) { c.toBlob(function (b) { if (!b) rej(new Error('jpeg')); else new Response(b).arrayBuffer().then(function (a) { res(new Uint8Array(a)); }, rej); }, 'image/jpeg', 0.9); }); }
  function utf16(s) { var h = 'FEFF'; for (var i = 0; i < s.length; i++) h += ('000' + s.charCodeAt(i).toString(16)).slice(-4); return '<' + h + '>'; }

  function file(jpgs, title) {
    var parts = [], size = 0, at = [], enc = new TextEncoder();
    var add = function (x) { if (typeof x === 'string') x = enc.encode(x); parts.push(x); size += x.length; };
    var obj = function (n, body, bin) { at[n] = size; add(n + ' 0 obj\n' + body); if (bin) { add('\nstream\n'); add(bin); add('\nendstream'); } add('\nendobj\n'); };
    add('%PDF-1.4\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</DisplayDocTitle true>>>>');
    obj(2, '<</Type/Pages/Count ' + jpgs.length + '/Kids[' + jpgs.map(function (j, i) { return (4 + i * 3) + ' 0 R'; }).join(' ') + ']>>');
    obj(3, '<</Title ' + utf16(title) + '>>');
    jpgs.forEach(function (j, i) {
      var n = 4 + i * 3, s = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
      obj(n, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ' + (n + 2) + ' 0 R>>>>/Contents ' + (n + 1) + ' 0 R>>');
      obj(n + 1, '<</Length ' + s.length + '>>', enc.encode(s));
      obj(n + 2, '<</Type/XObject/Subtype/Image/Width ' + W + '/Height ' + H + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + j.length + '>>', j);
    });
    var x = size;
    add('xref\n0 ' + at.length + '\n0000000000 65535 f \n' + at.slice(1).map(function (a) { return ('000000000' + a).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size ' + at.length + '/Root 1 0 R/Info 3 0 R>>\nstartxref\n' + x + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }

  window.Pdf = {
    make: function (o) {
      return layout(o).then(function (pages) { return Promise.all(pages.map(jpeg)).then(function (j) { pages.forEach(function (c) { c.width = c.height = 0; }); return file(j, 'Заказ № ' + o.no + (o.client ? ', ' + o.client : '')); }); });
    }
  };
})();

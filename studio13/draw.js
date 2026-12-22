/*
  Рисунок пиджака. Draw.svg(view, order, opts) возвращает строку SVG.
  view: front | back | inside | detail
  opts: { mode: 'color' | 'tech', changed: {группа: true}, focus: id раздела }
  Стороны: side = 1 это левая сторона владельца (справа на виде спереди).
*/
(function () {
  'use strict';
  var C = window.CATALOG, uid = 0, CM = 6.6, MARK = '#000000';

  /* ---------- цвет ---------- */
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) {
    var x = rgb(a), y = rgb(b);
    return '#' + x.map(function (v, i) { return ('0' + Math.round(v + (y[i] - v) * t).toString(16)).slice(-2); }).join('');
  }
  function lum(h) { var c = rgb(h); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; }

  /* ---------- геометрия: всё хранится ломаными ---------- */
  function bez(a, b, c, d, n) {
    var r = []; n = n || 18;
    for (var i = 0; i <= n; i++) {
      var t = i / n, u = 1 - t;
      r.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
        u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]);
    }
    return r;
  }
  function join() {
    var r = [];
    [].slice.call(arguments).forEach(function (p) {
      (typeof p[0] === 'number' ? [p] : p).forEach(function (q) {
        var l = r[r.length - 1];
        if (!l || Math.abs(l[0] - q[0]) + Math.abs(l[1] - q[1]) > 0.01) r.push(q);
      });
    });
    return r;
  }
  function rev(p) { return p.slice().reverse(); }
  function offset(p, d) {
    return p.map(function (q, i) {
      var a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      var x = b[0] - a[0], y = b[1] - a[1], l = Math.sqrt(x * x + y * y) || 1;
      return [q[0] - y / l * d, q[1] + x / l * d];
    });
  }
  function band(p, d) { return join(p, rev(offset(p, d))); }
  function line(a, b, n) { var r = []; n = n || 8; for (var i = 0; i <= n; i++) r.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); return r; }
  function atY(p, y) {
    for (var i = 1; i < p.length; i++) {
      var a = p[i - 1], b = p[i];
      if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
    }
    return p[p.length - 1][0];
  }
  function f1(n) { return Math.round(n * 10) / 10; }
  function path(p, close) { return 'M' + p.map(function (q) { return f1(q[0]) + ' ' + f1(q[1]); }).join('L') + (close ? 'Z' : ''); }

  /* ---------- контекст рисования ---------- */
  function Ctx(order, opts, cx) {
    var sel = order.sel, self = this;
    this.sel = sel; this.out = []; this.defs = []; this.cx = cx; this.id = 'j' + (++uid);
    this.tech = opts.mode === 'tech';
    this.changed = opts.changed || {};
    this.fabric = order.fabric.color; this.pattern = order.fabric.pattern;
    this.details = order.details || {};
    var dark = lum(this.fabric) < 0.42;
    /* Правка отмечается чёрной линией, а на тёмной ткани белой с чёрной обводкой */
    this.halo = !this.tech && dark; MARK = this.halo ? '#ffffff' : '#000000';
    this.ink = this.tech ? '#2a2c30' : dark ? mix(this.fabric, '#ffffff', 0.34) : mix(this.fabric, '#000000', 0.6);
    this.tone = this.tech ? '#2a2c30' : dark ? mix(this.fabric, '#ffffff', 0.5) : mix(this.fabric, '#000000', 0.5);
    this.a = function (g) { return C.attrs(sel, g); };
    this.has = function (g, id) { return C.has(sel, g, id); };
    this.col = function (g, id, def) {
      var d = self.details[g + '/' + id];
      return d && d.c ? d.c : (def || '#a8763e');
    };
    this.satin = sel.satin === '065D' ? this.col('satin', '065D', '#1b1b1f') : mix(this.fabric, '#000000', 0.35);
    this.lining = sel.linFab === '0714' ? this.col('linFab', '0714', '#7a2e3a') : mix(this.fabric, '#ffffff', dark ? 0.2 : 0.35);
  }
  Ctx.prototype.isCh = function (g) {
    var ch = this.changed;
    return g.split(' ').some(function (k) { return ch[k]; });
  };
  /* kind: main, bias, satin, lining, #цвет, none */
  Ctx.prototype.fill = function (kind, g) {
    if (kind === 'none') return 'none';
    if (this.tech) {
      if (kind === 'main') return '#fff';
      if (kind === 'lining') return '#e6e7ea';
      if (kind === 'wrong') return '#f6f6f7';
      if (kind === 'bias') return 'url(#' + this.id + 'hb)';
      return g && this.isCh(g) ? '#c4c4c9' : '#ececef';
    }
    if (kind === 'main') return 'url(#' + this.id + 'm)';
    if (kind === 'bias') return 'url(#' + this.id + 'b)';
    if (kind === 'satin') return 'url(#' + this.id + 's)';
    if (kind === 'wrong') return mix(this.fabric, '#808080', 0.22);
    if (kind === 'lining') return this.lining;
    return kind;
  };
  Ctx.prototype.put = function (pts, o, close) {
    var g = o.g || '', ch = g && this.isCh(g);
    var stroke = o.s === 'none' ? 'none' : ch ? MARK : (o.s || this.ink);
    var w = (o.w || 1.3) + (ch && o.s !== 'none' ? 0.7 : 0);
    var d = typeof pts === 'string' ? pts : path(pts, close);
    if (ch && this.halo && o.s !== 'none') this.out.push('<path d="' + d + '" fill="none" stroke="#000" stroke-width="' + (w + 2.4) + '" stroke-linejoin="round" stroke-linecap="round"' + (o.clip ? ' clip-path="url(#' + o.clip + ')"' : '') + ' pointer-events="none"/>');
    this.out.push('<path d="' + d + '" fill="' + (o.f ? this.fill(o.f, g) : 'none') + '" stroke="' + stroke + '" stroke-width="' + w +
      '" stroke-linejoin="round" stroke-linecap="round"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') +
      (o.o ? ' opacity="' + o.o + '"' : '') + (o.clip ? ' clip-path="url(#' + o.clip + ')"' : '') +
      (g ? ' data-g="' + g.split(' ')[0] + '"' : '') + '/>');
  };
  Ctx.prototype.map = function (pts, side) { var cx = this.cx; return pts.map(function (p) { return [cx + side * p[0], p[1]]; }); };
  Ctx.prototype.shape = function (pts, side, o) { this.put(this.map(pts, side), o, true); };
  Ctx.prototype.line = function (pts, side, o) { this.put(this.map(pts, side), o, false); };
  Ctx.prototype.shade = function (pts, side, dir) {
    if (this.tech) return;
    this.out.push('<path d="' + path(this.map(pts, side), true) + '" fill="url(#' + this.id + (dir || (side > 0 ? 'gr' : 'gl')) + ')" pointer-events="none"/>');
  };
  Ctx.prototype.clip = function (name, pts, side) {
    var id = this.id + name;
    this.defs.push('<clipPath id="' + id + '"><path d="' + path(this.map(pts, side), true) + '"/></clipPath>');
    return id;
  };
  Ctx.prototype.stitch = function (pts, side, a, g, color, flip) {
    var self = this, k = flip ? -1 : 1;
    (a.w2 ? [a.w, a.w2] : [a.w]).forEach(function (w) {
      var d = w === 1 ? 2.6 : w === 4 ? 6 : 7;
      self.line(offset(pts, d * k), side, { g: g, s: color, w: 0.9, dash: a.hand ? '4 4' : '2.6 2.2' });
    });
  };
  Ctx.prototype.button = function (x, y, r, g, o) {
    o = o || {};
    var t = this.a('btnType'), id = this.sel.btnType, ch = this.isCh(g), tux = this.sel.tux === '0650';
    var c = t.f === 'main' ? this.fabric : t.f === 'satin' || (tux && !t.f) ? this.satin : t.f === 'deco' ? this.col('btnType', id) : this.col('btnType', id, '#3a302a');
    if (o.color) c = o.color;
    if (this.tech) c = ch ? '#c4c4c9' : '#fff';
    var st = ch ? MARK : this.tech ? '#2a2c30' : lum(c) < 0.4 ? mix(c, '#ffffff', 0.45) : mix(c, '#000000', 0.45);
    var s = '<g data-g="' + g.split(' ')[0] + '"><circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + r + '" fill="' + c + '" stroke="' + st + '" stroke-width="' + (ch ? 1.8 : 1.1) + '"/>';
    if (!t.f && !tux && r > 5) {
      var th = this.threadCol(), e = r * 0.28, q = Math.max(0.6, r * 0.09);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (p) { s += '<circle cx="' + f1(x + p[0] * e) + '" cy="' + f1(y + p[1] * e) + '" r="' + f1(q) + '" fill="' + st + '"/>'; });
      s += '<path d="' + sewPath(this.a('btnSew').s, x, y, e) + '" stroke="' + (o.thread || th) + '" stroke-width="' + f1(Math.max(0.9, r * 0.09)) + '" fill="none" stroke-linecap="round"/>';
    }
    this.out.push(s + '</g>');
  };
  Ctx.prototype.threadCol = function () {
    if (this.sel.btnThread === '064D') return this.col('btnThread', '064D', '#c0392b');
    if (this.tech) return '#2a2c30';
    return this.sel.btnThread === '064E' ? mix(this.col('btnType', '0638', '#3a302a'), '#ffffff', 0.4) : this.tone;
  };
  function sewPath(s, x, y, e) {
    var a = [x - e, y - e], b = [x + e, y - e], c = [x + e, y + e], d = [x - e, y + e];
    var L = function (p, q) { return 'M' + f1(p[0]) + ' ' + f1(p[1]) + 'L' + f1(q[0]) + ' ' + f1(q[1]); };
    if (s === 'cross') return L(a, c) + L(b, d);
    if (s === 'tri') return L(d, a) + L(d, b) + L(d, c);
    if (s === 'sq') return L(a, b) + L(b, c) + L(c, d) + L(d, a);
    return L(a, b) + L(d, c);
  }

  /* ---------- определения: узоры, тени ---------- */
  function patternDef(id, color, kind, rot) {
    var dk = lum(color) < 0.42, a = mix(color, dk ? '#ffffff' : '#000000', 0.22), b = mix(color, dk ? '#ffffff' : '#000000', 0.12);
    var w = 12, h = 12, body = '';
    if (kind === 'stripe') { w = 11; body = '<path d="M5.5 0V12" stroke="' + a + '" stroke-width="0.9"/>'; }
    else if (kind === 'check') { w = h = 30; body = '<path d="M15 0V30M0 15H30" stroke="' + a + '" stroke-width="1.1"/>'; }
    else if (kind === 'glen') { w = h = 24; body = '<path d="M2 0V24M5 0V24M8 0V24M0 2H24M0 5H24M0 8H24" stroke="' + b + '" stroke-width="1.3"/><path d="M16 0V24M0 16H24" stroke="' + a + '" stroke-width="0.7"/>'; }
    else if (kind === 'herring') { w = 12; h = 5; body = '<path d="M0 5L6 0L12 5M0 10L6 5L12 10M0 0L6 -5L12 0" stroke="' + a + '" stroke-width="0.9" fill="none"/>'; }
    return '<pattern id="' + id + '" width="' + w + '" height="' + h + '" patternUnits="userSpaceOnUse"' + (rot ? ' patternTransform="rotate(45)"' : '') + '><rect width="' + w + '" height="' + h + '" fill="' + color + '"/>' + body + '</pattern>';
  }
  function lin(id, stops, v) {
    return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (v ? 0 : 1) + '" y2="' + (v ? 1 : 0) + '">' + stops.map(function (s) {
      return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '" stop-opacity="' + s[2] + '"/>';
    }).join('') + '</linearGradient>';
  }
  Ctx.prototype.finish = function (w, h, label) {
    var i = this.id, s = this.satin;
    var d = patternDef(i + 'm', this.fabric, this.pattern) + patternDef(i + 'b', this.fabric, this.pattern === 'solid' ? 'solid' : this.pattern, true) +
      '<pattern id="' + i + 'hb" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#fff"/><path d="M7 0V14M0 7H14" stroke="#8a8d94" stroke-width="0.7"/></pattern>' +
      '<pattern id="' + i + 'sl" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#f4f1ea"/><path d="M4.5 0V9" stroke="#b9b4a8" stroke-width="0.8"/></pattern>' +
      '<pattern id="' + i + 'cv" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 5H10M5 0V10" stroke="#c79a4b" stroke-width="0.9"/></pattern>' +
      '<linearGradient id="' + i + 's" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + mix(s, '#ffffff', 0.1) + '"/><stop offset=".45" stop-color="' + mix(s, '#ffffff', 0.42) + '"/><stop offset=".7" stop-color="' + s + '"/><stop offset="1" stop-color="' + mix(s, '#ffffff', 0.18) + '"/></linearGradient>' +
      lin(i + 'gr', [[0, '#ffffff', 0.07], [0.55, '#000000', 0.02], [1, '#000000', 0.24]]) +
      lin(i + 'gl', [[0, '#000000', 0.24], [0.45, '#000000', 0.02], [1, '#ffffff', 0.07]]) +
      lin(i + 'sr', [[0, '#000000', 0.22], [0.4, '#ffffff', 0.07], [1, '#000000', 0.2]]) +
      lin(i + 'gv', [[0, '#000000', 0.45], [1, '#000000', 0.08]], true);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + label + '"><defs>' + d + this.defs.join('') + '</defs>' + this.out.join('') + '</svg>';
  };

  /* ---------- общая основа для вида спереди и сзади ---------- */
  function shoulderPt(x) {
    var s = x.a('shoulder').s;
    return { std: [152, 121], nat: [149, 130], snub: [155, 114], high: [153, 110], cas: [147, 133], nea: [150, 127] }[s] || [152, 121];
  }
  function sleeveGeo(x, S) {
    var arm = bez(S, [S[0] - 16, S[1] + 44], [113, 236], [127, 284]);
    var s = x.a('shoulder').s, bump = s === 'snub' ? 9 : s === 'high' ? 6 : s === 'nea' ? 5 : 1;
    var outer = join(bez(S, [S[0] + 14, S[1] - bump], [186, S[1] + 50], [194, 262]), bez([194, 262], [206, 370], [212, 500], [206, 640]));
    var inner = bez([160, 649], [163, 520], [154, 400], [127, 284]);
    return { arm: arm, outer: outer, inner: inner, all: join(outer, inner, rev(arm)) };
  }
  function sideSeam() { return join(bez([127, 284], [121, 340], [113, 378], [113, 420]), bez([113, 420], [114, 505], [136, 590], [141, 692])); }

  function drawSleeve(x, side, S, back) {
    var G = sleeveGeo(x, S), g = 'shoulder';
    x.shape(G.all, side, { f: 'main' });
    x.shade(G.all, side, 'sr');
    if (x.a('shoulder').s === 'nea') {
      [0.16, 0.3, 0.44].forEach(function (t, i) {
        var p = G.outer[Math.round(t * 18)];
        x.line([[p[0] - 3, p[1] + 3], [p[0] - 16 + i * 2, p[1] + 26]], side, { g: g, w: 1 });
      });
    }
    x.line(G.arm, side, { g: x.changed.shoulder ? g : '' });
    x.line(G.outer.slice(0, 8), side, { g: x.changed.shoulder ? g : '' });

    var cuff = x.a('strap'), cx0;
    if (cuff.cuff) {
      var h = cuff.cuff * CM, y = 644 - h, fill = x.has('strapFab', '092B') ? x.col('strapFab', '092B') : 'main';
      var top = bez([atY(G.inner, y + 6), y + 6], [174, y + 12], [192, y - 8], [atY(G.outer, y), y]);
      x.shape(join(top, [206, 640], [160, 649]), side, { g: 'strap strapFab', f: fill });
    } else if (cuff.f) {
      var ys = 585, xi = back ? 176 : 170, xo = atY(G.outer, ys - 8), p;
      fill = x.has('strapFab', '06DF') ? x.col('strapFab', '06DF') : 'main';
      if (cuff.f === 'dia') p = [[xo, ys - 12], [xi + 8, ys - 7], [xi, ys + 2], [xi + 8, ys + 12], [xo, ys + 6]];
      else if (cuff.f === 'sq') p = [[xo, ys - 12], [xi, ys - 8], [xi, ys + 11], [xo, ys + 6]];
      else p = join([xo, ys - 12], bez([xi + 10, ys - 8], [xi - 4, ys - 7], [xi - 4, ys + 11], [xi + 10, ys + 11]), [xo, ys + 6]);
      x.shape(p, side, { g: 'strap strapFab', f: fill });
      x.button(x.cx + side * (xi + 11), ys + 2, 4, 'strap');
      if (cuff.h) x.line([[xi + 16, ys + 1], [xi + 24, ys]], side, { g: 'strap' });
    }

    /* пуговицы и шлица рукава */
    var sl = x.a('slit'), sb = x.a('slBtn');
    if (!cuff.cuff || cuff.cuff < 5) {
      var edge = function (yy) { return atY(G.outer, yy); };
      if (sl.open || sl.fake || sl.h !== 'no') {
        var v = [[edge(556) - 9, 556], [edge(600) - 10, 600], [197, 642]];
        x.line(v, side, { g: 'slit', w: 1 });
        if (sl.tr) x.shape(band(v, side > 0 ? -2.6 : -2.6), side, { g: 'slit', f: x.sel.slit === '06XD' ? 'main' : x.col('slit', x.sel.slit), w: 0.7 });
        if (sl.open) x.line([[edge(632) - 10, 618], [edge(632) - 1, 636]], side, { g: 'slit', w: 1 });
      }
      var ysBtn = sleeveBtnY(sb, 624, 4.2);
      ysBtn.forEach(function (yy, i) {
        var bx = edge(yy) - 4.5;
        if (sl.h !== 'no') x.line([[bx - 13, yy + (sl.sl ? 4 : 0)], [bx - 5, yy]], side, { g: 'slit slHole', s: holeCol(x, i, ysBtn.length, side), w: 1.3 });
        x.button(x.cx + side * bx, yy, sb.big ? 6 : 4.2, 'slBtn btnType');
      });
    }
  }
  /* высоты пуговиц рукава, первая сверху */
  function sleeveBtnY(sb, bottom, r) {
    var n = sb.n, step = sb.k ? r * 1.5 : sb.far ? r * 5 : r * 2.25, a = [];
    for (var i = n - 1; i >= 0; i--) a.push(bottom - i * step - (sb.gap && i > 1 ? r * 1.6 : 0));
    return a;
  }
  function holeCol(x, i, n, side) {
    var id = x.sel.slHole, c = x.a('slHole').c;
    var on = c === 'all' || c === i + 1 || (c === 'last' && i === n - 1) || (c === 'lastL' && i === n - 1 && side > 0) || (c === 'lastR' && i === n - 1 && side < 0);
    return on ? x.col('slHole', id, '#c0392b') : x.tone;
  }

  /* нижний угол борта; e = смещение края от центра (наружу отрицательное) */
  function hemEdge(h, e, from, db) {
    var b = 706, side = [141, 692];
    if (db && h === 'std') h = 'r1.2';
    if (h === 'std') return join([e, from], [e, 480], bez([e, 480], [e, 600], [e + 16, 702], [e + 78, 705]), bez([e + 78, 705], [e + 110, 703], [125, 698], side, 8));
    if (h === 'big') return join([e, from], [e, Math.max(from, 440)], bez([e, Math.max(from, 440)], [e + 2, 560], [e + 36, 694], [e + 112, 701]), side);
    if (h === 'small') return join([e, from], [e, 610], bez([e, 610], [e, 680], [e + 10, 705], [e + 46, 706]), bez([e + 46, 706], [90, 704], [120, 698], side, 8));
    if (h === 'sq') return join([e, from], [e, b], bez([e, b], [60, 705], [115, 698], side, 8));
    var v = parseFloat(h.slice(1)), r, sk = 0;
    if (h[0] === 'r') r = Math.max(5, v * 9); else { r = 26; sk = v * 10; }
    return join([e, from], [e, Math.max(from, 470)], [e + sk, b - r], bez([e + sk, b - r], [e + sk + 1, b - r * 0.35], [e + sk + r * 0.4, b], [e + sk + r, b], 8), bez([e + sk + r, b], [80, 704], [118, 698], side, 8));
  }

  /* ---------- ВИД СПЕРЕДИ ---------- */
  function front(order, opts) {
    var x = new Ctx(order, opts, 300), sel = x.sel, cl = x.a('closing'), S = shoulderPt(x);
    var db = !!cl.db && !cl.both, both = !!cl.both, right = !!cl.right;
    var e = db ? -62 : both ? -1 : -10;
    var rows = db || both ? (cl.f === 2 ? [366, 440] : [424]) : cl.n === 1 ? [396] : [366, 452];
    var by = rows[0] - 9, hemH = x.a('lining').h;
    if (both) by = 350;
    var R0 = [43, 90], B = [e, by], N = [52, 83];
    var dx = B[0] - R0[0], dy = B[1] - R0[1], L = Math.sqrt(dx * dx + dy * dy), u = [dx / L, dy / L], n = [u[1], -u[0]];
    var P = function (s, w) { return [R0[0] + u[0] * s + n[0] * w, R0[1] + u[1] * s + n[1] * w]; };
    var lap = sel.lapel, noLap = lap === '001Q' || lap === '00HY', shawl = /^(0005|00JB|00J1)$/.test(lap);
    var topSide = right ? -1 : 1;
    var hid = sel.closingHid, showHoles = !/^(064W|067M|00JW)$/.test(hid), showBtns = hid === '~std';

    /* внутренняя часть в вырезе */
    var inside = join([-46, 74], bez([-46, 74], [-20, 60], [20, 60], [46, 74]), [Math.max(20, -e + 4), by + 14], [Math.min(-20, e - 4), by + 14]);
    x.shape(inside, 1, { f: 'lining', g: 'linFab' });
    if (!x.tech) x.out.push('<path d="' + path(x.map(inside, 1), true) + '" fill="url(#' + x.id + 'gv)" pointer-events="none"/>');
    if (!x.has('linFabX', '072D')) x.line([[0, 92], [0, by]], 1, { w: 1, s: x.tech ? '' : mix(x.lining, '#000000', 0.4) });
    /* стойка и вешалка */
    var stand = join(bez([-46, 74], [-20, 60], [20, 60], [46, 74]), bez([42, 96], [20, 86], [-20, 86], [-42, 96]));
    x.shape(stand, 1, { g: 'lapelFab', f: x.has('lapelFab', '07G6') ? x.col('lapelFab', '07G6') : x.has('lapelFab', '066B') ? x.col('lapelFab', '066B') : 'main' });
    var hg = x.a('hanger');
    if (hg.p !== 'no') x.line(hg.p === 'on' ? [[-13, 80], [0, 82.5], [13, 80]] : [[-13, 91], [0, 96], [13, 91]], 1, { g: 'hanger', w: 2.4, s: hg.m === 'deco' ? x.col('hanger', sel.hanger) : x.tech ? '' : mix(x.lining, '#000000', 0.35) });

    var arm = bez(S, [S[0] - 16, S[1] + 44], [113, 236], [127, 284]);
    var sides = both ? [-1, 1] : [-topSide, topSide];

    sides.forEach(function (side) { panel(side, side === topSide && !both); });
    [-1, 1].forEach(function (side) { drawSleeve(x, side, S); st('sleeve', sleeveGeo(x, S).outer.slice(8), side); epaulet(side); });

    function stitchInfo(part) {
      /* какая вспушка действует на деталь */
      var st = x.a('stitch'), res = null;
      var stdParts = ' lapel edge chest flap patch slit ', plus = stdParts + 'shoulder sleeve ', all = plus + 'dart side arm cb vent ';
      if (st.w && (st.z === 'all' ? all : st.z === 'plus' ? plus : stdParts).indexOf(' ' + part + ' ') >= 0) res = { a: st, g: 'stitch' };
      sel.stitchX.forEach(function (id) {
        var o = C.opt('stitchX', id).a;
        if (o.p && o.p.split('+').indexOf(part) >= 0) res = { a: o, g: 'stitchX' };
      });
      if (res) {
        var c = x.a('stitchCol').c, sc = sel.stitchCol;
        res.c = c === 'all' || (c === 'edge' && (part === 'lapel' || part === 'edge' || part === 'collar')) ? x.col('stitchCol', sc, '#d9b36c') :
          (c === 's1' && part === 'chest') || ((c === 's2' || c === 's3') && (part === 'chest' || part === 'lapel')) ? mix(x.satin, '#ffffff', 0.4) : x.tone;
        if (x.changed.stitchCol && res.c !== x.tone) res.g += ' stitchCol';
      }
      return res;
    }
    function st(part, pts, side, flip) { var i = stitchInfo(part); if (i) x.stitch(pts, side, i.a, i.g, i.c, flip); }

    function panel(side, isTop) {
      var hem = hemEdge(hemH, e, by, db), ss = sideSeam();
      var body = join(R0, N, S, arm, ss, rev(hem), B);
      x.shape(body, side, { f: 'main' });
      x.shade(body, side);
      if (x.changed.lining) x.line(hem, side, { g: 'lining' });
      if (x.changed.closing) x.line(hem.slice(0, 2), side, { g: 'closing' });
      st('edge', hem, side, true);
      st('shoulder', line([N[0] + 8, N[1] + 3], S), side);
      st('arm', arm, side);

      /* вытачки и боковой шов */
      var dart = bez([68, 292], [63, 350], [62, 400], [67, 474]);
      if (sel.chestDart === '0521') { x.line(dart, side, { w: 1 }); st('dart', dart, side); }
      else if (x.changed.chestDart) x.line(dart, side, { g: 'chestDart', dash: '2 5', w: 0.8 });
      var sp = join(bez([117, 250], [100, 330], [97, 390], [101, 460]), bez([101, 460], [106, 540], [116, 620], [118, 699]));
      x.line(sp, side, { w: 1 });
      st('side', sp, side);

      /* кант 1 см и сатиновый кант по борту */
      if (x.has('lapelFab', '065G')) x.shape(band(hem, -6.6), side, { g: 'lapelFab', f: x.col('lapelFab', '065G'), w: 0.6 });
      if (x.a('satLapel').edge) x.shape(band(hem, -6.6), side, { g: 'satLapel', f: 'satin', w: 0.6 });

      chest(side);
      lower(side);
      shoulderPatch(side);
      if (db && side === topSide) buttonsDb();
      lapelDart(side);
      collarLapel(side);
      if (both) buttonsBoth(side);
      else if (!db && isTop) buttonsSb(side);
    }

    /* ----- лацкан и воротник ----- */
    function collarLapel(side) {
      var w = x.a('lapelW').w * CM, gs = 'lapel lapelW', isL = side > 0;
      if (noLap) {
        x.line([N, R0, B], side, { g: 'lapel' });
        if (lap === '00HY') {
          var len = L * 0.62;
          x.shape([[R0[0] - 1, R0[1] - 10], [R0[0] + 20, R0[1] - 1], P(len, 20), P(len, 0)], side, { g: 'lapel', f: x.col('lapel', '00HY') });
        }
        return;
      }
      var K = [62, 87], top = [42, 73], big = lap === '00FG';
      var lapFill = sel.tux === '0650' || sel.satLapel === '0652' ? 'satin' : x.has('lapelFab', '065Q') ? x.col('lapelFab', '065Q') : x.has('lapelFab', '00J3') ? 'bias' : 'main';
      var colFill = sel.satCollar === '0651' ? 'satin' : x.has('lapelFab', '065V') ? x.col('lapelFab', '065V') :
        x.has('elbowFab', '06CB') ? x.col('elbowFab', '06CB') : x.has('lapelFab', '065X') ? 'bias' : 'main';
      var lg = gs + (x.has('lapelFab', '065Q') || x.has('lapelFab', '00J3') ? ' lapelFab' : '') + (sel.satLapel === '0652' ? ' satLapel' : '') + (sel.tux === '0650' ? ' tux' : '');
      var cg = 'lapel' + (x.has('lapelFab', '065V') || x.has('lapelFab', '065X') ? ' lapelFab' : '') + (sel.satCollar === '0651' ? ' satCollar' : '');
      var outer, collarOut = null, gorge0 = P(60, 0), tip, tipS;

      if (shawl) {
        var m = P(96, w * 0.98);
        outer = join(bez(K, [K[0] + 16, K[1] + 14], [m[0] + u[0] * -46 + 4, m[1] + u[1] * -46], m), bez(m, [m[0] + u[0] * 70 + 2, m[1] + u[1] * 70], [B[0] + n[0] * 26 - u[0] * 80, B[1] + n[1] * 26 - u[1] * 80], B));
        var full = join(top, outer, R0);
        x.shape(full, side, { g: lg, f: colFill !== 'main' && lapFill === 'main' ? 'main' : lapFill });
        if (lap !== '0005') {
          var cut = atY(outer, P(70, 0)[1] + 8), cy = P(70, 0)[1] + 8, id = x.clip('sh' + (side > 0 ? 'r' : 'l'), full, side);
          var part = lap === '00JB' ? [[-90, cy + 22], [cut + 40, cy - 12], [cut + 60, 700], [-90, 700]] : [[-20, 40], [cut + 60, 40], [cut + 40, cy - 12], [-90, cy + 22]];
          x.put(x.map(part, side), { g: 'lapel', f: x.col('lapel', lap), clip: id, w: 1 }, true);
          x.line(outer, side, { g: gs });
          x.line([R0, B], side, { g: gs });
        }
        tipS = 96; tip = m;
      } else {
        var sh = { '0003': -13, '0001': 1, '0684': 1, '0682': 1, '0004': -31, '0002': -46, '09AH': -33, '00JC': -42, '00FG': 4 }[lap];
        var peak = /^(0004|0002|09AH|00JC)$/.test(lap), arc = lap === '09AH' || lap === '00JC';
        if (lap === '00JC') w *= 1.28;
        if (big) w *= 1.2;
        tipS = 62 + sh; tip = P(tipS, w);
        var q = P(peak ? 54 : 60 + sh * 0.6, w * (peak ? 0.6 : 0.6));
        var cTip = big ? P(38, w * 1.02) : peak ? P(32, w * 0.6 + 5) : P(60 + sh * 0.6 - 18, w * 0.84);
        cTip[0] = Math.max(cTip[0], K[0] + 4);
        var belly = arc ? 26 : 9;
        var k1 = P(tipS + (L - tipS) * 0.3, w + (arc ? 6 : -w * 0.1)), k2 = P(L - (L - tipS) * 0.34, belly + w * 0.16);
        outer = bez(tip, k1, k2, B);
        x.shape(join(gorge0, q, tip, outer), side, { g: lg, f: lapFill });
        collarOut = join(bez(K, [K[0] + 8, K[1] + 10], [cTip[0] - 3, cTip[1] - 22], cTip), q);
        x.shape(join(top, collarOut, gorge0, R0), side, { g: cg, f: colFill });
        if (lap === '0684' && isL) {
          var t = [[cTip[0] - 4, cTip[1] - 12], [cTip[0] + 22, cTip[1] - 4], [cTip[0] + 27, cTip[1] + 3], [cTip[0] + 20, cTip[1] + 8], [cTip[0] - 2, cTip[1] + 2]];
          x.shape(t, side, { g: 'lapel collarTab', f: x.has('collarTab', '0666') ? x.col('collarTab', '0666') : 'main' });
          x.line([[cTip[0] + 12, cTip[1]], [cTip[0] + 20, cTip[1] + 2]], side, { g: 'lapel', w: 1.4 });
        }
        if (lap === '0684' && !isL) x.button(x.cx + side * (cTip[0] - 7), cTip[1] - 8, 4, 'lapel');
        if (lap === '0682' && isL) x.line([[cTip[0] - 12, cTip[1] - 8], [cTip[0] - 3, cTip[1] - 5]], side, { g: 'lapel', w: 1.5 });
      }

      /* канты */
      var edges = collarOut ? [collarOut.slice(0, 19), outer] : [outer];
      var kant = function (list, wd, g, f) { list.forEach(function (p) { x.shape(band(p, wd), side, { g: g, f: f, w: 0.5 }); }); };
      if (x.has('lapelFab', '09JA')) kant(edges, 2.4, 'lapelFab', x.col('lapelFab', '09JA'));
      if (x.has('lapelFab', '065G')) kant([outer], 6.6, 'lapelFab', x.col('lapelFab', '065G'));
      if (x.has('lapelFab', '066C') && collarOut) kant([edges[0]], 2.4, 'lapelFab', x.col('lapelFab', '066C'));
      if (x.a('satLapel').w) kant([outer], x.a('satLapel').w, 'satLapel', 'satin');
      if (x.a('satCollar').w && collarOut) kant([edges[0]], x.a('satCollar').w, 'satCollar', 'satin');

      var si = stitchInfo('lapel');
      if (si) {
        x.stitch(outer, side, si.a, si.g, si.c);
        if (collarOut && si.g.indexOf('stitchX') < 0) x.stitch(edges[0], side, si.a, si.g, si.c);
      }

      /* петлица */
      var pos = sel.bhPos, bl = x.a('bhLen').l * CM, hs = [];
      if (x.has('collarTab', '07G5')) return;
      if (isL && pos !== '0542' && pos !== '0544') hs.push([tipS + 20, 1]);
      if (!isL && (pos === '0542' || pos === '0543')) hs.push([tipS + 20, 1]);
      if (isL && pos === '005Z') { hs.push([tipS + (L - tipS) * 0.4, 2]); hs.push([tipS + (L - tipS) * 0.66, 3]); }
      hs.forEach(function (h) {
        var yy = P(h[0], 0)[1], ox = atY(outer.slice(shawl ? 19 : 0), yy + 8) - 6, c = x.a('bhCol').c;
        var on = c === 'all' || c === h[1] || (c === 'L' && isL);
        var a = [ox, yy + 8], b = [ox - bl * n[0], yy + 8 - bl * n[1]];
        x.line([a, b], side, { g: 'bhPos bhCol bhLen bhShape', s: on ? x.col('bhCol', sel.bhCol, '#c0392b') : x.tone, w: 1.9 });
        if (x.a('bhShape').f === 'eye') x.out.push('<circle cx="' + f1(x.cx + side * a[0]) + '" cy="' + f1(a[1]) + '" r="1.9" fill="none" stroke="' + (x.changed.bhShape ? MARK : x.tone) + '" stroke-width="1.1"/>');
      });
      if (!isL && pos === '055A') { var bp = P(tipS + 26, w * 0.72); x.button(x.cx + side * bp[0], bp[1], 4.6, 'bhPos'); }
    }

    function lapelDart(side) {
      var k = x.a('lapelDart').n; if (!k) return;
      for (var i = 0; i < k; i++) x.line([P(74 + i * 34, 3), P(150 + i * 34, 46 - i * 10), [70 - i * 12, 290 - i * 4]], side, { g: 'lapelDart', dash: '6 3', w: 1.1 });
    }

    /* ----- пуговицы ----- */
    function holeColor(i, cnt) {
      var c = x.a('holeCol').c;
      return c === 'all' || (c === 'first' && i === 0) || (c === 'last' && i === cnt - 1) ? x.col('holeCol', sel.holeCol, '#c0392b') : x.tone;
    }
        function hole(side, hx, hy, i, cnt, dir) {
      if (!showHoles) return;
      x.line([[hx, hy + (x.has('holeSlant', '0642') ? 5 : 0)], [hx + 15 * dir, hy]], side, { g: 'closing holeCol holeSlant holeMake', s: holeColor(i, cnt), w: 1.9 });
    }
    function buttonsSb(side) {
      rows.forEach(function (y, i) {
        hole(side, 4, y, i, rows.length, showBtns && i === 0 ? 1 : 1);
        if (showBtns) x.button(x.cx + side * 1, y, 7, 'closing btnType btnSew btnThread');
      });
      if (!showBtns) x.line([[e, rows[0]], [e, rows[rows.length - 1]]], side, { g: 'closingHid', w: 1 });
    }
    function buttonsDb() {
      var all = [];
      rows.forEach(function (y) { all.push([52, y, 1]); });
      var rest = cl.db / 2 - rows.length, y0 = rows[0];
      for (var i = 0; i < rest; i++) all.push([i === 0 ? 60 : 88, y0 - 78 * (i + 1), 0]);
      all.forEach(function (b) {
        if (b[2]) hole(topSide, -b[0] + 2, b[1], 0, 1, -0.6);
        if (showBtns) [-1, 1].forEach(function (s) { x.button(x.cx + s * b[0], b[1], 7, 'closing btnType btnSew btnThread'); });
      });
    }
    function buttonsBoth(side) {
      rows.forEach(function (y, i) {
        hole(side, 4, y, i, 2, 1);
        if (showBtns) x.button(x.cx + side * 52, y, 7, 'closing btnType btnSew btnThread');
      });
    }

    /* ----- нагрудный карман ----- */
    function chest(side) {
      var c = x.a('chest'), on = c.s && c.s.indexOf(side > 0 ? 'L' : 'R') >= 0;
      if (!on) { if (x.changed.chest && c.k === 'none' && side > 0) x.shape([[64, 263], [116, 252], [116, 268], [64, 279]], side, { g: 'chest', dash: '2 5', w: 0.8 }); return; }
      var h = x.a('chestW').w * CM, g = 'chest', a = [64, 264], b = [116, 252];
      var ff = x.has('chestFab', '065N') ? x.col('chestFab', '065N') : x.has('chestFab', '0654') ? 'satin' : x.has('chestFab', '06R1') ? 'bias' : 'main';
      var fg = g + (ff !== 'main' ? ' chestFab' : '') + (sel.chestW !== '~std' ? ' chestW' : '');
      var pl = c.k === 'none' || sel.chestFix !== '0311' ? null : x.col('chestFix', '0311', '#f2efe8');
      if (pl) x.shape(join([72, 262], bez([72, 262], [72, 236], [86, 240], [88, 250]), bez([88, 250], [94, 226], [108, 234], [109, 254])), side, { g: 'chestFix', f: pl });
      var p = null;
      if (c.k === 'welt' || c.k === 'fake') p = [a, b, [b[0], b[1] + h], [a[0], a[1] + h]];
      if (c.k === 'trap') p = [[a[0] + 3, a[1]], b, [b[0] - 3, b[1] + h + 2], [a[0], a[1] + h]];
      if (c.k === 'arc' || c.k === 'ship') {
        var t = bez(a, [80, 268], [100, 264], [b[0], b[1] - 3]), bt = bez([b[0], b[1] + h - 2], [100, 264 + h], [80, 268 + h], [a[0], a[1] + h]);
        if (c.k === 'ship') bt = bt.slice(1, -1);
        p = join(t, bt);
      }
      if (p) {
        if (c.k === 'fake') { var o = join([58, 252], [120, 240], [121, 306], bez([121, 306], [121, 318], [116, 321], [108, 322], 6), [70, 326], bez([70, 326], [60, 326], [59, 320], [59, 312], 6), [58, 252]); x.shape(o, side, { g: g, dash: '4 3', w: 1 }); }
        x.shape(p, side, { g: fg, f: ff });
        var kt = x.has('chestFab', '065K') ? x.col('chestFab', '065K') : x.has('chestFab', '065W') ? 'satin' : null;
        if (kt) x.shape([a, b, [b[0], b[1] + Math.min(6.6, h * 0.5)], [a[0], a[1] + Math.min(6.6, h * 0.5)]], side, { g: 'chestFab', f: kt, w: 0.7 });
        st('chest', line(a, b), side);
        return;
      }
      if (c.k === 'besom') {
        x.shape([a, b, [b[0], b[1] + 7], [a[0], a[1] + 7]], side, { g: g, f: 'main' });
        x.line([[a[0], a[1] + 3.5], [b[0], b[1] + 3.5]], side, { g: g, w: 1 });
        if (c.d === 'tri') x.shape([[80, 265], [100, 260.5], [91, 278]], side, { g: g, f: 'main' });
        if (c.d === 'round') x.shape(join([83, 265], [98, 261], bez([98, 261], [102, 280], [84, 284], [83, 265], 8)), side, { g: g, f: 'main' });
        if (c.d === 'tri' || c.d === 'round') x.button(x.cx + side * 91, 269, 3.2, g);
        if (c.d === 'zip') zip(a, b, side, g, 3.5);
        st('chest', line(a, b), side);
      }
      if (c.k === 'flap') {
        x.shape([a, b, [b[0] + 1, b[1] + 18], [a[0] + 1, a[1] + 18]], side, { g: g, f: 'main' });
        x.line([[a[0], a[1] + 3.5], [b[0], b[1] + 3.5]], side, { g: g, w: 1 });
        if (c.d === 'btn') x.button(x.cx + side * 91, 270, 4, g);
        st('chest', line([a[0] + 1, a[1] + 18], [b[0] + 1, b[1] + 18]), side, true);
      }
      if (c.k === 'patch') {
        var pp = join([62, 254], [118, 243], [119, 305], bez([119, 305], [119, 316], [114, 318], [108, 319], 6), [74, 324], bez([74, 324], [64, 325], [63, 320], [63, 312], 6), [62, 254]);
        x.shape(pp, side, { g: g + (x.has('chestFab', '06R4') ? ' chestFab' : ''), f: x.has('chestFab', '06R4') ? 'bias' : 'main' });
        x.line([[62, 264], [118, 253]], side, { g: g, w: 0.9 });
        if (c.d === 'btn') x.button(x.cx + side * 90, 270, 4.2, g);
        st('chest', pp.slice(1, -1), side);
      }
      if (c.k === 'div') {
        var xo = atY(arm, 252);
        x.line([[30, 272], [xo, 252]], side, { g: g, w: 1.6 });
        x.line([[30, 276], [xo, 256]], side, { g: g, w: 0.9 });
        if (c.d === 'btn' && side > 0) x.button(x.cx + side * 88, 268, 4.2, g);
      }
    }
    function zip(a, b, side, g, o) {
      x.line([[a[0], a[1] + o], [b[0], b[1] + o]], side, { g: g, w: 3, dash: '1.5 1.5' });
      x.shape([[b[0] - 7, b[1] + o], [b[0] - 3, b[1] + o], [b[0] - 3, b[1] + o + 11], [b[0] - 7, b[1] + o + 11]], side, { g: g, f: '#b9bcc4', w: 0.8 });
    }

    /* ----- боковые карманы ----- */
    function cmOf(gid, id, def) {
      var d = x.details[gid + '/' + id], v = d && d.t ? parseFloat(String(d.t).replace(',', '.')) : NaN;
      return v >= 1 && v <= 12 ? v : def;
    }
    function lower(side) {
      var k = x.a('lower'), g = 'lower', dy = k.k === 'patch' ? 0 : 0;
      if (k.k === 'none') { if (x.changed.lower) x.shape([[50, 506], [116, 498], [117, 526], [51, 534]], side, { g: g, dash: '2 5', w: 0.8 }); return; }
      var a = [50, 506 + dy], b = [116, 498 + dy];
      if (k.slant) { a = [50, 486]; b = [115, 512]; }
      var besF = x.has('lowerFab', '0659') ? x.col('lowerFab', '0659') : x.has('lowerFab', '0664') || sel.tux === '0650' ? 'satin' : x.has('lowerFab', '03K1') ? 'bias' : 'main';
      var rim = x.has('lowerFab', '0665') ? x.col('lowerFab', '0665') : x.has('lowerFab', '0653') ? 'satin' : 'main';
      var flF = x.has('lowerFab', '0319') ? x.col('lowerFab', '0319') : x.has('lowerFab', '03K5') ? 'bias' : 'main';
      var bg = g + (besF !== 'main' ? sel.tux === '0650' && !sel.lowerFab.length ? ' tux' : ' lowerFab' : '');
      var besom = function (p, q, f, gg) {
        x.shape([p, q, [q[0], q[1] + 7], [p[0], p[1] + 7]], side, { g: gg, f: f });
        x.line([[p[0], p[1] + 3.5], [q[0], q[1] + 3.5]], side, { g: gg, w: 1 });
      };
      var flap = function (p, q, h, gg) {
        x.shape([p, q, [q[0], q[1] + 4], [p[0], p[1] + 4]], side, { g: gg + (rim !== 'main' ? ' lowerFab' : ''), f: rim });
        var t = k.trap ? 5 : 0, r = Math.min(9, h * 0.35);
        var s = join([p[0], p[1] + 4], [q[0], q[1] + 4], [q[0] + 1 + t, q[1] + h], k.trap ? [p[0] - t, p[1] + h] : bez([p[0] + r, p[1] + h], [p[0] + 2, p[1] + h], [p[0] + 1, p[1] + h - 2], [p[0] + 0.5, p[1] + h - r], 6));
        x.shape(s, side, { g: gg + (flF !== 'main' ? ' lowerFab' : '') + (sel.flapSize !== '~std' ? ' flapSize' : ''), f: flF });
        st('flap', line([p[0] + r, p[1] + h], [q[0] + 1, q[1] + h]), side, true);
      };
      var fh = cmOf('flapSize', sel.flapSize, 4.5) * CM;

      if (k.k === 'flap') flap(a, b, fh, g);
      if (k.k === 'besom') {
        besom(a, b, besF, bg);
        if (k.d === 'tab') {
          x.shape([[76, 509], [92, 507], [92, 520], [84, 527], [76, 522]], side, { g: g, f: 'main' });
          x.button(x.cx + side * 84, 517, 3.6, g);
        }
      }
      if (k.k === 'zip') { besom(a, b, besF, bg); zip(a, b, side, g, 3.5); }
      if (k.k === 'welt') {
        var h = x.a('lowerW').w * CM;
        x.shape([a, b, [b[0], b[1] + h], [a[0], a[1] + h]], side, { g: g + ' lowerW', f: 'main' });
        st('flap', line(a, b), side);
      }
      if (k.k === 'vert') {
        var w = x.a('lowerW').w * CM;
        x.shape([[76, 428], [76 + w, 426], [94 + w, 536], [94, 539]], side, { g: g + ' lowerW', f: 'main' });
        st('flap', line([76, 428], [94, 539]), side, true);
      }
      if (k.t && side < 0) {
        var p = [64, 470], q = [112, 464];
        if (k.t === 'flap') flap(p, q, cmOf('ticketSize', sel.ticketSize, 3) * CM, g); else { besom(p, q, besF, bg); if (k.t === 'zip') zip(p, q, side, g, 3.5); }
      }
      if (k.k === 'patch') {
        var sq = k.f === 'sq', bias = k.f === 'bias', r = 18, T = [46, 484], U = [118, 474], D = [130, 626], E = [46, 636];
        var top = k.f === 'arc' ? bez(T, [64, 498], [98, 494], [119, 462]) : line(T, U);
        var bot = sq ? [D, E] : join(bez([127, 626 - r], [130, 626], [126, 628], [130 - r, 629], 6), bez([E[0] + r, 635], [E[0] + 2, 636], [E[0], 634], [E[0], 636 - r], 6));
        if (k.f === 'dbl') x.shape([[50, 472], [116, 462], [118, 482], [48, 492]], side, { g: g, f: 'main' });
        var pp = join(top, bot);
        x.shape(pp, side, { g: g, f: bias ? 'bias' : 'main' });
        if (x.has('lowerFab', '02E8')) x.shape(band(top, 6.6), side, { g: 'lowerFab', f: x.col('lowerFab', '02E8'), w: 0.7 });
        st('patch', join(pp.slice(top.length - 1), T), side);
        if (k.f === 'flap') {
          x.line([[82, 480], [87, 632]], side, { g: g, w: 0.9 }); x.line([[90, 479], [95, 631]], side, { g: g, w: 0.9 });
          flap([44, 478], [120, 468], 32, g);
          x.shape([[78, 503], [90, 501], [90, 515], [84, 521], [78, 517]], side, { g: g, f: 'main' });
          x.button(x.cx + side * 84, 512, 3.6, g);
        }
        var tp = sel.tackPatch, tc = x.has('tackCol', '0306') ? x.col('tackCol', '0306', '#c0392b') : x.tone;
        if (tp !== '~none') [[T[0] + 5, T[1] + 5], [U[0] - 5, U[1] + 6]].forEach(function (c) {
          x.line(tp === '0304' ? [[c[0], c[1] - 3], [c[0], c[1] + 8]] : [[c[0] - 4, c[1]], [c[0] + 6, c[1] - 1]], side, { g: 'tackPatch tackCol', s: tc, w: 2 });
        });
      } else if (sel.tackCut !== '0301') {
        var tc2 = x.has('tackCol', '0306') ? x.col('tackCol', '0306', '#c0392b') : x.tone;
        [[a, -1], [b, 1]].forEach(function (c) {
          var p0 = c[0], dd = c[1];
          if (sel.tackCut === '0302') x.line([[p0[0], p0[1] - 2], [p0[0], p0[1] + 9]], side, { g: 'tackCut tackCol', s: tc2, w: 2 });
          else x.line(bez([p0[0], p0[1] - 2], [p0[0] + dd * 6, p0[1] - 1], [p0[0] + dd * 6, p0[1] + 8], [p0[0], p0[1] + 9], 8), side, { g: 'tackCut tackCol', s: tc2, w: 1.6 });
        });
      }
    }

    /* ----- плечевые детали ----- */
    function shoulderPatch(side) {
      var s = x.a('shPatch').s;
      if (!s || (s === 'L') !== (side > 0)) return;
      var f = x.has('shPatchFab', '06S5') ? x.col('shPatchFab', '06S5') : 'main', low, yy = 246;
      low = side > 0 ? join([atY(arm, yy), yy], [60, yy + 2], [52, yy - 10], [56, 196]) : bez([atY(arm, yy), yy], [100, 240], [70, 236], [40, 222]);
      var p = join(R0, N, S, arm.filter(function (q) { return q[1] < yy; }), low);
      x.shape(p, side, { g: 'shPatch shPatchFab', f: f });
      if (sel.shPatchSt === '06S1') x.line(offset(low, 4), side, { g: 'shPatch', w: 0.9, dash: '3 2.4' });
      if (side > 0) x.button(x.cx + side * 63, 232, 5, 'shPatch');
    }
    function epaulet(side) {
      var ep = x.a('epaulet'); if (!ep.f) return;
      var vx = S[0] - N[0], vy = S[1] - N[1], l = Math.sqrt(vx * vx + vy * vy), ex = [vx / l, vy / l], ey = [-ex[1], ex[0]];
      var p = function (s, t) { return [N[0] + ex[0] * s + ey[0] * t, N[1] + ex[1] * s + ey[1] * t]; };
      var s0 = 18, h = 19, end = l + 1, shp;
      shp = ep.f === 'dia' ? [p(s0 + 8, 2), p(end, 1), p(end, h), p(s0 + 8, h + 1), p(s0, h / 2 + 1)] :
        join(p(s0 + 10, 2), p(end, 1), p(end, h), bez(p(s0 + 10, h + 1), p(s0 - 4, h + 1), p(s0 - 4, 2), p(s0 + 10, 2), 10));
      x.shape(shp, side, { g: 'epaulet', f: 'main' });
      var c = p(s0 + 13, h / 2 + 1);
      x.button(x.cx + side * c[0], c[1], 4.4, 'epaulet');
      if (ep.h) x.line([p(s0 + 18, h / 2 + 1), p(s0 + 27, h / 2 + 1)], side, { g: 'epaulet', w: 1.4 });
    }

    return x.finish(600, 730, 'Пиджак, вид спереди');
  }

  /* ---------- ВИД СЗАДИ ---------- */
  function back(order, opts) {
    var x = new Ctx(order, opts, 300), sel = x.sel, S = shoulderPt(x), v = x.a('vent');
    var arm = bez(S, [S[0] - 16, S[1] + 44], [113, 236], [127, 284]), ss = sideSeam();
    var all = function (p, part) {
      var st = x.a('stitch'), r = null;
      if (st.w && (st.z === 'all' || (st.z === 'plus' && (part === 'shoulder' || part === 'sleeve')))) r = { a: st, g: 'stitch' };
      sel.stitchX.forEach(function (id) { var o = C.opt('stitchX', id).a; if (o.p && o.p.split('+').indexOf(part) >= 0) r = { a: o, g: 'stitchX' }; });
      if (r && x.has('stitchX', '05K0') && part === 'vent') r = null;
      if (!r) return;
      var c = x.a('stitchCol').c === 'all' ? x.col('stitchCol', sel.stitchCol, '#d9b36c') : x.tone;
      [-1, 1].forEach(function (s) { x.stitch(p, s, r.a, r.g, c); });
    };
    [-1, 1].forEach(function (side) {
      var body = join([0, 84], [52, 84], S, arm, ss, bez([141, 692], [100, 700], [50, 702], [0, 702], 8));
      x.put(x.map(body, side), { f: 'main', s: 'none' }, true);
      x.shade(body, side);
      x.line(join([50, 84], S, arm, ss, bez([141, 692], [100, 700], [50, 702], [0, 702], 8)), side, {});
    });
    var sb = join(bez([118, 246], [94, 320], [86, 390], [92, 460]), bez([92, 460], [96, 540], [106, 620], [108, 698]));
    var yTop = v.b === 'T' ? 206 : 96;
    [-1, 1].forEach(function (side) { x.line(sb, side, { w: 1.1 }); });
    all(sb, 'side'); all(line([58, 88], S), 'shoulder'); all(rev(arm), 'arm');
    if (v.b === 'T') {
      var yk = line([0, 206], [atY(arm, 206), 206]);
      [-1, 1].forEach(function (s) { x.line(yk, s, { g: 'vent', w: 1.4 }); });
    }
    x.line([[0, yTop], [0, 702]], 1, { w: 1.1, g: v.b === 'T' ? 'vent' : '' });
    all([[0, yTop], [0, 690]], 'cb');
    if (v.b === 'V') {
      x.shape(join(bez([0, 98], [5, 150], [12, 190], [0, 400]), bez([0, 400], [-12, 190], [-5, 150], [0, 98])), 1, { g: 'vent', f: 'wrong' });
      x.line([[0, 98], [0, 400]], 1, { g: 'vent', w: 1 });
    }

    /* шлицы */
    var vl = x.a('ventLen'), len = (vl.abs !== undefined ? vl.abs : 24 + (vl.l || 0)) * CM, vg = 'vent ventLen ventX', y0 = 700 - len;
    function vent(px, side) {
      var top = [px(y0), y0], a = Math.min(15, 4 + len * 0.09);
      var open = join(top, line([px(y0), y0], [px(700), 701]), [px(700) - a, 697]);
      x.shape(open, side, { g: vg, f: 'wrong' });
      x.line(line(top, [px(700) - a, 697]), side, { g: vg, w: 1.6 });
      x.line([top, [top[0] + 9, y0 + 6]], side, { g: vg, w: 1 });
      if (x.has('ventX', '04XT')) x.shape(band(line(top, [px(700) - a, 697]), 9), side, { g: 'ventX', f: x.col('ventX', '04XT'), w: 0.8 });
      if (x.has('ventX', '04XS') && len > 60) {
        var yb = y0 + 8 * CM; if (yb > 690) yb = 690;
        x.button(x.cx + side * (px(yb) - 9), yb, 4.4, 'ventX');
      }
    }
    if (v.v === 1) vent(function () { return 0; }, 1);
    if (v.v === 2) [-1, 1].forEach(function (s) { vent(function (y) { return atY(sb, Math.min(697, y)); }, s); });
    if (v.v) all(v.v === 1 ? [[0, y0], [0, 690]] : sb.filter(function (p) { return p[1] > y0; }), 'vent');
    if (v.b === 'H') {
      var b1 = line([0, 398], [atY(sb, 398), 396]), b2 = line([0, 418], [atY(sb, 416), 416]);
      [-1, 1].forEach(function (s) { x.put(x.map(join(b1, rev(b2)), s), { f: 'main', s: 'none' }, true); x.line(b1, s, { g: 'vent', w: 1.5 }); x.line(b2, s, { g: 'vent', w: 1.5 }); });
    }

    /* воротник */
    if (!/^(001Q|00HY)$/.test(sel.lapel)) {
      var f = sel.satCollar === '0651' ? 'satin' : x.has('lapelFab', '065V') ? x.col('lapelFab', '065V') : x.has('elbowFab', '06CB') ? x.col('elbowFab', '06CB') : x.has('lapelFab', '065X') ? 'bias' : sel.tux === '0650' && sel.lapel === '0005' ? 'satin' : 'main';
      var g = x.has('lapelFab', '065V') || x.has('lapelFab', '065X') ? 'lapelFab' : x.has('elbowFab', '06CB') ? 'elbowFab' : sel.satCollar === '0651' ? 'satCollar' : 'lapel';
      var up = bez([-46, 73], [-20, 59], [20, 59], [46, 73]), lo = bez([64, 93], [30, 106], [-30, 106], [-64, 93]);
      x.put(x.map(join(up, lo), 1), { f: f, g: g === 'lapel' ? '' : g }, true);
      if (x.has('lapelFab', '09JA') || x.has('lapelFab', '066C')) x.shape(band(lo, 2.4), 1, { g: 'lapelFab', f: x.has('lapelFab', '09JA') ? x.col('lapelFab', '09JA') : x.col('lapelFab', '066C'), w: 0.5 });
      if (x.a('satCollar').w) x.shape(band(lo, x.a('satCollar').w), 1, { g: 'satCollar', f: 'satin', w: 0.5 });
      var st = x.a('stitch');
      if (st.w) x.stitch(lo, 1, st, 'stitch', x.a('stitchCol').c === 'all' || x.a('stitchCol').c === 'edge' ? x.col('stitchCol', sel.stitchCol, '#d9b36c') : x.tone);
    }

    [-1, 1].forEach(function (side) {
      drawSleeve(x, side, S, true);
      var seam = bez([150, 190], [172, 300], [178, 460], [178, 646]);
      x.line(seam, side, { w: 0.9 });
      if (side > 0) all(seam.slice(0, 13), 'sleeve');
      var el = x.a('elbow').f;
      if (el) {
        var ef = x.has('elbowFab', '06A5') ? x.col('elbowFab', '06A5') : x.has('elbowFab', '06CB') ? x.col('elbowFab', '06CB') : x.has('elbowFab', '056U') ? 'bias' : '#8a6a4a';
        var cxE = 183, cyE = 396, p = [], i;
        if (el === 'oval') for (i = 0; i <= 28; i++) p.push([cxE + 15 * Math.cos(i / 14 * Math.PI), cyE + 33 * Math.sin(i / 14 * Math.PI)]);
        else p = [[169, 360], [200, 358], [203, 430], [170, 432]];
        x.shape(p, side, { g: 'elbow elbowFab', f: ef });
        var m = p.map(function (q) { return [cxE + (q[0] - cxE) * 0.8, cyE + (q[1] - cyE) * 0.9]; });
        x.shape(m, side, { g: 'elbow elbowFab', s: x.has('elbowFab', '05J5') ? x.col('elbowFab', '05J5', '#f0e0b0') : '', dash: '2.6 2.4', w: 0.9 });
      }
    });
    return x.finish(600, 730, 'Пиджак, вид сзади');
  }

  /* ---------- ВИД ИЗНУТРИ: пиджак раскрыт ---------- */
  function insideView(order, opts) {
    var x = new Ctx(order, opts, 370), sel = x.sel, li = x.a('lining');
    var top = 70, hemY = 640;
    var bArm = bez([136, 106], [116, 150], [98, 206], [112, 262]);
    var fArm = bez([112, 262], [176, 248], [178, 176], [150, 122]);
    var seam = bez([112, 262], [104, 340], [106, 480], [122, hemY]);
    var backP = join([0, 82], bez([0, 82], [20, 82], [36, 78], [44, 68], 6), [136, 106], bArm, seam, [0, hemY + 6]);
    var h = li.h, edgeX = 304, ce, sk = 0, r = 0;
    if (h === 'std') ce = join([edgeX, 350], [edgeX, 480], bez([edgeX, 480], [edgeX, 570], [290, hemY + 4], [226, hemY + 6]));
    else if (h === 'big') ce = join([edgeX, 350], [edgeX, 430], bez([edgeX, 430], [edgeX, 560], [270, hemY], [196, hemY + 5]));
    else if (h === 'small') ce = join([edgeX, 350], [edgeX, 560], bez([edgeX, 560], [edgeX, 620], [292, hemY + 5], [262, hemY + 6]));
    else if (h === 'sq') ce = [[edgeX, 350], [edgeX, hemY + 6]];
    else { var val = parseFloat(h.slice(1)); if (h[0] === 'r') r = Math.max(5, val * 9); else { r = 26; sk = val * 10; } ce = join([edgeX, 350], [edgeX, 430], [edgeX - sk, hemY + 6 - r], bez([edgeX - sk, hemY + 6 - r], [edgeX - sk, hemY + 2], [edgeX - sk - 4, hemY + 6], [edgeX - sk - r, hemY + 6], 8)); }
    var lapT = /^(001Q|00HY)$/.test(sel.lapel) ? [[232, 86], [edgeX, 350]] : /^(0005|00JB|00J1)$/.test(sel.lapel) ? join([232, 86], bez([232, 86], [300, 90], [350, 220], [edgeX, 350])) :
      join([232, 86], [262, 84], [284, 126], [276, 140], /^(0004|0002|09AH|00JC)$/.test(sel.lapel) ? [330, 122] : [322, 152], bez([322, 152], [326, 220], [314, 290], [edgeX, 350]));
    var frontP = join(fArm, lapT, ce, rev(seam));
    var sideOf = { L: 1, R: -1 };

    /* рукав в пройме */
    [-1, 1].forEach(function (s) {
      var hole = join(bArm, fArm, [136, 106]);
      var c = sel.linSl === '0724' ? x.col('linSl', '0724', '#7a2e3a') : sel.linSl === '0721' ? mix(x.fabric, '#ffffff', 0.25) : null;
      x.shape(hole, s, { g: 'linSl', f: c || 'main' });
      if (!c) x.out.push('<path d="' + path(x.map(hole, s), true) + '" fill="url(#' + x.id + 'sl)" data-g="linSl"' + (x.changed.linSl ? ' stroke="' + MARK + '" stroke-width="2"' : ' stroke="' + x.ink + '" stroke-width="1.2"') + '/>');
      if (!x.tech) x.out.push('<path d="' + path(x.map(hole, s), true) + '" fill="url(#' + x.id + 'gv)" pointer-events="none"/>');
    });

    /* спинка */
    var depth = { full: 900, half: 390, third: 270, quarter: 190, mix: 190, none: 0 }[li.c];
    [-1, 1].forEach(function (s) { x.put(x.map(backP, s), { f: 'wrong', s: 'none' }, true); });
    [-1, 1].forEach(function (s) {
      var id = x.clip('bk' + (s > 0 ? 'r' : 'l'), backP, s);
      if (depth) {
        var cut = li.c === 'full' ? [[0, 60], [160, 60], [160, 628], [0, 634]] : li.c === 'half' ? [[0, 60], [160, 60], [160, depth], [0, depth]] : join([0, 60], [160, 60], bez([160, depth + 44], [100, depth + 30], [50, depth - 6], [0, depth - 6]));
        x.put(x.map(cut, s), { g: 'lining linFab', f: 'lining', clip: id, w: 1.2 }, true);
      }
      x.line(join([44, 68], [136, 106], bArm, seam, [0, hemY + 6]), s, {});
    });
    var bound = li.k ? x.col('lining', sel.lining, '#a8763e') : null;
    var seamLine = function (p, s) {
      if (bound) x.line(p, s, { g: 'lining', s: bound, w: 3 }); else x.line(p, s, { w: 1 });
    };
    if (!(x.has('linFabX', '072D'))) x.line([[0, 92], [0, Math.min(depth, 634)]], 1, { g: 'linFabX', w: 1, s: x.tech ? '' : mix(x.lining, '#000000', 0.35) });
    else x.out.push('');
    if (li.c !== 'full') { seamLine([[0, Math.max(92, depth - 6)], [0, hemY]], 1); [-1, 1].forEach(function (s) { seamLine(seam.filter(function (p) { return p[1] > (depth || 60); }), s); }); }

    /* полочки */
    var fac = x.a('facing').f, facLine = fac === 'wide' ? bez([166, 116], [150, 300], [160, 480], [166, hemY + 2]) :
      fac === 'tab' ? join([218, 94], bez([218, 94], [216, 180], [214, 240], [206, 262]), bez([206, 262], [196, 276], [170, 270], [142, 276]), [142, 324], bez([142, 324], [176, 328], [204, 332], [212, 360]), bez([212, 360], [218, 460], [218, 560], [220, hemY + 4])) :
        bez([218, 94], [212, 260], [214, 460], [220, hemY + 4]);
    var fDepth = li.c === 'third' ? 320 : li.c === 'quarter' ? 250 : li.c === 'none' ? 0 : 900;
    [-1, 1].forEach(function (s) {
      var id = x.clip('fr' + (s > 0 ? 'r' : 'l'), frontP, s);
      x.put(x.map(frontP, s), { f: 'wrong', s: 'none' }, true);
      if (fDepth) {
        var lf = x.has('linFabX', '072E') ? x.col('linFabX', '072E') : 'lining';
        var yb = fDepth > 700 ? 626 : fDepth;
        x.put(x.map([[100, 60], [260, 60], [260, yb], [100, yb]], s), { g: 'lining linFab' + (lf === 'lining' ? '' : ' linFabX'), f: lf, clip: id, w: 1.1 }, true);
        if (x.has('linFabX', '070A')) x.put(x.map(join([112, 262], [150, 250], [154, yb], [100, yb], rev(seam.filter(function (p) { return p[1] < yb; }))), s), { g: 'linFabX', f: x.col('linFabX', '070A'), clip: id, w: 1 }, true);
      }
      var dart = bez([150, 254], [144, 360], [150, 500], [156, hemY]);
      if (li.c === 'full' || li.c === 'half' || li.c === 'mix') x.line(dart, s, { w: 0.9, s: x.tech ? '' : mix(x.lining, '#000000', 0.3) }); else seamLine(dart.filter(function (p) { return p[1] > fDepth; }), s);
      x.put(x.map(join(facLine, [224, hemY + 12], [360, hemY + 12], [360, 60], [facLine[0][0], 60]), s), { g: 'facing', f: 'main', clip: id }, true);
      if (sel.facSt === '0851') {
        var sc = sel.facStCol === '085T' ? x.col('facStCol', '085T', '#c0392b') : sel.facStCol === '085L' ? x.tech ? x.tone : mix(x.lining, '#ffffff', 0.3) : x.tone;
        x.line(offset(facLine, -4), s, { g: 'facStCol', s: sc, w: 1, dash: '3 2.6' });
      }
      if (x.a('facK').w) x.line(facLine, s, { g: 'facK facKCol', s: sel.facKCol === '085F' ? x.col('facKCol', '085F') : sel.facKCol === '085E' ? x.ink : x.tone, w: x.a('facK').w + 1 });
      /* бортовка */
      var z = x.a('canvas').z;
      if ((opts.focus === 'build' || x.changed.canvas) && s < 0 && z !== 'fused') {
        var ck = z === 'full' ? [[140, 60], [360, 60], [360, 660], [196, 660], [190, 330], [140, 260]] : z === 'chest' ? [[140, 60], [300, 60], [300, 250], [200, 300], [140, 250]] : [[140, 60], [360, 60], [360, 390], [240, 420], [160, 300]];
        x.defs.push('');
        x.out.push('<path d="' + path(x.map(ck, s), true) + '" fill="url(#' + x.id + 'cv)" stroke="' + (x.changed.canvas ? MARK : '#8a6a35') + '" stroke-width="1.6" stroke-dasharray="6 4" clip-path="url(#' + id + ')" data-g="canvas"/>');
      }
      x.line(join(rev(seam), fArm, lapT, ce, [122, hemY]), s, {});
      x.line(ce, s, { g: 'lining', w: 1.3 });
      if (!/^(001Q|00HY)$/.test(sel.lapel)) x.line([[232, 86], [edgeX, 350]], s, { w: 0.9, dash: '7 5' });
      pockets(s);
      pads(s);
    });

    function pockets(s) {
      var isL = s > 0, t = sel.inner, k, g = 'inner';
      if (t === '0806') return;
      if (t === '0805') k = 'patch'; else if (t === '~custom') { k = x.a(isL ? 'innerL' : 'innerR').k; g = isL ? 'innerL' : 'innerR'; if (!x.changed[g]) g += ' inner'; } else k = isL ? 'welt' : 'tri';
      var f = sel.innerFab === '0732' ? 'main' : sel.innerFab === '0740' ? x.col('innerFab', '0740') : 'lining';
      var gg = g + (sel.innerFab !== '0731' ? ' innerFab' : '');
      var a = 158, b = 240, y = 296;
      if (k === 'welt' || k === 'tri' || k === 'btn' || k === 'zip' || k === 'vflap') {
        x.shape([[a, y + 3], [b, y - 2], [b, y + 6], [a, y + 11]], s, { g: gg, f: f });
        x.line([[a, y + 7], [b, y + 2]], s, { g: gg, w: 1.6 });
        if (k === 'tri') { x.shape([[188, y + 8], [212, y + 6.5], [200, y + 26]], s, { g: gg, f: x.has('innerFabX', '08A1') ? x.col('innerFabX', '08A1') : f }); x.button(x.cx + s * 200, y + 15, 3.8, g); }
        if (k === 'btn') x.button(x.cx + s * 200, y + 16, 3.8, g);
        if (k === 'vflap') x.shape([[a, y + 6], [b, y + 1], [b, y + 14], [200, y + 32], [a, y + 18]], s, { g: gg, f: x.has('innerFabX', '08A3') ? x.col('innerFabX', '08A3') : f });
        if (k === 'zip') { x.line([[a, y + 7], [b, y + 2]], s, { g: gg, w: 3, dash: '1.5 1.5' }); x.shape([[b - 9, y + 3], [b - 5, y + 3], [b - 5, y + 15], [b - 9, y + 15]], s, { g: gg, f: '#b9bcc4', w: 0.8 }); }
      } else if (k !== 'none') {
        x.shape([[a, y], [b, y - 5], [b + 2, y + 78], [a + 2, y + 82]], s, { g: gg, f: f });
        x.line([[a, y + 8], [b, y + 3]], s, { g: gg, w: 0.9 });
        if (k === 'ptab') x.shape([[194, y - 1], [206, y - 2], [206, y + 18], [194, y + 19]], s, { g: gg, f: f });
        if (k === 'pbtn' || k === 'ptab') x.button(x.cx + s * 200, y + 12, 3.8, g);
      }
      if (isL && (t === '0801' || t === '~custom') && k !== 'none') {
        if (!x.has('innerX', '0840')) x.line([[222, y + 26], [244, y + 25]], s, { g: g, w: 3 });
        if (!x.has('innerX', '0848')) x.line([[170, y + 180], [226, y + 177]], s, { g: g, w: 3.4 });
      }
      var m = x.a('mp3').s || '';
      if (m.indexOf(isL ? 'L' : 'R') >= 0) x.line([[244, 190], [252, 236]], s, { g: 'mp3', w: 3 });
      if (x.a('label').s === (isL ? 'L' : 'R') && k !== 'none') x.shape([[a + 4, y + 12], [a + 20, y + 11], [a + 20, y + 30], [a + 4, y + 31]], s, { g: 'label', f: '#f4f1ea', w: 0.8 });
    }
    function pads(s) {
      var p = x.a('sweat'); if (p.f === 'no') return;
      var f = p.m === 'main' ? 'main' : p.m === 'deco' ? x.col('sweat', sel.sweat) : 'lining', q;
      if (p.f === 'tri') q = [[112, 262], [146, 256], [128, 300]];
      else if (p.f === 'semi') q = join([106, 256], bez([112, 262], [104, 306], [150, 306], [150, 254]));
      else q = join([100, 246], bez([106, 262], [94, 336], [164, 336], [160, 250]));
      x.shape(q, s, { g: 'sweat', f: f });
    }

    /* ворот и вешалка */
    var col = bez([-44, 68], [-22, 88], [22, 88], [44, 68]), colT = bez([54, 44], [22, 58], [-22, 58], [-54, 44]);
    x.shape(join(col, colT), 1, { f: x.has('lapelFab', '07G6') ? x.col('lapelFab', '07G6') : 'main', g: x.has('lapelFab', '07G6') ? 'lapelFab' : '' });
    var hg = x.a('hanger');
    if (hg.p !== 'no') {
      var hc = hg.m === 'deco' ? x.col('hanger', sel.hanger) : hg.m === 'main' ? x.tone : x.tech ? '' : mix(x.lining, '#000000', 0.35), yy = hg.p === 'on' ? 68 : 88;
      x.line([[-16, yy], [0, yy + 5], [16, yy]], 1, { g: 'hanger', s: hc, w: 3 });
    }
    var out = x.out;
    var tcol = '#66666b';
    [['Правая полочка', -1], ['Левая полочка', 1]].forEach(function (t) {
      out.push('<text x="' + (x.cx + t[1] * 214) + '" y="' + (hemY + 34) + '" font-size="14" text-anchor="middle" fill="' + tcol + '">' + t[0] + '</text>');
    });
    out.push('<text x="' + x.cx + '" y="' + (hemY + 34) + '" font-size="14" text-anchor="middle" fill="' + tcol + '">Спинка</text>');
    return x.finish(740, 690, 'Пиджак изнутри, раскрыт');
  }

  /* ---------- ДЕТАЛИ КРУПНО ---------- */
  function detail(order, opts) {
    var x = new Ctx(order, opts, 0), sel = x.sel, sl = x.a('slit'), sb = x.a('slBtn'), st = x.a('strap');
    var t = function (tx, ty, s) { x.out.push('<text x="' + tx + '" y="' + ty + '" font-size="15" fill="#5b5e66" text-anchor="middle">' + s + '</text>'); };
    var put = function (p, o) { x.put(p, o, true); }, ln = function (p, o) { x.put(p, o, false); };

    /* рукав */
    var leftE = line([70, 40], [86, 560], 20), rightE = bez([270, 40], [276, 240], [292, 400], [300, 520]);
    var hem = bez([300, 520], [250, 500], [170, 600], [86, 560]);
    put(join(leftE, rev(hem), rev(rightE)), { f: 'main' });
    if (!x.tech) x.out.push('<path d="' + path(join(leftE, rev(hem), rev(rightE)), true) + '" fill="url(#' + x.id + 'sr)" pointer-events="none"/>');
    var ex = function (y) { return atY(leftE, y); };
    if (sl.open) {
      put([[ex(450), 450], [ex(560), 560], [140, 562], [112, 500]], { g: 'slit slVent', f: sel.slVent === '06B1' ? 'lining' : sel.slVent === '06B3' || sel.slVent === '06BV' ? x.col('slVent', sel.slVent) : 'wrong' });
      ln([[ex(440), 440], [114, 500], [146, 540]], { g: 'slit', w: 1.6 });
      if (sl.tr) {
        var tf = sel.slit === '06XD' ? 'main' : x.col('slit', sel.slit);
        put([[ex(452), 452], [ex(560), 560], [ex(560) + 13, 561], [ex(466) + 11, 470]], { g: 'slit', f: tf });
        if (sl.tr === 2) put([[ex(444) + 4, 446], [116, 498], [148, 540], [136, 548], [104, 502]], { g: 'slit', f: tf });
      }
    } else if (sl.h !== 'no' || sl.fake) ln([[ex(330) + 34, 330], [ex(556) + 34, 556]], { g: 'slit', w: 1.3 });
    var ws = { w: x.a('stitch').w, w2: x.a('stitch').w2 }, wg = 'stitch';
    sel.stitchX.forEach(function (id) { var o = C.opt('stitchX', id).a; if (o.p === 'slit') { ws = o; wg = 'stitchX'; } });
    if (ws.w && (sl.h !== 'no' || sl.open || sl.fake)) {
      var base = sl.open ? [[ex(440), 440], [114, 500], [146, 540]] : [[ex(330) + 34, 330], [ex(556) + 34, 556]];
      (ws.w2 ? [5, 13] : [ws.w === 4 ? 13 : 5]).forEach(function (d) { ln(offset(base, -d), { g: wg, s: x.a('stitchCol').c === 'all' ? x.col('stitchCol', sel.stitchCol, '#d9b36c') : x.tone, w: 1.1, dash: '5 4' }); });
    }
    var ys = sleeveBtnY(sb, 424, sb.big ? 15 : 11.5), R = sb.big ? 15 : 11.5;
    if (!sb.n && sl.h !== 'no') ys = sleeveBtnY({ n: 4 }, 424, 11.5);
    ys.forEach(function (y, i) {
      var bx = ex(y) + 18, last = i === ys.length - 1;
      if (sl.h !== 'no') {
        var hx = bx + R + 8, hl = last && x.has('slHoleX', '092C') ? 34 : 26, dyy = sl.sl ? -16 : 0, c = holeCol(x, i, ys.length, 1);
        ln([[hx, y], [hx + hl, y + dyy]], { g: 'slit slHole slHoleX', s: c, w: 3 });
        if (sl.h === 'eye') x.out.push('<circle cx="' + f1(hx) + '" cy="' + f1(y) + '" r="4" fill="none" stroke="' + (x.isCh('slit slHole') ? MARK : c) + '" stroke-width="2"/>');
      }
    });
    if (sb.n) ys.forEach(function (y, i) {
      var tc = x.a('slThread').c, on = tc === 'all' || tc === i + 1 || (tc === 'last' && i === ys.length - 1);
      x.button(ex(y) + 18, y, R, 'slBtn btnType slThread slLast', { thread: on ? x.col('slThread', sel.slThread, '#c0392b') : null, color: i === ys.length - 1 && x.has('slLast', '099H') ? x.col('slLast', '099H') : null });
    });
    if (st.cuff) {
      var h = st.cuff * 13, tp = hem.map(function (p) { return [p[0], p[1] - h]; });
      tp[0][0] = atY(rightE, tp[0][1]); tp[tp.length - 1][0] = ex(tp[tp.length - 1][1]);
      put(join(hem, rev(tp)), { g: 'strap strapFab', f: x.has('strapFab', '092B') ? x.col('strapFab', '092B') : 'main' });
    } else if (st.f) {
      var f = x.has('strapFab', '06DF') ? x.col('strapFab', '06DF') : 'main', p;
      if (st.f === 'dia') p = [[288, 442], [176, 462], [154, 486], [178, 504], [294, 484]];
      else if (st.f === 'sq') p = [[288, 442], [160, 464], [162, 506], [294, 484]];
      else p = join([288, 442], bez([180, 461], [148, 466], [148, 508], [182, 504]), [294, 484]);
      put(p, { g: 'strap strapFab', f: f });
      x.button(190, 483, 9, 'strap');
      if (st.h) ln([[200, 481], [222, 477]], { g: 'strap', w: 2.6 });
    }
    t(185, 620, 'Рукав');

    /* пуговица */
    x.button(440, 120, 62, 'btnType btnSew btnThread');
    t(440, 212, 'Пуговица');

    /* петлица */
    var bl = x.a('bhLen').l * 30, bc = x.a('bhCol').c ? x.col('bhCol', sel.bhCol, '#c0392b') : x.tone, cxh = 620, bg = 'bhShape bhLen bhCol bhPos';
    x.out.push('<circle cx="620" cy="120" r="62" fill="' + x.fill('main') + '" stroke="' + x.ink + '" stroke-width="1.3"/>');
    if (sel.bhPos !== '0544' && !/^(001Q|00HY)$/.test(sel.lapel)) {
      var hand = /^00E/.test(sel.bhShape), cutH = !/^(0551|0552)$/.test(sel.bhShape);
      ln([[cxh - bl / 2, 120], [cxh + bl / 2, 120]], { g: bg, s: bc, w: hand ? 11 : 8, dash: hand ? '3 1.6' : '1.8 1' });
      if (x.a('bhShape').f === 'eye') x.out.push('<circle cx="' + (cxh - bl / 2) + '" cy="120" r="8" fill="' + x.fill('main') + '" stroke="' + (x.isCh(bg) ? MARK : bc) + '" stroke-width="5"/>');
      if (cutH) ln([[cxh - bl / 2 + 2, 120], [cxh + bl / 2 - 3, 120]], { s: x.tech ? '#fff' : mix(x.fabric, '#000000', 0.7), w: 2 });
    }
    t(620, 212, 'Петлица на лацкане');

    /* фильц */
    var fm = x.a('felt').m, fc = fm === 'deco' ? x.col('felt', sel.felt, '#8c2f39') : fm === 'main' ? 'main' : x.tech ? 'wrong' : mix(x.fabric, '#ffffff', 0.14);
    put(join([384, 330], bez([412, 292], [480, 270], [580, 270], [648, 292]), [676, 330], [650, 352], bez([640, 344], [580, 318], [480, 318], [420, 344]), [410, 352]), { g: 'felt', f: fc });
    put(join(bez([420, 344], [480, 318], [580, 318], [640, 344]), bez([630, 374], [580, 350], [480, 350], [430, 374])), { f: 'main' });
    t(530, 404, 'Фильц, воротник поднят');

    /* плечевой шов и закрепка кармана */
    var tk = sel.tackCut, lo = x.a('lower');
    put([[410, 470], [650, 458], [650, 492], [410, 504]], { g: 'lower', f: 'main' });
    ln([[410, 487], [650, 475]], { g: 'lower', w: 1.4 });
    var tcC = x.has('tackCol', '0306') ? x.col('tackCol', '0306', '#c0392b') : x.tone;
    if (lo.k === 'patch') {
      if (sel.tackPatch !== '~none') ln(sel.tackPatch === '0304' ? [[424, 474], [424, 514]] : [[414, 480], [452, 478]], { g: 'tackPatch tackCol', s: tcC, w: 5 });
    } else if (tk === '0302') { ln([[410, 466], [410, 508]], { g: 'tackCut tackCol', s: tcC, w: 5 }); ln([[650, 454], [650, 496]], { g: 'tackCut tackCol', s: tcC, w: 5 }); }
    else if (tk === '0303') { ln(bez([410, 468], [386, 470], [386, 504], [410, 506]), { g: 'tackCut tackCol', s: tcC, w: 4 }); ln(bez([650, 456], [674, 458], [674, 492], [650, 494]), { g: 'tackCut tackCol', s: tcC, w: 4 }); }
    t(530, 540, lo.k === 'patch' ? 'Закрепка накладного кармана' : 'Закрепка бокового кармана');
    return x.finish(740, 640, 'Детали пиджака крупно');
  }

  window.Draw = {
    svg: function (view, order, opts) {
      opts = opts || {};
      return { front: front, back: back, inside: insideView, detail: detail }[view](order, opts);
    },
    views: [['front', 'Спереди'], ['back', 'Сзади'], ['inside', 'Изнутри'], ['detail', 'Детали']]
  };
})();

/*!
 * HEC layer for Chart.js 2.7.1 — history-explorer-card
 * https://github.com/Cook23/history-explorer-card
 *
 * Everything this fork adds to Chart.js, in one place: hit-testing of labels and zones,
 * the gesture detector (customEvent, panX/zoomX), touch relay overlays, drag feedback,
 * the Y axis lock, and the shared UI utilities (Chart.hecUi). Loaded right after
 * deps/Chart.js, which keeps only small hooks calling into it (see "Hooks in the stock
 * code" in Chart Custom.js.md). The contract with the card is Chart Custom.js.md §0.
 */
(function () {
  'use strict';

  var Chart = window.HXLocal_Chart;
  var helpers = Chart.helpers;

  // ── Geometry primitives (no chart instance involved) ──

  // Picking what's under a pointer (a label, a button, a curve, a bar): the one the pointer
  // is on; else the nearest one, if it's near enough (within the pointer's immobility
  // distance — the gesture settings' slop, for a mouse or a pen, or for a finger), and not about
  // halfway between it and the next one — in the middle third between the two (the dead
  // zone: a third of the distance between them), where which one was aimed at can't be
  // told. A point clearly beside every candidate picks none (-1); in the dead zone, none
  // either, but told apart (PICK_BETWEEN). From above or below two close candidates, the
  // one on that side is picked, however close they are; two on top of each other (on the
  // same pixel) are one place: the first one — for curves, the one drawn over the other.
  var PICK_BETWEEN = -2;

  // WebKit, Apple's engine — every browser on an iPhone or an iPad, Home Assistant's app there
  // —: told by GestureEvent, its own (an iPad's user agent says a Mac). Under it, a finger's or
  // a pen's tap on the curves acts at its singleclick, not at its click (see tapAtSingleClick)
  var WEBKIT = typeof window !== 'undefined' && typeof window.GestureEvent !== 'undefined';

  // Whether a tap on the curves (_hecTap: the tooltip, the point, the tooltip mode) acts at its
  // singleclick rather than at its click: a finger's or a pen's under WebKit only — an exception
  // agreed by the user (CLAUDE.md, #342). The reason: under WebKit, a finger's horizontal swipe
  // on the curves isn't reliably left to the card (the browser may take it for its own
  // scrolling), so the time is panned by its alias, a tap then a press and a drag
  // (touch-action: none from the tap, _hecTouchClickArmed); that tap must not open a tooltip,
  // it only starts the gesture. Everywhere else, a tap acts at once, at its click
  function tapAtSingleClick(pointerType) { return WEBKIT && pointerType !== 'mouse'; }
  // The pointer type of the gesture being resolved (each event's, see _hecGestureHandler):
  // its immobility distance is the picking margin
  var pickPointerType = 'mouse';
  function _hecPickMargin() { return Chart.hecGestures(pickPointerType).slop; }
  // The floating icons' margin (the handle and the padlock, the chain icon), around their
  // boxes: half the largest picking margin — a finger's or a mouse's, both free settings —
  // whatever the pointer (which one comes isn't known)
  function _hecIconMargin() { return Math.max(Chart.hecGestures('mouse').slop, Chart.hecGestures('touch').slop) / 2; }
  function _hecPick(px, py, rects, margin) {
    return _hecPickNearest(rects.map(function (r) {
      var cx = Math.max(r.x, Math.min(px, r.x + r.width)), cy = Math.max(r.y, Math.min(py, r.y + r.height));
      return { d: Math.sqrt((cx - px) * (cx - px) + (cy - py) * (cy - py)), x: cx, y: cy };
    }), margin);
  }
  // The same rule, from each candidate's point nearest the pointer: { d (its distance to
  // the pointer), x, y, size (optional: its half width — a line's, a point's radius — added
  // to the margin it must be within, the distance itself unchanged) }, or null (not a
  // candidate); margin: the current pointer's by default
  function _hecPickNearest(cands, margin) {
    var best = -1, second = -1;
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (!c) continue;
      if (best < 0 || c.d < cands[best].d) { second = best; best = i; }
      else if (second < 0 || c.d < cands[second].d) { second = i; }
    }
    if (best < 0) return -1;
    var c1 = cands[best], c2 = second >= 0 ? cands[second] : null;
    var _gap = c2 ? Math.sqrt((c2.x - c1.x) * (c2.x - c1.x) + (c2.y - c1.y) * (c2.y - c1.y)) : Infinity;
    if (c1.d > (margin !== undefined ? margin : _hecPickMargin()) + (c1.size || 0)) return -1;
    // (on the same pixel — less than one apart: one place, the first one)
    if (_gap < 1) return Math.min(best, second);
    return !c2 || c2.d - c1.d >= _gap / 3 ? best : PICK_BETWEEN;
  }

  // The B-spline segment ending at pts[k] as drawn (helpers.canvas.lineTo), as a few
  // straight pieces: from the middle of the segment before (or from pts[k - 1], after a
  // straight one or at the start) to the middle of this one, pts[k - 1] its control point
  // — then on to pts[k] when the run of B-spline segments ends there
  function _hecBsplinePath(pts, k) {
    var a = pts[k - 1], b = pts[k], p = pts[k - 2];
    var s = p && a.hecBspline ? { x: (p.x + a.x) / 2, y: (p.y + a.y) / 2 } : a;
    var e = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, path = [s];
    for (var t = 0.25; t <= 1; t += 0.25) {
      var u = 1 - t;
      path.push({ x: u * u * s.x + 2 * u * t * a.x + t * t * e.x, y: u * u * s.y + 2 * u * t * a.y + t * t * e.y });
    }
    if (!pts[k + 1] || !pts[k + 1].hecBspline) path.push(b);
    return path;
  }

  // The piece of a line drawn from pts[k - 1] to pts[k] (their _view), as a few straight
  // pieces: straight, in steps for a stepped line (st: its steppedLine), or a B-spline's arc
  // (_hecBsplinePath)
  function _hecDrawnPiece(pts, k, st) {
    var a = pts[k - 1], b = pts[k];
    return b.hecBspline ? _hecBsplinePath(pts, k)
      : !st ? [a, b]
      : st === 'middle' ? [a, { x: (a.x + b.x) / 2, y: a.y }, { x: (a.x + b.x) / 2, y: b.y }, b]
      : st === 'after' ? [a, { x: a.x, y: b.y }, b]
      : [a, { x: b.x, y: a.y }, b];
  }

  // The box of an element other than a curve's point (its _view): a timeline's or an
  // arrowline's segment, else a bar — { l, r, t, b }
  function _hecElementBox(v) {
    return v.height !== undefined
      ? { l: v.x, r: v.x + v.width, t: v.y, b: v.y + v.height }
      : { l: v.x - v.width / 2, r: v.x + v.width / 2, t: Math.min(v.y, v.base), b: Math.max(v.y, v.base) };
  }
  // The place of that box nearest (px, py), the pointer clamped on it: { d, x, y }
  function _hecBoxNearest(v, px, py) {
    var b = _hecElementBox(v), cx = Math.max(b.l, Math.min(px, b.r)), cy = Math.max(b.t, Math.min(py, b.b));
    return { d: Math.sqrt((cx - px) * (cx - px) + (cy - py) * (cy - py)), x: cx, y: cy };
  }

  // The point of the segment (ax, ay)-(bx, by) nearest (px, py): { d, x, y }
  function _hecSegmentNearest(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    var t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    var cx = ax + t * dx, cy = ay + t * dy;
    return { d: Math.sqrt((cx - px) * (cx - px) + (cy - py) * (cy - py)), x: cx, y: cy };
  }

  // ---------------------------------------------------------------------------
  // Curve interpolation — the dataset option `hecInterpolation` (Chart Custom.js.md §1),
  // used by the line controller's updateBezierControlPoints hook (§8) instead of
  // helpers.splineCurveMonotone when it names another algorithm than 'monotone'.
  // Tangents of a cubic Hermite curve through the points (x, y), by algorithm
  // (the card's `interpolation` option, besides Chart.js' own monotone one):
  // - steffen: monotone (no overshoot, flat only at the real extrema), slopes
  //   weighted by the spacing of the points (M. Steffen, 1990);
  // - makima: modified Akima — follows the local trend, flat over flat stretches,
  //   no flattening at each small peak, hardly any overshoot;
  // - catmullrom: the slope of the chord through both neighbours — the smoothest,
  //   may overshoot a little around sharp changes.
  helpers.hecSplineTangents = function (x, y, algo) {
    var n = x.length;
    var m = new Array(n).fill(0);
    if (n < 2) {
      return m;
    }
    var h = [], d = [], k;
    for (k = 0; k < n - 1; ++k) {
      h.push(x[k + 1] - x[k]);
      d.push(h[k] !== 0 ? (y[k + 1] - y[k]) / h[k] : 0);
    }
    if (n === 2) {
      return [d[0], d[0]];
    }
    var i;
    if (algo === 'catmullrom') {
      for (i = 1; i < n - 1; ++i) {
        var span = x[i + 1] - x[i - 1];
        m[i] = span !== 0 ? (y[i + 1] - y[i - 1]) / span : 0;
      }
      m[0] = d[0];
      m[n - 1] = d[n - 2];
    } else if (algo === 'steffen') {
      for (i = 1; i < n - 1; ++i) {
        var hs = h[i - 1] + h[i];
        var p = hs !== 0 ? (d[i - 1] * h[i] + d[i] * h[i - 1]) / hs : 0;
        m[i] = (Math.sign(d[i - 1]) + Math.sign(d[i])) * Math.min(Math.abs(d[i - 1]), Math.abs(d[i]), 0.5 * Math.abs(p));
      }
      m[0] = d[0];
      m[n - 1] = d[n - 2];
    } else {
      // makima: the slopes extended by two on each side (linear extrapolation)
      var dd = function (j) {
        if (j >= 0 && j < n - 1) {
          return d[j];
        }
        if (j === -1) {
          return 2 * d[0] - d[1];
        }
        if (j === -2) {
          return 2 * (2 * d[0] - d[1]) - d[0];
        }
        if (j === n - 1) {
          return 2 * d[n - 2] - d[n - 3];
        }
        return 2 * (2 * d[n - 2] - d[n - 3]) - d[n - 2];
      };
      for (i = 0; i < n; ++i) {
        var a = dd(i - 2), b = dd(i - 1), c = dd(i), e = dd(i + 1);
        var w1 = Math.abs(e - c) + Math.abs(e + c) / 2;
        var w2 = Math.abs(b - a) + Math.abs(b + a) / 2;
        m[i] = (w1 + w2) !== 0 ? (w1 * b + w2 * c) / (w1 + w2) : 0;
      }
    }
    return m;
  };
  // Bézier control points of the points, by algorithm (see hecSplineTangents),
  // computed separately for each run of points not skipped
  helpers.hecSplineCurve = function (points, algo) {
    var run = [];
    var flush = function () {
      var x = run.map(function (md) { return md.x; });
      var y = run.map(function (md) { return md.y; });
      var m = helpers.hecSplineTangents(x, y, algo);
      for (var i = 0; i < run.length; ++i) {
        var md = run[i], dx;
        if (i > 0) {
          dx = (md.x - run[i - 1].x) / 3;
          md.controlPointPreviousX = md.x - dx;
          md.controlPointPreviousY = md.y - dx * m[i];
        }
        if (i < run.length - 1) {
          dx = (run[i + 1].x - md.x) / 3;
          md.controlPointNextX = md.x + dx;
          md.controlPointNextY = md.y + dx * m[i];
        }
      }
      run = [];
    };
    for (var i = 0; i < (points || []).length; ++i) {
      var md = points[i]._model;
      if (md.skip) {
        flush();
      } else {
        run.push(md);
      }
    }
    flush();
  };

  // ---------------------------------------------------------------------------
  // Color steps — the dataset option `colorSteps` (Chart Custom.js.md §1): a line whose
  // color changes along the X axis. A list of { x, borderColor, backgroundColor }, sorted
  // by x: from each x on, until the next one, the line's stroke and fill take that step's
  // colors (one left undefined: the dataset's own). Chart.js 2.7 gives a line one stroke
  // and one fill color, so they become horizontal gradients with hard stops at the steps
  // — in pixels, hence rebuilt at each update (zoom, pan, resize); each point takes the
  // colors of its step (through its `custom` colors, which Chart.js also restores them
  // from after a hover; cleared before each update, set again after it).
  function _hecStepColors(ds, step) {
    return {
      border: step && step.borderColor !== undefined ? step.borderColor : ds.borderColor,
      fill: step && step.backgroundColor !== undefined ? step.backgroundColor : ds.backgroundColor };
  }

  // A fill whose steps differ along the time, some fading out (colorSteps: a step's fill a
  // color, or { fade: color } — its color fading out downwards, as hecFillFade): a pattern
  // the size of the canvas, each step's part of the plot area painted with its own — px the
  // steps' pixels, fillOf(k) step k's fill, first the fill before the first step
  function _hecFillPattern(chart, area, px, fillOf, first) {
    var cv = chart.canvas, r = cv.width / (chart.width || cv.width) || 1;
    var off = document.createElement('canvas');
    off.width = cv.width; off.height = cv.height;
    var c = off.getContext('2d');
    c.scale(r, r);
    var paint = function (f, x0, x1) {
      if (!f || x1 <= x0) return;
      if (typeof f === 'object') {
        var g = c.createLinearGradient(0, area.top, 0, area.bottom);
        g.addColorStop(0, hecColorWithAlpha(f.fade, 0.4));
        g.addColorStop(1, hecColorWithAlpha(f.fade, 0));
        c.fillStyle = g;
      } else c.fillStyle = f;
      c.fillRect(x0, area.top, x1 - x0, area.bottom - area.top);
    };
    var x = area.left, f = first;
    for (var k = 0; k < px.length; k++) {
      if (px[k] <= area.left) { f = fillOf(k); continue; }
      if (px[k] >= area.right) break;
      paint(f, x, px[k]);
      x = px[k]; f = fillOf(k);
    }
    paint(f, x, area.right);
    var p = chart.ctx.createPattern(off, 'no-repeat');
    if (p && p.setTransform && window.DOMMatrix) p.setTransform(new window.DOMMatrix().scale(1 / r));
    return p;
  }

  Chart.plugins.register({
    id: 'hecColorSteps',
    beforeDatasetUpdate: function (chart, args) {
      (args.meta.data || []).forEach(function (pt) {
        if (!pt._hecStepColored) return;
        delete pt.custom.backgroundColor;
        delete pt.custom.borderColor;
        pt._hecStepColored = false;
      });
    },
    afterDatasetUpdate: function (chart, args) {
      var ds = chart.data.datasets[args.index];
      var steps = ds && ds.colorSteps;
      var meta = args.meta, line = meta.dataset, area = chart.chartArea;
      var xs = chart.scales[meta.xAxisID];
      if (!steps || !steps.length || !line || !line._model || !xs || !area || !(area.right > area.left)) return;
      var w = area.right - area.left;
      var px = steps.map(function (s) { return xs.getPixelForValue(s.x); });
      // (the colors at a pixel: those of the last step at or before it)
      var at = function (p) {
        var k = -1;
        while (k + 1 < px.length && px[k + 1] <= p) k++;
        return _hecStepColors(ds, steps[k]);
      };
      var stroke = chart.ctx.createLinearGradient(area.left, 0, area.right, 0);
      // (the fill too — unless it fades out (hecFillFade): its own gradient kept; a step's
      // fill fading out ({ fade: color }): the fill drawn as a pattern, see _hecFillPattern)
      var fades = !ds.hecFillFade && steps.some(function (st) { return st.backgroundColor && typeof st.backgroundColor === 'object'; });
      var fill = ds.hecFillFade || fades ? null : chart.ctx.createLinearGradient(area.left, 0, area.right, 0);
      var cur = at(area.left);
      stroke.addColorStop(0, cur.border);
      if (fill) fill.addColorStop(0, cur.fill);
      for (var i = 0; i < px.length; i++) {
        var o = (px[i] - area.left) / w;
        if (o <= 0) continue;
        if (o >= 1) break;
        var next = _hecStepColors(ds, steps[i]);
        stroke.addColorStop(o, cur.border); stroke.addColorStop(o, next.border);
        if (fill) { fill.addColorStop(o, cur.fill); fill.addColorStop(o, next.fill); }
        cur = next;
      }
      stroke.addColorStop(1, cur.border);
      if (fill) fill.addColorStop(1, cur.fill);
      line._model.borderColor = stroke;
      if (fill) line._model.backgroundColor = fill;
      if (fades) line._model.backgroundColor = _hecFillPattern(chart, area, px, function (k) { return _hecStepColors(ds, steps[k]).fill; }, at(area.left).fill);
      // (the points' colors: their step's — none when no step sets the line's: a color
      // blended along the Y axis, each point's own, see hecValueGradient)
      if (!steps.some(function (st) { return st.borderColor !== undefined; })) return;
      (meta.data || []).forEach(function (pt) {
        if (!pt._model) return;
        var c = at(pt._model.x);
        pt.custom = pt.custom || {};
        pt.custom.backgroundColor = pt._model.backgroundColor = c.border;
        pt.custom.borderColor = pt._model.borderColor = c.border;
        pt._hecStepColored = true;
      });
    } });

  // ---------------------------------------------------------------------------
  // Samples shown — while _hecShowSamples is set (Alt held over the chart, see
  // _hecSetShowSamples), each sample of a curve is drawn as a dot of its dataset's
  // hecDotDiameter (else the line width + 2 px), the ones its dataset already shows keeping their own size; a point that
  // only shapes the curve (hecVirtual) stays hidden
  // The radius of a point not hovered: its own (radius, from the dataset), else — Alt held —
  // a sample's; one rule for every point shown, whether by Alt or by the dataset, also when
  // a point hovered goes back (the line controller's removeHoverStyle)
  Chart.hecSampleRadius = function (chart, pt, radius) {
    if (radius > 0 || !chart._hecShowSamples || !chart.getDatasetMeta(pt._datasetIndex).dataset) return radius;
    var _ds = chart.data.datasets[pt._datasetIndex] || {}, _d = (_ds.data || [])[pt._index];
    return _d && _d.hecVirtual ? radius : Chart.hecDotRadius(_ds);
  };
  // The radius of a dot shown on a curve (Alt's, the hover's guide): its dataset's
  // hecDotDiameter, else a diameter of its line width + 2 px
  Chart.hecDotRadius = function (ds) {
    return (+ds.hecDotDiameter > 0 ? +ds.hecDotDiameter : (+ds.borderWidth || 0) + 2) / 2;
  };
  Chart.plugins.register({
    id: 'hecShowSamples',
    afterDatasetUpdate: function (chart, args) {
      if (!chart._hecShowSamples || !args.meta.dataset) return;
      (args.meta.data || []).forEach(function (pt) {
        if (pt._model) pt._model.radius = Chart.hecSampleRadius(chart, pt, pt._model.radius);
      });
    } });

  // ---------------------------------------------------------------------------
  // A value over the chart (hecSetValues): its text, its unit smaller, the time it's from
  // smaller still — { text, unit, time }
  function _hecValueHtml(s) {
    return s.text + (s.unit ? '<span style="font-size:0.5em;opacity:0.9"> ' + s.unit + '</span>' : '') +
      (s.time ? '<span class="hec-time" style="font-size:0.4em;opacity:0.75;margin-left:0.5em">' + s.time + '</span>' : '');
  }

  // ---------------------------------------------------------------------------
  // What a legend label shows after its name (legend item: hecValue — its value, '(400 W)'),
  // after a space; '' without it
  Chart.hecLegendTail = function (it) {
    return it.hecValue ? ' ' + it.hecValue : '';
  };

  // A chart's legend names fitted to room px each, with what follows them (legend.labels.
  // hecShortNames, see the legend's fit) — items: [{ name, tail, forms }], tail what the
  // label shows after its name (Chart.hecLegendTail), forms the name's shorter forms (least
  // shortened first) → the names. As they are when they all fit; else every name at the
  // same step — the first one at which they all fit; else, at the last step, the names
  // that still don't fit cut, '…' at their end — before a qualifier in parentheses at their
  // end ('(F)'), kept when there's room for it: it often is what tells two curves apart.
  // A top legend's labels on their lines — shown: the indexes of the labels shown, hb their hit
  // boxes (width), each line's room its own (legend._hecMarginsOf), padding between two
  // labels — from the first line, each as full as it fits; fromLast: the same number of lines
  // filled from the last one, each as full as it fits, the first taking what is left (null:
  // they don't fit so, or the first line would be empty) → [{ items, width }], a line's
  // width its labels' and their padding
  Chart.hecLegendLines = function (legend, shown, hb, padding, fontSize, fromLast) {
    var _room = function (k) { var m = legend._hecMarginsOf(k); return legend.width - m.l - m.r; };
    var _fits = function (line, k, i) { return line.width + hb[i].width + padding < _room(k); };
    if (!fromLast) {
      var lines = [{ items: [], width: 0 }];
      shown.forEach(function (i) {
        if (!_fits(lines[lines.length - 1], lines.length - 1, i)) lines.push({ items: [], width: 0 });
        var l = lines[lines.length - 1];
        l.items.push(i); l.width += hb[i].width + padding;
      });
      return lines;
    }
    var n = Chart.hecLegendLines(legend, shown, hb, padding, fontSize, false).length, k = n - 1;
    var out = [];
    for (var j = 0; j < n; j++) out.push({ items: [], width: 0 });
    for (var q = shown.length - 1; q >= 0; q--) {
      var i = shown[q];
      if (out[k].items.length && !_fits(out[k], k, i)) k--;
      if (k < 0) return null;
      out[k].items.unshift(i); out[k].width += hb[i].width + padding;
    }
    return out[0].items.length ? out : null;
  };

  // Whether the floating icons at a top legend's top (the lock+handle zone, the close button)
  // are over one of its labels or its mark, its lines as Chart.hecLegendLines gives them —
  // each centred between its margins, as the legend draws them
  Chart.hecLegendUnderIcons = function (legend, lines, hb, padding, fontSize) {
    var c = legend.chart;
    var icons = [c._hecHasControls && c._hecHasControls() ? c._hecLockAndHandleRect() : null, c._hecCloseButtonRect ? c._hecCloseButtonRect() : null]
      .filter(function (r) { return r; });
    if (!icons.length) return false;
    var left = legend.left || 0, top = legend.top || 0;
    return lines.some(function (l, k) {
      var m = legend._hecMarginsOf(k);
      var x = left + m.l + (legend.width - m.l - m.r - l.width) / 2, y = top + padding + k * (fontSize + padding);
      return l.items.some(function (i) {
        var x0 = x; x += hb[i].width + padding;
        return icons.some(function (r) { return x0 < r.x + r.width && x0 + hb[i].width > r.x && y < r.y + r.height && y + fontSize > r.y; });
      });
    });
  };

  Chart.hecFitLegendTexts = function (ctx, items, room) {
    var fits = function (t) { return ctx.measureText(t).width <= room; };
    var parts = items.map(function (it) {
      return { tail: it.tail || '', steps: [String(it.name === undefined || it.name === null ? '' : it.name)].concat(it.forms || []) };
    });
    var at = function (p, k) { return p.steps[Math.min(k, p.steps.length - 1)]; };
    var _last = Math.max.apply(null, parts.map(function (p) { return p.steps.length - 1; }));
    for (var k = 0; k <= _last; k++) {
      if (parts.every(function (p) { return fits(at(p, k) + p.tail); })) return parts.map(function (p) { return at(p, k); });
    }
    // (the longest start of base that fits with '…' then end then tail, or null)
    var cut = function (base, end, tail) {
      if (!fits(base.slice(0, 1) + '…' + end + tail)) return null;
      var lo = 1, hi = base.length - 1, best = 1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (fits(base.slice(0, mid).trimEnd() + '…' + end + tail)) { best = mid; lo = mid + 1; } else hi = mid - 1;
      }
      return base.slice(0, best).trimEnd() + '…' + end;
    };
    return parts.map(function (p) {
      if (fits(at(p, _last) + p.tail)) return at(p, _last);
      var _base = p.steps[p.steps.length - 1];
      var _q = /\s*(\([^()]*\))$/.exec(_base);
      var _withQualifier = _q && _q.index > 0 ? cut(_base.slice(0, _q.index), ' ' + _q[1], p.tail) : null;
      return _withQualifier || cut(_base, '', p.tail) || _base.slice(0, 1) + '…';
    });
  };

  // The width a left Y axis' labels take, measured as drawn (their padding included): the
  // legend's column ends left of them, the axis' title between them (Chart.hecDrawLegendColumn)
  Chart.hecTicksWidth = function (ys, ctx) {
    var gd = Chart.defaults.global, vd = helpers.valueOrDefault, to = ys.options.ticks || {}, tw = 0;
    if (to.display === false) return 0;
    ctx.save();
    ctx.font = helpers.fontString(vd(to.fontSize, gd.defaultFontSize), vd(to.fontStyle, gd.defaultFontStyle), vd(to.fontFamily, gd.defaultFontFamily));
    (ys.ticks || []).forEach(function (t) { if (t !== undefined && t !== null) tw = Math.max(tw, ctx.measureText(String(t)).width); });
    ctx.restore();
    return tw + vd(to.padding, 0);
  };

  // The room between a left Y axis' title and its labels, the legend in a column: half a line
  // of the title's font (a line's spacing, as between two lines of text)
  Chart.hecTitleGap = function (ys) {
    return Math.round(helpers.valueOrDefault((ys.options.scaleLabel || {}).fontSize, Chart.defaults.global.defaultFontSize) / 2);
  };

  // The width a left Y axis' title takes, the room to its labels included (none: 0)
  Chart.hecTitleWidth = function (ys) {
    var sl = ys.options.scaleLabel || {};
    return sl.display ? helpers.valueOrDefault(sl.fontSize, Chart.defaults.global.defaultFontSize) * 1.2 + 4 + Chart.hecTitleGap(ys) : 0;
  };

  // A chart's legend in a column left of its Y labels (legend.hecPosition: 'left'): in the room
  // the left Y axis' column (its hecWidth) leaves free — right of its title, left of its labels
  // — or, with no left axis drawn, left of the plot; from the plot's top to its bottom, the plot
  // never narrowed — below the handle and the padlock when they are over it. One label a row, its color's mark first (as the legend's); its name and
  // value on two lines when too wide for the room (Chart.hecWrapLabel), the second cut ('…')
  // when still too wide; the rows too many for the plot's height so: one line each, shortened
  // as the legend's (Chart.hecFitLegendTexts); still too many: the rows that fit, the last one
  // '…' — the rest shown in full on a hover or a click (_hecRevealAt), as a label shortened.
  // Room to spare: the rows spread (their spacing up to doubled) to two thirds of its height,
  // the block centred in it.
  // Sets the legend's hit boxes, its bounds (top, bottom, left, right: the column), its labels'
  // full texts where shortened (_hecColumnFull) and its '…' row (_hecColumnMore). legend: the
  // chart's; ctx in the legend's font; o: { drawBox(x, y, item), swatchWidth(item), fontSize,
  // fontColor }
  Chart.hecDrawLegendColumn = function (legend, ctx, o) {
    var c = legend.chart, a = c.chartArea;
    var fs = o.fontSize, lineH = Math.round(fs * 1.2), GAP = 4;
    // (the column: from the left axis' left, left of its title, then its labels — measured as drawn)
    var ys = null;
    helpers.each(c.scales, function (sc) { if (!ys && !sc.isHorizontal() && sc.position === 'left' && sc.options.display !== false && sc.width > 0) ys = sc; });
    var x0 = 4, x1 = a.left - 6;
    if (ys) {
      x0 = ys.left + 4;
      x1 = ys.right - Chart.hecTicksWidth(ys, ctx) - Chart.hecTitleWidth(ys) - 6;
    }
    // (below the floating icons over the column — the handle, the padlock: over a label, they
    // would hide it)
    var y0 = a.top, _lh = c._hecLockAndHandleRect();
    if (_lh && _lh.x < x1 && _lh.x + _lh.width > x0) y0 = Math.max(y0, _lh.y + _lh.height + 2);
    legend.left = x0; legend.right = x1; legend.top = y0; legend.bottom = a.bottom;
    legend._hecColumnFull = []; legend._hecColumnMore = null;
    var hb = legend.legendHitBoxes, items = legend.legendItems;
    var shown = [];
    items.forEach(function (it, i) { hb[i] = { left: -1e6, top: -1e6, width: 0, height: 0 }; if (!it.hecHidden) shown.push(i); });
    if (!shown.length) return;
    var markW = o.swatchWidth(items[shown[0]]) + fs / 2;
    var room = x1 - x0 - markW;
    if (room < fs) return;
    var fits = function (t) { return ctx.measureText(t).width <= room; };
    // (t cut to room, '…' at its end)
    var cut = function (t) {
      if (fits(t)) return t;
      var lo = 0, hi = t.length, best = 0;
      while (lo <= hi) { var mid = (lo + hi) >> 1; if (fits(t.slice(0, mid).trimEnd() + '…')) { best = mid; lo = mid + 1; } else hi = mid - 1; }
      return t.slice(0, best).trimEnd() + '…';
    };
    var full = function (i) { return items[i].text + Chart.hecLegendTail(items[i]); };
    var H = a.bottom - y0, rowH = function (n) { return n * lineH + GAP; };
    // (two lines each)
    var lines = shown.map(function (i) {
      var w = Chart.hecWrapLabel(ctx, full(i), room);
      return helpers.isArray(w) ? [w[0], cut(w[1])] : [String(w)];
    });
    var total = lines.reduce(function (sum, l) { return sum + rowH(l.length); }, 0);
    var more = [];
    if (total > H) {
      // (one line each, shortened as the legend's)
      var _forms = typeof legend.options.labels.hecShortNames === 'function' ? legend.options.labels.hecShortNames(c.data.datasets) || [] : [];
      var _fitted = Chart.hecFitLegendTexts(ctx, shown.map(function (i) {
        return { name: items[i].text, tail: Chart.hecLegendTail(items[i]), forms: _forms[items[i].datasetIndex] };
      }), room);
      lines = shown.map(function (i, k) { return [cut(_fitted[k] + Chart.hecLegendTail(items[i]))]; });
      // (too many still: the rows that fit, the last one '…')
      var _n = Math.floor(H / rowH(1));
      if (shown.length > _n) {
        var _keep = Math.max(0, _n - 1);
        more = shown.slice(_keep);
        shown = shown.slice(0, _keep);
        lines = lines.slice(0, _keep);
      }
    }
    // (room to spare: the rows spread — a gap more between them, up to a line's height (the
    // spacing doubled), until the block is two thirds of the column's height —, the block
    // centred in the column's height)
    var _block = lines.reduce(function (sum, l) { return sum + rowH(l.length); }, 0) - GAP + ( more.length ? GAP + lineH : 0 );
    var _rows = lines.length + ( more.length ? 1 : 0 );
    var _spread = _rows > 1 ? Math.max(0, Math.min(lineH, ( H * 2 / 3 - _block ) / ( _rows - 1 ))) : 0;
    _block += _spread * ( _rows - 1 );
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = o.fontColor;
    ctx.strokeStyle = o.fontColor;
    var y = y0 + Math.max(0, Math.round(( H - _block ) / 2));
    shown.forEach(function (i, k) {
      var it = items[i], l = lines[k], tx = x0 + markW, w = 0;
      o.drawBox(x0, y, it);
      l.forEach(function (t, j) {
        var ym = y + j * lineH + fs / 2;
        ctx.fillText(t, tx, ym);
        var tw = ctx.measureText(t).width;
        w = Math.max(w, tw);
        if (it.hidden) {
          // (a curve hidden: its name struck through, as the legend's)
          ctx.beginPath(); ctx.lineWidth = 2; ctx.moveTo(tx, ym); ctx.lineTo(tx + tw, ym); ctx.stroke();
        }
      });
      hb[i] = { left: x0, top: y, width: markW + w, height: l.length * lineH };
      if (l.join(' ') !== full(i)) legend._hecColumnFull[i] = { text: full(i), left: tx };
      y += rowH(l.length) + _spread;
    });
    if (more.length) {
      ctx.fillText('…', x0 + markW, y + fs / 2);
      legend._hecColumnMore = { left: x0, top: y, right: x1, bottom: y + lineH, textLeft: x0 + markW,
                                text: more.map(function (i) { return full(i); }).join(', ') };
    }
    ctx.restore();
  };


  // ---------------------------------------------------------------------------
  // Y labels drawn inside the plot (ticks.mirror) with ticks.hecBackdrop: over the datasets,
  // each in a rounded box of the graph's background (hecUi.background, BOX_OPACITY: the
  // curves show through a little) — readable over the curves, as mini-graph-card's labels
  Chart.plugins.register({
    id: 'hecTickBackdrops',
    afterDatasetsDraw: function (chart) {
      var ctx = chart.ctx;
      helpers.each(chart.scales, function (scale) {
        var labels = scale._hecDeferredLabels;
        if (!labels || !labels.length) return;
        // (opaque while the pointer is near that axis' labels — _hecSetLabelsHovered)
        var _bg = hecUi.background(chart.canvas, chart._hecLabelsHovered === scale.position ? 1 : hecUi.BOX_OPACITY);
        // (shown on a hover only: as much as the pointer has made them — _hecLabelsAlphaOf;
        // their boxes kept all the same: where a drag moves the axis)
        var _alpha = chart._hecLabelsAlphaOf(scale);
        // (the boxes drawn: a label whose box would touch one of them is skipped; kept on
        // the scale — the column of its labels, see _hecInsideLabelColumns)
        var _drawn = scale._hecLabelBoxes = [];
        ctx.save();
        ctx.globalAlpha *= _alpha;
        labels.forEach(function (l) {
          var _text = helpers.isArray(l.label) ? l.label.join(' ') : String(l.label);
          if (_text === '' || _text === 'undefined') return;
          ctx.font = l.font;
          var w = ctx.measureText(_text).width, h = parseInt(l.font, 10) || 12;
          var padX = 4, padY = 1, bw = w + 2 * padX, bh = h + 2 * padY;
          var bx = l.align === 'left' ? l.x - padX : l.align === 'right' ? l.x - w - padX : l.x - w / 2 - padX;
          var by = l.baseline === 'middle' ? l.y - bh / 2 : l.baseline === 'top' ? l.y - padY : l.y - h - padY;
          // (kept within the plot: the top one never over the legend, the bottom one never
          // over the time labels)
          var _area = chart.chartArea, _dy = by < _area.top ? _area.top - by : by + bh > _area.bottom ? _area.bottom - by - bh : 0;
          by += _dy;
          var _ty = l.y + _dy;
          if (_drawn.some(function (d) { return by < d.y + d.h + 3 && by + bh + 3 > d.y && bx < d.x + d.w && bx + bw > d.x; })) return;
          _drawn.push({ x: bx, y: by, w: bw, h: bh });
          var r = bh / 2;
          ctx.beginPath();
          ctx.moveTo(bx + r, by);
          ctx.arcTo(bx + bw, by, bx + bw, by + bh, r);
          ctx.arcTo(bx + bw, by + bh, bx, by + bh, r);
          ctx.arcTo(bx, by + bh, bx, by, r);
          ctx.arcTo(bx, by, bx + bw, by, r);
          ctx.closePath();
          ctx.fillStyle = _bg;
          ctx.fill();
          ctx.fillStyle = l.color;
          ctx.textAlign = l.align;
          ctx.textBaseline = l.baseline;
          ctx.fillText(_text, l.x, _ty);
        });
        ctx.restore();
      });
    } });

  // ---------------------------------------------------------------------------
  // The dot of the value a hover is on (hover.dotOnHover, see _hecUpdateHoverDot): drawn on
  // the chart's overlay (_hecPaintOverlay, with the cursor line) as its point would be if
  // shown — its own style and border — at the size of a dot shown by default: the chart never
  // drawn again for it
  var _hecPaintHoverDot = function (c, ctx) {
    var el = c._hecHoverDot;
    if (!el || !el._view) return;
    var ds = c.data.datasets[el._datasetIndex] || {};
    Chart.elements.Point.prototype.draw.call({ _chart: { ctx: ctx }, _model: el._model,
      _view: Chart.helpers.extend({}, el._view, { radius: Chart.hecDotRadius(ds) }) });
  };

  // ---------------------------------------------------------------------------
  // A label in the margin left of the plot, on the line of the time labels (an X axis'
  // ticks.hecLeftLabel(min): its text for the axis' left end — the card's: its year), in
  // the font of the major ones (the days'): right of the margin, clear of the first time
  // label; none where it doesn't fit, nor when the first time label is that text already (a
  // month axis' year at its left end: the year twice side by side)
  Chart.plugins.register({
    id: 'hecLeftLabel',
    afterDatasetsDraw: function (chart) {
      var _area = chart.chartArea;
      helpers.each(chart.scales, function (xs) {
        var o = xs.options.ticks, f = o && o.hecLeftLabel;
        if (!f || !xs.isHorizontal() || xs.options.position !== 'bottom' || !o.display) return;
        var _text = f(xs.min);
        if (!_text) return;
        var ctx = chart.ctx, gd = Chart.defaults.global, m = o.major || {};
        var _font = function (t) {
          return helpers.fontString(helpers.valueOrDefault(t.fontSize, gd.defaultFontSize), helpers.valueOrDefault(t.fontStyle, gd.defaultFontStyle),
            helpers.valueOrDefault(t.fontFamily, gd.defaultFontFamily));
        };
        ctx.save();
        // (the first time label drawn — the ticks skipped have none —: its left edge)
        var _right = _area.left - 4;
        var _ticks = xs.getTicks();
        for (var i = 0; i < _ticks.length; i++) {
          if (helpers.isNullOrUndef(_ticks[i].label)) continue;
          ctx.font = _font(_ticks[i].major ? m : o);
          var _x = xs.getPixelForTick(i);
          if (_x < _area.left - 1) continue;
          if (String(_ticks[i].label) === _text) { ctx.restore(); return; }
          _right = Math.min(_right, _x - ctx.measureText(String(_ticks[i].label)).width / 2 - 6);
          break;
        }
        ctx.font = _font(m);
        if (ctx.measureText(_text).width > _right - 2) { ctx.restore(); return; }
        var _tl = xs.options.gridLines.drawTicks ? xs.options.gridLines.tickMarkLength : 0;
        if (chart._hecLabelsAlphaOf) ctx.globalAlpha *= chart._hecLabelsAlphaOf(xs);
        ctx.fillStyle = helpers.valueOrDefault(m.fontColor, gd.defaultFontColor);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(_text, _right, xs.top + _tl + o.padding);
        ctx.restore();
      });
    } });

  // ---------------------------------------------------------------------------
  // Cursor line — options.plugins.hecCursorLine { show, shared, tooltips, color }: while the
  // pointer is over the plot area of a chart whose show is true, a vertical line at the time
  // under it — on that chart, or when its shared is true on every chart of its dragScope whose
  // shared is true, at that same time: each at its own time axis' pixel for it, wherever its
  // plot is (charts aligned or not); on those of them whose tooltips is true, the tooltip at
  // that time too (hecShowTooltipAt), closed when the line goes. Never a chart drawn again for
  // it: the line on a canvas of its own over the chart's (_hecPaintOverlay), the tooltips as
  // they are (HTML), once a frame at most
  // (a chart's time axis: its horizontal time scale)
  var _hecTimeScale = function (c) {
    for (var _id in c.scales) { var _s = c.scales[_id]; if (_s.isHorizontal() && typeof _s.getPixelForOffset === 'function') return _s; }
    return null;
  };
  var _hecCursorOpts = function (c) { return (c.options.plugins && c.options.plugins.hecCursorLine) || {}; };
  // (chart c's overlay painted as it is now — what follows the pointer: its cursor line
  // (c._hecCursorLine), the elements highlighted (c.active, the tooltip's), its hover dot
  // (c._hecHoverDot, see _hecPaintHoverDot) —: on a transparent canvas laid over its own —
  // its size and place, never taking the pointer —, wiped and drawn there alone: the chart's
  // drawing never touched, nor read)
  // An element highlighted (el: a copy of it, its hover style on, drawn on the overlay's
  // context, el._chart.ctx) drawn as its controller draws it on the chart, cut as it cuts it
  // there: by default not cut — a line's point, as the line controller draws its points —; a
  // bar's at the chart area, as the bar controller's draw (a bar across the window's edge, a
  // day's begun before it, never past the plot) — a timeline's too, its blocks within it
  // already; an arrowline's: nothing (deps/timeline.js)
  Chart.DatasetController.prototype.hecDrawHighlighted = function (el, area) { el.draw(area); };
  Chart.controllers.bar.prototype.hecDrawHighlighted = function (el, area) {
    var ctx = el._chart.ctx;
    helpers.canvas.clipArea(ctx, this.chart.chartArea);
    el.draw(area);
    helpers.canvas.unclipArea(ctx);
  };
  var _hecPaintOverlay = function (c) {
    var _cv = c.canvas;
    if (!_cv) return;
    var _l = c._hecCursorLine, _ts = _hecTimeScale(c), _a = c.chartArea;
    var _x = _l && _l.draw && _l.t !== null && _ts ? _ts.getPixelForOffset(_l.t) : null;
    var _line = _x !== null && _x >= _a.left && _x <= _a.right, _dot = !!(c._hecHoverDot && c._hecHoverDot._view), o = c._hecOverlay;
    var _act = (c.active || []).filter(function (el) { return el && el._view && !el._view.skip; });
    if (!o && !_line && !_dot && !_act.length) return;
    if (!o) {
      o = c._hecOverlay = document.createElement('canvas');
      o.style.cssText = 'position:absolute;pointer-events:none;z-index:0;';
    }
    if (!c._hecAttachToCanvasParent(o)) return;
    // (its place and size the chart's canvas', in its pixels)
    if (o.width !== _cv.width || o.height !== _cv.height) { o.width = _cv.width; o.height = _cv.height; }
    var _st = o.style, _w = _cv.clientWidth + 'px', _h = _cv.clientHeight + 'px', _lf = _cv.offsetLeft + 'px', _tp = _cv.offsetTop + 'px';
    if (_st.width !== _w) _st.width = _w; if (_st.height !== _h) _st.height = _h; if (_st.left !== _lf) _st.left = _lf; if (_st.top !== _tp) _st.top = _tp;
    var ctx = o.getContext('2d'), _r = _cv.clientWidth ? _cv.width / _cv.clientWidth : 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, o.width, o.height);
    ctx.setTransform(_r, 0, 0, _r, 0, 0);
    if (_line) {
      ctx.save();
      ctx.lineWidth = 1.0;
      ctx.strokeStyle = _hecCursorOpts(c).color || 'black';
      ctx.beginPath();
      ctx.moveTo(_x, _a.bottom);
      ctx.lineTo(_x, _a.top);
      ctx.stroke();
      ctx.restore();
    }
    // (the elements highlighted — the tooltip's —: each drawn as Chart.js draws it hovered, its
    // controller's hover style on a copy of it, on the overlay — by its controller, cut as the
    // controller cuts it on the chart: hecDrawHighlighted)
    _act.forEach(function (el) {
      var _meta = c.getDatasetMeta(el._datasetIndex);
      if (!_meta || !_meta.controller) return;
      var f = Object.create(el);
      f._model = helpers.extend({}, el._view);
      _meta.controller.setHoverStyle(f);
      f._view = f._model;
      f._chart = Object.create(c);
      f._chart.ctx = ctx;
      ctx.save(); _meta.controller.hecDrawHighlighted(f, _a); ctx.restore();
    });
    if (_dot) { ctx.save(); _hecPaintHoverDot(c, ctx); ctx.restore(); }
  };
  // (the charts whose line changed, painted at the next frame — the tooltips opened there too)
  var _hecCursorDirty = [], _hecCursorFrame = 0;
  var _hecCursorFlush = function () {
    _hecCursorFrame = 0;
    var _l = _hecCursorDirty; _hecCursorDirty = [];
    _l.forEach(function (d) {
      var c = d.chart;
      if (!c.canvas || !c.ctx) return;
      _hecPaintOverlay(c);
      if (d.tooltip) { var _w = c._hecCursorLine; if (_w.draw) c.hecShowTooltipAt(_w.t); else if (c._hecTooltipAt) c.hecEndTooltip(); }
    });
  };
  Chart.plugins.register({
    id: 'hecCursorLine',
    afterInit: function (chart) {
      chart._hecCursorLine = { t: null, draw: false };
    },
    afterEvent: function (chart, evt, opts) {
      if (!opts || !opts.show) return;
      var _a = chart.chartArea, _ts = _hecTimeScale(chart);
      var _in = evt.x >= _a.left && evt.x <= _a.right && evt.y >= _a.top && evt.y <= _a.bottom;
      var _line = { t: _in && _ts ? +_ts.getValueForPixel(evt.x) : null, draw: _in && !!_ts };
      var _charts = [chart];
      if (opts.shared && Chart.instances) {
        for (var _cid in Chart.instances) {
          var _c = Chart.instances[_cid];
          if (_c !== chart && _c.canvas && _c.options.dragScope === chart.options.dragScope && _hecCursorOpts(_c).shared) _charts.push(_c);
        }
      }
      _charts.forEach(function (c) {
        var _was = c._hecCursorLine;
        if (_was && _was.draw === _line.draw && _was.t === _line.t) return;
        c._hecCursorLine = _line;
        var _d = null;
        for (var i = 0; i < _hecCursorDirty.length; i++) if (_hecCursorDirty[i].chart === c) _d = _hecCursorDirty[i];
        // (another chart's tooltip at that time — its own, the pointer over it, left alone)
        if (!_d) _hecCursorDirty.push({ chart: c, tooltip: c !== chart && !!_hecCursorOpts(c).tooltips });
      });
      if (_hecCursorDirty.length && !_hecCursorFrame) _hecCursorFrame = (window.requestAnimationFrame || setTimeout)(_hecCursorFlush);
    },
    // (the chart drawn again — its size, its plot area, its time axis, its points may have
    // changed: its overlay painted again as it is now)
    afterDraw: function (chart) {
      if (chart._hecOverlay) _hecPaintOverlay(chart);
    },
    // (the chart gone: its overlay with it, and its tooltip — closed, nothing of the chart's
    // hover left to end)
    destroy: function (chart) {
      var o = chart._hecOverlay;
      if (o && o.parentNode) o.parentNode.removeChild(o);
      chart._hecOverlay = null;
      var _tip = chart.tooltip && chart.tooltip._hecHoverTooltipEl;
      if (_tip) { _tip._hecOnEnd = null; Chart.hecUi.closeFloating(_tip); }
    } });

  // ---------------------------------------------------------------------------
  // The ticks of a linear axis (Chart Custom.js.md §1, §8), from its parameters o: dataMin /
  // dataMax (the values to hold), min / max (bounds), minRange (its smallest range),
  // marginMin / marginMax (a step more near a free side's value), stepSize (a step) — each side: its
  // lowest of dataMin and min (its highest of dataMax and max), imposed as it is where it is
  // min (max) — dataMin not given, or above it —, else rounded out to a multiple of the step.
  // The step: stepSize, unless its labels would overlap; else the smallest of 1, 2, 5 × 10ⁿ
  // whose labels don't. Overlapping: two labels nearer than the axis' length over maxTicks - 1
  // (getTickLimit: its height over twice the font size, 11 at most) — a multiple of the step
  // that near an imposed side left out — but on o.bareEnds (the Y lock's range: its sides
  // are edges, their own labels shown only on the step's grid — see Chart.js's end labels):
  // every multiple of the step between them, as near them as it may be, a label disappearing
  // only when its value leaves the axis. o.grid (another axis' { min, max, step }: _hecGrid):
  // the ticks tied to its own (gridTicks), where round ones can — a free side then an edge
  // where no tick falls on it (.bareEnds). → the ticks, ascending, their step (.step);
  // null without values (the stock rule)
  var _def = function(v) { return typeof v === 'number' && isFinite(v); };

  // A scale's range set by the Y lock or a gesture on it (_hecSetYRanges): its chart's
  // state, never its parameters — [min, max], or null
  Chart.Scale.prototype._hecLockedRange = function() {
    var r = this.chart && this.chart._hecLockRanges;
    return r && r[this.id] || null;
  };

  // A scale's tick parameters as its ticks are made: its own (options.ticks), the range of
  // the Y lock over them — both sides imposed (min, max), no values to hold (dataMin,
  // dataMax) —; the parameters themselves never changed
  Chart.Scale.prototype._hecTickOptions = function() {
    var t = this.options.ticks, r = this._hecLockedRange();
    if( !r ) return t;
    var v = Object.create(t);
    v.min = r[0]; v.max = r[1]; v.dataMin = undefined; v.dataMax = undefined; v.suggestedMin = undefined; v.suggestedMax = undefined;
    // (its sides edges, labelled only on the grid: see hecAxisTicks's bareEnds)
    v.hecBareEnds = true;
    return v;
  };
  // An axis' sides from its parameters o (above; dataLo / dataHi: its data's, for a side
  // given neither dataMin nor min): { lo, hi, fixLo, fixHi } — fixLo, the low side imposed —,
  // its smallest range (o.minRange: hecMinRange) reached by its free sides — on both evenly,
  // never across 0 when the values don't cross it —; null without values
  Chart.hecAxisSides = function(o, dataLo, dataHi) {
    var lo, hi, fixLo, fixHi, dMin = _def(o.dataMin) ? o.dataMin : _def(o.min) ? undefined : dataLo, dMax = _def(o.dataMax) ? o.dataMax : _def(o.max) ? undefined : dataHi;
    if( _def(dMin) && _def(o.min) ) { lo = Math.min(dMin, o.min); fixLo = dMin > o.min; }
    else if( _def(o.min) ) { lo = o.min; fixLo = true; }
    else if( _def(dMin) ) { lo = dMin; fixLo = false; }
    else return null;
    if( _def(dMax) && _def(o.max) ) { hi = Math.max(dMax, o.max); fixHi = dMax < o.max; }
    else if( _def(o.max) ) { hi = o.max; fixHi = true; }
    else if( _def(dMax) ) { hi = dMax; fixHi = false; }
    else return null;
    if( hi < lo ) { var _t = lo; lo = hi; hi = _t; _t = fixLo; fixLo = fixHi; fixHi = _t; }
    var need = o.minRange, d = need - ( hi - lo );
    if( d > 0 && !( fixLo && fixHi ) ) {
      if( !fixLo && !fixHi ) {
        if( lo >= 0 && lo - d / 2 < 0 ) { lo = 0; hi = Math.max(hi, need); }
        else if( hi <= 0 && hi + d / 2 > 0 ) { hi = 0; lo = Math.min(lo, -need); }
        else { lo -= d / 2; hi += d / 2; }
      }
      else if( !fixLo ) lo = lo >= 0 ? Math.max(0, lo - d) : lo - d;
      else hi = hi <= 0 ? Math.min(0, hi + d) : hi + d;
    }
    return { lo: lo, hi: hi, fixLo: fixLo, fixHi: fixHi };
  };

  // The axis whose ticks this scale's are to fall on (ticks.hecGridOf: its id): { min, max, step }
  // as it was just laid out — the left ones are, before the right ones —; undefined: none
  Chart.Scale.prototype._hecGrid = function() {
    var g = this.chart && this.chart.scales[this.options.ticks.hecGridOf];
    return g && g._hecStep > 0 ? { min: g.min, max: g.max, step: g._hecStep } : undefined;
  };

  // (one tick every p / q of another axis' ones, [p, q]: see hecAxisTicks's gridTicks)
  var TIED = [[1, 1], [1, 2], [2, 1], [2, 3], [3, 2]];

  Chart.hecAxisTicks = function(o, maxTicks, dataLo, dataHi) {
    var _s = Chart.hecAxisSides(o, dataLo, dataHi);
    if( !_s ) return null;
    var lo = _s.lo, hi = _s.hi, fixLo = _s.fixLo, fixHi = _s.fixHi;
    // (a single value: 1 on each free side — Chart.js' own)
    if( hi === lo ) { if( !fixLo ) lo -= 1; if( !fixHi || fixLo ) hi += 1; }
    // (an axis with a free side across 0 — a tick on the grid of its step — has two intervals
    // at least)
    var mt = Math.max(( !fixLo || !fixHi ) && lo < 0 && hi > 0 ? 3 : 2, Math.floor(maxTicks));
    // The ticks with the step s, its k-th multiple mk(k): null where its labels overlap
    var ticksOf = function(s, mk) {
      var tol = function(v) { return Math.abs(v) * 1e-12; };
      var below = function(v) { var k = Math.round(v / s); if( mk(k) > v + tol(v) ) k--; return k; };
      var above = function(v) { var k = Math.round(v / s); if( mk(k) < v - tol(v) ) k++; return k; };
      var ka = fixLo ? null : below(lo), kb = fixHi ? null : above(hi);
      // (a free side given a margin, hecMarginMin / Max: a step more where its value is
      // within half a step of it)
      if( !fixLo && o.marginMin && lo - mk(ka) < s / 2 - tol(lo) ) ka--;
      if( !fixHi && o.marginMax && mk(kb) - hi < s / 2 - tol(hi) ) kb++;
      var a = fixLo ? lo : mk(ka), b = fixHi ? hi : mk(kb);
      if( !isFinite(a) || !isFinite(b) ) return null;
      if( b <= a ) b = fixHi ? b : mk(++kb);
      var gap = ( b - a ) / ( mt - 1 ), eps = Math.max(gap * 1e-9, ( Math.abs(a) + Math.abs(b) ) * 1e-12);
      if( s < gap - eps ) return null;
      // (how near an imposed side a multiple may be: a label's room — none on bareEnds: its
      // sides edges, a multiple on them a label of its own, one off the grid none)
      var nearLo = o.bareEnds ? 0 : gap, nearHi = o.bareEnds ? 0 : gap;
      var ticks = [a || 0];
      for( var k = fixLo ? above(a) : ka + 1, m; ( m = mk(k) ) < b - Math.max(tol(b), eps); k++ ) {
        if( m <= a + Math.max(tol(a), eps) ) continue;
        if( ( fixLo && m - a < nearLo - eps ) || ( fixHi && b - m < nearHi - eps ) ) continue;
        ticks.push(m || 0);
        if( ticks.length > 1000 ) return null;
      }
      ticks.push(b || 0);
      ticks.step = s;
      return ticks.every(isFinite) ? ticks : null;
    };
    // (a step given, its multiples read as decimals: tried(step, multiples)'s ticks)
    var given = function(tried) { return o.stepSize > 0 ? tried(o.stepSize, function(k) { return k * o.stepSize === 0 ? 0 : parseFloat(( k * o.stepSize ).toPrecision(15)); }) : null; };
    // (the round ones, from the smallest — k × f × 10^e, the double nearest that decimal —: the
    // first tried gives ticks for)
    var at = function(f, e) { return function(k) { var m = k * f; return Math.abs(m) < 1e21 ? Number(m + 'e' + e) : m * Math.pow(10, e); }; };
    var round = function(tried) {
      for( var e = Math.floor(Math.log10(( hi - lo ) / ( mt - 1 ))) - 1; e < 400; e++ )
        for( var i = 0; i < 3; i++ ) {
          var f = [1, 2, 5][i], _s = at(f, e)(1);
          if( !( _s > 0 ) || !isFinite(_s) ) continue;
          var _t2 = tried(_s, at(f, e));
          if( _t2 ) return _t2;
        }
      return null;
    };
    var _whole = function(x) { return Math.abs(x - Math.round(x)) < 1e-6; };
    // The ticks tied to another axis' ones (g: o.grid) — null: none can (set by the user: ticks
    // pleasantly spaced, a link between the two axes' seen at a glance). One tick every p / q of
    // the other axis' (TIED): from half as far apart to twice, one facing at every third one at
    // the furthest, on either axis; three of them facing at least — not the two ends alone —,
    // all where the other axis has fewer
    var gridTicks = function(g) {
      var G = g.max - g.min, N = Math.round(G / g.step);
      // (both sides imposed — the Y lock's range —: the smallest step whose ticks are)
      if( fixLo && fixHi ) {
        var T = hi - lo, at0 = [];
        for( var i0 = Math.ceil(g.min / g.step - 1e-6); i0 * g.step <= g.max + G * 1e-6; i0++ ) at0.push(lo + ( i0 * g.step - g.min ) / G * T);
        var on = function(s, mk) {
          var tied = TIED.some(function(r) { return Math.abs(s / T * G / g.step - r[0] / r[1]) < 1e-6; });
          return tied && at0.filter(function(v) { return _whole(v / s); }).length >= Math.min(3, at0.length) ? ticksOf(s, mk) : null;
        };
        return o.stepSize > 0 ? given(on) : T > 0 ? _until(on, T) : null;
      }
      if( !_whole(G / g.step) || !_whole(g.min / g.step) ) return null;
      // (the step s: each p / q tried — the axis N × s × q / p high, its low side on a multiple
      // of s / p, on one of s where it can (an imposed side: always); never across 0 when the
      // values, their margin with them, don't cross it —, the labels not overlapping; the axis
      // the least high kept: the curves as large as possible. k0, where given: 0 on the other
      // axis' k0-th line)
      var least = Math.min(3, N + 1);
      var search = function(k0) {
        var best = null, zero = k0 !== undefined;
        var fit = function(s, mk) {
          if( best && s * ( least - 1 ) >= best.high ) return best;
          var needLo = !fixLo && o.marginMin ? s / 2 : 0, needHi = !fixHi && o.marginMax ? s / 2 : 0, tol = s * 1e-9;
          TIED.forEach(function(r) {
            var p = r[0], q = r[1], high = N * s * q / p;
            if( N * q / p > mt - 1 + 1e-9 || high < hi - lo - tol || best && high >= best.high * ( 1 - 1e-9 ) ) return;
            var at = function(j) { return mk(j) / p; }, jb = null, off = Infinity;
            var top = Math.floor(( lo - needLo + tol ) * p / s);
            if( zero && -k0 * q > top ) return;
            for( var j = zero ? -k0 * q : top; at(j) + high >= hi + needHi - tol; j-- ) {
              var a = at(j), b = a + high, facing = 0;
              if( zero ? j < -k0 * q : lo >= needLo && a < -tol ) break;
              if( !zero && hi <= -needHi && b > tol ) continue;
              if( fixLo && ( j % p || Math.abs(a - lo) > tol ) || fixHi && ( !_whole(b / s) || Math.abs(b - hi) > tol ) ) continue;
              for( var i = 0; i <= N; i++ ) if( ( j + i * q ) % p === 0 ) facing++;
              if( facing < least ) continue;
              var d = Math.abs(( a + b ) - ( lo + hi )) + ( j % p ? 4 * high : 0 );
              if( d < off ) { off = d; jb = j; }
            }
            if( jb === null ) return;
            best = []; best.step = s; best.high = high; best.bareEnds = true;
            if( jb % p ) best.push(at(jb));
            for( var k = Math.ceil(jb / p), kb = Math.floor(jb / p + N * q / p + 1e-9); k <= kb; k++ ) best.push(mk(k) || 0);
            if( !_whole(jb / p + N * q / p) ) best.push(at(jb) + high);
          });
          return null;
        };
        return ( o.stepSize > 0 ? given(fit) : _until(fit, 10 * ( hi - lo )) ) || best;
      };
      // (the other axis showing its 0: this one's 0 level with it — set by the user: the eye
      // expects no other —, unless its curves can't be shown so, or less than half as high)
      var free = search(), level = g.min <= 0 && g.max >= 0 ? search(Math.round(-g.min / g.step)) : null;
      return level && ( !free || level.high <= 2 * free.high * ( 1 + 1e-9 ) ) ? level : free;
    };
    // (the round steps up to one)
    var _until = function(tried, last) { var r = round(function(s, mk) { return s > last ? [] : tried(s, mk); }); return r && r.length ? r : null; };
    return o.grid && gridTicks(o.grid) || given(ticksOf) || round(ticksOf);
  };

  // The tightest round axis holding lo to hi within maxTicks (hecAxisTicks, free on both sides)
  Chart.hecNiceTicks = function(lo, hi, maxTicks) {
    return Chart.hecAxisTicks({ dataMin: lo, dataMax: hi }, maxTicks);
  };

  // The steps of a time axis, from the shortest: a unit's number (Chart Custom.js.md §8, Time
  // scale) — and a unit's length, to tell a step's width along the axis (a month: 30 days)
  Chart.hecTimeSteps = [[1, 'minute'], [2, 'minute'], [5, 'minute'], [10, 'minute'], [15, 'minute'], [20, 'minute'], [30, 'minute'],
    [1, 'hour'], [2, 'hour'], [3, 'hour'], [4, 'hour'], [6, 'hour'], [8, 'hour'], [12, 'hour'],
    [1, 'day'], [2, 'day'], [3, 'day'], [4, 'day'], [7, 'day'], [14, 'day'], [1, 'month'], [2, 'month'], [3, 'month'], [6, 'month'], [12, 'month'], [24, 'month'], [60, 'month']];
  var TIME_UNIT_MS = { minute: 60e3, hour: 3600e3, day: 86400e3, month: 30 * 86400e3 };

  // The ticks of a time axis given a unit and a step (time.unit, time.stepSize — the first of
  // hecTimeSteps at least as long): that step, unless its labels — each measured in its font,
  // the major ones (a day's) in theirs — and the room between two (ticks.autoSkipPadding)
  // are wider than a step along the axis; then the next longer one, the longest at last.
  // generate, majorOf: the time scale's own (deps/Chart.js). → { timestamps, unit, stepSize },
  // or null (no unit or step given: the stock rule)
  Chart.hecTimeTicks = function(scale, min, max, generate, majorOf) {
    var o = scale.options, t = o.time, steps = Chart.hecTimeSteps, moment = window.HXLocal_moment;
    if( !t.unit || !( +t.stepSize > 0 ) || !( max > min ) ) return null;
    var i = 0;
    while( i < steps.length && !( steps[i][1] === t.unit && steps[i][0] >= +t.stepSize ) ) i++;
    if( i === steps.length ) return null;
    var g = Chart.defaults.global, _v = helpers.valueOrDefault;
    var _font = function(f) { return helpers.fontString(_v(f.fontSize, g.defaultFontSize), _v(f.fontStyle, g.defaultFontStyle), _v(f.fontFamily, g.defaultFontFamily)); };
    var minorFont = _font(o.ticks.minor || o.ticks), majorFont = _font(o.ticks.major || o.ticks), gap = _v(o.ticks.autoSkipPadding, 0);
    var _unit = scale._unit, _major = scale._majorUnit, ctx = scale.ctx, out = null;
    for( ; i < steps.length && !out; i++ ) {
      var n = steps[i][0], u = steps[i][1], view = Object.create(o);
      view.time = Object.create(t); view.time.unit = u; view.time.stepSize = n;
      var ts = generate(min, max, 0, view).filter(function(x) { return x >= min && x <= max; });
      var room = ( scale.width || 0 ) * n * TIME_UNIT_MS[u] / ( max - min ), wide = 0;
      scale._unit = u; scale._majorUnit = majorOf(u);
      var ticks = ts.map(function(x) { return { value: x, major: !!scale._majorUnit && x === +moment(x).startOf(scale._majorUnit) }; });
      for( var k = 0; k < ticks.length && ctx; k++ ) {
        ctx.font = ticks[k].major && o.ticks.major && o.ticks.major.enabled ? majorFont : minorFont;
        wide = Math.max(wide, ctx.measureText(String(scale.tickFormatFunction(moment(ticks[k].value), k, ticks))).width);
      }
      if( wide + gap <= room || i === steps.length - 1 ) out = { timestamps: ts, unit: u, stepSize: n };
    }
    scale._unit = _unit; scale._majorUnit = _major;
    return out;
  };

  // The step an axis was drawn with, once the layout is done — its last pass, the axis' own
  // size: a linear axis' (its ticks.hecTicksApplied({ axis, step })), a time axis' (its
  // time.hecTicksApplied({ axis, unit, stepSize })) — Chart Custom.js.md §1
  Chart.plugins.register({
    afterLayout: function(chart) {
      helpers.each(chart.scales, function(scale) {
        var o = scale.options || {};
        var _f = o.ticks && o.ticks.hecTicksApplied;
        if( typeof _f === 'function' && scale._hecStep !== undefined ) _f({ axis: scale.id, step: scale._hecStep });
        var _t = o.time && o.time.hecTicksApplied;
        if( typeof _t === 'function' && scale._hecTimeStep ) _t({ axis: scale.id, unit: scale._hecTimeStep.unit, stepSize: scale._hecTimeStep.stepSize });
      });
    } });

  // ---------------------------------------------------------------------------
  // Values that wrap around (an angle: period Q, 360) — the one rule placing them, for the
  // card (its samples, before they're grouped by column: a mean across 0 needs them
  // continuous) and for the plugin hecCircularView below (Chart Custom.js.md §1)
  Chart.hecCircular = {
    // How far past a turn's edge a curve put in a turn goes on (place), on either side: a
    // twentieth of a turn
    HYSTERESIS: 0.05,
    // A value brought into [0, Q) — as the tooltip, the values over the graph and the Y axis'
    // labels show it (359 for -1)
    wrap: function (v, Q) {
      return ((v % Q) + Q) % Q;
    },
    // values (numbers) placed: each brought into [0, Q), then made continuous — a step of
    // more than half a turn is a crossing of the turn's edge (3, 1, 359 → 3, 1, -1) —, then
    // moved by whole turns for the middle of those of the window shown (indices first to
    // last) to sit nearest target (undefined: mean — their circular mean, the caller's: Chart.js
    // works out none —, brought into [0, Q); neither: the first's); those outside the
    // window put in the same turn, out of sight. Spanning more than a turn in the window:
    // each value put in the one turn around target instead (band). With no target (the Y
    // axis automatic), with a hysteresis — a value crossing the turn's edge goes on past
    // it, up to HYSTERESIS of a turn, and comes back with no jump; only further does it jump
    // a turn: no jumps back and forth over the edge, a turn and a tenth at most shown. A
    // target (a Y range set by hand) keeps each value within its turn. → { values, band }
    place: function (values, Q, first, last, target, mean) {
      var n = values.length, mod = function (v) { return Chart.hecCircular.wrap(v, Q); };
      if (!n) return { values: [], band: false };
      first = Math.max(0, first || 0);
      last = Math.min(n - 1, last == null ? n - 1 : last);
      if (first > last) { first = 0; last = n - 1; }
      var r = values.map(mod), un = [], off = 0;
      r.forEach(function (v, i) {
        if (i) off -= Math.round((v - r[i - 1]) / Q) * Q;
        un.push(v + off);
      });
      var lo = Infinity, hi = -Infinity;
      for (var i = first; i <= last; i++) { lo = Math.min(lo, un[i]); hi = Math.max(hi, un[i]); }
      var c = target != null ? target : mean != null && isFinite(mean) ? mod(mean) : r[first];
      // (a value put in the turn [base, base + Q) — one on its edge at base, whatever a
      // rounding of base's last digit gives)
      var base, into = function (v) { var p = mod(v - base); return base + (Q - p < Q * 1e-9 ? 0 : p); };
      if (hi - lo > Q) {
        base = c - Q / 2;
        if (target != null) return { values: r.map(into), band: true };
        var h = Chart.hecCircular.HYSTERESIS * Q, prev;
        return { values: r.map(function (v, j) {
          var go = j ? prev + v - r[j - 1] - Math.round((v - r[j - 1]) / Q) * Q : NaN;
          prev = go >= base - h && go < base + Q + h ? go : into(v);
          return prev;
        }), band: true };
      }
      var mid = (lo + hi) / 2, k = Math.round((c - mid) / Q) * Q;
      base = mid + k - Q / 2;
      return { values: un.map(function (v, j) { return j < first || j > last ? into(r[j]) : v + k; }), band: false };
    },
    // Whether the step from a to b, two values placed, jumps across the edge of a turn
    jumps: function (a, b, Q) {
      return Math.abs(b - a) > Q / 2;
    },
  };

  // ---------------------------------------------------------------------------
  // Circular curves in the Y window shown — the dataset option circularPeriod (Q, in the
  // units drawn: an angle's 360): values that wrap around, as the card gives them (placed
  // by Chart.hecCircular for the time window shown, a curve put in a turn having its jumps
  // marked hecCircularJump). While a Y range is set by hand (a pan, a zoom, the padlock:
  // the lock engaged), the turn shown is the one of that range: the curve placed again by
  // Chart.hecCircular, around the range's middle, for the time window shown (the time
  // axis' min and max). The range released, the curve as the card gave it. Each point keeps
  // the card's value (hecY0, and its band's hecYMin0 / hecYMax0, hecJump0): moved from it at
  // each update, never from the last move.
  Chart.plugins.register({
    id: 'hecCircularView',
    beforeUpdate: function (chart) {
      var axes = chart.options.scales && chart.options.scales.yAxes || [];
      chart.data.datasets.forEach(function (ds) {
        var Q = ds.circularPeriod, pts = ds.data;
        if (!Q || !Array.isArray(pts)) return;
        var ok = pts.filter(function (p) { return p && typeof p.y === 'number' && isFinite(p.y); });
        ok.forEach(function (p) {
          if (p.hecY0 !== undefined) return;
          p.hecY0 = p.y; p.hecYMin0 = p.yMin; p.hecYMax0 = p.yMax;
          p.hecJump0 = !!p.hecCircularJump; p.hecPlateau0 = !!p.hecPlateauEnd && !p.hecCircularJump;
        });
        var o = axes.filter(function (a) { return a.id === ds.yAxisID; })[0] || axes[0];
        // (the range the Y lock holds — the chart's own state, _hecLockRanges)
        var t = o && chart._hecLockRanges && chart._hecLockRanges[o.id];
        var set = chart._hecYAxisLock && t;
        // (each point: the card's value moved, its band with it; its jump as said)
        var put = function (p, y, jump) {
          var d = y - p.hecY0;
          p.y = y;
          if (p.hecYMin0 != null) p.yMin = p.hecYMin0 + d;
          if (p.hecYMax0 != null) p.yMax = p.hecYMax0 + d;
          p.hecCircularJump = jump;
          p.hecPlateauEnd = p.hecPlateau0 || jump;
        };
        if (!set) { ok.forEach(function (p) { put(p, p.hecY0, p.hecJump0); }); return; }
        // (the time window shown — the time axis' min and max —: from the value in force at
        // its start to the first one after its end, as the card measures it)
        var _ms = function (v) { return v == null ? NaN : typeof v === 'number' ? v : +(v.valueOf ? v.valueOf() : new Date(v)); };
        var _tx = chart.options.scales && chart.options.scales.xAxes && chart.options.scales.xAxes[0] && chart.options.scales.xAxes[0].time || {};
        var _t0 = _ms(_tx.min), _t1 = _ms(_tx.max), first = 0, last = ok.length - 1;
        for (var i = 0; i < ok.length; i++) {
          var x = _ms(ok[i].x);
          if (x <= _t0) first = i;
          if (x > _t1) { last = i; break; }
        }
        var r = Chart.hecCircular.place(ok.map(function (p) { return p.hecY0; }), Q, first, last, (t[0] + t[1]) / 2);
        ok.forEach(function (p, i) { put(p, r.values[i], r.band && i > 0 && Chart.hecCircular.jumps(r.values[i - 1], r.values[i], Q)); });
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Min/max band — the dataset option showMinMax: between the yMin and yMax of its
  // points (those that have them, within the plot area — each run of them following each
  // other an area of its own, broken where a point's span, xMin to xMax, doesn't reach the
  // next one's; a point alone, a bar over its span), shaded in the dataset's line color at MINMAX_BAND_ALPHA, on
  // the dataset's own Y axis — the line's color as drawn: a color, or a gradient where it
  // varies (colorSteps along the time, hecValueGradient along the Y axis), each part of the
  // band in the color of the line there. Its edges drawn as the line is (helpers.canvas.lineTo):
  // straight, in steps, or curves of the line's interpolation (its tension,
  // cubicInterpolationMode and hecInterpolation — their control points as the line
  // controller's updateBezierControlPoints computes them), within the plot area
  // (any CSS color — a name, #rgb, #rrggbb(aa), rgb(a)(), hsl(a)() — with that alpha; black otherwise)
  // (the band's opacity: twice the light fill's — fill: true —, so it shows over it)
  var MINMAX_BAND_ALPHA = 0.3;
  // (the same for an arrowline's extremes: deps/timeline.js)
  Chart.hecMinMaxBandAlpha = MINMAX_BAND_ALPHA;
  function hecColorWithAlpha(color, alpha) {
    var c = typeof color === 'string' ? helpers.color(color) : null;
    return c && c.valid ? c.alpha(alpha).rgbString() : 'rgba(0,0,0,' + alpha + ')';
  }
  // A legend label's dot fill (usePointStyle, see the legend's drawLegendBox): as the curve
  // is filled — its min/max band's color (showMinMax: its line's at MINMAX_BAND_ALPHA); else
  // its own fill color (a fading fill's, kept by hecFillFade); none otherwise. lineColor,
  // fillColor: the dataset's, as the legend shows them (the last ones)
  Chart.hecLegendFill = function (dataset, lineColor, fillColor) {
    if (dataset.showMinMax) return hecColorWithAlpha(lineColor, MINMAX_BAND_ALPHA);
    var f = dataset.hecFillFade ? dataset.hecFillColor : fillColor;
    return typeof f === 'string' ? f : null;
  };
  Chart.plugins.register({
    id: 'hecMinMaxBand',
    afterDatasetsDraw: function (chart) {
      var ctx = chart.ctx, _a = chart.chartArea;
      var xScale = chart.scales['x-axis-0'];
      if (!xScale) return;
      chart.data.datasets.forEach(function (dataset, di) {
        // (a curve hidden — its legend label clicked —: its band with it)
        if (!dataset.showMinMax || !chart.isDatasetVisible(di)) return;
        var yScale = chart.scales[chart.getDatasetMeta(di).yAxisID];
        var points = dataset.data;
        // (a dataset not filled yet holds {}, not a list)
        if (!yScale || !Array.isArray(points) || points.length < 2) return;
        var _line = chart.getDatasetMeta(di).dataset, _lm = _line && _line._model || {};
        var _ms = function (v) { return typeof v === 'number' ? v : +(v && v.valueOf ? v.valueOf() : new Date(v)); };
        // (each edge's point as a point of the line: its segment straight, in steps or a curve
        // — straight to a plateau's end, as the line's —; a B-spline's when the line's is)
        var _point = function (pt, py) {
          var flat = !!pt.hecPlateauEnd;
          return { x: xScale.getPixelForValue(pt.x), y: py, skip: false,
            tension: flat ? 0 : _lm.tension || 0, steppedLine: flat ? false : _lm.steppedLine || false,
            hecBspline: !flat && dataset.hecInterpolation === 'bspline' && !!_lm.tension && !_lm.steppedLine };
        };
        // (their control points: the line controller's, see updateBezierControlPoints)
        var _curve = function (e) {
          if (!_lm.tension || _lm.steppedLine) return e;
          var w = e.map(function (m) { return { _model: m }; }), algo = dataset.hecInterpolation;
          if (_lm.cubicInterpolationMode === 'monotone') {
            if (algo && algo !== 'monotone' && algo !== 'bspline') helpers.hecSplineCurve(w, algo);
            else helpers.splineCurveMonotone(w);
          } else {
            e.forEach(function (m, i) {
              var c = helpers.splineCurve(e[Math.max(0, i - 1)], m, e[Math.min(e.length - 1, i + 1)], _lm.tension);
              m.controlPointPreviousX = c.previous.x; m.controlPointPreviousY = c.previous.y;
              m.controlPointNextX = c.next.x; m.controlPointNextY = c.next.y;
            });
          }
          if (chart.options.elements.line.capBezierPoints) e.forEach(function (m) {
            m.controlPointPreviousX = Math.max(_a.left, Math.min(_a.right, m.controlPointPreviousX));
            m.controlPointNextX = Math.max(_a.left, Math.min(_a.right, m.controlPointNextX));
            m.controlPointPreviousY = Math.max(_a.top, Math.min(_a.bottom, m.controlPointPreviousY));
            m.controlPointNextY = Math.max(_a.top, Math.min(_a.bottom, m.controlPointNextY));
          });
          return e;
        };
        // (a run broken where a point's span — xMin to xMax, when it has one — doesn't reach
        // the next one's: nothing known of the min and max between them)
        var runs = [], band = null;
        points.forEach(function (pt) {
          if (!pt || pt.yMin == null || pt.yMax == null) { band = null; return; }
          var prev = band && band[band.length - 1];
          if (prev && prev.xMax != null && pt.xMin != null && _ms(pt.xMin) > _ms(prev.xMax)) band = null;
          if (!band) runs.push(band = []);
          band.push(pt);
        });
        ctx.save();
        helpers.canvas.clipArea(ctx, _a);
        var _col = _lm.borderColor || dataset.borderColor;
        ctx.globalAlpha = MINMAX_BAND_ALPHA;
        ctx.fillStyle = typeof _col === 'string' ? hecColorWithAlpha(_col, 1) : _col;
        runs.forEach(function (b) {
          // (a point alone: a bar over its span, a pixel wide at least; none without a span)
          if (b.length < 2) {
            var p = b[0];
            if (p.xMin == null || p.xMax == null) return;
            var x0 = xScale.getPixelForValue(p.xMin), x1 = Math.max(xScale.getPixelForValue(p.xMax), x0 + 1);
            var y0 = yScale.getPixelForValue(p.yMax), y1 = yScale.getPixelForValue(p.yMin);
            ctx.fillRect(x0, Math.min(y0, y1), x1 - x0, Math.max(Math.abs(y1 - y0), 1));
            return;
          }
          var hi = _curve(b.map(function (pt) { return _point(pt, yScale.getPixelForValue(pt.yMax)); }));
          var lo = _curve(b.map(function (pt) { return _point(pt, yScale.getPixelForValue(pt.yMin)); }));
          var n = b.length, i;
          ctx.beginPath();
          ctx.hecBsplineMid = false;
          // (yMax from left to right, then yMin back — drawn backwards, as a line's fill is)
          ctx.moveTo(hi[0].x, hi[0].y);
          for (i = 1; i < n; i++) helpers.canvas.lineTo(ctx, hi[i - 1], hi[i]);
          helpers.canvas.hecLineEnd(ctx, hi[n - 1]);
          ctx.lineTo(lo[n - 1].x, lo[n - 1].y);
          for (i = n - 1; i > 0; i--) helpers.canvas.lineTo(ctx, lo[i], lo[i - 1], true);
          helpers.canvas.hecLineEnd(ctx, lo[0]);
          ctx.closePath();
          ctx.fill();
        });
        helpers.canvas.unclipArea(ctx);
        ctx.restore();
      });
    } });

  // A curve colored by its value, its thresholds blended from one to the next (dataset option
  // hecValueGradient: [{ value, color, fill }] in increasing value — mini-graph-card's
  // smooth color transition): a gradient along its Y axis, from each threshold's height to
  // the next, its color below the lowest and above the highest; the fill too (unless it
  // fades out: hecFillFade)
  Chart.plugins.register({
    id: 'hecValueGradient',
    afterDatasetUpdate: function (chart, args) {
      var ds = chart.data.datasets[args.index];
      var stops = ds && ds.hecValueGradient;
      var meta = args.meta, line = meta.dataset, area = chart.chartArea;
      var ys = chart.scales[meta.yAxisID];
      if (!stops || !stops.length || !line || !line._model || !ys || !area) return;
      var px = stops.map(function (st) { return ys.getPixelForValue(st.value); });
      var y0 = px[0], y1 = px[px.length - 1];
      var _make = function (key) {
        if (stops.length === 1 || y0 === y1) return stops[stops.length - 1][key];
        var g = chart.ctx.createLinearGradient(0, y0, 0, y1);
        stops.forEach(function (st, i) { if (st[key]) g.addColorStop((px[i] - y0) / (y1 - y0), st[key]); });
        return g;
      };
      line._model.borderColor = _make('color');
      if (!ds.hecFillFade && stops.every(function (st) { return st.fill; })) line._model.backgroundColor = _make('fill');
    } });

  // The area under a curve filled with its own color fading out downwards (dataset option
  // hecFillFade): a gradient over the plot area, made once its size is known (after the
  // layout, before the datasets take their colors)
  Chart.plugins.register({
    id: 'hecFillFade',
    afterLayout: function (chart) {
      var _a = chart.chartArea;
      if (!_a || !(_a.bottom > _a.top)) return;
      chart.data.datasets.forEach(function (dataset) {
        if (!dataset.hecFillFade) return;
        var g = chart.ctx.createLinearGradient(0, _a.top, 0, _a.bottom);
        g.addColorStop(0, hecColorWithAlpha(dataset.borderColor, 0.4));
        g.addColorStop(1, hecColorWithAlpha(dataset.borderColor, 0));
        // (its own fill color kept for its legend label's dot: Chart.hecLegendFill)
        if (typeof dataset.backgroundColor === 'string') dataset.hecFillColor = dataset.backgroundColor;
        dataset.backgroundColor = g;
      });
    } });

  // A touch on el while it takes the gesture (its touch-action: none — the padlock's zone, a
  // label's, the canvas with the magnifier) is the card's alone: no element around the card
  // gets it — Home Assistant's bottom sheet (its entity dialog on a phone) would follow it in
  // JavaScript, whatever touch-action says, and close; a card that swipes, change page. Else
  // it goes on as usual (a drag on the curves scrolls the page, or moves the sheet)
  function hecKeepTouches(el) {
    ['touchstart', 'touchmove'].forEach(function (t) {
      el.addEventListener(t, function (ev) { if (el.style.touchAction === 'none') ev.stopPropagation(); });
    });
    // (a press held on it is the card's long press, never the system's own selection of
    // what's under the finger — on Apple, the whole graph selected as an image — nor its menu)
    el.style.userSelect = el.style.webkitUserSelect = 'none';
    el.style.webkitTouchCallout = 'none';
  }

  // ---------------------------------------------------------------------------
  // Chart.hecUi — generic floating-element and highlight utilities. Public (see
  // "Shared UI utilities" in Chart Custom.js.md): this file's own tooltips and drag
  // feedback use them, and so does the card for its own menus and messages — one
  // implementation for both. Stateless: whatever
  // they keep is stored on the element they're given. They know nothing about the
  // card; the area a floating element must stay in is passed in by the caller.
  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // The two thresholds every gesture is told apart by, for a mouse or a pen and for a
  // finger (Chart.defaults.global.gestures — the same for every chart on the page):
  //   longPressMs — a press held this long is a long press; a second press within this
  //                 long of a release is a double-click, or a tap-then-drag; a tap keeps
  //                 the page from scrolling over a draggable zone this long after it;
  //   slop        — a pointer that moved more than this (px, x + y) is dragging; a second
  //                 press of a double-click lands within it of the first one.
  //                 Also how near a target must be to be picked (_hecPick).
  // And, for every pointer, readingWordMs — the reading time of a word (hecUi.readingTime).
  Chart.defaults.global.gestures = { mouse: { longPressMs: 500, slop: 8 }, touch: { longPressMs: 500, slop: 12 }, readingWordMs: 400 };
  // The thresholds of a pointer type ('mouse', 'pen' — a mouse's —, 'touch')
  Chart.hecGestures = function (pointerType) {
    var g = Chart.defaults.global.gestures;
    return pointerType === 'touch' ? g.touch : g.mouse;
  };

  // Each element's pen hover timer (hecUi.penHover)
  var _penHoverTimers = new WeakMap();

  var hecUi = Chart.hecUi = {

    // How long a floating element takes to fade out (its CSS opacity transition)
    FADE: 1000,

    // The part of the screen the page is shown on, in client px ({ left, top, right, bottom }):
    // the viewport less the room the device keeps on its edges — a phone's status bar, its
    // navigation bar, when the page goes under them (an app showing it edge to edge) —, as the
    // page tells it (--safe-area-inset-*), else as the browser does (env(safe-area-inset-*)): 0
    // in a browser's window. Wherever something is placed against the screen's edges
    shownRect: function () {
      var p = hecUi._insetProbe;
      if (!p || !p.isConnected) {
        p = hecUi._insetProbe = document.createElement('div');
        p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:' +
          ['top', 'right', 'bottom', 'left'].map(function (s) { return 'var(--safe-area-inset-' + s + ', env(safe-area-inset-' + s + ', 0px))'; }).join(' ');
        document.body.appendChild(p);
      }
      var cs = getComputedStyle(p), _px = function (v) { return parseFloat(v) || 0; };
      return { left: _px(cs.paddingLeft), top: _px(cs.paddingTop), right: window.innerWidth - _px(cs.paddingRight), bottom: window.innerHeight - _px(cs.paddingBottom) };
    },

    // A tooltip shown only while the point it shows is on the screen (the part shown —
    // shownRect): hidden
    // as soon as its point leaves it, shown again once its point is POINT_IN_PX inside it (a
    // hysteresis: no flicker at the edge) — as it's placed, and as the page scrolls. Its place
    // the same, its fade-out the same: hidden, never closed. el: a floating element placed for
    // a point (el._hecPoint: { anchor — the element the point is on —, dx, dy — the point
    // within it, in client pixels })
    POINT_IN_PX: 10,
    showIfPointShown: function (el) {
      var p = el._hecPoint;
      if (!p) return;
      var r = p.anchor.getBoundingClientRect(), x = r.left + p.dx, y = r.top + p.dy, s = hecUi.shownRect();
      var m = el._hecPointOut ? hecUi.POINT_IN_PX : 0;
      var _in = x >= s.left + m && x <= s.right - m && y >= s.top + m && y <= s.bottom - m;
      el._hecPointOut = !_in;
      var _v = _in ? '' : 'hidden';
      if (el.style.visibility !== _v) el.style.visibility = _v;
    },

    // A pen above the screen hovers only while it sends moves: one gone out of range may
    // send nothing (no pointerleave), what its hover showed would stay. Called with each move
    // over el (a pointer event — el: the key of its silence, an element or a hover's own, see
    // hover): a pen with no button, end() if no other move comes within PEN_HOVER_TIMEOUT;
    // anything else — or e null: the hover ended otherwise — cancels it.
    // For everything a hover shows, on a graph (the gesture engine) or off it
    PEN_HOVER_TIMEOUT: 500,
    penHover: function (el, e, end) {
      clearTimeout(_penHoverTimers.get(el));
      _penHoverTimers.delete(el);
      if (e && e.pointerType === 'pen' && !e.buttons)
        _penHoverTimers.set(el, setTimeout(function () { _penHoverTimers.delete(el); end(); }, hecUi.PEN_HOVER_TIMEOUT));
    },

    // el's clicks, as a graph's (singleclick, dblclick): single(e) for a click confirmed single —
    // the pointer's long-press duration passed since it without a second one —, double(e) for
    // a second click within it (a first click alone does nothing yet)
    clicks: function (el, single, double) {
      var _timer = null;
      el.addEventListener('click', function (e) {
        if (_timer) { clearTimeout(_timer); _timer = null; double(e); return; }
        _timer = setTimeout(function () { _timer = null; single(e); }, Chart.hecGestures(e.pointerType || 'mouse').longPressMs);
      }, false);
    },

    // el's hover, every pointer alike: start() on a sign that a pointer is over el — a move
    // over it, or a contact (a finger, which has no hover) —, never on its entry alone (the
    // browser sends one when the page moves under a pointer still or gone: a scroll);
    // end() on any sign that it's gone — its leaving, a cancel, or a pen still (penHover: a
    // hovering pen is never still, the hand trembles; it may also have gone out of range,
    // sending nothing). Each called once per hover
    hover: function (el, start, end, move) {
      var _on = false;
      // (its own pen's silence — penHover's key: an element listened to by several hovers, each
      // ended by it)
      var _key = {};
      var _start = function () { if (!_on) { _on = true; start(); } };
      var _end = function () { if (_on) { _on = false; end(); } };
      el.addEventListener('pointerdown', function (e) { _start(); if (move) move(e); });
      el.addEventListener('pointermove', function (e) { _start(); hecUi.penHover(_key, e, _end); if (move) move(e); });
      ['pointerleave', 'pointercancel'].forEach(function (t) { el.addEventListener(t, function () { hecUi.penHover(_key, null); _end(); }); });
    },

    // How opaque the boxes drawn over a graph are (the Y labels inside the plot, the controls
    // over the legend, a text shown in full): as the tooltip
    BOX_OPACITY: 0.8,

    // The background a graph is drawn on (el: an element in it), at opacity alpha (default
    // 1) — the color of the boxes drawn over it: the first ancestor's background that isn't
    // see-through (out of shadow roots too: the card's), else dark grey under a light text
    // (a dark theme), else white. A canvas can't use the theme's CSS variables.
    background: function (el, alpha) {
      var _rgb = null;
      for (var n = el; n && !_rgb; n = n.parentNode || n.host) {
        if (n.nodeType !== 1) continue;
        var m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(getComputedStyle(n).backgroundColor);
        if (m && (m[4] === undefined || +m[4] > 0)) _rgb = [m[1], m[2], m[3]];
      }
      if (!_rgb) {
        var t = el && el.nodeType === 1 ? /(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(getComputedStyle(el).color) : null;
        _rgb = t && +t[1] + +t[2] + +t[3] > 382 ? [28, 28, 28] : [255, 255, 255];
      }
      return 'rgba(' + _rgb.join(',') + ',' + (alpha === undefined ? 1 : alpha) + ')';
    },

    // What el's background looks like, opaque: its own color (see-through, as the toolbars')
    // over the background it's drawn on (background) — the card's magnifiers' outline
    opaqueBackground: function (el) {
      var _n = function (s) { return (s.match(/[\d.]+/g) || []).map(Number); };
      var c = _n(getComputedStyle(el).backgroundColor), b = _n(hecUi.background(el.parentNode || el.host)), a = c[3] === undefined ? 1 : c[3];
      return 'rgb(' + [0, 1, 2].map(function (k) { return Math.round((c[k] || 0) * a + b[k] * (1 - a)); }).join(',') + ')';
    },

    // How long a message or a tooltip stays up: 0.5 s, plus the reading time of a word —
    // Chart.defaults.global.gestures.readingWordMs — per word (isWord;
    // words split on spaces and underscores — entity ids read as words).
    readingTime: function (text) {
      var _words = String(text || '').split(/[\s_]+/).filter(hecUi.isWord).length;
      return 500 + Chart.defaults.global.gestures.readingWordMs * _words;
    },

    // The picking rule (_hecPick) on page elements — small buttons: of `elements`, the one
    // at client point (clientX, clientY), else the nearest one if near enough for
    // pointerType ('mouse', 'pen', 'touch') and not in the dead zone between two; → its
    // index, -1, or -2 (between two)
    pick: function (clientX, clientY, elements, pointerType) {
      return _hecPick(clientX, clientY, elements.map(function (el) {
        var r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      }), Chart.hecGestures(pointerType).slop);
    },

    // Is a piece of text (no space in it) a word? Two letters or digits at least — not a
    // single letter, a punctuation mark or a symbol on its own. Wherever words are counted.
    isWord: function (token) {
      return (String(token).match(/[a-zA-Z0-9]/g) || []).length >= 2;
    },

    // Nudges an already-positioned, already-visible floating element (menu, tooltip)
    // back inside bounds. Call once after display/left/top/bottom/transform are set:
    // it reads back the rendered box, so it works for position fixed or absolute,
    // anchored by top or bottom, with or without a CSS transform. Left/right/top: the
    // most restrictive of boundsEl and the viewport — never boundsEl alone (a card
    // that just mounted is still nearly empty, which would clamp into a tiny box),
    // never the viewport alone (the element would bleed onto the surrounding page).
    // Bottom: viewport only (boundsEl there is what caused the empty-card bug).
    // boundsEl null: viewport only.
    clampToViewport: function (el, boundsEl) {
      var _bR = boundsEl ? boundsEl.getBoundingClientRect() : null;
      var _r = el.getBoundingClientRect();
      // (an element wider than the bounds — a tooltip on a narrow card — kept within the
      // screen only: kept within the bounds, it would be pushed out on their other side)
      // (the screen: the part the page is shown on — shownRect)
      var _s = hecUi.shownRect();
      if (_bR && _r.width > Math.min(_bR.right, _s.right) - Math.max(_bR.left, _s.left)) _bR = null;
      var _bounds = _bR
        ? { left: Math.max(_bR.left, _s.left), right: Math.min(_bR.right, _s.right),
            top: Math.max(_bR.top, _s.top), bottom: _s.bottom }
        : _s;
      var _dx = 0, _dy = 0;
      if (_r.right > _bounds.right) _dx = _bounds.right - _r.right;
      else if (_r.left < _bounds.left) _dx = _bounds.left - _r.left;
      if (_r.bottom > _bounds.bottom) _dy = _bounds.bottom - _r.bottom;
      else if (_r.top < _bounds.top) _dy = _bounds.top - _r.top;
      // (offsetLeft/offsetTop: the current rendered offset, explicit or from the flow)
      if (_dx) el.style.left = (el.offsetLeft + _dx) + 'px';
      if (_dy) {
        if (el.style.bottom !== '') el.style.bottom = (parseFloat(el.style.bottom) || 0) - _dy + 'px';
        else el.style.top = (el.offsetTop + _dy) + 'px';
      }
    },

    // Places a floating element against anchorEl's offsetParent (the positioned
    // ancestor the browser already resolved — never forcing position onto someone
    // else's container), so it scrolls with its anchor; document.body + fixed when
    // there's none. It closes by itself (closeFloating) when anchorEl disappears or is
    // hidden: a ResizeObserver reports a zero size then, with no help from anyone. An
    // anchorEl out of the page (Home Assistant showing another view): el closed at once,
    // never hung on the page's body over that view. → whether el is attached.
    attachFloating: function (el, anchorEl) {
      if (!anchorEl.isConnected) { hecUi.closeFloating(el); return false; }
      var _offsetParent = anchorEl.offsetParent;
      var _targetParent = _offsetParent || document.body;
      if (el.parentNode !== _targetParent) _targetParent.appendChild(el);
      var _wantPosition = _offsetParent ? 'absolute' : 'fixed';
      if (el.style.position !== _wantPosition) el.style.position = _wantPosition;
      if (el._hecObserverTarget !== anchorEl) {
        if (el._hecObserver) el._hecObserver.disconnect();
        el._hecObserverTarget = anchorEl;
        el._hecObserver = new ResizeObserver(function (entries) {
          var _box = entries[0].borderBoxSize && entries[0].borderBoxSize[0];
          var _w = _box ? _box.inlineSize : entries[0].contentRect.width;
          var _h = _box ? _box.blockSize : entries[0].contentRect.height;
          if (_w === 0 && _h === 0) hecUi.closeFloating(el);
        });
        el._hecObserver.observe(anchorEl);
      }
      return true;
    },

    // (Re)shows el and arms its fade-out: fades in (the two opacity writes must land
    // in separate frames, or no transition), then startFade. With a third argument,
    // only a render that directly follows a real pointer gesture (justMoved === true)
    // may do so — a data refresh under a still pointer must not reopen a tooltip.
    armAutoFade: function (el, duration, justMoved) {
      if (arguments.length >= 3 && justMoved !== true) return;
      el.style.opacity = '0';
      requestAnimationFrame(function () { el.style.opacity = '1'; });
      hecUi.startFade(el, duration);
    },

    // Fades el out after duration, then closes it.
    startFade: function (el, duration) {
      clearTimeout(el._hecFadeTimer);
      clearTimeout(el._hecRemoveTimer);
      el._hecFadeTimer = setTimeout(function () {
        el.style.opacity = '0';
        hecUi.endFloating(el);
      }, duration);
      el._hecRemoveTimer = setTimeout(function () { hecUi.closeFloating(el); }, duration + hecUi.FADE);
    },

    // Removes el and its observer.
    closeFloating: function (el) {
      clearTimeout(el._hecFadeTimer);
      clearTimeout(el._hecRemoveTimer);
      if (el._hecObserver) el._hecObserver.disconnect();
      if (el.parentNode) el.remove();
      hecUi.endFloating(el);
    },

    // The one end of a floating element, whatever ends it — its fade-out, or closed at once
    // (its anchor gone, a menu opened): el._hecOnEnd called once, if its owner set one, for
    // what must go with it (the tooltip: the hover of its chart).
    endFloating: function (el) {
      var _onEnd = el._hecOnEnd;
      el._hecOnEnd = null;
      if (typeof _onEnd === 'function') _onEnd();
    },

    // A short text message near a point — a refused drop, an entity already added, a
    // truncated label's full text: one element per document or shadow root (the
    // anchor's), reused, faded out after its readingTime. align: 'left' (default —
    // just right of and above the point), 'center' or 'right' (centered on / ending
    // at the point, above it). boundsEl: see clampToViewport. clientX null: centered over
    // anchorEl, halfway down
    // frame: its border as outline's look (frameLook) — none: the default one
    showMessage: function (text, clientX, clientY, align, anchorEl, boundsEl, frame) {
      anchorEl = anchorEl || document.body;
      if (clientX === null || clientX === undefined) {
        var _ar = anchorEl.getBoundingClientRect();
        clientX = _ar.left + _ar.width / 2; clientY = _ar.top + _ar.height / 2; align = 'center';
      }
      var _root = anchorEl.getRootNode ? anchorEl.getRootNode() : document;
      var _el = _root._hecMessageEl;
      if (!_el) {
        _el = document.createElement('div');
        _el.id = 'hec-label-tooltip';
        _el.style.cssText = 'z-index:9999;background:var(--card-background-color,#fff);color:var(--primary-text-color,#333);border:1px solid var(--divider-color,#ccc);border-radius:4px;padding:4px 8px;font-size:12px;line-height:normal;pointer-events:none;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.2);transition:opacity ' + hecUi.FADE / 1000 + 's ease;opacity:0;';
        _root._hecMessageEl = _el;
      }
      hecUi.attachFloating(_el, anchorEl);
      _el.textContent = text;
      // (framed: 2 px, its padding 1 px less — the same size)
      _el.style.border = frame === undefined ? '1px solid var(--divider-color,#ccc)' : '2px ' + hecUi.frameLook(frame);
      _el.style.padding = frame === undefined ? '4px 8px' : '3px 7px';
      // fixed: against the viewport (client coordinates as they are); absolute:
      // against the parent it was actually attached to (see attachFloating)
      var _origin = (_el.style.position === 'fixed') ? { left: 0, top: 0 } : _el.parentNode.getBoundingClientRect();
      _el.style.left = (clientX - _origin.left + (align === 'center' || align === 'right' ? 0 : 10)) + 'px';
      _el.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
      _el.style.top = (clientY - _origin.top - 16) + 'px';
      hecUi.clampToViewport(_el, boundsEl);
      hecUi.armAutoFade(_el, hecUi.readingTime(text));
    },

    // Closes the message shown by showMessage in anchorEl's document or shadow root.
    closeMessage: function (anchorEl) {
      var _root = anchorEl && anchorEl.getRootNode ? anchorEl.getRootNode() : document;
      if (_root._hecMessageEl) hecUi.startFade(_root._hecMessageEl, 0);
    },

    // A text shown in full where it is shortened or hidden (a legend's label, a timeline's
    // row name or state): drawn over it, in its own font, in a box of the graph's background
    // as opaque as the Y labels' (background, BOX_OPACITY), from the same edge — r: { text, left, right, top,
    // bottom (client), align: 'left' | 'right', font }. sticky: kept while the pointer
    // hovers it (closeReveal), else faded out after its readingTime. One element per
    // document or shadow root (the anchor's), reused.
    reveal: function (r, sticky, anchorEl, boundsEl) {
      anchorEl = anchorEl || document.body;
      var _root = anchorEl.getRootNode ? anchorEl.getRootNode() : document;
      var _el = _root._hecRevealEl;
      if (!_el) {
        _el = document.createElement('div');
        _el.id = 'hec-reveal';
        _el.style.cssText = 'z-index:9999;pointer-events:none;white-space:nowrap;border-radius:6px;padding:0 4px;box-sizing:border-box;' +
          'color:var(--primary-text-color,#333);' +
          'box-shadow:0 1px 3px rgba(0,0,0,0.2);transition:opacity ' + hecUi.FADE / 1000 + 's ease;opacity:0;';
        _root._hecRevealEl = _el;
      }
      hecUi.attachFloating(_el, anchorEl);
      _el.textContent = r.text;
      _el.style.font = r.font;
      _el.style.background = hecUi.background(anchorEl, hecUi.BOX_OPACITY);
      // (a little room above and below its text)
      var _fm = /(\d+(?:\.\d+)?)px/.exec(r.font);
      var _h = Math.max(r.bottom - r.top, ( _fm ? parseFloat(_fm[1]) : 12 ) + 6);
      r = { text: r.text, font: r.font, align: r.align, left: r.left, right: r.right, top: (r.top + r.bottom - _h) / 2, bottom: (r.top + r.bottom + _h) / 2 };
      _el.style.lineHeight = _h + 'px';
      _el.style.height = _h + 'px';
      var _origin = (_el.style.position === 'fixed') ? { left: 0, top: 0 } : _el.parentNode.getBoundingClientRect();
      _el.style.top = (r.top - _origin.top) + 'px';
      _el.style.transform = '';
      // (its text where the shortened one starts: the box's padding before it)
      _el.style.left = (r.align === 'right' ? r.right + 4 - _el.offsetWidth : r.left - 4) - _origin.left + 'px';
      hecUi.clampToViewport(_el, boundsEl);
      clearTimeout(_el._hecFadeTimer);
      clearTimeout(_el._hecRemoveTimer);
      _el._hecSticky = !!sticky;
      // (kept while hovered: shown at once; else faded in and out — armAutoFade)
      _el.style.transition = sticky ? 'none' : 'opacity ' + hecUi.FADE / 1000 + 's ease';
      if (sticky) _el.style.opacity = '1';
      else hecUi.armAutoFade(_el, hecUi.readingTime(r.text));
    },

    // Closes the text shown in full by reveal (only the one kept while hovered, when sticky)
    closeReveal: function (anchorEl, sticky) {
      var _root = anchorEl && anchorEl.getRootNode ? anchorEl.getRootNode() : document;
      var _el = _root._hecRevealEl;
      if (_el && (!sticky || _el._hecSticky)) hecUi.closeFloating(_el);
    },

    // Outlines el (a graph's wrapper) — how: true, allowed (solid, the primary color);
    // 'notice', something to see there (solid, the warning color: an entity added again
    // shown there); false, a conflict (dashed, the error color). Any but the first fades out
    // (over 1.5 s) once clearOutline is called.
    // A frame's look, by what it says (how): true — allowed — blue solid, 'notice' — allowed,
    // to notice — orange solid, false — refused — red dashed (an outline's, a message's border)
    frameLook: function (how) {
      return how === true ? 'solid var(--primary-color,#03a9f4)' : how === 'notice' ? 'solid var(--warning-color,#ffa600)' : 'dashed var(--error-color,#f44336)';
    },

    outline: function (el, how) {
      if (!el) return;
      if (el._hecOutlined) hecUi.clearOutline(el, true);
      el._hecPrevOutline = el.style.outline;
      el._hecPrevOutlineOffset = el.style.outlineOffset;
      el._hecPrevTransition = el.style.transition;
      el._hecOutlined = true;
      el.style.transition = '';
      el.style.outline = '2px ' + hecUi.frameLook(how);
      el.style.outlineOffset = '-2px';
      if (how !== true) requestAnimationFrame(function () { el.style.transition = 'outline-color 1.5s ease'; });
    },

    // Removes outline(el), fading it out if it was an invalid one (unless immediate).
    clearOutline: function (el, immediate) {
      if (!el || !el._hecOutlined) return;
      el._hecOutlined = false;
      var _restore = function () {
        el.style.outline = el._hecPrevOutline || '';
        el.style.outlineOffset = el._hecPrevOutlineOffset || '';
        el.style.transition = el._hecPrevTransition || '';
      };
      if (!immediate && el.style.transition && el.style.transition.indexOf('outline-color') >= 0) {
        el.style.outlineColor = 'transparent';
        setTimeout(function () { if (!el._hecOutlined) _restore(); }, 1500);
      } else {
        _restore();
      }
    }
  };

  // ── Gesture detection ──
  // One pointer or wheel event is handled with its context c = { me (the chart), e (the
  // event, Chart.js's), gs (the chart's gesture state, kept between events), cfg (timing
  // constants), pid (pointer id), pointerType }: _hecGestureHandler builds it and calls
  // the function of the event's type below; everything they share takes c.

  // Drag/gesture handlers — every 2-finger and 1-finger drag gesture goes through this
  // one table. Order is significant — this array IS the priority order when more than
  // one handler's test would pass.
  // Most handlers' test(p) runs once at dragstart (p = the pending
  // gesture object, x0/y0 already set) and returns truthy to claim the
  // drag; onMove(p, e) runs on every subsequent dragmove for whichever
  // handler won. The one exception is 'pinch' (see its own comment
  // below) — its test is re-evaluated on every mousemove instead, since
  // a 2-finger gesture has no single dragstart threshold moment. No
  // handler knows about any other.
  var HEC_DRAG_HANDLERS = [
    {
      // Pinch (2 fingers) — structurally different trigger from every
      // other handler below (gs.count===2, re-tested on every mousemove,
      // not a single x0/y0 origin tested once past the slop), since a pinch
      // has no single starting point the way a 1-finger drag does — the
      // same test/onMove shape as the others, just evaluated differently.
      // Always first: mousedown already nulls gs.pending the instant a second
      // finger arrives, so this always wins outright once active.
      name: 'pinch',
      test: function (c, p) { return !!c.gs.pinch; },
      onMove: function (c, p, e) {
        var gs = c.gs, pid = c.pid;
        var pinch = gs.pinch;
        if (pid == pinch.p1id) pinch.p1 = { x: e.x, y: e.y };
        else pinch.p2 = { x: e.x, y: e.y };
        schedulePinch(c, pinch);
      }
    },
    // (the floating icons — drawn over everything, the Y labels inside the plot too — take
    // a drag first, as they take a click: _hecTopTargetAt)
    {
      // A swipe starting on a button of options.handleButtons (§1): reported at its end,
      // up or down (dragend's swipe, with that button) — nothing drawn meanwhile
      name: 'handleSwipe',
      test: function (c, p) { return !!c.me._hecHandleButtonAt(p.x0, p.y0); },
      onMove: function () {}
    },
    {
      name: 'lockAndHandle',
      test: function (c, p) {
        var me = c.me;
        var _inZone = me._hecInLockAndHandleZone(p.x0, p.y0) && !me._hecHandleButtons();
        if (!_inZone) return false;
        var _gRect = me.canvas.getBoundingClientRect();
        me._hecShowDragGhost('', _gRect.width, _gRect.height, p.native ? p.native.clientX : undefined, p.native ? p.native.clientY : undefined, 'topleft', null);
        return true;
      },
      onMove: function (c, p, e) {
        var me = c.me;
        _hecDragMoveTick(c, p, e);
        if (e.native && e.native.clientX !== undefined) {
          var _hOther = me._hecFindInstanceAt(e.native.clientX, e.native.clientY);
          if (_hOther) {
            var _hr = _hOther.canvas.getBoundingClientRect();
            // (the card decides there what the place means — insertionPlace: { before,
            // linked } — from where the pointer is along that graph's height: dropFactor)
            dragOver(c, _hOther, e.native, { dropFactor: _hecDropFactor(_hr, e.native.clientY) });
            var _place = _hOther.options.insertionPlace || {};
            var _hy = _place.before ? _hr.top : _hr.bottom;
            me._hecShowInsertionMarker(_hr.left, _hy, _hr.width, 3, true, _place.linked ? 'var(--success-color,#4caf50)' : undefined, !!_place.linked);
          } else {
            me._hecHideInsertionMarker();
          }
        }
      }
    },
    {
      name: 'yAxisPan',
      test: function (c, p) {
        var me = c.me;
        if (me.options.yAxisPanEnabled === false || !me.chartArea) return false;
        var _axes = me._hecValueYAxes();
        if (!_axes.length) return false;
        // On an axis' label column, that axis; anywhere with Shift, every axis
        var _side = me._hecYAxisSideAt(p.x0, p.y0);
        // (its labels drawn inside the plot: near them — a finger's or a pen's drag only
        // after a tap, a second press right away (dblclickdown engages the lock); a long
        // press there is the curves')
        var _inside = !_side && me._hecInsideLabelSideAt(p.x0, p.y0, p.pointerType);
        if (_inside) {
          if (p.pointerType !== 'mouse' && !me._hecYAxisLock) return false;
          _side = _inside;
        }
        var _shiftKey = p.native ? p.native.shiftKey : false;
        if (!_shiftKey && !_side) return false;
        // On touch, entering the Y-axis zone alone isn't enough — the
        // long-press must have already fired (unless the lock is already
        // engaged), so a normal page scroll starting in that zone isn't
        // mistaken for an axis drag. Mouse/pen activate immediately.
        if (_side && !_inside && !_shiftKey && p.pointerType === 'touch' && !me._hecYAxisLock && !p.longPressFired) return false;
        p.dragYRanges = me._hecYRanges();
        p.dragYAxes = _axes.map(function (a) { return _shiftKey || a.side === _side; });
        p.dragShiftKey = _shiftKey;
        // (with Shift, the graph moves both ways: the time too, as a plain drag moves it)
        if (_shiftKey) panX(c, 'start');
        return true;
      },
      onMove: function (c, p, e) {
        var me = c.me;
        if (p.dragShiftKey) panX(c, 'move', e.x - p.lastX);
        var _h = me.chartArea.bottom - me.chartArea.top;
        me._hecSetYRanges(p.dragYRanges.map(function (r, i) {
          if (!p.dragYAxes[i]) return undefined;
          var _d = (e.y - p.my0) * (r[1] - r[0]) / _h;
          return [r[0] + _d, r[1] + _d];
        }));
      }
    },
    {
      name: 'legendDrag',
      test: function (c, p) {
        var me = c.me;
        var _idx = legendIndexAt(c, p.x0, p.y0);
        if (_idx < 0) return false;
        p.dragLegendIdx = _idx;
        var _box = me.legend && me.legend.legendHitBoxes && me.legend.legendHitBoxes[_idx];
        var _color = me.data.datasets[_idx] && me.data.datasets[_idx].borderColor || null;
        var _text = me.legend && me.legend.legendItems && me.legend.legendItems[_idx] && me.legend.legendItems[_idx].text || '';
        p.dragColor = _color;
        me._hecShowDragGhost(_text, _box && _box.width, _box && _box.height, p.native ? p.native.clientX : undefined, p.native ? p.native.clientY : undefined, 'center', _color);
        return true;
      },
      onMove: function (c, p, e) {
        var me = c.me;
        _hecDragMoveTick(c, p, e);
        var _found = me._hecFindLegendLabel(e.x, e.y, p.dragLegendIdx, true);
        if (_found && me.canvas) {
          me._hecShowLegendMarker(_found, p.dragColor);
        } else {
          me._hecHideInsertionMarker();
        }
        _hecCrossGraphDragFeedback(c, p, e);
      }
    },
    {
      name: 'timelineDrag',
      test: function (c, p) {
        var me = c.me;
        if (me.config.type !== 'timeline' && me.config.type !== 'arrowline') return false;
        var _idx = yAxisIndexAt(c, p.x0, p.y0);
        if (_idx < 0) return false;
        p.dragYIdx = _idx;
        var _lbl = me.data.labels[_idx];
        var _labelStr = Array.isArray(_lbl) ? _lbl.join(' ') : _lbl;
        var _labelW = me.chartArea ? me.chartArea.left : 100;
        me._hecShowDragGhost(_labelStr, _labelW, 20, p.native ? p.native.clientX : undefined, p.native ? p.native.clientY : undefined, 'center', null);
        return true;
      },
      onMove: function (c, p, e) {
        var me = c.me;
        _hecDragMoveTick(c, p, e);
        var _mr2 = me.canvas.getBoundingClientRect();
        var _at = me._hecYAxisInsertAt(e.y, p.dragYIdx, false);
        if (_at) me._hecShowInsertionMarker(_mr2.left, _mr2.top + _at.markerY, _mr2.width, 3, true);
        else me._hecHideInsertionMarker();
        _hecCrossGraphDragFeedback(c, p, e);
      }
    },
    {
      // The elastic box: a drag in the plot area draws a box, growing with the pointer; at
      // its end the time and the Y axes zoom to it (_hecEndDrag) — in zoom select mode
      // (the card's magnifier), any drag there, whatever the pointer; else a mouse's drag
      // mostly vertical as it starts (mostly horizontal: panX) — a finger's or a pen's
      // vertical move is the page's scroll (the canvas' touch-action: pan-y). Escape, or a
      // box back within the slop, cancels it. Tried last but panX: every object's drag
      // (the Y axis, a label, a floating icon) comes first
      name: 'zoomBox',
      test: function (c, p) {
        var me = c.me, e = c.e, _a = me.chartArea;
        if (!_a || p.x0 <= _a.left || p.x0 >= _a.right || p.y0 <= _a.top || p.y0 >= _a.bottom) return false;
        // (an object first — a floating icon laid over the plot area, a legend label: the
        // handlers above, or none; the box only from the plot itself)
        if (me._hecTopTargetAt(p.x0, p.y0) !== -1) return false;
        if (me.options.zoomSelectMode !== true &&
          (c.pointerType !== 'mouse' || Math.abs(e.y - p.my0) <= Math.abs(e.x - p.mx0))) return false;
        p.boxEscape = function (ev) {
          if (ev.key !== 'Escape') return;
          p.boxCancelled = true;
          me._hecHideZoomSelection();
        };
        document.addEventListener('keydown', p.boxEscape, true);
        // (the box started — customEvent 'zoombox': the card lights its magnifier up —, the
        // tooltip ended and kept closed while it's drawn: _hecBoxing)
        me._hecBoxing = true;
        me.hecEndTooltip();
        fire(c, 'zoombox', p.x0, p.y0);
        this.onMove(c, p, e);
        return true;
      },
      onMove: function (c, p, e) {
        var me = c.me, _a = me.chartArea;
        if (!_a || p.boxCancelled) return;
        p.boxX1 = Math.max(Math.min(e.x, _a.right), _a.left);
        p.boxY1 = Math.max(Math.min(e.y, _a.bottom), _a.top);
        // (the axes it zooms — options.zoomBoxAxes: the time only, a band the plot area's
        // height; the Y axes only, a band its width; both, the box as drawn)
        var _ax = me._hecZoomBoxAxes();
        if (_ax === 'x') me._hecShowZoomSelection(p.x0, _a.top, p.boxX1, _a.bottom);
        else if (_ax === 'y') me._hecShowZoomSelection(_a.left, p.y0, _a.right, p.boxY1);
        else me._hecShowZoomSelection(p.x0, p.y0, p.boxX1, p.boxY1);
      }
    },
    {
      // Default fallback. Plain horizontal (time) pan, once nothing else
      // above claimed the drag — except in zoom select mode, where a drag
      // outside the plot area does nothing.
      name: 'panX',
      test: function (c, p) {
        var me = c.me;
        if (me.options.zoomSelectMode === true) return false;
        panX(c, 'start');
        return true;
      },
      onMove: function (c, p, e) {
        _hecDragMoveTick(c, p, e, true);
        panX(c, 'move', e.x - p.lastX);
      }
    }
  ];

  // Common start-of-dragmove work, duplicated identically across most
  // zones above before this factoring: fire the standard dragmove event,
  // then follow with the drag ghost if one is showing. panX (the only
  // zone with no ghost) passes noGhost=true to skip the second half.
  function _hecDragMoveTick(c, p, e, noGhost) {
    var me = c.me;
    fire(c, 'dragmove', e.x, e.y, { overChart: e.native && e.native.clientX !== undefined ? me._hecChartAt(e.native.clientX, e.native.clientY) : null });
    if (!noGhost && me._hecDragGhostEl && e.native) {
      me._hecMoveDragGhost(e.native.clientX, e.native.clientY);
    }
  }

  // Cross-graph drag feedback — scans for whichever OTHER chart's canvas
  // the pointer is over (the destination canvas gets no native events
  // while this one holds the pointer capture, so this graph is the only
  // one that knows a drag is active), then asks that instance to fire its
  // own customEvent and draws ITS marker/highlight right here too — not
  // just a scan, despite the earlier name. Used by legendDrag and
  // timelineDrag only; lockAndHandle does its own separate cross-graph
  // work above (whole-rectangle geometry, not legendIndex/yAxisIndex).
  function _hecCrossGraphDragFeedback(c, p, e) {
    var me = c.me;
    if (!e.native || e.native.clientX === undefined) return;
    var _other = me._hecFindInstanceAt(e.native.clientX, e.native.clientY);
    var _dragOverFound = (_other && typeof _other.options.customEvent === 'function') ? _other : null;
    if (_dragOverFound) {
      var _r = _other.canvas.getBoundingClientRect();
      var _ox = e.native.clientX - _r.left;
      var _oy = e.native.clientY - _r.top;
      dragOver(c, _other, e.native);
      if (p.dragLegendIdx >= 0 || p.dragYIdx >= 0) {
        _other._hecHighlightDropTarget(_other.options.dropAllowed !== false);
      }
      if (_other.options.dropAllowed !== false && p.dragLegendIdx >= 0 && _other.legend && _oy >= _other.legend.top && _oy <= _other.legend.bottom) {
        var _oFound = _other._hecFindLegendLabel(_ox, _oy, -2, true);
        if (_oFound) {
          _other._hecShowLegendMarker(_oFound, p.dragColor);
        } else {
          _other._hecHideInsertionMarker();
        }
      } else if (_other.options.dropAllowed !== false && p.dragYIdx >= 0 && (_other.config.type === 'timeline' || _other.config.type === 'arrowline') &&
                 _oy >= 0 && _other.chartArea && _ox < _other.chartArea.left) {
        var _oAt = _other._hecYAxisInsertAt(_oy, -1, false);
        if (_oAt) {
          var _oMr2 = _other.canvas.getBoundingClientRect();
          _other._hecShowInsertionMarker(_oMr2.left, _oMr2.top + _oAt.markerY, _oMr2.width, 3, true);
        } else {
          _other._hecHideInsertionMarker();
        }
      }
    }
    if (p.dragOverTarget && p.dragOverTarget !== _dragOverFound) {
      p.dragOverTarget._hecClearDropHighlight();
      p.dragOverTarget._hecHideInsertionMarker();
    }
    p.dragOverTarget = _dragOverFound;
    // The drag's cursor (this canvas holds the pointer): not-allowed over a graph
    // that refuses the drop (dropAllowed, decided by the customEvent above),
    // grabbing anywhere else
    if (me.options.cursorEnabled !== false) {
      me.canvas.style.cursor = (_dragOverFound && _dragOverFound.options.dropAllowed === false) ? 'not-allowed' : 'grabbing';
    }
  }


  function customEventTarget(c) {
    var me = c.me;
    return typeof me.options.customEvent === 'function';
  }
  function legendIndexAt(c, x, y) {
    var me = c.me;
    return me._hecLegendIndexAt(x, y);
  }

  function yAxisIndexAt(c, x, y) {
    var me = c.me;
    return me._hecYAxisIndexAt(x, y);
  }

  function truncatedYAxisLabelAt(c, idx) {
    return _hecTruncatedRowLabel(c.me, idx);
  }

  // (a timeline's or arrowline's row name: its full text when cut to fit its column, else null)
  // A scale's label too wide for availW, on two lines (ctx: in its font): at a word
  // boundary, else at the character it no longer fits — the second line may still be too
  // wide (_hecTruncatedRowLabel). A label already on several lines (an array, a newline)
  // is left as it is. Used to draw it (Chart.js, scale draw) and to tell it's cut.
  Chart.hecWrapLabel = function (ctx, label, availW) {
    if (typeof label !== 'string' || label.indexOf('\n') !== -1 || ctx.measureText(label).width <= availW) return label;
    var _words = label.split(' ');
    if (_words.length > 1) {
      var _line1 = '', _line2 = '';
      for (var i = 0; i < _words.length; i++) {
        var _try = _line1 ? _line1 + ' ' + _words[i] : _words[i];
        if (ctx.measureText(_try).width <= availW) { _line1 = _try; }
        else { _line2 = _words.slice(i).join(' '); break; }
      }
      if (_line1 && _line2) return [_line1, _line2];
    }
    // (no word boundary fits: split at the character)
    var _split = 0;
    for (var c = 1; c <= label.length; c++) {
      if (ctx.measureText(label.substring(0, c)).width <= availW) _split = c;
      else break;
    }
    return [label.substring(0, _split), label.substring(_split)];
  };

  // (a row's name as its Y axis draws it: on two lines when too wide — Chart.hecWrapLabel —
  // ctx in its font)
  function _hecRowLabelLines(me, idx, ctx) {
    var _ys = me.scales && me.scales['y-axis-0'], lbl = me.data.labels[idx];
    if (_ys && _ys.ticks && _ys.ticks[idx] !== undefined) lbl = _ys.ticks[idx];
    var _l = Chart.hecWrapLabel(ctx, lbl === undefined || lbl === null ? '' : lbl, (_ys ? _ys.width : me.chartArea.left) - 8);
    return helpers.isArray(_l) ? _l : String(_l).split('\n');
  }

  function _hecTruncatedRowLabel(me, idx) {
    if (idx < 0 || !me.data || !me.data.labels || !me.chartArea) return null;
    var ctx2 = me.canvas.getContext('2d');
    ctx2.save();
    ctx2.font = me._hecRowLabelFont();
    // (its lines as drawn — on two when too wide: one of them can still be)
    var lines = _hecRowLabelLines(me, idx, ctx2);
    var textW = Math.max.apply(null, lines.map(function (l) { return ctx2.measureText(String(l)).width; }));
    ctx2.restore();
    var _ys = me.scales && me.scales['y-axis-0'];
    var origName = (me.data.datasets[idx] && me.data.datasets[idx].name) || lines.join(' ');
    return origName && textW > (_ys ? _ys.width : me.chartArea.left) - 8 ? origName : null;
  }

  // Single distribution point for every consumer of a detected gesture —
  // internal (legend click/hover toggle, Controller.options.onClick, label-
  // truncated tooltip) and external (customEvent) alike: the one place that
  // decides a gesture happened (nothing derives 'click' from mouseup on its own)
  // and tells everyone at once.
  function fire(c, gestureType, hitX, hitY, extra) {
    var me = c.me, e = c.e, gs = c.gs, pointerType = c.pointerType;
    var _hx = hitX !== undefined ? hitX : e.x;
    var _hy = hitY !== undefined ? hitY : e.y;
    if (gestureType === 'click' || gestureType === 'dblclick') {
      if (me.options.legendClickEnabled !== false && me.legend && typeof me.legend.handleEvent === 'function') {
        me.legend.handleEvent({ type: gestureType, x: _hx, y: _hy, native: e.native, chart: me });
      }
    }
    if (gestureType === 'dblclickdown') {
      // Simplified touch-action workaround for a finger's tap then drag — a label, a
      // timeline row, the curves (the time panned) — (touch only — a mouse never needs
      // this): touch-action:none was
      // already applied at the FIRST click of this double-click (see the
      // click branch below), covering the whole gap up to now. Setting
      // this flag true just keeps that block in effect through the drag
      // that follows — it doesn't need to itself trigger anything at this
      // exact instant, since the block never lapsed.
      me._hecTouchDragAllowed = true;
      me._hecUpdateDragTouchOverlays();
    }
    // Grouped lock+handle zone: a true single click toggles the lock (singleclick — a
    // double-click there, or a tap-then-drag moving the graph, never does)
    if (gestureType === 'singleclick' && me._hecInLockAndHandleZone(_hx, _hy) && !me._hecHandleButtons()) {
      me._hecToggleYAxisLock();
    }
    // High-level default behavior, on by default (see options.labelTooltipEnabled), same as
    // wheelZoomEnabled and legend click toggling — a single click on a truncated Y-axis
    // category label shows its full text, unless explicitly turned off (and a shortened
    // legend label: the same, in place — see _hecRevealAt): singleclick, a double-click there
    // taking the label's curve out
    if (gestureType === 'singleclick' && me.options.labelTooltipEnabled !== false) me._hecShowReveal(me._hecRevealAt(_hx, _hy, true), false);
    if (gestureType === 'dblclickdown' || gestureType === 'longpress') {
      // Third and fourth triggers for engaging the Y-axis lock, alongside
      // drag — same zone check, kept here as a consumer of the
      // already-detected event, not mixed into its detection.
      // (near labels drawn inside the plot: a finger's or a pen's tap then press only — a
      // long press there is the curves', and a mouse drags the axis right away)
      var _dblYAxisZone = me.options.yAxisPanEnabled !== false && me._hecValueYAxes().length &&
        (me._hecYAxisSideAt(_hx, _hy) || (gestureType === 'dblclickdown' && c.pointerType !== 'mouse' && me._hecInsideLabelSideAt(_hx, _hy, c.pointerType)));
      if (_dblYAxisZone && !me._hecYAxisLock) {
        me._hecYAxisLock = 2;
        me._hecUpdateYAxisState();
        me._hecNotifyYAxisLock();
      }
    }
    var _yIdx = yAxisIndexAt(c, _hx, _hy);
    var _truncated = truncatedYAxisLabelAt(c, _yIdx);
    // (a tap on the curves: at its click, or at its singleclick — tapAtSingleClick)
    if (gestureType === (tapAtSingleClick(c.pointerType) ? 'singleclick' : 'click')) me._hecTap({ type: e.type, x: _hx, y: _hy, native: e.native });
    // (at its single click, out of the event that set it — its timer —: what it made active
    // applied and shown here, as handleEvent does for one at its click)
    if (gestureType === 'singleclick' && tapAtSingleClick(c.pointerType) && me._hecApplyActive({ type: 'singleclick' })) me._hecHoverChanged();
    if (gestureType === 'click') {
      if (typeof me.options.onClick === 'function') {
        me.options.onClick.call(me, e.native, me.active);
      }
      // Second trigger for the Y-axis touch overlay's touch-action:none —
      // a click in this zone arms a window (the long-press duration) to anticipate a
      // possible NEXT contact there (this click itself is already over by the time it
      // fires), separate from the lock-driven trigger below.
      var _clickInYAxisZone = me.options.yAxisPanEnabled !== false && me._hecValueYAxes().length &&
        (me._hecYAxisSideAt(_hx, _hy) || me._hecInsideLabelSideAt(_hx, _hy, c.pointerType));
      if (_clickInYAxisZone) {
        me._hecYAxisClickArmed = true;
        me._hecUpdateYAxisState();
        clearTimeout(me._hecYAxisClickArmedTimer);
        me._hecYAxisClickArmedTimer = setTimeout(function () {
          me._hecYAxisClickArmed = false;
          me._hecUpdateYAxisState();
        }, c.cfg.longPressMs);
      }
      // Same click-armed mechanism, for a finger's tap then drag — a label, a timeline row,
      // the ⠿ handle, and the curves themselves (the time panned, the alias of a swipe): a
      // click ANYWHERE on the canvas arms this temporary flag, covering the gap up to a
      // possible next press — touch-action:none stays applied through that gap (the canvas'
      // and the zones', _hecUpdateDragTouchOverlays) even before the dblclickdown itself
      // (above) confirms the drag.
      armTouches(me, '_hecTouchClickArmed', c.cfg.longPressMs);
    }
    if (!customEventTarget(c)) return;
    var el = me.getElementAtEvent ? me.getElementAtEvent(e) : null;
    var payload = me._hecPayload(gestureType, _hx, _hy, e.native, {
      element: el && el[0] ? el[0] : null,
      truncatedYAxisLabel: _truncated,
      pointerCount: gs.count,
      pointerType: pointerType });
    if (extra) { for (var k in extra) payload[k] = extra[k]; }
    me.options.customEvent.call(me, payload);
  }

  // Calls options.panX (the card's time axis) — phase 'start', 'move' (deltaFactor:
  // the movement since the last call, in plot area widths, > 0 rightward) or 'end'
  // (source: 'drag' or 'pinch'; at a pinch's start and end, pointerFactors: where its
  // fingers are along the plot area, and at its end startFactors: where they were at its start)
  function panX(c, phase, deltaPixels, source, fingers) {
    var me = c.me, e = c.e;
    if (me.options.panEnabled === false || typeof me.options.panX !== 'function') return;
    var _a = me.chartArea;
    var _w = _a ? _a.right - _a.left : 0;
    var _info = { chart: me, phase: phase, deltaFactor: (phase === 'move' && _w > 0) ? deltaPixels / _w : 0, source: source || 'drag', event: e.native };
    if (fingers) { _info.pointerFactors = fingers.pointerFactors; if (fingers.startFactors) _info.startFactors = fingers.startFactors; }
    me.options.panX.call(me, _info);
  }

  // A pinch's change since it started (pinch.start) in each of its four ways — its spread
  // along X (the time's zoom) and Y (the Y axis' zoom), its centre along X (the time's pan)
  // and Y (the Y axis' pan). A pinch is never exactly horizontal, vertical or centred: the
  // way it's mostly made in — the first to go beyond the finger's precision (dragSlop, as
  // a drag), the largest then — is its way (pinch.main), the only one counted until
  // another goes beyond a dead band of pinchDeadBand (10 %) of the plot area's smaller
  // side. Each counts only beyond its threshold (no jump), back within it nothing
  // → the spread and centre counted { distX, distY, centerX, centerY }
  function pinchCounted(me, pinch, distX, distY, centerX, centerY, cfg) {
    var s = pinch.start, a = me.chartArea;
    var _now = { distX: distX, distY: distY, centerX: centerX, centerY: centerY };
    var _change = function (k) { return Math.abs(_now[k] - s[k]); };
    if (!pinch.main) {
      var _max = Object.keys(_now).reduce(function (m, k) { return _change(k) > _change(m) ? k : m; });
      if (_change(_max) > cfg.dragSlop) pinch.main = _max;
    }
    var _band = a ? cfg.pinchDeadBand * Math.min(a.right - a.left, a.bottom - a.top) : 0;
    var _out = {};
    Object.keys(_now).forEach(function (k) {
      if (!pinch.main) { _out[k] = s[k]; return; }
      var d = _now[k] - s[k], t = k === pinch.main ? cfg.dragSlop : _band;
      _out[k] = s[k] + Math.sign(d) * Math.max(0, Math.abs(d) - t);
    });
    return _out;
  }

  // A pinch's fingers' moves applied once per frame, once both fingers have given their
  // position (each finger's event comes on its own: one finger moved alone isn't the
  // gesture) — and what's left applied before it ends (flushPinch)
  function schedulePinch(c, pinch) {
    pinch.c = c;
    if (pinch.frame) return;
    pinch.frame = requestAnimationFrame(function () {
      pinch.frame = null;
      if (c.gs.pinch === pinch) applyPinch(pinch.c, pinch);
    });
  }

  function flushPinch(pinch) {
    if (!pinch || !pinch.frame) return;
    cancelAnimationFrame(pinch.frame);
    pinch.frame = null;
    applyPinch(pinch.c, pinch);
  }

  // A pinch's fingers where they are now: the time and the Y axes moved and zoomed
  function applyPinch(c, pinch) {
    var me = c.me, cfg = c.cfg, s = pinch.start;
    var newDistX = Math.abs(pinch.p2.x - pinch.p1.x);
    var newDistY = Math.abs(pinch.p2.y - pinch.p1.y);
    var newCenterX = (pinch.p1.x + pinch.p2.x) / 2;
    var newCenterY = (pinch.p1.y + pinch.p2.y) / 2;
    // What the whole gesture does now, in the ways it's made in (pinchCounted) — each axis
    // given the difference with what it was given already (pinch.applied): a change back
    // within its threshold is brought back
    var _n = pinchCounted(me, pinch, newDistX, newDistY, newCenterX, newCenterY, cfg);
    var _min = cfg.pinchMinDist, _ap = pinch.applied;
    var _want = {
      panX: _n.centerX - s.centerX,
      panY: _n.centerY - s.centerY,
      // (the time zoomed by steps: one each time the spread changes by x1.5; a spread
      // too small to measure — the fingers crossing — keeps what's given)
      stepsX: s.distX > _min && _n.distX > _min ? -Math.trunc(Math.log(s.distX / _n.distX) / Math.log(1.5)) : _ap.stepsX,
      scaleY: s.distY > _min && _n.distY > _min ? s.distY / _n.distY : _ap.scaleY };
    var panDX = _want.panX - _ap.panX, panDY = _want.panY - _ap.panY;
    var _stepX = _want.stepsX - _ap.stepsX, _scaleY = _want.scaleY / _ap.scaleY;
    pinch.applied = _want;
    if (panDX !== 0 || panDY !== 0 || _stepX !== 0) {
      // (one fused event for the moves of this instant — informative)
      fire(c, 'pinch', undefined, undefined, {
        panDeltaX: panDX, panDeltaY: panDY,
        zoomScaleX: _stepX ? Math.pow(1.5, -_stepX) : undefined, centerPixelsX: newCenterX, centerPixelsY: newCenterY });
    }
    // Time axis (the card's): the fingers' common horizontal movement pans it; their
    // horizontal spread zooms it by steps, around their centre as counted (a centre that
    // hasn't moved beyond its threshold zooms where the pinch started)
    if (panDX !== 0) panX(c, 'move', panDX, 'pinch');
    for (var _k = 0; _k < Math.abs(_stepX); _k++)
      zoomX(c, Math.sign(_stepX), _n.centerX, 'pinch', pinchFactors(me, pinch), pinch.startFactors);
    // Y pan by the vertical movement of the fingers' centre — the content follows
    // the fingers, as with the one-finger Y axis pan (yAxisPan) — and Y zoom by
    // their vertical spread, around the fingers' centre as counted: what is under the
    // fingers stays there, on every Y axis of the chart — they move together
    // (pinch.yRanges, tracked from the pinch's start)
    var _yRange = me.chartArea ? me.chartArea.bottom - me.chartArea.top : 0;
    var _yr = pinch.yRanges, _yChanged = false;
    if (panDY !== 0 && _yRange > 0 && _yr.length && me.options.panEnabled !== false && me.options.yAxisPanEnabled !== false) {
      _yr.forEach(function (r) { var _sh = panDY * (r[1] - r[0]) / _yRange; r[0] += _sh; r[1] += _sh; });
      _yChanged = true;
    }
    if (_scaleY !== 1 && me.options.zoomEnabled !== false && me.options.zoomYEnabled !== false && _yr.length) {
      // (where the fingers' centre is along the plot area's height: 0 at its bottom, 1 at its top)
      var _f = Math.min(Math.max((me.chartArea.bottom - _n.centerY) / _yRange, 0), 1);
      _yr.forEach(function (r) { var _at = r[0] + _f * (r[1] - r[0]); r[0] = _at + (r[0] - _at) * _scaleY; r[1] = _at + (r[1] - _at) * _scaleY; });
      _yChanged = true;
    }
    if (_yChanged) me._hecSetYRanges(_yr);
  }

  // Where a pinch's fingers are along the plot area (0 at its left edge, 1 at its right edge)
  function pinchFactors(me, pinch) {
    return [me._hecPlotFactor(pinch.p1.x), me._hecPlotFactor(pinch.p2.x)];
  }

  // Calls options.zoomX (the card's time axis): step +1 zooms in, -1 out, around
  // centerFactor (where along the plot area, 0 to 1) — source 'wheel' or 'pinch', with
  // pointerFactors (the pointer, or the fingers now) and startFactors (where the fingers
  // were at the pinch's start; for the wheel, the pointer)
  function zoomX(c, step, centerX, source, pointerFactors, startFactors) {
    var me = c.me, e = c.e;
    if (me.options.zoomEnabled === false || typeof me.options.zoomX !== 'function') return;
    me.options.zoomX.call(me, { chart: me, step: step, centerFactor: me._hecPlotFactor(centerX), source: source,
      pointerFactors: pointerFactors, startFactors: startFactors || pointerFactors, event: e.native });
  }

  // A drag from this chart is over another one, of its dragScope: that one's
  // customEvent gets a dragovergraph, at the point under the pointer
  function dragOver(c, other, native, extra) {
    var gs = c.gs, pointerType = c.pointerType;
    if (typeof other.options.customEvent !== 'function') return;
    var _r = other.canvas.getBoundingClientRect();
    var _ex = { element: null, pointerCount: gs.count, pointerType: pointerType };
    if (extra) { for (var k in extra) _ex[k] = extra[k]; }
    other.options.customEvent.call(other, other._hecPayload('dragovergraph', native.clientX - _r.left, native.clientY - _r.top, native, _ex));
  }

  // Where clientY is along the height of rect r (a graph's canvas): 0 at its top, 1 at its
  // bottom — where a graph is dropped on it (dropFactor)
  function _hecDropFactor(r, clientY) {
    return r.height > 0 ? Math.min(1, Math.max(0, (clientY - r.top) / r.height)) : 0.5;
  }

  // Where a label or graph drag p is dropped — dragend's `drop` (Chart Custom.js.md
  // §2), from the same lookups as the insertion marker shown during the drag:
  // { chart: the chart under the pointer, or null; index, insertBefore: the legend
  // label (curve drag) or Y axis row (timeline row drag) to insert next to, index -1
  // over none; for a graph move, dropFactor: where along the target's height, 0 its top,
  // 1 its bottom }.
  // undefined for any other drag.
  function _hecDropAt(c, p) {
    var me = c.me, e = c.e;
    var _n = e.native;
    if (!_n || _n.clientX === undefined) return undefined;
    var _name = p.handler && p.handler.name;
    if (_name !== 'legendDrag' && _name !== 'timelineDrag' && _name !== 'lockAndHandle') return undefined;
    var _t = _name === 'lockAndHandle' ? me._hecFindInstanceAt(_n.clientX, _n.clientY) : me._hecChartAt(_n.clientX, _n.clientY);
    var _drop = { chart: _t, index: -1, insertBefore: true };
    if (!_t) return _drop;
    var _r = _t.canvas.getBoundingClientRect();
    var _x = _n.clientX - _r.left, _y = _n.clientY - _r.top;
    var _at = null;
    if (_name === 'legendDrag') _at = _t.legend ? _t._hecFindLegendLabel(_x, _y, _t === me ? p.dragLegendIdx : -2, true) : null;
    else if (_name === 'timelineDrag') _at = _t._hecYAxisInsertAt(_y, -1, true);
    else _drop.dropFactor = _hecDropFactor(_r, _n.clientY);
    if (_at) { _drop.index = _at.idx; _drop.insertBefore = _at.insertBefore; }
    return _drop;
  }

  // The end of a drag, for mouseup and pointercancel alike: the ghost, the marker and the
  // drop target's highlight removed, then dragend fired (with the zoom selection's data
  // when there is one).
  function _hecEndDrag(c, p) {
    var me = c.me, e = c.e, cfg = c.cfg;
    me._hecDestroyDragGhost();
    if (me.canvas) me.canvas.style.cursor = '';
    me._hecHideInsertionMarker();
    if (p.dragOverTarget) { p.dragOverTarget._hecClearDropHighlight(); p.dragOverTarget._hecHideInsertionMarker(); }
    var _hName = p.handler && p.handler.name;
    if (_hName === 'handleSwipe') {
      var _dy = (e && e.y !== undefined && e.y !== null ? e.y : p.my0) - p.my0;
      var _sw = me._hecHandleButtonFields(p.x0, p.y0);
      _sw.swipe = Math.abs(_dy) > cfg.dragSlop ? (_dy < 0 ? 'up' : 'down') : null;
      fire(c, 'dragend', undefined, undefined, _sw);
    } else if (_hName === 'zoomBox') {
      me._hecBoxing = false;
      me._hecHideZoomSelection();
      document.removeEventListener('keydown', p.boxEscape, true);
      // (each way the box zooms: the Y axes here, as a pinch does, the time by the card,
      // given the box's ends — a way it spans beyond the slop and less than the plot area
      // but its dead band: a pinch's dead band, at the other end — a pinch too small does
      // nothing, a box nearly the plot area's size neither: it would hardly zoom)
      var _a = me.chartArea, _keep = 1 - cfg.pinchDeadBand;
      var _zooms = function (d, size) { return !p.boxCancelled && d > cfg.dragSlop && d < _keep * size; };
      var _ax = me._hecZoomBoxAxes();
      var _wide = _ax !== 'y' && _zooms(Math.abs(p.boxX1 - p.x0), _a.right - _a.left);
      var _tall = _ax !== 'x' && _zooms(Math.abs(p.boxY1 - p.y0), _a.bottom - _a.top);
      if (_tall && me.options.zoomEnabled !== false && me.options.zoomYEnabled !== false) me._hecZoomYTo(p.y0, p.boxY1);
      fire(c, 'dragend', undefined, undefined, _wide ? { zoomBox: true, zoomSelectFactor0: me._hecPlotFactor(p.x0), zoomSelectFactor1: me._hecPlotFactor(p.boxX1) } : { zoomBox: true });
    } else {
      if (_hName === 'panX' || p.dragShiftKey) panX(c, 'end');
      // (the time panned by a drag the canvas took — the alias of a swipe, a tap then a drag,
      // or a drag right after one —: the canvas alone armed again for twice the long-press
      // duration, so the next drag on the curves pans too without a tap first — a tap then a
      // drag, then drags; the zones — a label, the handle, the Y axis — as they are)
      if (_hName === 'panX' && p.touchArmed) armTouches(me, '_hecPanArmed', 2 * cfg.longPressMs);
      fire(c, 'dragend', undefined, undefined, { drop: _hecDropAt(c, p) });
    }
  }

  // A finger's or a pen's touches taken (touch-action: none) for ms — a press then never
  // scrolls the page —, by flag: _hecTouchClickArmed, the canvas and the drag zones, after a
  // tap, for the long-press duration (a tap then a drag); _hecPanArmed, the canvas alone,
  // after the time panned so, twice that (_hecUpdateDragTouchOverlays)
  function armTouches(me, flag, ms) {
    me[flag] = true;
    me._hecUpdateDragTouchOverlays();
    clearTimeout(me[flag + 'Timer']);
    me[flag + 'Timer'] = setTimeout(function () {
      me[flag] = false;
      me._hecUpdateDragTouchOverlays();
    }, ms);
  }

  // mousedown
  // ── Pen barrel button ──
  // The barrel button is reported as the secondary button (buttons bit 2), at the
  // contact or as a chorded change while the tip is down (Pointer Events).
  // The long-press under way, if any, called off
  function cancelLongPress(gs) {
    if (gs.longPressTimer) { clearTimeout(gs.longPressTimer); gs.longPressTimer = null; }
  }

  // A click's true single click (singleclick) armed: fired once the long-press duration
  // has passed since its release without a second press — the double-click's own window
  // (see dblclickdown) —, at the click's point
  function armSingleClick(c, x, y) {
    var gs = c.gs;
    endSingleClick(gs, false);
    // (nothing for a chart gone meanwhile — removed by that click, a graph closed, emptied)
    var _s = gs.singleClick = { fire: function () { if (c.me.canvas && c.me.canvas.isConnected) fire(c, 'singleclick', x, y); } };
    _s.timer = setTimeout(function () { if (gs.singleClick === _s) endSingleClick(gs, true); }, c.cfg.longPressMs);
  }

  // The pending single click ended: fired (confirmed: its time over, or a press that isn't
  // a double-click's second), else dropped (a double-click's second press)
  function endSingleClick(gs, confirmed) {
    var _s = gs.singleClick;
    if (!_s) return;
    clearTimeout(_s.timer);
    gs.singleClick = null;
    if (confirmed) _s.fire();
  }

  function penBarrel(c) {
    return c.pointerType === 'pen' && !!(c.e.native && c.e.native.buttons & 2);
  }

  // The barrel button pressed while the tip stays down (p: that contact): two quick
  // presses are a dblclick (the pen's alias of a double tap, where the tip is); the
  // first one already cancels the long-press, the contact now being the button's
  function penBarrelPressed(c, p) {
    var gs = c.gs, _down = penBarrel(c);
    if (_down && !p.barrelDown) {
      cancelLongPress(gs);
      var _now = Date.now();
      if (p.barrelPressedAt && _now - p.barrelPressedAt < c.cfg.longPressMs) {
        fire(c, 'dblclick', p.x0, p.y0);
        p.barrelPressedAt = 0;
      } else {
        p.barrelPressedAt = _now;
      }
      p.barrelPressed = true;
    }
    p.barrelDown = _down;
  }

  // The browser's context menu request: a right click, a long press, a tap with a pen's
  // button (Chrome: no contact reported at all, only this). On a graph the browser's own
  // menu never opens: it's the longpress gesture. During a contact, it's that contact's
  // long press, fired now unless already; right after a contact released from its long
  // press, at the same place (a browser reporting it at the release), it's that one's
  function hecContextMenu(c) {
    var gs = c.gs, e = c.e, cfg = c.cfg;
    if (e.native) e.native.preventDefault();
    var p = gs.pending;
    if (p) {
      if (p.longPressFired) return;
      cancelLongPress(gs);
      p.longPressFired = true;
      fire(c, 'longpress', p.x0, p.y0);
      return;
    }
    var last = gs.longPressReleased;
    gs.longPressReleased = null;
    if (last && Date.now() - last.t < cfg.contextMenuAfterMs && Math.abs(last.x - e.x) + Math.abs(last.y - e.y) <= cfg.dragSlop) return;
    fire(c, 'longpress', e.x, e.y);
  }

  function hecPointerDown(c) {
    var me = c.me, e = c.e, gs = c.gs, cfg = c.cfg, pid = c.pid, pointerType = c.pointerType;
    // A mouse's other buttons start no gesture: its right button acts through the
    // contextmenu gesture (a pen's barrel button is handled below)
    if (pointerType === 'mouse' && e.native && e.native.button > 0) return;
    // (a finger: no hover, no direction)
    if (pointerType === 'touch') forgetDirection(gs);
    gs.pointers[pid] = { x: e.x, y: e.y };
    gs.count = Object.keys(gs.pointers).length;
    // Keep receiving this pointer's moves/release once it leaves the canvas —
    // a drag onto ANOTHER graph (curve/label/graph move) is followed from here
    // (see _hecCrossGraphDragFeedback). Touch gets this implicitly from the
    // browser; a mouse or pen doesn't, so without it a drag toward another
    // graph never got past this canvas's edge. Released automatically at the
    // pointer's release.
    if (e.native && e.native.pointerId !== undefined && me.canvas && me.canvas.setPointerCapture) {
      try { me.canvas.setPointerCapture(e.native.pointerId); } catch (_err) { /* pointer already gone */ }
    }

    gs.longPressReleased = null;
    if (gs.count === 1) {
      // Independent events, defined purely by time and distance — the
      // pointer's gesture settings (cfg.dragSlop, cfg.longPressMs):
      //   click     = down/up, stayed within the slop, before the long press
      //   longpress = down/up, stayed within the slop, held the long press
      //   dblclickdown = down/up/down, stayed within the slop, the long press between
      //               the two downs — at the second down: what a drag
      //               following the second press needs is armed right away
      //   dblclick  = the same, released without moving — at the second up,
      //               like the browser's own: only then is it known not to be
      //               a tap-then-drag
      //   drag      = down, moved past the slop (time doesn't matter)
      // The second press never produces its own click at release — see
      // dblClickFired below and its use at mouseup. A long press is independent
      // of a drag.
      // Pen with its barrel button held at contact: a right-click, as on every
      // system — released without a drag, it's a longpress (see mouseup); a drag
      // is a plain drag, the button keeping the browser from scrolling. It never
      // counts as half of a double-click.
      var _barrel = penBarrel(c);
      var _downNow = Date.now();
      // (the second press of a double-click, or of a tap-then-drag: within the long-press
      // duration of the first one's release — its place never checked: the gesture's target
      // is the first press's, found there by the usual rules)
      var _lr = gs.lastRelease;
      var _isDblClick = !_barrel && !!_lr && _downNow - _lr.t < cfg.longPressMs;
      gs.lastRelease = null;
      endSingleClick(gs, !_isDblClick);
      if (_isDblClick) {
        fire(c, 'dblclickdown', _lr.x, _lr.y);
      }

      // x0 / y0: where the gesture's target is found — the first press's place for a
      // double-click or a tap-then-drag; mx0 / my0: where its movement is measured from —
      // this press's place (a click or a drag told apart by it).
      var _pending = { x0: _isDblClick ? _lr.x : e.x, y0: _isDblClick ? _lr.y : e.y, mx0: e.x, my0: e.y, pid: pid, dragging: false, pointerType: pointerType, native: e.native,
        // Marks that THIS press is the second one of a double-click — checked
        // at mouseup below: released without a drag, it's a dblclick, never
        // a plain click.
        dblClickFired: _isDblClick, barrel: _barrel, barrelDown: _barrel,
        // (a finger's or a pen's press while the canvas takes the touches — a tap just before,
        // or the end of a drag of the time panned so (see _hecEndDrag) —: its drag never
        // scrolls the page)
        touchArmed: pointerType !== 'mouse' && !!(me._hecTouchClickArmed || me._hecPanArmed) };
      gs.pending = _pending;

      gs.longPressTimer = setTimeout(function () {
        if (gs.pending !== _pending) return; // drag already started or gesture ended
        gs.longPressTimer = null;
        // gs.pending stays alive (not cleared) — with the finger still
        // down, long-press doesn't end the gesture: a normal drag can
        // still follow right after, in the same continuous contact.
        _pending.longPressFired = true;
        fire(c, 'longpress', _pending.x0, _pending.y0);
      }, cfg.longPressMs);

    } else if (gs.count === 2) {
      // Second finger while first is already down — start pinch: track both
      // points and their spread, pan by centre movement, zoom by spread change.
      cancelLongPress(gs);
      gs.pending = null;
      var _ids = Object.keys(gs.pointers);
      var _p1id = _ids[0], _p2id = _ids[1];
      gs.pinch = {
        p1id: _p1id, p2id: _p2id,
        p1: { x: gs.pointers[_p1id].x, y: gs.pointers[_p1id].y },
        p2: { x: gs.pointers[_p2id].x, y: gs.pointers[_p2id].y } };
      // (its spread and centre at its start — its change counted from them, see
      // pinchCounted — and what it gave each axis so far)
      gs.pinch.start = { distX: Math.abs(gs.pinch.p2.x - gs.pinch.p1.x), distY: Math.abs(gs.pinch.p2.y - gs.pinch.p1.y),
        centerX: ( gs.pinch.p1.x + gs.pinch.p2.x ) / 2, centerY: ( gs.pinch.p1.y + gs.pinch.p2.y ) / 2 };
      gs.pinch.applied = { panX: 0, panY: 0, stepsX: 0, scaleY: 1 };
      gs.pinch.startFactors = pinchFactors(me, gs.pinch);
      panX(c, 'start', 0, 'pinch', { pointerFactors: gs.pinch.startFactors });
      // The Y ranges tracked from pinch start — needed for the direct Y zoom, which
      // must accumulate scale changes across the whole gesture, not
      // recompute from the live (already-changing) scales each frame.
      gs.pinch.yRanges = me._hecYRanges();
    }
  }

  // The pointer's horizontal direction as a hover goes (gs.dirX: 1 rightward, -1 leftward, 0
  // not known — no hover yet, or a finger): the way it went between its last two hover
  // positions (a move straight up or down keeps the last one; gs.dirLastX: the last position).
  // Read through _hecPointerDirX
  function trackDirection(gs, x) {
    if (gs.dirLastX !== undefined && x !== gs.dirLastX) gs.dirX = x > gs.dirLastX ? 1 : -1;
    gs.dirLastX = x;
  }
  // (inactive — kept should it serve elsewhere: the same direction with a hysteresis of the
  // pointer's precision — set once the pointer went further than that, reversed only once it
  // went back further than that from where its move turned back, gs.dirAnchor being the
  // furthest point reached in the current direction. Not for the tooltip's side: wider than
  // the gap between two points, it would keep a stale direction there.)
  // function trackDirectionHysteresis(gs, x, slop) {
  //   if (gs.dirAnchor === undefined) { gs.dirAnchor = x; gs.dirX = 0; return; }
  //   var d = x - gs.dirAnchor;
  //   if (gs.dirX && d * gs.dirX > 0) { gs.dirAnchor = x; return; }
  //   if (Math.abs(d) > slop) { gs.dirX = d > 0 ? 1 : -1; gs.dirAnchor = x; }
  // }
  function forgetDirection(gs) { gs.dirX = 0; gs.dirLastX = undefined; }

  // mousemove
  function hecPointerMove(c) {
    var me = c.me, e = c.e, gs = c.gs, cfg = c.cfg, pid = c.pid, pointerType = c.pointerType;
    if (gs.pointers[pid]) { gs.pointers[pid].x = e.x; gs.pointers[pid].y = e.y; gs.pointers[pid].moved = true; }
    // (a hover: a mouse or a pen, no button pressed)
    if (pointerType !== 'touch' && !(e.native && e.native.buttons)) trackDirection(gs, e.x);
    // Alt (Option) held while the pointer moves over the chart: every sample shown (the
    // hover and its tooltip stay on the point under the pointer) — unless
    // altSampleModeEnabled is false
    if (me.options.altSampleModeEnabled !== false) me._hecSetShowSamples(!!(e.native && e.native.altKey));

    if (gs.pinch && (pid == gs.pinch.p1id || pid == gs.pinch.p2id)) {
      HEC_DRAG_HANDLERS[0].onMove(c, null, e);

    } else {
      var p = gs.pending;
      if (p && p.pid === pid && !p.dragging && pointerType === 'pen') penBarrelPressed(c, p);
      if (p && p.pid === pid && !p.dragging) {
        if (Math.abs(e.x - p.mx0) + Math.abs(e.y - p.my0) > cfg.dragSlop) {
          cancelLongPress(gs);
          p.dragging = true;
          fire(c, 'dragstart', p.x0, p.y0);
          // Table-driven zone selection: every zone (Y-axis pan, legend, timeline,
          // zoom-select, lock+handle, plain panX) is tried uniformly
          // here, in HEC_DRAG_HANDLERS order, first match wins. Each zone's
          // test() does its own setup (ghost, scale capture, etc.) and
          // returns true to claim the drag.
          for (var _zi = 0; _zi < HEC_DRAG_HANDLERS.length; _zi++) {
            if (HEC_DRAG_HANDLERS[_zi].test(c, p)) { p.handler = HEC_DRAG_HANDLERS[_zi]; break; }
          }
        }
      } else if (p && p.pid === pid && p.dragging) {
        if (p.handler) p.handler.onMove(c, p, e);
      }
      if (p && p.pid === pid) { p.lastX = e.x; p.lastY = e.y; }
      if (!p) {
        // No gesture pending at all — a plain hover with nothing pressed.
        var _hLegendIdx = legendIndexAt(c, e.x, e.y);
        var _hYIdx = yAxisIndexAt(c, e.x, e.y);
        // High-level default behavior, on by default (see
        // options.cursorEnabled) — Chart.js sets its own canvas's cursor
        // style directly, same as wheelZoomEnabled actually zooming: 'move'
        // over a draggable legend label (line/bar) or a draggable
        // timeline/arrowline Y-axis label, '' otherwise (cursorEnabled: false
        // turns it all off).
        // (a legend label's value: 'pointer' — a click there is its own, see legendPart)
        if (me.options.cursorEnabled !== false && me.canvas) {
          var _draggable = (_hLegendIdx >= 0 && (me.config.type === 'line' || me.config.type === 'bar')) ||
                            (_hYIdx >= 0 && (me.config.type === 'timeline' || me.config.type === 'arrowline'));
          me.canvas.style.cursor = _hLegendIdx >= 0 && me._hecLegendPartAt(_hLegendIdx, e.x) === 'value' ? 'pointer' : _draggable ? 'move' : '';
        }
        // (the Y labels drawn inside the plot near the pointer: their boxes opaque)
        me._hecSetLabelsHovered(me._hecInsideLabelSideAt(e.x, e.y, pointerType));
        fire(c, 'hover', undefined, undefined, { legendIndex: _hLegendIdx, yAxisIndex: _hYIdx });
      }
    }
  }

  // mouseup
  function hecPointerUp(c) {
    var me = c.me, e = c.e, gs = c.gs, pid = c.pid, pointerType = c.pointerType;
    // Legend/timeline label drag workaround: armed by the second press
    // (dblclickdown), always disarmed here on the raw mouseup itself — not
    // at the end of a drag — so it never stays stuck armed when no drag followed.
    if (me._hecTouchDragAllowed) {
      me._hecTouchDragAllowed = false;
      me._hecUpdateDragTouchOverlays();
    }
    if (gs.pinch && (pid == gs.pinch.p1id || pid == gs.pinch.p2id)) {
      // The OTHER finger's current position — whichever pointer isn't the
      // one lifting right now — is what the card needs to resume the pan
      // with, and is also what Chart.js's own drag detection below should
      // restart tracking from once this returns to a single pointer.
      var _remainingId = (pid == gs.pinch.p1id) ? gs.pinch.p2id : gs.pinch.p1id;
      var _remainingPt = gs.pointers[_remainingId];
      flushPinch(gs.pinch);
      var _ended = gs.pinch;
      gs.pinch = null;
      panX(c, 'end', 0, 'pinch', { pointerFactors: pinchFactors(me, _ended), startFactors: _ended.startFactors });
      if (_remainingPt) {
        // Re-arm gs.pending for the remaining finger — it was never
        // created for this pointer (gs.pending is only set at
        // gs.count===1, which this finger skipped, having started as
        // part of a 2-finger pinch). Without this, its next mousemove
        // would never be evaluated against the drag slop at
        // all. Same shape as a normal mousedown's _pending — zone
        // selection happens the same way everyone else's does, via
        // HEC_DRAG_HANDLERS at the next dragstart, not decided here.
        gs.pending = { x0: _remainingPt.x, y0: _remainingPt.y, mx0: _remainingPt.x, my0: _remainingPt.y, pid: _remainingId, dragging: false,
          pointerType: pointerType, native: e.native, dblClickFired: false };
        fire(c, 'pinchend', _remainingPt.x, _remainingPt.y);
      }
    } else {
      cancelLongPress(gs);
    }
    var pu = gs.pending;
    if (pu && pu.pid === pid) {
      gs.pending = null;
      if (pu.dragging) {
        _hecEndDrag(c, pu);
      } else if (pu.longPressFired) {
        // Click and long-press are mutually exclusive — a long-press already
        // fired for this contact, so releasing without ever moving does NOT
        // become a click, even though gs.pending stayed alive to allow a drag
        // to follow (which didn't happen here). A context menu the browser
        // reports for it now, at the release, is that same long press's.
        gs.longPressReleased = { t: Date.now(), x: pu.x0, y: pu.y0 };
      } else if (pu.barrelPressed) {
        // The barrel button was pressed while the tip stayed down: whatever it did
        // (a double press is a dblclick) was done then — no click at release
      } else if (pu.barrel) {
        // Pen tapped with its barrel button held: the curve menu, as a long-press
        fire(c, 'longpress', pu.x0, pu.y0);
      } else if (pu.dblClickFired) {
        // The second press of a double-click, released without a drag: a
        // dblclick (and never also a plain click), at its target: the first press's place
        fire(c, 'dblclick', pu.x0, pu.y0);
      } else {
        // click: released without moving, before the long-press timer
        // fired, and this press wasn't itself a dblclick's second press.
        // Its release may start a double-click.
        gs.lastRelease = { t: Date.now(), x: pu.x0, y: pu.y0 };
        fire(c, 'click', pu.x0, pu.y0);
        // (the true single click: no second press within the long-press duration —
        // singleclick, at its end, or at once at a press that isn't a double-click's)
        armSingleClick(c, pu.x0, pu.y0);
      }
    } else {
    }
    delete gs.pointers[pid];
    gs.count = Object.keys(gs.pointers).length;
  }

  // pointercancel
  function hecPointerCancel(c) {
    var me = c.me, e = c.e, gs = c.gs, pid = c.pid, pointerType = c.pointerType;
    // A cancel after this pointer moved is the browser taking the contact over (a
    // swipe it scrolls): the gesture ends. One with no move before it (a long press
    // the browser turns into its context menu) leaves the gesture to finish as it was.
    var _pt = gs.pointers[pid];
    // A pen's tap the browser takes over (some apps cancel a pen contact that moved a
    // little, where a touch would be a scroll): released within the tap distance, alone,
    // without a long press — a tap for the tooltip (_hecTap), at its start point
    var _pu = gs.pending;
    if (_pt && _pt.moved && pointerType === 'pen' && gs.count === 1 && _pu && _pu.pid === pid &&
        !_pu.dragging && !_pu.longPressFired && !_pu.barrel && !_pu.barrelPressed) {
      me._hecTap({ type: e.type, x: _pu.x0, y: _pu.y0, native: e.native });
    }
    if (_pt && _pt.moved) {
      cancelLongPress(gs);
      if (gs.pending && gs.pending.pid === pid && gs.pending.dragging) {
        _hecEndDrag(c, gs.pending);
      }
      if (gs.pinch && (pid == gs.pinch.p1id || pid == gs.pinch.p2id)) {
        flushPinch(gs.pinch);
        var _endedPinch = gs.pinch;
        gs.pinch = null;
        panX(c, 'end', 0, 'pinch', { pointerFactors: pinchFactors(me, _endedPinch), startFactors: _endedPinch.startFactors });
      }
      gs.pending = null;
    }
    delete gs.pointers[pid];
    gs.count = Object.keys(gs.pointers).length;
  }

  // wheel
  function hecWheel(c) {
    var me = c.me, e = c.e, cfg = c.cfg;
    if (!e.native) return;
    // Ctrl+wheel zooms the time range, never the page — every tick, including those
    // the debounce below coalesces away
    var _ctrlZoom = e.native.ctrlKey && me.options.wheelZoomEnabled !== false && typeof me.options.zoomX === 'function';
    if (_ctrlZoom) e.native.preventDefault();
    // Debounce: rapid-fire wheel ticks within 150ms of each other are coalesced to
    // one, avoiding runaway zoom steps on trackpads/high-resolution wheels.
    var _now2 = Date.now();
    if (me._hecWheelLast && _now2 - me._hecWheelLast < cfg.wheelDebounceMs) return;
    me._hecWheelLast = _now2;

    var _native = e.native;
    fire(c, 'wheel', undefined, undefined, {
      deltaX: _native.deltaX, deltaY: _native.deltaY,
      ctrlKey: _native.ctrlKey, shiftKey: _native.shiftKey, altKey: _native.altKey });

    // High-level default behavior: Ctrl = zoom X, Shift = zoom Y. Ctrl+wheel
    // calls a card-supplied zoomX callback (the shared date range across all
    // graphs is a card responsibility). Shift+wheel zoom Y, by
    // contrast, is a per-graph responsibility Chart.js handles directly on its
    // own Y scale — no callback needed. Configurable, on by default (see
    // options.wheelZoomEnabled / options.zoomYEnabled below).
    if (me.options.wheelZoomEnabled !== false) {
      if (_ctrlZoom) {
        if (_native.deltaY) zoomX(c, _native.deltaY < 0 ? 1 : -1, e.x, 'wheel', [me._hecPlotFactor(e.x)]);
      }
      if (_native.shiftKey && me.options.zoomYEnabled !== false) {
        var _wd = Math.abs(_native.deltaX) > Math.abs(_native.deltaY) ? _native.deltaX : _native.deltaY;
        if (_wd !== 0 && me._hecValueYAxes().length) {
          // (every Y axis, each around its own middle)
          var _f = _wd < 0 ? 0.9 : 1.0 / 0.9;
          me._hecSetYRanges(me._hecYRanges().map(function (r) {
            var _d = (r[1] - r[0]) * (1 - _f) * 0.5;
            return [r[0] + _d, r[1] - _d];
          }));
        }
      }
    }
  }

  // The Y labels shown on a hover (ticks.hecShowOnHover): how long they take to fade in or
  // out (as mini-graph-card's) — after a touch, which has no hover, they stay their reading
  // time (_hecHoverLabelsText)
  var LABELS_FADE = 250;

  // The floating icons at the top (the handle, the padlock, the close button, the chain): each
  // symbol drawn as it is seen, centred in a box a few px larger, all the boxes on one line —
  // from CTRL_TOP, CTRL_H high; a round one CTRL_W wide. Every size ICON_SCALE times its base
  // one (px; a height odd: centred on whole pixels); CTRL_END: the room at the ends of an
  // oblong box (its half circles) around two symbols; the handle's buttons (handleButtons):
  // each CTRL_BUTTON_W wide, CTRL_BUTTONS_MIN_W in all at least, their icons CTRL_BUTTON_INSET
  // from their slot's sides
  var ICON_SCALE = 1.2;
  var _iconPx = function (v) { return Math.round(v * ICON_SCALE); };
  var _iconOddPx = function (v) { var n = _iconPx(v); return n % 2 ? n : n + 1; };
  var CTRL_TOP = 3, CTRL_H = _iconOddPx(17), CTRL_W = _iconPx(16);
  var LOCK_W = _iconPx(10), LOCK_H = _iconPx(12), HANDLE_W = _iconPx(6), HANDLE_H = _iconOddPx(11), CLOSE_W = _iconPx(8), CLOSE_H = _iconPx(8),
      CHAIN_W = _iconPx(10), CHAIN_H = _iconOddPx(11), CTRL_END = _iconPx(4), CTRL_GAP = _iconPx(3);
  var CTRL_BUTTON_W = _iconPx(18), CTRL_BUTTONS_MIN_W = _iconPx(33), CTRL_BUTTON_INSET = _iconPx(3);
  // (the armed close button's circle: as wide as the handle's six dots' diagonal)
  var CLOSE_ARMED_D = Math.hypot(HANDLE_W, HANDLE_H);

  // The chain icon's symbol (Material Design's link-variant: 2.75..21.25 of its 24 — its own
  // bounds, see _hecUpdateLinkMarker)
  var CHAIN_PATH = 'M10.59,13.41C11,13.8 11,14.44 10.59,14.83C10.2,15.22 9.56,15.22 9.17,14.83C7.22,12.88 7.22,9.71 9.17,7.76V7.76L12.71,4.22C14.66,2.27 17.83,2.27 19.78,4.22C21.73,6.17 21.73,9.34 19.78,11.29L18.29,12.78C18.3,11.96 18.17,11.14 17.89,10.36L18.36,9.88C19.54,8.71 19.54,6.81 18.36,5.64C17.19,4.46 15.29,4.46 14.12,5.64L10.59,9.17C9.41,10.34 9.41,12.24 10.59,13.41M13.41,9.17C13.8,8.78 14.44,8.78 14.83,9.17C16.78,11.12 16.78,14.29 14.83,16.24V16.24L11.29,19.78C9.34,21.73 6.17,21.73 4.22,19.78C2.27,17.83 2.27,14.66 4.22,12.71L5.71,11.22C5.7,12.04 5.83,12.86 6.11,13.65L5.64,14.12C4.46,15.29 4.46,17.19 5.64,18.36C6.81,19.54 8.71,19.54 9.88,18.36L13.41,14.83C14.59,13.66 14.59,11.76 13.41,10.59C13,10.2 13,9.56 13.41,9.17Z';

  // The padlock's two symbols (Material Design's lock and lock-open, outlined: the same body,
  // so the same bounds): closed — the Y axis locked —, open — its range following the curves
  var LOCK_PATHS = {
    closed: 'M12,17C10.89,17 10,16.1 10,15C10,13.89 10.89,13 12,13A2,2 0 0,1 14,15A2,2 0 0,1 12,17M18,20V10H6V20H18M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6C4.89,22 4,21.1 4,20V10C4,8.89 4.89,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z',
    open: 'M18,20V10H6V20H18M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6C4.89,22 4,21.1 4,20V10A2,2 0 0,1 6,8H15V6A3,3 0 0,0 12,3A3,3 0 0,0 9,6H7A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,17A2,2 0 0,1 10,15A2,2 0 0,1 12,13A2,2 0 0,1 14,15A2,2 0 0,1 12,17Z'
  };

  // The gestures of a contact (a press released, or held): what is under it picked by the
  // picking rule (_hecPayload)
  var CONTACT_GESTURES = ['click', 'singleclick', 'dblclick', 'longpress'];

  var GESTURE_EVENTS = { mousedown: hecPointerDown, mousemove: hecPointerMove, mouseup: hecPointerUp, pointercancel: hecPointerCancel, wheel: hecWheel, contextmenu: hecContextMenu };

  // ── Methods added to every chart ──

  helpers.extend(Chart.prototype, {

    // ── What is under a point: the targets, the zones, the elements, the curves (the picking rule, _hecPick) ──

    // The small targets at the top: the floating icons — the lock+handle zone's box (around
    // the handle, the padlock or handleButtons shown), the chain icon's box and the close
    // button's, where they are drawn — then the legend's labels (within the legend's band). The icons are drawn
    // over the graph (legend, Y labels, plot area: wherever they fit), so they take the
    // gesture first: on an icon's box or within the largest picking margin around it
    // (_hecIconMargin: 17px high boxes, 29px targets by default), the
    // nearest icon (_hecPick, between the two); elsewhere, a label picked (_hecPick): the
    // one under the point, else the nearest one if near enough and clearly nearer than
    // the next. An icon not drawn takes nothing. → 'linkMarker', 'lockAndHandle',
    // 'closeButton', a legend label's index, -1 or PICK_BETWEEN.
    _hecTopTargetAt: function (x, y) {
      var me = this, rects = [], ids = [];
      var _lm = me._hecLinkMarkerRect();
      if (_lm) { rects.push({ x: _lm.left, y: _lm.top, width: _lm.width, height: _lm.height }); ids.push('linkMarker'); }
      var _lh = me._hecLockAndHandleRect();
      if (_lh) { rects.push(_lh); ids.push('lockAndHandle'); }
      var _cb = me._hecCloseButtonRect();
      if (_cb) { rects.push(_cb); ids.push('closeButton'); }
      var _i = _hecPick(x, y, rects, _hecIconMargin());
      if (_i !== -1) return _i >= 0 ? ids[_i] : _i;
      var legend = me.legend;
      if (!legend || !legend.legendHitBoxes || y < legend.top || y > legend.bottom) return -1;
      return _hecPick(x, y, legend.legendHitBoxes.map(function (b) {
        return { x: b.left, y: b.top, width: b.width, height: b.height };
      }));
    },

    // Legend hit-test — the label picked among the small targets above the plot area
    // (_hecTopTargetAt), never from the plot area under it nor from a control.
    // Cross-graph drag&drop (Controller._hecGestureHandler's dragovergraph) calls THIS on
    // OTHER chart instances too, including ones just created and never yet touched — must
    // exist unconditionally, same as any native Chart.js method.
    _hecLegendIndexAt: function (x, y) {
      var _t = this._hecTopTargetAt(x, y);
      return typeof _t === 'number' && _t >= 0 ? _t : -1;
    },

    // Which part of legend label i a canvas-relative x is on: 'value' — its value after its
    // name ('(400 W)', legend item hecValue) — or 'name' (its color swatch and its mark
    // too: the swatch covered by the controls' box on a narrow card); null without one
    _hecLegendPartAt: function (i, x) {
      var it = this.legend && this.legend.legendItems[i], hb = this.legend && this.legend.legendHitBoxes[i];
      if (!it || !hb) return null;
      if (!it.hecValue) return 'name';
      var ctx = this.ctx;
      ctx.save(); ctx.font = this._hecLegendFont();
      // (the text ends at the hit box's right edge: name, ' ', value)
      var _value = ctx.measureText(it.hecValue).width;
      ctx.restore();
      var _end = hb.left + hb.width;
      return x >= _end - _value && x <= _end ? 'value' : 'name';
    },

    // Y-axis category label hit-test (timeline/arrowline row under a point) — the row
    // picked (_hecPick) within the label column only (0 to chartArea.left), never from
    // the plot area beside it nor from a control (_hecOnControl). Each row's candidate rectangle spans the whole column:
    // labels don't have their own individual X bounds. Same unconditional-at-construction
    // reasoning as _hecLegendIndexAt above.
    _hecYAxisIndexAt: function (x, y) {
      var yScale = this.scales && this.scales['y-axis-0'];
      if (!yScale || !this.data || !this.data.labels || !this.chartArea) return -1;
      var labels = this.data.labels;
      var _colWidth = this.chartArea.left;
      var rects = [];
      for (var li = 0; li < labels.length; li++) {
        var py = yScale.getPixelForValue(null, li, li);
        var _rowH = yScale.height / labels.length;
        rects.push({ x: 0, y: py - _rowH / 2, width: _colWidth, height: _rowH });
      }
      if (x < 0 || x > _colWidth || this._hecOnControl(x, y)) return -1;
      return Math.max(_hecPick(x, y, rects), -1);
    },

    // Where a timeline/arrowline row dropped at canvas-relative y lands: the row it's
    // over — { idx, insertBefore (y above the row's middle), markerY (that row's edge
    // on that side, for the insertion marker) } — skipping excludeIdx (the row being
    // dragged), or null when over none; with nearest, the nearest row whatever the
    // distance. Shared by the insertion markers (in this chart and in another one) and
    // by the card, which places the dropped entity from it.
    _hecYAxisInsertAt: function (y, excludeIdx, nearest) {
      var yScale = this.scales && this.scales['y-axis-0'];
      var labels = this.data && this.data.labels;
      if (!yScale || !labels || !labels.length) return null;
      var _halfH = (yScale.height / labels.length) / 2;
      var _best = null, _bestDist = Infinity;
      for (var _i = 0; _i < labels.length; _i++) {
        if (_i === excludeIdx) continue;
        var _py = yScale.getPixelForValue(null, _i, _i);
        var _dist = Math.abs(y - _py);
        if (_dist < _bestDist && (nearest || _dist < _halfH)) {
          _bestDist = _dist;
          _best = { idx: _i, insertBefore: y < _py, markerY: _py + (y < _py ? -_halfH : _halfH) };
        }
      }
      return _best;
    },

    // The Y axis whose label column a canvas-relative point is in: 'left' (from the
    // canvas' left edge to the plot area), 'right' (past the plot area, when the chart has
    // a right axis), or null
    _hecYAxisSideAt: function (x, y) {
      var _a = this.chartArea;
      if (!_a || y < _a.top || y > _a.bottom) return null;
      if (x >= 0 && x < _a.left) return 'left';
      if (x > _a.right && this._hecValueYAxes().some(function (a) { return a.side === 'right'; })) return 'right';
      return null;
    },

    // The zone of this chart a canvas-relative point is in — the payload's `zone`
    // (Chart Custom.js.md §2), so the card never reads this chart's layout itself:
    // 'linkMarker', 'lockAndHandle', 'closeButton', 'legend' (its band, whole width),
    // 'yAxis' (left of the plot area), 'plot', or 'other'
    _hecZoneAt: function (x, y) {
      var _t = this._hecTopTargetAt(x, y);
      if (_t === 'linkMarker' || _t === 'lockAndHandle' || _t === 'closeButton') return _t;
      var _l = this.legend, _a = this.chartArea;
      if (_l && _l.height > 0 && y >= _l.top && y <= _l.bottom) return 'legend';
      if (_a && y >= _a.top && y <= _a.bottom) {
        if (this._hecYAxisSideAt(x, y)) return 'yAxis';
        if (x >= _a.left && x <= _a.right) return 'plot';
      }
      return 'other';
    },

    // The zone of a contact or a hover at a canvas-relative point (a click, a double click,
    // a long press, the tooltip's): as _hecZoneAt, except next to the plot area — in the
    // legend's band, in a Y axis' label column — where what's drawn on the plot area (a
    // curve, a bar, a segment) and the labels there (the legend's, a timeline's rows) are
    // picked by the one picking rule (_hecPickNearest): the one under the point, else the
    // nearest one if near enough and clearly nearer than the next; on the same pixel, the
    // smaller target (what's drawn, before a label); about halfway between them, 'between'
    // (nothing). → { zone, label: the legend's or row's index picked, -1 for none }. The
    // floating icons, drawn over everything, keep their zone (_hecTopTargetAt).
    _hecContactAt: function (x, y) {
      var me = this, zone = me._hecZoneAt(x, y);
      var _label = zone === 'legend' ? me._hecLegendIndexAt(x, y) : zone === 'yAxis' ? me._hecYAxisIndexAt(x, y) : -1;
      if (zone !== 'legend' && zone !== 'yAxis') return { zone: zone, label: _label };
      // (what's drawn nearest the point: each line's place, each other element's box — only
      // what's drawn on the plot area: looked for from the point brought onto its edge, the
      // way there added — never a line's part clipped out, under the labels)
      var A = me.chartArea;
      if (!A) return { zone: zone, label: _label };
      var _ex = Math.max(A.left, Math.min(x, A.right)), _ey = Math.max(A.top, Math.min(y, A.bottom)), _off = Math.sqrt((_ex - x) * (_ex - x) + (_ey - y) * (_ey - y));
      var _drawn = me._hecCurveCands(_ex, _ey).filter(Boolean);
      (me.data.datasets || []).forEach(function (ds, i) {
        var meta = me.getDatasetMeta(i);
        if (meta.dataset || !me.isDatasetVisible(i)) return;
        me._hecOnlyDrawnElements(meta.data || []).forEach(function (el) { _drawn.push(_hecBoxNearest(el._view, _ex, _ey)); });
      });
      var _near = _drawn.reduce(function (a, c) { return !a || c.d < a.d ? c : a; }, null);
      if (_near) _near = { d: _near.d + _off, x: _near.x, y: _near.y, size: _near.size };
      if (!_near) return { zone: zone, label: _label };
      // (the labels' rectangles there — a row's spans its whole column)
      var _rects = [];
      if (zone === 'legend' && me.legend && me.legend.legendHitBoxes)
        _rects = me.legend.legendHitBoxes.map(function (b) { return { x: b.left, y: b.top, width: b.width, height: b.height }; });
      else if (zone === 'yAxis' && me.scales && me.scales['y-axis-0'] && me.data.labels && me.chartArea && me._hecYAxisSideAt(x, y) === 'left') {
        var _ys = me.scales['y-axis-0'], _n = me.data.labels.length;
        for (var li = 0; li < _n; li++) { var _py = _ys.getPixelForValue(null, li, li); _rects.push({ x: 0, y: _py - _ys.height / _n / 2, width: me.chartArea.left, height: _ys.height / _n }); }
      }
      var _lab = _rects.map(function (r) {
        var cx = Math.max(r.x, Math.min(x, r.x + r.width)), cy = Math.max(r.y, Math.min(y, r.y + r.height));
        return { d: Math.sqrt((cx - x) * (cx - x) + (cy - y) * (cy - y)), x: cx, y: cy };
      }).reduce(function (a, c) { return !a || c.d < a.d ? c : a; }, null);
      var _k = _hecPickNearest([_near, _lab]);
      if (_k === 0) return { zone: 'plot', label: -1 };
      if (_k === PICK_BETWEEN) return { zone: 'between', label: -1 };
      return { zone: zone, label: _label };
    },

    // Where a canvas-relative x is along the time axis: 0 at the plot area's left edge,
    // 1 at its right edge (outside: below 0 or above 1), or undefined before layout
    _hecPlotFactor: function (x) {
      var _a = this.chartArea;
      return (_a && _a.right > _a.left) ? (x - _a.left) / (_a.right - _a.left) : undefined;
    },

    // Client rectangle ({left, top, right, bottom}) of legend label legendIdx, else of
    // Y axis row yIdx (timeline/arrowline, the whole label column), else null — where
    // the card anchors a menu opened from a label
    _hecLabelRect: function (legendIdx, yIdx) {
      if (!this.canvas) return null;
      var _r = this.canvas.getBoundingClientRect();
      var _b = legendIdx >= 0 && this.legend && this.legend.legendHitBoxes ? this.legend.legendHitBoxes[legendIdx] : null;
      if (_b) return { left: _r.left + _b.left, top: _r.top + _b.top, right: _r.left + _b.left + _b.width, bottom: _r.top + _b.top + _b.height };
      var _ys = this.scales && this.scales['y-axis-0'];
      var _n = this.data && this.data.labels ? this.data.labels.length : 0;
      if (yIdx < 0 || !_ys || !_n || !this.chartArea) return null;
      var _py = _ys.getPixelForValue(null, yIdx, yIdx), _h = _ys.height / _n / 2;
      return { left: _r.left, top: _r.top + _py - _h, right: _r.left + this.chartArea.left, bottom: _r.top + _py + _h };
    },

    // The element other than a curve's — a bar, a timeline's or an arrowline's segment —
    // at this point, by the picking rule (_hecPickNearest, on each element's rectangle):
    // the one under it, else the nearest one if near enough and clearly nearer than the
    // next; else null
    _hecElementAt: function (x, y) {
      var me = this, els = [];
      (me.data.datasets || []).forEach(function (ds, i) {
        var meta = me.getDatasetMeta(i);
        if (meta.dataset || !me.isDatasetVisible(i)) return;
        els = els.concat(me._hecOnlyDrawnElements(meta.data || []));
      });
      var _i = _hecPickNearest(els.map(function (el) { return _hecBoxNearest(el._view, x, y); }));
      return _i >= 0 ? els[_i] : null;
    },

    // The curve (line dataset index) at this point, by the picking rule (_hecPickNearest):
    // each shown line's point nearest it, along its drawn path (within the picking margin and
    // the line's half width) — its points joined as drawn (_hecDrawnPiece); -1, or
    // PICK_BETWEEN about halfway between two. Two curves drawn on top of each other there:
    // the one drawn over (the first). only(i): the curves taken into account, all by default
    _hecCurveAt: function (px, py, only) {
      return _hecPickNearest(this._hecCurveCands(px, py, only));
    },

    // Each shown line's place nearest (px, py) along its drawn path — { d, x, y, size: the
    // line's half width } —, null for a dataset that isn't a shown line (see _hecCurveAt)
    _hecCurveCands: function (px, py, only) {
      var me = this;
      var _m = _hecPickMargin();
      return (me.data.datasets || []).map(function (ds, i) {
        var meta = me.getDatasetMeta(i);
        if (!meta.dataset || !me.isDatasetVisible(i) || (only && !only(i))) return null;
        var pts = (meta.data || []).filter(function (p) { return p._view && !p._view.skip; })
          .map(function (p) { return p._view; });
        // (_hw: the line's half width — the margin it must be within is that much wider)
        var st = ds.steppedLine, best = null, _hw = ((meta.dataset._view && meta.dataset._view.borderWidth) || ds.borderWidth || 0) / 2;
        for (var k = 1; k < pts.length; k++) {
          var a = pts[k - 1], b = pts[k];
          // (only the segments around the point can be near it)
          if (Math.max(a.x, b.x) < px - _m || Math.min(a.x, b.x) > px + _m) continue;
          var path = _hecDrawnPiece(pts, k, st);
          for (var j = 1; j < path.length; j++) {
            var n = _hecSegmentNearest(px, py, path[j - 1].x, path[j - 1].y, path[j].x, path[j].y);
            n.size = _hw;
            if (!best || n.d < best.d) best = n;
          }
        }
        return best;
      });
    },

    // The element at (px, py) a tooltip shows first — a curve's point (a value drawn, never a
    // curve-shaping point), a bar, a timeline's or an arrowline's segment —, by the picking
    // rule (_hecPickNearest) on the elements themselves: each dataset's element nearest it, in
    // X and Y — a point within the picking margin and its radius drawn, a box (the pointer
    // clamped on it) within the margin —; none about halfway between two datasets'. only(i):
    // the datasets taken into account. A real value, never a place between two: there is
    // nothing to show there
    _hecPointAt: function (px, py, only) {
      var me = this, _els = [];
      var _cands = (me.data.datasets || []).map(function (ds, i) {
        var meta = me.getDatasetMeta(i);
        if (!me.isDatasetVisible(i) || (only && !only(i))) return null;
        if (meta.dataset) {
          var el = _els[i] = me._hecNearestPointOf(i, px, py);
          if (!el) return null;
          // (the margin it must be within: that much wider, its radius drawn)
          var v = el._view;
          return { d: Math.sqrt((v.x - px) * (v.x - px) + (v.y - py) * (v.y - py)), x: v.x, y: v.y, size: v.radius || 0 };
        }
        var best = null;
        me._hecOnlyDrawnElements(meta.data || []).forEach(function (e) {
          var n = _hecBoxNearest(e._view, px, py);
          if (!best || n.d < best.d) { best = n; _els[i] = e; }
        });
        return best;
      });
      var _i = _hecPickNearest(_cands);
      return _i >= 0 ? _els[_i] : null;
    },

    // Dataset i's element at the time x, as a tooltip's following points are: a curve's value
    // nearest x along the time axis, a bar, a segment over x or nearest it — within the picking
    // margin along the time axis; else null
    _hecElementAtTime: function (i, x) {
      var me = this, _m = _hecPickMargin(), meta = me.getDatasetMeta(i);
      if (meta.dataset) {
        var el = me._hecNearestValueOf(i, x);
        return el && Math.abs(el._view.x - x) <= _m ? el : null;
      }
      var best = null, _d = Infinity;
      me._hecOnlyDrawnElements(meta.data || []).forEach(function (e) {
        var b = _hecElementBox(e._view), d = x < b.l ? b.l - x : x > b.r ? x - b.r : 0;
        if (d < _d) { _d = d; best = e; }
      });
      return best && _d <= _m ? best : null;
    },

    // The elements other than a curve's points drawn (not skipped), within the plot area's time
    _hecOnlyDrawnElements: function (elements) {
      var A = this.chartArea;
      return elements.filter(function (e) {
        var v = e._view;
        if (!v || v.skip) return false;
        if (!A) return true;
        var b = _hecElementBox(v);
        return b.r >= A.left && b.l <= A.right;
      });
    },

    // Curve i's value nearest the point (px, py) on the curve — "the nearest on the curve":
    // from the place of its drawn path nearest the point, along that path as drawn
    // (_hecDrawnPiece), the value at the least length either way — the first one met on
    // either side —; only values drawn on the plot area, never a curve-shaping point; null
    // without any. (A B-spline's value, its arc's control point off the path, stands where
    // its arc passes nearest it: the arc's middle.) The hover dot's value
    _hecNearestOnCurve: function (i, px, py) {
      var me = this, ds = me.data.datasets[i];
      var els = (me.getDatasetMeta(i).data || []).filter(function (p) { return p._view && !p._view.skip; });
      var pts = els.map(function (p) { return p._view; });
      if (!pts.length) return null;
      // (pos[k]: value k's place along the path, as a length from its start; at: the point's)
      var pos = [0], len = 0, best = null, st = ds.steppedLine;
      for (var k = 1; k < pts.length; k++) {
        var path = _hecDrawnPiece(pts, k, st), start = len;
        for (var j = 1; j < path.length; j++) {
          var a = path[j - 1], b = path[j];
          var n = _hecSegmentNearest(px, py, a.x, a.y, b.x, b.y);
          if (!best || n.d < best.d) best = { d: n.d, at: len + Math.sqrt((n.x - a.x) * (n.x - a.x) + (n.y - a.y) * (n.y - a.y)) };
          len += Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
          // (a B-spline's arc from somewhere else than its value: the value at the arc's middle)
          if (j === 2 && pts[k].hecBspline && (path[0].x !== pts[k - 1].x || path[0].y !== pts[k - 1].y)) pos[k - 1] = len;
        }
        if (pos[k - 1] === undefined) pos[k - 1] = start;
        pos[k] = len;
      }
      var A = me.chartArea, _best = null, _d = Infinity;
      els.forEach(function (el, k) {
        var v = el._view;
        if (v.hecVirtual || (A && (v.x < A.left || v.x > A.right || v.y < A.top || v.y > A.bottom))) return;
        var d = Math.abs(pos[k] - (best ? best.at : 0));
        if (d < _d) { _d = d; _best = el; }
      });
      return _best;
    },

    // Curve i's value drawn on the plot area nearest the point (x, y), in X and Y (never a
    // curve-shaping point), or null — what the pointer points at, on the curve picked
    _hecNearestPointOf: function (i, x, y) {
      var _best = null, _d = Infinity;
      this._hecOnlyDrawnPoints(this.getDatasetMeta(i).data || []).forEach(function (el) {
        if (el._view.hecVirtual) return;
        var d = (el._view.x - x) * (el._view.x - x) + (el._view.y - y) * (el._view.y - y);
        if (d < _d) { _d = d; _best = el; }
      });
      return _best;
    },

    // Curve i's value drawn on the plot area nearest x along the time axis (never a
    // curve-shaping point), or null
    _hecNearestValueOf: function (i, x) {
      var _best = null, _d = Infinity;
      this._hecOnlyDrawnPoints(this.getDatasetMeta(i).data || []).forEach(function (el) {
        if (el._view.hecVirtual) return;
        var d = Math.abs(el._view.x - x);
        if (d < _d) { _d = d; _best = el; }
      });
      return _best;
    },

    // The elements of a hit-test drawn on the plot area (not skipped, not clipped out)
    _hecOnlyDrawnPoints: function (elements) {
      var me = this;
      if (!elements.length || !me.chartArea) return elements;
      return elements.filter(function (el) {
        var v = el._view;
        if (!v || v.skip) return false;
        return v.x >= me.chartArea.left && v.x <= me.chartArea.right &&
               v.y >= me.chartArea.top && v.y <= me.chartArea.bottom;
      });
    },

    // Is a page element part of this graph — its canvas, or one of its relay zones? (the
    // pointer going from one to another hasn't left the graph)
    _hecInGraph: function (el) {
      return !!el && (el === this.canvas || el._hecChart === this);
    },

    // ── A gesture resolved: its payload, given to the card (customEvent) ──

    // The customEvent payload for a gesture at canvas-relative (x, y) — its common part,
    // described in Chart Custom.js.md §2; `extra` adds the gesture's own fields. The one
    // place a payload is built, for this chart's gestures and for the dragovergraph a
    // drag from another chart sends it.
    _hecPayload: function (gestureType, x, y, native, extra) {
      var _r = this.canvas ? this.canvas.getBoundingClientRect() : { left: 0, top: 0 };
      var _legendIdx = this._hecLegendIndexAt(x, y);
      var _yIdx = this._hecYAxisIndexAt(x, y);
      var payload = {
        chart: this,
        gestureType: gestureType,
        x: x,
        y: y,
        clientX: _r.left + x,
        clientY: _r.top + y,
        zone: this._hecZoneAt(x, y),
        xFactor: this._hecPlotFactor(x),
        legendIndex: _legendIdx,
        legendPart: _legendIdx >= 0 ? this._hecLegendPartAt(_legendIdx, x) : null,
        yAxisIndex: _yIdx,
        labelRect: this._hecLabelRect(_legendIdx, _yIdx),
        button: native ? native.button : undefined,
        event: native };
      var _hb = this._hecHandleButtonFields(x, y);
      for (var hk in _hb) payload[hk] = _hb[hk];
      // (a contact next to the plot area: what's drawn there or a label, by the picking rule —
      // see _hecContactAt —, the label's index only when it's picked)
      if (CONTACT_GESTURES.indexOf(gestureType) >= 0 && (payload.zone === 'legend' || payload.zone === 'yAxis')) {
        var _c = this._hecContactAt(x, y);
        if (_c.zone !== payload.zone) {
          payload.zone = _c.zone === 'between' ? 'other' : _c.zone;
          payload.legendIndex = -1; payload.legendPart = null; payload.yAxisIndex = -1; payload.labelRect = null;
        }
      }
      // (a contact on the plot area: the curve it's on, by the picking rule)
      if (payload.zone === 'plot' && CONTACT_GESTURES.indexOf(gestureType) >= 0) {
        var _ci = this._hecCurveAt(x, y);
        payload.curveIndex = _ci >= 0 ? _ci : -1;
        if (_ci === PICK_BETWEEN) payload.curveBetween = true;
      }
      if (extra) { for (var k in extra) payload[k] = extra[k]; }
      return payload;
    },

    // On one of the floating icons drawn over the graph's top (lock+handle, chain icon,
    // close button), as picked (_hecTopTargetAt): never a label's
    _hecOnControl: function (x, y) {
      var _t = this._hecTopTargetAt(x, y);
      return _t === 'lockAndHandle' || _t === 'linkMarker' || _t === 'closeButton';
    },

    /**
        * @private
        * Generic pointer/wheel gesture state machine feeding options.customEvent and
        * options.panX/zoomX. See the comment block in handleEvent above
        * for provenance of the timing constants and structure.
        */
    // (cfg: the detector's fixed constants; the long-press duration and the immobility
    // distance are the pointer type's — Chart.defaults.global.gestures, see
    // Chart.hecGestures)
    _hecGestureHandler: function (e, cfg) {
      var h = GESTURE_EVENTS[e.type];
      if (!h) return;
      var _pt = e.native && e.native.pointerType ? e.native.pointerType : 'mouse';
      var _g = Chart.hecGestures(_pt);
      pickPointerType = _pt;
      // (the pointer over the graph: the labels shown on a hover — it leaving: Chart.js's
      // mouseout, see handleEvent)
      if (e.type === 'mousedown' || e.type === 'mousemove') this._hecSetPointerOver(true, _pt);
      h({ me: this, e: e, gs: this._hecGesture,
        cfg: helpers.extend({}, cfg, { longPressMs: _g.longPressMs, dragSlop: _g.slop }),
        pid: e.native && e.native.pointerId !== undefined ? e.native.pointerId : 0,
        pointerType: _pt });
    },

    // ── The Y axes: their ranges, their lock, their labels inside the plot ──

    // Y-axis lock state — on by default (see options.yAxisLockEnabled), fully owned by
    // Chart.js: the lock icon (a floating element over the canvas), its click (toggle
    // lock on/off), automatic engagement on zoom/pan/longpress/dblclick (see
    // _hecSetYRanges below), disengaging the forced min/max so the axis goes back to
    // auto-computing from the data, and syncing the touch overlay's touch-action from
    // that same lock/click-armed state.

    // The Y axes a gesture moves — those of a line or bar chart (a timeline's or an
    // arrowline's rows don't move): { opts, scale, side ('left', 'right') }, the left one
    // first. Every Y gesture (pan, pinch, Shift+wheel) and the lock go through these.
    _hecValueYAxes: function () {
      var me = this;
      if (me.config.type === 'timeline' || me.config.type === 'arrowline' || !me.options.scales || !me.scales) return [];
      return (me.options.scales.yAxes || []).map(function (o, i) {
        return { opts: o, scale: me.scales[o.id || 'y-axis-' + i], side: o.position === 'right' ? 'right' : 'left' };
      }).filter(function (a) { return a.scale; });
    },

    // The current range of each Y axis (see _hecValueYAxes): [[min, max], ...] — of a
    // logarithmic axis, the logarithm of its range (the gestures move and zoom it evenly,
    // as they're seen)
    _hecYRanges: function () {
      return this._hecValueYAxes().map(function (a) {
        var _log = a.opts.type === 'logarithmic';
        return _log ? [Math.log10(Math.max(a.scale.min, 1e-12)), Math.log10(Math.max(a.scale.max, 1e-12))] : [a.scale.min, a.scale.max];
      });
    },

    // Sets the range of each Y axis (ranges: one [min, max] per axis of _hecValueYAxes, as
    // _hecYRanges gives them — of a logarithmic axis, the logarithm;
    // an undefined one leaves that axis as it is) — a range set by hand engages the lock
    _hecSetYRanges: function (ranges) {
      var me = this;
      me._hecValueYAxes().forEach(function (a, i) {
        if (!ranges[i]) return;
        var _log = a.opts.type === 'logarithmic';
        me._hecLockRanges = me._hecLockRanges || {};
        me._hecLockRanges[a.scale.id] = _log ? [Math.pow(10, ranges[i][0]), Math.pow(10, ranges[i][1])] : [ranges[i][0], ranges[i][1]];
      });
      if (!me._hecYAxisLock) me._hecYAxisLock = 2;
      me.update();
      me._hecNotifyYAxisLock();
    },

    // The lock or the locked ranges changed: told to options.yAxisLockChanged — the ranges
    // as _hecYRanges gives them, null when released
    _hecNotifyYAxisLock: function () {
      var cb = this.options.yAxisLockChanged;
      if (typeof cb === 'function') cb(this._hecYAxisLock ? this._hecYRanges() : null);
    },

    // Gives every Y axis back its own range (its parameters: ymin / ymax, else the data's)
    // and releases the lock
    _hecReleaseYAxes: function () {
      var me = this;
      me._hecLockRanges = null;
      me._hecYAxisLock = 0;
      me._hecNotifyYAxisLock();
    },

    // Does this chart have a Y axis lock (the padlock)?
    _hecHasYAxisLock: function () {
      return this.options.yAxisLockEnabled !== false && this.config.type !== 'timeline' && this.config.type !== 'arrowline' &&
        !!(this.options.scales && this.options.scales.yAxes && this.options.scales.yAxes.length);
    },

    // The pointer's horizontal direction as a hover goes, from the gesture engine (between its
    // last two hover positions — trackDirection): 1 rightward, -1 leftward, 0 not known
    _hecPointerDirX: function () {
      var gs = this._hecGesture;
      return gs && gs.dirX || 0;
    },

    // The pointer left the graph: its direction forgotten (a hover coming back starts afresh)
    _hecForgetPointerDir: function () {
      if (this._hecGesture) forgetDirection(this._hecGesture);
    },

    // The side a tooltip prefers beside its point (the tooltip's determineAlignment): behind
    // the pointer's move as the hover goes — moving rightward, on the point's left ('right':
    // the box's right edge at the point), and the other way round —, decided when it shows a
    // new point and kept while it stays on it, whatever the pointer does meanwhile; without a
    // direction (a finger, no hover), the way from the point the tooltip showed before
    // (_hecTooltipX: kept when it hides) to this one — a point further right, on its left, and
    // the other way round; none either (the first one, the same place): null, the rule of the
    // plot's halves
    _hecTooltipXAlign: function (tooltip) {
      var a = tooltip._active && tooltip._active[0];
      if (!a) { this._hecTooltipSideOf = null; return null; }
      if (this._hecTooltipSideOf !== a) {
        this._hecTooltipSideOf = a;
        var d = this._hecPointerDirX();
        var x = a._model ? a._model.x : a._view ? a._view.x : null;
        if (!d && x !== null && this._hecTooltipX !== undefined && this._hecTooltipX !== null) d = x > this._hecTooltipX ? 1 : x < this._hecTooltipX ? -1 : 0;
        if (x !== null) this._hecTooltipX = x;
        this._hecTooltipSide = d > 0 ? 'right' : d < 0 ? 'left' : null;
      }
      return this._hecTooltipSide;
    },

    // Whether a contact is in progress — a press the gesture engine hasn't resolved yet into
    // a click (at its release), a drag, a pinch: what a hover must then leave alone
    _hecContactInProgress: function () {
      var gs = this._hecGesture;
      return !!(gs && (gs.pending || gs.count));
    },

    // Public (Chart Custom.js.md §1): whether the Y axes are locked (the padlock closed);
    // undefined on a chart without a lock
    hecYAxisLocked: function () {
      return this._hecHasYAxisLock() ? !!this._hecYAxisLock : undefined;
    },

    // Public (Chart Custom.js.md §1): locks or releases the Y axes, as a click on the padlock —
    // locked on ranges (as yAxisLockChanged gave them) when given, else on the ranges shown
    hecSetYAxisLocked: function (locked, ranges) {
      if (!this._hecHasYAxisLock()) return;
      if (locked && ranges) {
        this._hecYAxisLock = 1;
        this._hecUpdateYAxisState();
        this._hecSetYRanges(ranges);
      }
      else if (!!this._hecYAxisLock !== !!locked) this._hecToggleYAxisLock();
    },

    // Toggles the Y-axis lock on/off: locked, each Y axis keeps the range it shows; released,
    // it gets its own back (_hecReleaseYAxes). Called from a click on the grouped
    // lock+handle zone (fire), and from hecSetYAxisLocked.
    _hecToggleYAxisLock: function () {
      var me = this;
      if (!me.options.scales || !me.options.scales.yAxes || !me.options.scales.yAxes.length) return;
      if (me._hecYAxisLock) {
        me._hecReleaseYAxes();
        me._hecUpdateYAxisState();
        me.update();
      } else {
        // (locked: each Y axis keeps the range it shows now, whatever the data — panning
        // or zooming the time no longer rescales it)
        me._hecYAxisLock = 1;
        me._hecUpdateYAxisState();
        me._hecSetYRanges(me._hecYRanges());
      }
    },

    _hecUpdateYAxisState: function () {
      var me = this;
      if (me.options.yAxisLockEnabled === false || !me.canvas) return;
      var _yAxis = me.options.scales && me.options.scales.yAxes && me.options.scales.yAxes[0];
      if (!_yAxis || me.config.type === 'timeline' || me.config.type === 'arrowline') return;

      // Purely visual, pointer-events:none — the click is handled by the
      // grouped lock+handle zone, through the same relay-to-canvas pattern as
      // everything else.
      var _el = me._hecLockIconEl;
      if (!_el) {
        _el = document.createElement('div');
        _el.style.cssText = 'position:absolute;z-index:10;line-height:0;pointer-events:none;';
        // (the path's own bounds — 4..20 × 1..22 of its 24 —, a little wider to keep its
        // proportions in LOCK_W × LOCK_H: what is seen is what is centred, its corners within
        // a round box)
        _el.innerHTML = '<svg width="' + LOCK_W + '" height="' + LOCK_H + '" viewBox="3.25 1 17.5 21"><path/></svg>';
        me._hecLockIconEl = _el;
      }
      me._hecAttachToCanvasParent(_el);
      // (centred in its box: _hecControlSymbolsAt)
      var _at = me._hecControlSymbolsAt();
      if (_at) {
        _el.style.left = (me.canvas.offsetLeft + _at.lock.x) + 'px';
        _el.style.top = (me.canvas.offsetTop + _at.lock.y) + 'px';
      }
      var _svg = _el.children[0];
      var _showIcon = me._hecLockIconShown();
      if (_svg) _svg.style.display = _showIcon ? 'inherit' : 'none';
      // (closed and red, the Y axis locked; open and green, its range following the curves —
      // Home Assistant's theme colors)
      var _path = _svg && _svg.firstChild;
      if (_path) {
        _path.setAttribute('d', me._hecYAxisLock ? LOCK_PATHS.closed : LOCK_PATHS.open);
        _path.setAttribute('fill', me._hecYAxisLock ? 'var(--error-color, #db4437)' : 'var(--success-color, #4caf50)');
      }

      // Y-axis touch overlay — exists only so touch-action applies to this small
      // zone instead of the whole canvas (a change to touch-action after a
      // gesture has already started has no effect, so it can't be toggled
      // dynamically on the canvas itself — it must be a separate element,
      // static in position, always present). touch-action follows the lock
      // state alone: none while engaged, removed once disengaged — nothing
      // else. Forwards every event it receives straight to the canvas so
      // Chart.js's own gesture handling still does 100% of the actual work.
      // (one per Y axis: the left one's label column, and the right one's when there is one)
      // (labels drawn inside the plot: the column along them — see _hecInsideLabelColumns)
      if (me.chartArea) {
        var _hasRight = me._hecValueYAxes().some(function (a) { return a.side === 'right'; });
        var _inCols = me._hecInsideLabelColumns('touch');
        var _col = function (side, x, w) {
          var _c = _inCols.filter(function (c) { return c.side === side; })[0];
          return _c ? [_c.left, _c.right - _c.left] : [x, w];
        };
        var _l = _col('left', 0, me.chartArea.left), _r = _col('right', me.chartArea.right, me.width - me.chartArea.right);
        [['_hecYAxisTouchEl', _l[0], _l[1], true],
         ['_hecRightYAxisTouchEl', _r[0], _r[1], _hasRight]].forEach(function (z) {
          if (!z[3]) { if (me[z[0]]) me[z[0]].style.display = 'none'; return; }
          var _yo = me._hecTouchOverlay(z[0], 'ns-resize');
          _yo.style.display = '';
          _yo.style.left = (me.canvas.offsetLeft + z[1]) + 'px';
          _yo.style.top = (me.canvas.offsetTop + me.chartArea.top) + 'px';
          _yo.style.width = z[2] + 'px';
          _yo.style.height = (me.chartArea.bottom - me.chartArea.top) + 'px';
          _yo.style.touchAction = (me._hecYAxisLock || me._hecYAxisClickArmed) ? 'none' : '';
        });
      }
    },

    // The column of an axis' labels drawn inside the plot (ticks.mirror): along the plot's
    // edge, as wide as the labels' boxes, and the pointer's precision more (pointerType:
    // 'mouse', 'pen', 'touch') — { side, left, right } for each such axis
    _hecInsideLabelColumns: function (pointerType) {
      var me = this, _a = me.chartArea, _slop = Chart.hecGestures(pointerType || 'touch').slop;
      if (!_a) return [];
      return me._hecValueYAxes().filter(function (a) { return a.scale.options.ticks.mirror; }).map(function (a) {
        var _boxes = a.scale._hecLabelBoxes || [];
        var _w = _boxes.length ? Math.max.apply(null, _boxes.map(function (b) { return a.side === 'left' ? b.x + b.w - _a.left : _a.right - b.x; })) : 24;
        return a.side === 'left' ? { side: 'left', left: _a.left, right: Math.min(_a.right, _a.left + _w + _slop) }
                                 : { side: 'right', left: Math.max(_a.left, _a.right - _w - _slop), right: _a.right };
      });
    },

    // The axis whose labels drawn inside the plot a canvas-relative point is near (see
    // _hecInsideLabelColumns): 'left', 'right' or null. A point there is on the plot as
    // well — what it's for depends on the gesture: a drag (a mouse's, a finger's or a pen's
    // after a tap) is the axis', a click, a long press or a hover the curves'
    _hecInsideLabelSideAt: function (x, y, pointerType) {
      var _a = this.chartArea;
      if (!_a || y < _a.top || y > _a.bottom) return null;
      var _c = this._hecInsideLabelColumns(pointerType).filter(function (c) { return x >= c.left && x <= c.right; })[0];
      return _c ? _c.side : null;
    },

    // The labels drawn inside the plot of the axis on side ('left', 'right', or null: none)
    // the pointer is near (_hecInsideLabelSideAt): their boxes drawn opaque
    // (ticks.hecBackdrop), as the pointer points them out
    _hecSetLabelsHovered: function (side) {
      if ((this._hecLabelsHovered || null) === (side || null)) return;
      this._hecLabelsHovered = side || null;
      this.render({ duration: 0, lazy: true });
    },

    // ── Y labels shown on a hover (ticks.hecShowOnHover) ──

    // What the labels shown on a hover say: each such scale's tick labels and its title
    _hecHoverLabelsText: function () {
      var me = this;
      return Object.keys(me.scales || {}).map(function (id) { return me.scales[id]; }).filter(function (s) {
        return s.options.ticks && s.options.ticks.hecShowOnHover;
      }).map(function (s) {
        return (s.ticks || []).concat(s.options.scaleLabel && s.options.scaleLabel.display ? [s.options.scaleLabel.labelString] : []).join(' ');
      }).join(' ');
    },

    // How opaque the labels of scale are drawn: 1, or with ticks.hecShowOnHover, as much as
    // the pointer being over the graph has made them (_hecSetPointerOver)
    _hecLabelsAlphaOf: function (scale) {
      return scale && scale.options.ticks && scale.options.ticks.hecShowOnHover ? (this._hecLabelsAlpha || 0) : 1;
    },

    // The pointer over the graph (over) or not: the labels shown on a hover faded in or out
    // (LABELS_FADE). A touch, which has no hover: shown for their reading time after it
    // (hecUi.readingTime of _hecHoverLabelsText).
    _hecSetPointerOver: function (over, pointerType) {
      var me = this;
      clearTimeout(me._hecPointerOverTimer);
      if (over && pointerType === 'touch') me._hecPointerOverTimer = setTimeout(function () { me._hecSetPointerOver(false); }, Chart.hecUi.readingTime(me._hecHoverLabelsText()));
      if (!!me._hecPointerOver === !!over) return;
      me._hecPointerOver = !!over;
      var _hover = (me.options.scales && me.options.scales.yAxes || []).some(function (a) { return a.ticks && a.ticks.hecShowOnHover; });
      if (!_hover) return;
      var _from = me._hecLabelsAlpha || 0, _to = over ? 1 : 0, _t0 = Date.now();
      cancelAnimationFrame(me._hecLabelsFrame);
      var _step = function () {
        if (!me.ctx) return;
        var k = Math.min(1, (Date.now() - _t0) / LABELS_FADE);
        me._hecLabelsAlpha = _from + (_to - _from) * k;
        me.render({ duration: 0, lazy: true });
        if (k < 1) me._hecLabelsFrame = requestAnimationFrame(_step);
      };
      _step();
    },

    // ── The controls at the top left: the lock+handle zone, its buttons, the chain icon, their boxes ──

    // Whether the lock+handle zone shows anything: the handle, the padlock or handleButtons
    _hecHasControls: function () {
      return this.options.moveHandleVisible !== false || this._hecHasYAxisLock() || !!this._hecHandleButtons();
    },

    // Grouped lock+handle zone: around the icons shown (_hecLockAndHandleRect) — the move
    // handle and the lock icon, see _hecUpdateDragTouchOverlays, or options.handleButtons'
    // (18px per button when it shows more than one) — a floating icon
    // (_hecTopTargetAt): on it, or within the picking margin around it, wherever it is
    // drawn; none while it shows nothing (_hecHasControls).
    _hecInLockAndHandleZone: function (x, y) {
      return this._hecTopTargetAt(x, y) === 'lockAndHandle';
    },

    // The box around the icons shown in the lock+handle zone (canvas-relative), CTRL_H high
    // from the icons' row's top (_hecControlsTop), the icons' picking margin from the canvas' left
    // edge (_hecIconMargin: the whole of its target on the card, the room beside it left to
    // the Y labels and the legend): the padlock alone, or the handle alone, in a round one;
    // two icons or more — the handle and the padlock, options.handleButtons — in an oblong
    // one; null when none is shown
    _hecLockAndHandleRect: function () {
      var _h = this.options.moveHandleVisible !== false, _l = this._hecLockIconShown();
      var _x = _hecIconMargin();
      var _y = this._hecControlsTop();
      if (this._hecHandleButtons()) return { x: _x, y: _y, width: this._hecLockAndHandleWidth() + 4, height: CTRL_H };
      if (_h && _l) return { x: _x, y: _y, width: this._hecLockAndHandleWidth(), height: CTRL_H };
      return _h || _l ? { x: _x, y: _y, width: CTRL_W, height: CTRL_H } : null;
    },

    // The bottom of what is shown above this chart, in this canvas' coordinates: the lowest of
    // the chart above (options.chartAbove: the bottom of its time labels — _hecTimeLabelsBottom)
    // and the elements above it shown (options.elementsAbove: its header, the toolbar…, given
    // by the card); none: this canvas' top. Each may be a function giving it as it is when drawn
    // (the chart above built again, nothing to redraw here for it)
    _hecAboveBottom: function () {
      if (!this.canvas) return 0;
      var _now = function (v) { return typeof v === 'function' ? v() : v; };
      var _top = this.canvas.getBoundingClientRect().top, _up = _now(this.options.chartAbove), _b = [];
      if (_up && _up.canvas) _b.push(_up._hecTimeLabelsBottom() + _up.canvas.getBoundingClientRect().top - _top);
      (_now(this.options.elementsAbove) || []).forEach(function (el) { var r = el.getBoundingClientRect(); if (r.height > 0) _b.push(r.bottom - _top); });
      return _b.length ? Math.max.apply(null, _b) : 0;
    },

    // The top of the floating icons' row at the top (the lock+handle zone, the close button,
    // the top control — canvas-relative): CTRL_TOP; on a chart of rows (a timeline, an
    // arrowline), higher when its first row's name — its lines as drawn — would be under the
    // symbols: their bottom just above its text — the icons the chart's —, their top under the
    // chart above's time labels (_hecAboveBottom); no room so: CTRL_TOP (over it — they may:
    // Floating icons)
    _hecControlsTop: function () {
      var me = this, _ys = me.scales && me.scales['y-axis-0'];
      if (!me.chartArea || !_ys || !me.data || !me.data.labels || !me.data.labels.length || ( me.config.type !== 'timeline' && me.config.type !== 'arrowline' )) return CTRL_TOP;
      var ctx = me.ctx;
      ctx.save(); ctx.font = me._hecRowLabelFont();
      var _lines = _hecRowLabelLines(me, 0, ctx).length;
      ctx.restore();
      var _fs = helpers.valueOrDefault(_ys.options.ticks.fontSize, Chart.defaults.global.defaultFontSize);
      var _textTop = _ys.getPixelForValue(null, 0, 0) - (_lines - 1) * _fs * 1.2 / 2 - _fs / 2;
      var _sym = Math.max(HANDLE_H, LOCK_H), _top = Math.floor(_textTop - 2 - _sym - (CTRL_H - _sym) / 2);
      var _symTop = _top + (CTRL_H - _sym) / 2;
      return _top >= CTRL_TOP ? CTRL_TOP : _symTop >= me._hecAboveBottom() + 2 ? _top : CTRL_TOP;
    },

    // Where the handle's and the padlock's symbols are drawn (canvas-relative, their top
    // left), centred in their box (_hecLockAndHandleRect): side by side in an oblong one,
    // alone in a round one
    _hecControlSymbolsAt: function () {
      var _r = this._hecLockAndHandleRect(), _y = function (h) { return _r.y + (CTRL_H - h) / 2; };
      if (!_r) return null;
      var _both = this.options.moveHandleVisible !== false && this._hecLockIconShown();
      return {
        handle: { x: _both ? _r.x + CTRL_END : _r.x + (_r.width - HANDLE_W) / 2, y: _y(HANDLE_H) },
        // (the padlock 2px from the top, 3px from the bottom: its shackle thin, its body heavy —
        // centred as it is seen)
        lock: { x: _both ? _r.x + CTRL_END + HANDLE_W + CTRL_GAP : _r.x + (_r.width - LOCK_W) / 2, y: _r.y + Math.floor((CTRL_H - LOCK_H) / 2) }
      };
    },

    // Whether the padlock is shown: the Y axis lock on, no handleButtons in its place, and
    // not an axis whose two sides are imposed (ticks.min and ticks.max without dataMin and
    // dataMax: nothing to lock) while unlocked
    _hecLockIconShown: function () {
      if (!this._hecHasYAxisLock() || this._hecHandleButtons()) return false;
      var _t = this.options.scales.yAxes[0].ticks || {}, _n = function (v) { return typeof v === 'number'; };
      return !(_n(_t.min) && !_n(_t.dataMin) && _n(_t.max) && !_n(_t.dataMax) && !this._hecYAxisLock);
    },

    _hecLockAndHandleWidth: function () {
      var b = this._hecHandleButtons();
      return b ? Math.max(CTRL_BUTTONS_MIN_W, b.length * CTRL_BUTTON_W) : CTRL_END + HANDLE_W + CTRL_GAP + LOCK_W + CTRL_END;
    },

    // The buttons shown in the lock+handle zone instead of the handle and the padlock
    // (options.handleButtons), or null
    _hecHandleButtons: function () {
      var b = this.options.handleButtons;
      return b && b.length ? b : null;
    },

    // The button of options.handleButtons picked at (x, y), within the lock+handle zone
    // (_hecTopTargetAt) — _hecPick on each one's icon: the button, PICK_BETWEEN about
    // halfway between two, or null — clearly beside them, or outside the zone
    _hecHandleButtonAt: function (x, y) {
      var b = this._hecHandleButtons();
      if (!b || !this._hecInLockAndHandleZone(x, y)) return null;
      // (each icon: its slot of the zone's box, less CTRL_BUTTON_INSET on each side)
      var _w = this._hecLockAndHandleWidth() / b.length;
      var _x = this._hecLockAndHandleRect().x;
      var _y = this._hecLockAndHandleRect().y;
      var rects = b.map(function (btn, k) { return { x: _x + k * _w + CTRL_BUTTON_INSET, y: _y, width: _w - 2 * CTRL_BUTTON_INSET, height: CTRL_H }; });
      var _i = _hecPick(x, y, rects);
      return _i === PICK_BETWEEN ? PICK_BETWEEN : _i >= 0 ? b[_i] : null;
    },

    // The payload fields of the handleButtons button picked at (x, y): handleButton and
    // handleButtonDisabled, or handleButtonBetween about halfway between two
    _hecHandleButtonFields: function (x, y) {
      var _hb = this._hecHandleButtonAt(x, y);
      if (_hb === PICK_BETWEEN) return { handleButtonBetween: true };
      return _hb ? { handleButton: _hb.id, handleButtonDisabled: !!_hb.disabled } : {};
    },

    // Graph reorder handle symbol (⠿) — purely visual, pointer-events:none.
    // The actual gesture (drag to reorder) is handled by the separate
    // _hecMoveHandleTouchEl overlay in _hecUpdateDragTouchOverlays below, same
    // relay-to-canvas pattern as everything else. Six dots (⠿), in the text's color.
    _hecUpdateMoveHandleIcon: function () {
      var me = this;
      if (!me.canvas) return;
      var _el = me._hecMoveHandleIconEl;
      if (!_el) {
        // (six dots, as ⠿ — drawn, so that what is seen is what is centred, whatever the font)
        _el = document.createElement('div');
        _el.style.cssText = 'position:absolute;z-index:10;line-height:0;user-select:none;pointer-events:none;';
        var _dots = '';
        [1.1, 4.9].forEach(function (cx) { [1.1, 5, 8.9].forEach(function (cy) { _dots += '<circle cx="' + cx + '" cy="' + cy + '" r="1.1"/>'; }); });
        _el.innerHTML = '<svg width="' + HANDLE_W + '" height="' + HANDLE_H + '" viewBox="0 -0.5 6 11" preserveAspectRatio="none" fill="var(--primary-text-color)">' + _dots + '</svg>';
        me._hecMoveHandleIconEl = _el;
      }
      me._hecAttachToCanvasParent(_el);
      // (centred in its box — alone in a round one, or beside the padlock: _hecControlSymbolsAt)
      var _at = me._hecControlSymbolsAt();
      if (_at) {
        _el.style.left = (me.canvas.offsetLeft + _at.handle.x) + 'px';
        _el.style.top = (me.canvas.offsetTop + _at.handle.y) + 'px';
      }
      _el.style.display = !_at || me.options.moveHandleVisible === false || me._hecHandleButtons() ? 'none' : 'block';
    },

    // options.handleButtons drawn over the lock+handle zone, in place of the handle and
    // the padlock: each its text (an icon); a disabled one greyed and struck through in
    // red. Purely visual (pointer-events:none), like the icons it replaces — a click on
    // one reaches customEvent with its id (payload.handleButton)
    _hecUpdateHandleButtons: function () {
      var me = this;
      var b = me._hecHandleButtons();
      var _el = me._hecHandleButtonsEl;
      if (!b) {
        if (_el) _el.style.display = 'none';
        return;
      }
      if (!me.canvas) return;
      if (!_el) {
        _el = document.createElement('div');
        _el.style.cssText = 'position:absolute;z-index:10;height:' + CTRL_H + 'px;pointer-events:none;user-select:none;';
        me._hecHandleButtonsEl = _el;
      }
      me._hecAttachToCanvasParent(_el);
      // (on the zone's box, as the icons they replace)
      _el.style.left = (me.canvas.offsetLeft + me._hecLockAndHandleRect().x) + 'px';
      _el.style.top = (me.canvas.offsetTop + me._hecControlsTop()) + 'px';
      _el.style.display = 'flex';
      // (rebuilt only when they change: called at each draw)
      var _key = JSON.stringify(b);
      if (_el._hecKey === _key) return;
      _el._hecKey = _key;
      _el.innerHTML = '';
      var _w = me._hecLockAndHandleWidth() / b.length;
      b.forEach(function (btn) {
        var _s = document.createElement('div');
        _s.style.cssText = 'position:relative;width:' + _w + 'px;height:' + CTRL_H + 'px;display:flex;align-items:center;justify-content:center;' +
          'font-size:' + _iconPx(14) + 'px;color:var(--primary-text-color);' + (btn.disabled ? 'opacity:0.45;' : '');
        _s.textContent = btn.text;
        if (btn.disabled) {
          var _bar = document.createElement('div');
          _bar.style.cssText = 'position:absolute;inset:2px;background:linear-gradient(to top right,transparent calc(50% - 1px),var(--error-color,#f44336) calc(50% - 1px),var(--error-color,#f44336) calc(50% + 1px),transparent calc(50% + 1px));';
          _s.appendChild(_bar);
        }
        _el.appendChild(_s);
      });
    },

    // Linked-graphs marker (chain icon), shown while options.linkMarkerVisible is
    // true: between the two graphs, right above this chart's top edge — a floating icon
    // like the others, as large, laid over what is there, taking no room. Canvas-relative
    // rectangle, or null when hidden.
    // (two floating icons, each taking a gesture within the icons' margin around it
    // (_hecTopTargetAt): right of the lock+handle zone, far enough for their margins never
    // to meet — two of it apart)
    _hecLinkMarkerRect: function () {
      if (this.options.linkMarkerVisible !== true || !this.chartArea) return null;
      // (a box as the controls' — CTRL_W × CTRL_H —, centred on the Y axis' line (the plot's
      // left edge); in y,
      // centred between the graph above — the bottom of its time labels (chartAbove,
      // _hecTimeLabelsBottom) — and the top of this one's Y axis (its plot's top) — roughly,
      // not to the pixel; its box touching the lock+handle zone's: right of it)
      var me = this, _left = Math.max(0, Math.round(me.chartArea.left - CTRL_W / 2));
      var _lh = me._hecLockAndHandleRect(), _gap = 2 * _hecIconMargin();
      var _top = me.chartArea.top;
      var _bottom = me._hecAboveBottom();
      // (rounded up: never below the middle)
      var _y = Math.floor((_bottom + _top - CTRL_H) / 2);
      if (_lh && _y < _lh.y + _lh.height && _y + CTRL_H > _lh.y && _left < _lh.x + _lh.width + _gap && _left + CTRL_W > _lh.x - _gap) _left = _lh.x + _lh.width + _gap;
      return { left: _left, top: _y, width: CTRL_W, height: CTRL_H };
    },

    // The bottom of what the chart draws under its plot (canvas-relative): its time labels' text
    // — drawn from the time axis' top, its ticks' length and padding below it (Scale.draw), down
    // to its baseline, the bottom of its digits (measured: not the text's box, nor a letter's
    // descender) —, else its plot's
    _hecTimeLabelsBottom: function () {
      var xs = this.scales && this.scales['x-axis-0'], o = xs && xs.options;
      if (!o || o.display === false || !o.ticks || o.ticks.display === false) return this.chartArea ? this.chartArea.bottom : 0;
      var _tl = o.gridLines && o.gridLines.drawTicks !== false ? o.gridLines.tickMarkLength || 0 : 0;
      var ctx = this.ctx, _f = helpers.fontString(o.ticks.fontSize || Chart.defaults.global.defaultFontSize, 'bold', o.ticks.fontFamily || Chart.defaults.global.defaultFontFamily);
      ctx.save(); ctx.font = _f; ctx.textBaseline = 'top';
      var _low = ctx.measureText('0').actualBoundingBoxDescent || 0;
      ctx.restore();
      return xs.top + _tl + (o.ticks.padding || 0) + _low;
    },

    // The chain icon itself: a relay zone like the others (_hecTouchOverlay) — its
    // gestures reach customEvent like any other on this chart, with zone 'linkMarker'
    // (the card merges the two graphs on a double-click). options.linkMarkerTitle:
    // its hover text, given by the card.
    _hecUpdateLinkMarker: function () {
      var me = this;
      var _r = me._hecLinkMarkerRect();
      var _el = me._hecLinkMarkerEl;
      if (!_r) {
        if (_el) _el.style.display = 'none';
        return;
      }
      if (!_el) {
        _el = me._hecTouchOverlay('_hecLinkMarkerEl', 'pointer');
        _el.style.zIndex = '2';
        _el.style.alignItems = 'center';
        _el.style.justifyContent = 'center';
        _el.style.borderRadius = CTRL_H / 2 + 'px';
        // (the path's own bounds — 2.75..21.25 of its 24 —: what is seen is what is centred)
        _el.innerHTML = '<svg width="' + CHAIN_W + '" height="' + CHAIN_H + '" viewBox="2.75 2.25 18.5 19.5" style="pointer-events:none;"><path fill="var(--primary-text-color)" d="' + CHAIN_PATH + '"/></svg>';
      }
      me._hecPlaceControlBox(_el, _r.left, _r.top, _r.width, _r.height, 'flex');
      _el.title = me.options.linkMarkerTitle || '';
    },

    // The close button (options.closeButtonVisible): a floating icon like the lock+handle
    // zone's, mirrored at the top right — a round box CTRL_W × CTRL_H from the icons' row's top (_hecControlsTop), the
    // icons' picking margin from the graph's right edge (_hecIconMargin; canvas-relative);
    // null when hidden
    _hecCloseButtonRect: function () {
      if (this.options.closeButtonVisible !== true || !this.width) return null;
      return { x: this.width - CTRL_W - _hecIconMargin(), y: this._hecControlsTop(), width: CTRL_W, height: CTRL_H };
    },

    // The close button itself (×): a relay zone like the chain icon (_hecTouchOverlay) —
    // its gestures reach customEvent with zone 'closeButton' (the card removes the graph
    // on a click). options.closeButtonTitle: its hover text, given by the card
    _hecUpdateCloseButton: function () {
      var me = this;
      var _r = me.canvas && me._hecCloseButtonRect();
      var _el = me._hecCloseButtonEl;
      if (!_r) {
        if (_el) _el.style.display = 'none';
        return;
      }
      if (!_el) {
        _el = me._hecTouchOverlay('_hecCloseButtonEl', 'pointer');
        _el.style.zIndex = '10';
        _el.style.alignItems = 'center';
        _el.style.justifyContent = 'center';
        _el.style.borderRadius = CTRL_H / 2 + 'px';
        _el.style.userSelect = 'none';
      }
      // (the ×, drawn: centred as it is seen — armed (hecArmClose), red in a red circle,
      // Home Assistant's color of an error, the circle as wide as the handle's six dots'
      // diagonal: CLOSE_ARMED_D)
      var _armed = me.hecCloseArmed();
      if (_el._hecArmed !== _armed) {
        _el._hecArmed = _armed;
        _el.innerHTML = _armed
          ? '<svg width="' + CLOSE_ARMED_D + '" height="' + CLOSE_ARMED_D + '" viewBox="0 0 12 12" style="pointer-events:none;"><circle cx="6" cy="6" r="5.25" fill="none" stroke="var(--error-color, #db4437)" stroke-width="1.5"/><path d="M4,4L8,8M8,4L4,8" stroke="var(--error-color, #db4437)" stroke-width="1.5" stroke-linecap="round"/></svg>'
          : '<svg width="' + CLOSE_W + '" height="' + CLOSE_H + '" viewBox="0 0 10 10" style="pointer-events:none;"><path d="M1,1L9,9M9,1L1,9" stroke="var(--primary-text-color)" stroke-width="1.5" stroke-linecap="round"/></svg>';
      }
      me._hecPlaceControlBox(_el, _r.x, _r.y, _r.width, _r.height, 'flex');
      _el.title = me.options.closeButtonTitle || '';
    },

    // The width of the top control (options.hecTopControl: an element of the chart's owner,
    // the bar interval selector) — 0 without one, or not shown
    _hecTopControlWidth: function () {
      var el = this.options.hecTopControl;
      return el && el.isConnected && el.style.display !== 'none' ? el.offsetWidth : 0;
    },

    // The top control placed in the top row, between the floating icons, level with them:
    // right before the close button (or the right edge) when the legend's first label fits
    // beside it, else centred between the lock+handle zone and the close button, the first
    // line left to them (_hecTopRowReserved, see the legend's fit)
    _hecUpdateTopControl: function () {
      var me = this, el = me.options.hecTopControl;
      if (!el || !me.canvas || !me._hecTopControlWidth()) return;
      me._hecAttachToCanvasParent(el);
      var _w = el.offsetWidth, _h = el.offsetHeight;
      var _lh = me._hecLockAndHandleRect(), _cb = me._hecCloseButtonRect();
      var _right = _cb ? _cb.x - 8 : me.width - 4;
      var _left = me._hecTopRowReserved ? ((_lh ? _lh.x + _lh.width : 0) + _right - _w) / 2 : _right - _w;
      el.style.position = 'absolute';
      el.style.margin = '0';
      el.style.right = 'auto';
      el.style.zIndex = '10';
      el.style.left = (me.canvas.offsetLeft + Math.max(0, _left)) + 'px';
      // (centred on the controls' line, as their boxes)
      el.style.top = (me.canvas.offsetTop + me._hecControlsTop() + CTRL_H / 2 - _h / 2) + 'px';
    },

    // One of the floating icons' boxes, el, shown (display) over the canvas at (x, y) —
    // canvas-relative —, width × height, in their background
    _hecPlaceControlBox: function (el, x, y, width, height, display) {
      this._hecAttachToCanvasParent(el);
      el.style.display = display;
      el.style.background = this._hecControlsBoxBackground();
      el.style.left = (this.canvas.offsetLeft + x) + 'px';
      el.style.top = (this.canvas.offsetTop + y) + 'px';
      el.style.width = width + 'px';
      el.style.height = height + 'px';
    },

    // The floating icons' boxes (the chain icon's, the lock+handle zone's, the close
    // button's): half see-through — over the legend's labels (options.hecControlsBackdrop, or its first label
    // not fitting beside them: _hecIconsOverLegend): as opaque as the Y labels' boxes
    _hecControlsBoxBackground: function () {
      return this.options.hecControlsBackdrop || this._hecIconsOverLegend ? hecUi.background(this.canvas, hecUi.BOX_OPACITY) :
        'color-mix(in srgb, var(--primary-background-color) 50%, transparent)';
    },

    // The lock+handle zone's box, like the chain icon's (_hecLockAndHandleRect): round
    // around one icon, oblong — half circles at both ends — around more; none while no
    // icon is shown. It takes no room; a gesture near it is the icons' (_hecTopTargetAt)
    _hecUpdateControlsBackdrop: function () {
      var me = this, _r = me.canvas && me._hecLockAndHandleRect();
      var _el = me._hecControlsBackdropEl;
      if (!_r) {
        if (_el) _el.style.display = 'none';
        return;
      }
      if (!_el) {
        _el = document.createElement('div');
        _el.style.cssText = 'position:absolute;z-index:9;border-radius:' + CTRL_H / 2 + 'px;pointer-events:none;';
        me._hecControlsBackdropEl = _el;
      }
      me._hecPlaceControlBox(_el, _r.x, _r.y, _r.width, _r.height, '');
    },

    // ── The legend's fonts, and texts shown in full where they're shortened or hidden ──

    // The font of the legend's labels
    _hecLegendFont: function () {
      var lo = (this.legend && this.legend.options.labels) || {}, gd = Chart.defaults.global;
      return helpers.fontString(helpers.valueOrDefault(lo.fontSize, gd.defaultFontSize), helpers.valueOrDefault(lo.fontStyle, gd.defaultFontStyle),
                                helpers.valueOrDefault(lo.fontFamily, gd.defaultFontFamily));
    },

    // The font of a timeline's or arrowline's row names (its Y axis' ticks)
    _hecRowLabelFont: function () {
      var _s = this.scales && this.scales['y-axis-0'], t = (_s && _s.options.ticks) || {}, gd = Chart.defaults.global;
      return helpers.fontString(helpers.valueOrDefault(t.fontSize, gd.defaultFontSize), helpers.valueOrDefault(t.fontStyle, gd.defaultFontStyle),
                                helpers.valueOrDefault(t.fontFamily, gd.defaultFontFamily));
    },

    // A text shortened or hidden at a canvas-relative point, to show in full where it is
    // (Chart.hecUi.reveal): a legend's label shortened (legend.labels.hecShortNames), a
    // timeline's or arrowline's row name cut to fit its column, a timeline's state its bar
    // is too narrow for (not on a click: that one opens the tooltip) — { text, left, right,
    // top, bottom (client), align, font }, or null
    _hecRevealAt: function (x, y, click) {
      var me = this, _a = me.chartArea, _c = me.canvas.getBoundingClientRect(), ctx = me.ctx;
      var at = function (o) { return { text: o.text, font: o.font, align: o.align, left: _c.left + o.left, right: _c.left + o.right, top: _c.top + o.top, bottom: _c.top + o.bottom }; };
      var width = function (text, font) { ctx.save(); ctx.font = font; var w = ctx.measureText(text).width; ctx.restore(); return w; };
      var _li = me._hecLegendIndexAt(x, y), _lg = me.legend;
      if (_lg && _lg._hecColumn) {
        // (the legend in a column — Chart.hecDrawLegendColumn: a label shortened, or its '…' row)
        var _cf = _li >= 0 ? _lg._hecColumnFull[_li] : null, _cm = _lg._hecColumnMore, _cl = me._hecLegendFont();
        var _ch = _li >= 0 ? _lg.legendHitBoxes[_li] : null;
        if (!_cf && _cm && x >= _cm.left && x <= _cm.right && y >= _cm.top && y <= _cm.bottom) _cf = _cm, _ch = { top: _cm.top, height: _cm.bottom - _cm.top };
        if (!_cf) return null;
        var _cl0 = _cf.textLeft !== undefined ? _cf.textLeft : _cf.left;
        return at({ text: _cf.text, font: _cl, align: 'left', left: _cl0, right: _cl0 + width(_cf.text, _cl), top: _ch.top, bottom: _ch.top + _ch.height });
      }
      if (_li >= 0) {
        var it = me.legend.legendItems[_li], hb = me.legend.legendHitBoxes[_li];
        if (!it || !hb || !it.hecFullText || it.hecFullText === it.text) return null;
        var _lf = me._hecLegendFont(), _tail = Chart.hecLegendTail(it), _right = hb.left + hb.width;
        return at({ text: it.hecFullText + _tail, font: _lf, align: 'left', left: _right - width(it.text + _tail, _lf), right: _right, top: hb.top, bottom: hb.top + hb.height });
      }
      var _rows = me.config.type === 'timeline' || me.config.type === 'arrowline';
      if (!_rows || !_a || y < _a.top || y > _a.bottom) return null;
      if (x < _a.left) {
        var _yi = me._hecYAxisIndexAt(x, y), _full = _hecTruncatedRowLabel(me, _yi);
        if (!_full) return null;
        var _py = me.scales['y-axis-0'].getPixelForValue(null, _yi, _yi), _rf = me._hecRowLabelFont();
        var _fs = helpers.valueOrDefault((me.scales['y-axis-0'].options.ticks || {}).fontSize, Chart.defaults.global.defaultFontSize);
        // (over all its lines, as wrapped: none of them shows through)
        ctx.save(); ctx.font = _rf; var _n = _hecRowLabelLines(me, _yi, ctx).length; ctx.restore();
        var _bh = _n * _fs * 1.2 + 6;
        return at({ text: _full, font: _rf, align: 'right', left: 0, right: _a.left - 6, top: _py - _bh / 2, bottom: _py + _bh / 2 });
      }
      if (click || me.config.type !== 'timeline') return null;
      var el = me._hecElementAt(x, y), v = el && el._view, eo = me.options.elements || {};
      if (!v || !v.text || x < v.x || x > v.x + v.width || y < v.y || y > v.y + v.height) return null;
      var _sf = eo.font || 'bold 12px "Helvetica Neue", Helvetica, Arial, sans-serif', _pad = eo.textPadding || 0;
      var _tw = width(String(v.text), _sf);
      // (drawn when it fits — deps/timeline.js)
      if (_tw > 0 && _tw + _pad + 2 < v.width) return null;
      return at({ text: String(v.text), font: _sf, align: 'left', left: v.x + _pad, right: v.x + _pad + _tw, top: v.y, bottom: v.y + v.height });
    },

    // Shows r (_hecRevealAt) in full, kept while hovered (sticky) or for its reading time;
    // r null: the one kept while hovered closes
    _hecShowReveal: function (r, sticky) {
      var me = this, _bSel = me.options.floatingBoundsSelector;
      if (!r) {
        if (sticky && me._hecRevealKey) Chart.hecUi.closeReveal(me.canvas, true);
        me._hecRevealKey = null;
        return;
      }
      var _key = r.text + '|' + Math.round(r.left) + '|' + Math.round(r.top);
      if (sticky && me._hecRevealKey === _key) return;
      me._hecRevealKey = sticky ? _key : null;
      Chart.hecUi.reveal(r, sticky, me.canvas, _bSel && me.canvas.closest ? me.canvas.closest(_bSel) : null);
    },

    // A hover (a mouse, a pen above the screen) over a text shortened or hidden shows it in
    // full while it stays there (options.labelTooltipEnabled) — e null: the pointer left
    _hecUpdateReveal: function (e) {
      if (this.options.labelTooltipEnabled === false) return;
      this._hecShowReveal(e && e.x !== null && e.y !== null ? this._hecRevealAt(e.x, e.y, false) : null, true);
    },

    // The width of the plot area in pixels — the chart's whole width before its first
    // layout: the time axis' columns of pixels (the card decimates a curve to them)
    hecPlotWidth: function () {
      var A = this.chartArea;
      return Math.round(A ? A.right - A.left : this.width || 0);
    },

    // The close button armed for ms (the card's: a first click on it): its × red in a red
    // circle until then — whether a click comes meanwhile, the card asks (hecCloseArmed)
    hecArmClose: function (ms) {
      var me = this;
      me._hecCloseArmedUntil = Date.now() + ms;
      clearTimeout(me._hecCloseArmTid);
      me._hecCloseArmTid = setTimeout(function () { me._hecCloseArmedUntil = 0; me._hecUpdateCloseButton(); }, ms);
      me._hecUpdateCloseButton();
    },

    // Whether the close button is armed (hecArmClose)
    hecCloseArmed: function () {
      return Date.now() < (this._hecCloseArmedUntil || 0);
    },

    // The plot area's box in the chart's canvas, in CSS pixels ({ left, top, right, bottom }) —
    // the whole canvas before its first layout: where the curves are drawn
    hecPlotRect: function () {
      var A = this.chartArea;
      return A ? { left: A.left, top: A.top, right: A.right, bottom: A.bottom } : { left: 0, top: 0, right: this.width || 0, bottom: this.height || 0 };
    },

    // Public (Chart Custom.js.md §1): the points of dataset i drawn, in the canvas' pixels —
    // [{ x, y }], those skipped left out
    hecPointsOf: function (i) {
      var meta = this.getDatasetMeta(i);
      return (meta && meta.data || []).filter(function (p) { return p && p._view && !p._view.skip; }).map(function (p) { return { x: p._view.x, y: p._view.y }; });
    },

    // ── The values over the graph (hecSetValues) ──

    // Public (Chart Custom.js.md §1): the values shown over the chart, given by its owner —
    // values null: none. { layout: 'row' | 'narrow', states: [{ curve, key, text, unit,
    // color, indicator — true, or a color: a dot before it }], stats: [{ curve, key, name, color, cells: [{ stat, label, value, time }] }],
    // format(curve, y, x) → { text, unit, time }, align: 'left' | 'center' | 'right',
    // fontSize: a percentage, icon: an element shown at the end of the values' row }: each curve's value now (states, in a
    // row; 'narrow': the first one large, the others small in a column on its right, each
    // cut rather than wrapped), its statistics (stats: name — null with only one curve
    // showing them —, then a cell each), all in the given colors; format: a value of curve
    // at a point, as states show it (the point a hover is on: shown in its curve's place).
    // A click on a value now reaches customEvent (zone 'value', curveIndex); a text cut
    // ('…') is shown in full in place while hovered, and on a click (Chart.hecUi.reveal)
    hecSetValues: function (values) {
      this._hecValues = values || null;
      this._hecRenderValues();
    },

    // The values over the chart (hecSetValues): an element of their own right above the
    // chart's box (its canvas' parent), in the page's flow — gone without values
    _hecRenderValues: function () {
      var me = this, v = me._hecValues, _box = me.canvas && me.canvas.parentNode, _el = me._hecValuesEl;
      if (!v || !_box || !((v.states || []).length || (v.stats || []).length)) {
        if (_el) _el.remove();
        me._hecValuesEl = null;
        return;
      }
      if (!_el) {
        _el = me._hecValuesEl = document.createElement('div');
        _el.style.cssText = 'padding:0 10px 4px 10px;color:var(--primary-text-color)';
        _el.addEventListener('click', function (ev) { me._hecOnValuesClick(ev); });
        // (a text cut shown in full under a hover — a mouse's or a pen's move, not a finger's)
        _el.addEventListener('pointermove', function (ev) { if (ev.pointerType !== 'touch') me._hecRevealValuesCut(ev.target, true); });
        // (a pen still, or gone out of range without leaving: the text shown in full closed all
        // the same — moving again, the next mousemove shows it again)
        Chart.hecUi.hover(_el, function () {}, function () { Chart.hecUi.closeReveal(_el, true); });
      }
      if (_el.nextSibling !== _box || _el.parentNode !== _box.parentNode) _box.parentNode.insertBefore(_el, _box);
      var _narrow = v.layout === 'narrow';
      var _cut = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0';
      // (a value's indicator: a dot before it, in its color — or in the one it gives)
      var _dot = function (s) { return s.indicator ? '<span class="hec-indicator" style="display:inline-block;width:0.45em;height:0.45em;border-radius:50%;background:' + (typeof s.indicator === 'string' ? s.indicator : s.color) + ';margin-right:0.3em;vertical-align:middle"></span>' : ''; };
      var state = function (s, size) {
        return '<div class="hec-state' + (_narrow ? ' hec-cut' : '') + '" data-curve="' + s.curve + '" data-key="' + s.key + '" style="color:' + s.color +
          ';font-size:' + size + ';line-height:1.2;cursor:pointer;' + (_narrow ? _cut : '') + '">' + _dot(s) + _hecValueHtml(s) + '</div>';
      };
      // (where the values go along their row: align — left, the default, center, right)
      var _justify = { center: 'space-evenly', right: 'flex-end' }[v.align] || 'space-between';
      var html = '', st = v.states || [];
      if (st.length && _narrow && st.length > 1) {
        html += '<div class="hec-states" style="display:flex;justify-content:' + _justify + ';align-items:center;gap:8px">' + state(st[0], '2.2em') +
          '<div style="display:flex;flex-direction:column;align-items:flex-end;min-width:0">' + st.slice(1).map(function (s) { return state(s, '1.3em'); }).join('') + '</div></div>';
      } else if (st.length) {
        html += '<div class="hec-states" style="display:flex;justify-content:' + _justify + ';align-items:center;flex-wrap:wrap;gap:4px 16px">' + st.map(function (s) { return state(s, '2.2em'); }).join('') + '</div>';
      }
      (v.stats || []).forEach(function (x) {
        var _aligns = x.cells.length === 1 ? ['left'] : x.cells.length === 2 ? ['left', 'right'] : ['left', 'center', 'right'];
        html += (x.name !== null && x.name !== undefined ? '<div' + (_narrow ? ' class="hec-cut"' : '') + ' style="margin-top:6px;color:' + x.color + ';' +
                  (_narrow ? 'font-size:0.85em;' + _cut : '') + '">' + x.name + '</div>' : '') +
          '<div class="hec-stats" data-curve="' + x.curve + '" data-key="' + x.key + '" style="display:flex;justify-content:space-between;gap:8px;margin-top:4px' + (_narrow ? ';font-size:0.85em' : '') + '">' +
          x.cells.map(function (c, i) {
            return '<div class="hec-stat" data-stat="' + c.stat + '" style="text-align:' + _aligns[i] + '"><div style="font-weight:600">' + c.label + '</div><div>' + c.value + '</div>' +
              (c.time ? '<div style="opacity:0.8">' + c.time + '</div>' : '') + '</div>';
          }).join('') + '</div>';
      });
      _el.innerHTML = html;
      // (their size: fontSize, a percentage; an element given with them — an icon — at the
      // end of their row)
      _el.style.fontSize = v.fontSize > 0 ? v.fontSize + '%' : '';
      var _row = _el.querySelector('.hec-states');
      if (v.icon && _row) { v.icon.style.marginLeft = v.icon.style.marginLeft || '0.6em'; _row.appendChild(v.icon); }
      me._hecShowHoveredValue(me._hecHoverDot || null);
    },

    // The point a hover is on (hecHoverDot) shown over the chart in its curve's place, with
    // its time (hecSetValues' format) — el null: the values now back
    _hecShowHoveredValue: function (el) {
      var _el = this._hecValuesEl, v = this._hecValues;
      if (!_el || !v) return;
      _el.querySelectorAll('.hec-state[data-hec-now]').forEach(function (s) { s.innerHTML = s.getAttribute('data-hec-now'); s.removeAttribute('data-hec-now'); });
      var p = el && this.data.datasets[el._datasetIndex] && this.data.datasets[el._datasetIndex].data[el._index];
      var s = p && typeof v.format === 'function' && _el.querySelector('.hec-state[data-curve="' + el._datasetIndex + '"]');
      if (!s) return;
      s.setAttribute('data-hec-now', s.innerHTML);
      // (a circular curve's value as its labels show it: in [0, circularPeriod))
      var _Q = this.data.datasets[el._datasetIndex].circularPeriod;
      s.innerHTML = _hecValueHtml(v.format(el._datasetIndex, _Q ? Chart.hecCircular.wrap(p.y, _Q) : p.y, p.x));
    },

    // A click on the values over the chart: on a value now, customEvent (zone 'value',
    // curveIndex); on a text cut, shown in full for a while
    _hecOnValuesClick: function (ev) {
      var me = this, s = ev.target.closest && ev.target.closest('.hec-state');
      if (!s) { me._hecRevealValuesCut(ev.target, false); return; }
      if (typeof me.options.customEvent !== 'function') return;
      me.options.customEvent.call(me, { chart: me, gestureType: 'click', zone: 'value', curveIndex: +s.getAttribute('data-curve'),
        legendIndex: -1, yAxisIndex: -1, clientX: ev.clientX, clientY: ev.clientY, event: ev });
    },

    // A text of the values over the chart cut ('…') at target: shown in full in place —
    // kept while hovered (sticky), else for a while; none: the one kept while hovered closes
    _hecRevealValuesCut: function (target, sticky) {
      var _c = target && target.closest && target.closest('.hec-cut');
      if (!_c || _c.scrollWidth <= _c.clientWidth) { if (sticky) Chart.hecUi.closeReveal(this._hecValuesEl, true); return; }
      var r = _c.getBoundingClientRect(), _bSel = this.options.floatingBoundsSelector;
      Chart.hecUi.reveal({ text: _c.textContent, left: r.left, right: r.right, top: r.top, bottom: r.bottom, align: 'left', font: getComputedStyle(_c).font },
        sticky, _c, _bSel && this.canvas && this.canvas.closest ? this.canvas.closest(_bSel) : null);
    },

    // ── Hover and the tooltip mode: the dot of the value hovered, the samples shown, the tooltip ended ──

    // A click or a tap — released without a drag, a pinch or a long press; never a press
    // alone, a swipe (a scroll or a move of the time) or a pinch. With hover.activateOnContact:
    // on a series — the curve nearest, by the picking rule (_hecCurveAt), not necessarily on
    // one of its points; else the bar, the timeline's or arrowline's segment nearest
    // (_hecElementAt): its dataset — that series joins the tooltip mode (several can be in
    // it), the tooltip opened on the element pointed at (_hecHoverElements: none far from
    // every element); beside or between them, nothing changes; anywhere else, the mode ends.
    // Applied by Controller.handleEvent, right after.
    _hecTap: function (e) {
      var me = this, ho = me.options.hover;
      var _at = e.x !== null && e.y !== null;
      me._hecTapped = true;
      if (ho.activateOnContact === true) {
        var _cz = _at ? me._hecContactAt(e.x, e.y).zone : null;
        // (about halfway between a label and what's drawn: nothing changes)
        if (_cz === 'between') return;
        if (!_at || _cz !== 'plot') {
          me._hecEndTooltipMode();
          me.active = [];
          return;
        }
        // (the series clicked: the curve nearest, else the bar, the segment nearest — its row)
        var _ci = me._hecCurveAt(e.x, e.y);
        if (_ci === -1) { var _hit = me._hecElementAt(e.x, e.y); if (_hit) _ci = _hit._datasetIndex; }
        var _curves = me._hecTooltipCurves || [];
        if (_ci >= 0) {
          if (_curves.indexOf(_ci) < 0) _curves.push(_ci);
          me._hecTooltipCurves = _curves;
          me._hecTooltipMode = true;
          me.active = me._hecHoverElements(e);
          me._hecLastHitXY = { x: e.x, y: e.y };
          // (a click does what a hover does — for a pointer without hover: the dot of the
          // value nearest it, unless it's the tooltip's point)
          if (ho.dotOnHover) me._hecUpdateHoverDot(e);
          return;
        }
        // (beside or between the series)
        if (ho.dotOnHover) me._hecUpdateHoverDot(e);
        return;
      }
      me._hecTooltipMode = true;
      var _el = _at ? me._hecElementAt(e.x, e.y) : null;
      me.active = _el ? [_el] : [];
      me._hecLastHitXY = _at ? { x: e.x, y: e.y } : undefined;
    },

    // Whether a dataset shown — a curve, bars, a timeline's or an arrowline's row — opens its
    // tooltip on a hover: its tooltip behavior (hecTooltip) 'nearest', 'mixed' or 'all'
    _hecHasHoverTooltips: function () {
      var me = this;
      return (me.data.datasets || []).some(function (ds, i) {
        return me.isDatasetVisible(i) && (ds.hecTooltip === 'nearest' || ds.hecTooltip === 'mixed' || ds.hecTooltip === 'all');
      });
    },

    // The elements a tooltip shows at this point — a curve's points (values drawn, never its
    // path between them), bars, a timeline's or an arrowline's segments: every dataset alike.
    // The first: the element pointed at (_hecPointAt), among those of the datasets that can
    // show it — each one's tooltip behavior (the dataset option hecTooltip): 'nearest', 'mixed'
    // and 'all' ones, and those a click selected ('selected', 'mixed': the tooltip mode) —;
    // none: nothing shown. Then, on each other dataset that shows it — selected ('selected',
    // 'mixed'), or every one with 'all' —, its element at that one's time, within the
    // picking margin along the time axis (_hecElementAtTime) — with tooltips.hecFirstOnly,
    // the first one alone
    _hecHoverElements: function (e) {
      var me = this;
      var _sel = me._hecTooltipMode ? (me._hecTooltipCurves || []) : [];
      var _mode = function (i) { return me.data.datasets[i].hecTooltip || 'selected'; };
      var _at = e && e.x !== null && e.y !== null && me._hecContactAt(e.x, e.y).zone === 'plot';
      var _first = _at ? me._hecPointAt(e.x, e.y, function (i) { return _mode(i) !== 'selected' || _sel.indexOf(i) >= 0; }) : null;
      if (!_first) return [];
      if (me.options.tooltips && me.options.tooltips.hecFirstOnly) return [_first];
      var _fi = _first._datasetIndex, _v = _first._view, _els = [_first];
      // (the first one's time: a point's, a box's middle)
      var _x = me.getDatasetMeta(_fi).dataset ? _v.x : (function (b) { return (b.l + b.r) / 2; })(_hecElementBox(_v));
      (me.data.datasets || []).forEach(function (ds, i) {
        if (i === _fi || !me.isDatasetVisible(i)) return;
        var m = _mode(i), _selected = _sel.indexOf(i) >= 0;
        if (!(m === 'all' || ((m === 'selected' || m === 'mixed') && _selected))) return;
        var el = me._hecElementAtTime(i, _x);
        if (el) _els.push(el);
      });
      return _els;
    },

    // The value a hover — or a click, for a pointer without hover — shows the dot of
    // (hecHoverDot), a discreet guide to where the real values are: the curve the pointer is
    // on, by the picking rule (_hecCurveAt, along its drawn path), and its value nearest the
    // pointer on the curve, however far (_hecNearestOnCurve); none on the tooltip's own point
    // (drawn larger, me.active), on a curve showing its points, or between two curves — e
    // null: none
    _hecUpdateHoverDot: function (e) {
      var me = this, el = null;
      if (e && e.x !== null && e.y !== null && !me._hecShowSamples) {
        var _i = me._hecCurveAt(e.x, e.y);
        if (_i >= 0 && !(me.data.datasets[_i].pointRadius > 0)) el = me._hecNearestOnCurve(_i, e.x, e.y);
        if (el && (me.active || []).indexOf(el) >= 0) el = null;
      }
      if (el === (me._hecHoverDot || null)) return;
      me._hecHoverDot = el;
      // (on the chart's overlay: the chart itself never drawn again for it)
      _hecPaintOverlay(me);
      // (the values over the graph: the hovered one's in its curve's place — _hecShowHoveredValue)
      me._hecShowHoveredValue(el);
    },

    // Shows or hides every sample of the curves (see the hecShowSamples plugin): on while
    // the pointer moves over the chart with Alt (Option) held, off when it moves without,
    // or leaves the chart
    _hecSetShowSamples: function (on) {
      if (!!this._hecShowSamples === on) return;
      this._hecShowSamples = on;
      this.update();
    },

    // The hover over the chart ended (the pointer left the canvas, or a pen stopped hovering
    // — hecUi.penHover): nothing it showed stays — the hover dot, the tooltip and its mode,
    // a text shown in full, the Y labels shown on a hover, Alt's samples, a label's message
    _hecHoverLeft: function () {
      var me = this;
      me.active = [];
      me._hecLastHitXY = undefined;
      me._hecEndTooltipMode();
      me._hecUpdateHoverDot(null);
      me._hecUpdateReveal(null);
      me._hecSetLabelsHovered(null);
      me._hecSetPointerOver(false);
      me._hecForgetPointerDir();
      me._hecSetShowSamples(false);
      if (me.tooltip) me.tooltip._hecCloseTooltip();
      Chart.hecUi.closeMessage(me.canvas);
      me._hecHasMoved = false;
    },

    // The tooltip mode ends: no curve in it any more
    _hecEndTooltipMode: function () {
      this._hecTooltipMode = false;
      this._hecTooltipCurves = null;
    },

    // The tooltip opened at time t (ms) — the cursor line of another chart (hecCursorLine) —:
    // each dataset shown, its element at that time (_hecElementAtTime: within the picking
    // margin), the first one alone with tooltips.hecFirstOnly; none there: closed
    hecShowTooltipAt: function (t) {
      var me = this, _ts = _hecTimeScale(me);
      if (!_ts || !me.tooltip) return;
      var _x = _ts.getPixelForOffset(t), _els = [];
      (me.data.datasets || []).forEach(function (ds, i) {
        if (!me.isDatasetVisible(i)) return;
        var el = me._hecElementAtTime(i, _x);
        if (el) _els.push(el);
      });
      if (me.options.tooltips && me.options.tooltips.hecFirstOnly) _els = _els.slice(0, 1);
      // (the same elements as shown: nothing to do — else the tooltip alone, the chart not
      // drawn again: its floating element as Tooltip.draw puts it)
      var _was = me.tooltip._active || [];
      if (_was.length === _els.length && _was.every(function (e, i) { return e === _els[i]; })) return;
      me._hecTooltipAt = _els.length > 0;
      me.tooltip._active = _els;
      me.tooltip.update(true, true);
      me.tooltip.pivot();
      me._hecHoverChanged();
    },

    // What follows the pointer shown as it is now — the elements hovered changed: the elements
    // highlighted (me.active) on the chart's overlay, the tooltip in its floating element —, the
    // chart itself never drawn again for it (its points never restyled: see updateHoverStyle)
    _hecHoverChanged: function () {
      var me = this;
      _hecPaintOverlay(me);
      if (me.tooltip) { me.tooltip.transition(1); me.tooltip.draw(); }
    },

    // (the elements hovered never restyled: their hover look drawn on the chart's overlay —
    // _hecPaintOverlay —, the chart never drawn again for a hover)
    updateHoverStyle: function () {},

    // The tooltip closed at once and its mode ended, the point it showed back to its normal
    // look, no hover dot — a menu opens over the card: nothing of the tooltip stays over it
    hecEndTooltip: function () {
      var me = this;
      // (the overlay painted again only when a point was shown highlighted — a tooltip or a
      // hover over it: nothing shown, nothing painted — the hover dot by _hecUpdateHoverDot itself)
      var _shown = !!(me.active && me.active.length);
      me._hecTooltipAt = false;
      me._hecEndTooltipMode();
      me._hecUpdateHoverDot(null);
      me.active = [];
      me.lastActive = [];
      me._hecLastHitXY = undefined;
      if (me.tooltip) {
        me.tooltip._active = [];
        me.tooltip.update(true);
        // (removed at once, not faded out: nothing of it over the menu)
        if (me.tooltip._hecHoverTooltipEl) Chart.hecUi.closeFloating(me.tooltip._hecHoverTooltipEl);
      }
      if (_shown) _hecPaintOverlay(me);
    },

    // Ends the hover: the highlighted points gone from the overlay, and the tooltip closes —
    // when the tooltip fades out by itself. A move or a contact on a point opens them again,
    // as before.
    _hecEndHover: function () {
      var me = this;
      if (!me.active || !me.active.length) return;
      me.active = [];
      me.lastActive = [];
      if (me.tooltip) {
        me.tooltip._active = [];
        me.tooltip.update(true);
      }
      me._hecHoverChanged();
    },

    // ── A drag: its target, its feedback (ghost, insertion marker, drop target), the zoom selection ──

    // This chart, or the other one of its dragScope, whose canvas is at a client position
    // (null over none) — the target of a drag
    _hecChartAt: function (clientX, clientY) {
      if (this.canvas) {
        var _r = this.canvas.getBoundingClientRect();
        if (clientX >= _r.left && clientX <= _r.right && clientY >= _r.top && clientY <= _r.bottom) return this;
      }
      return this._hecFindInstanceAt(clientX, clientY);
    },

    // Cross-graph scan — finds whichever OTHER Chart instance's canvas
    // contains this client position, or null: for the move handle's reorder
    // target and the legend's or a timeline's dragovergraph alike, each doing
    // its own with the result (draw directly vs. dispatch customEvent).
    _hecFindInstanceAt: function (clientX, clientY) {
      var me = this;
      if (!Chart.instances) return null;
      for (var _cid in Chart.instances) {
        var _other = Chart.instances[_cid];
        // (options.dragScope: a drag only reaches the charts that share it — those
        // of the same card, not another one on the same page)
        if (_other === me || !_other.canvas || _other.options.dragScope !== me.options.dragScope) continue;
        var _r = _other.canvas.getBoundingClientRect();
        if (clientX >= _r.left && clientX <= _r.right && clientY >= _r.top && clientY <= _r.bottom) {
          return _other;
        }
      }
      return null;
    },

    // Find the best legend-item insertion point near (cx, cy), from legendHitBoxes
    // (this chart's own data) — the one implementation, also used by the card to
    // place a dropped curve (see Chart Custom.js.md §4). With target=false,
    // just identifies which label is being grabbed (source lookup). With
    // target=true, additionally computes the insertion marker's position
    // (midpoint between neighboring labels, or a fixed margin at either
    // end) and detects a would-be no-op move.
    _hecFindLegendLabel: function (cx, cy, excludeIdx, target) {
      var me = this;
      var hitBoxes = me.legend && me.legend.legendHitBoxes;
      if (!hitBoxes || hitBoxes.length === 0) return null;

      if (me.legend._hecColumn) return me._hecFindColumnLabel(cx, cy, excludeIdx, target);
      var lines = [];
      for (var i = 0; i < hitBoxes.length; i++) {
        if (target && i === excludeIdx) continue;
        var b = hitBoxes[i];
        var line = null;
        for (var li2 = 0; li2 < lines.length; li2++) {
          if (Math.abs(lines[li2].top - b.top) <= 4) { line = lines[li2]; break; }
        }
        if (!line) { line = { top: b.top, height: b.height, items: [] }; lines.push(line); }
        line.items.push({ b: b, i: i });
      }
      if (lines.length === 0) return null;

      var closestLine = null, closestDistY = Infinity;
      for (var lj = 0; lj < lines.length; lj++) {
        var midY = lines[lj].top + lines[lj].height / 2;
        var dist = Math.abs(cy - midY);
        if (dist < closestDistY) { closestDistY = dist; closestLine = lines[lj]; }
      }
      if (!closestLine) return null;
      if (cy < closestLine.top || cy > closestLine.top + closestLine.height) return null;

      var firstItem = closestLine.items[0], lastItem = closestLine.items[0];
      for (var ii = 1; ii < closestLine.items.length; ii++) {
        if (closestLine.items[ii].b.left < firstItem.b.left) firstItem = closestLine.items[ii];
        if (closestLine.items[ii].b.left + closestLine.items[ii].b.width > lastItem.b.left + lastItem.b.width) lastItem = closestLine.items[ii];
      }
      var lineLeft = firstItem.b.left;
      var lineRight = lastItem.b.left + lastItem.b.width;
      if (cx < lineLeft) {
        var tolLeft = Math.min(firstItem.b.width / 2, 50);
        if (lineLeft - cx > tolLeft) return null;
      } else if (cx > lineRight) {
        var tolRight = Math.min(lastItem.b.width / 2, 50);
        if (cx - lineRight > tolRight) return null;
      }

      var closest = null, closestDistX = Infinity;
      for (var ik = 0; ik < closestLine.items.length; ik++) {
        var _b = closestLine.items[ik].b;
        var _midX = _b.left + _b.width / 2;
        var _d = Math.abs(cx - _midX);
        if (_d < closestDistX) { closestDistX = _d; closest = closestLine.items[ik]; }
      }
      if (!closest) return null;

      var insertBefore = cx < closest.b.left + closest.b.width / 2;

      if (!target) {
        return { idx: closest.i };
      }

      var MARGIN = 6;
      var markerX;
      if (insertBefore) {
        var leftNeighbor = null;
        for (var il = 0; il < closestLine.items.length; il++) {
          var _it = closestLine.items[il];
          if (_it.i !== closest.i && _it.b.left + _it.b.width <= closest.b.left) {
            if (!leftNeighbor || _it.b.left > leftNeighbor.b.left) leftNeighbor = _it;
          }
        }
        markerX = leftNeighbor ? (leftNeighbor.b.left + leftNeighbor.b.width + closest.b.left) / 2 : closest.b.left - MARGIN;
      } else {
        var rightNeighbor = null;
        for (var ir = 0; ir < closestLine.items.length; ir++) {
          var _it2 = closestLine.items[ir];
          if (_it2.i !== closest.i && _it2.b.left >= closest.b.left + closest.b.width) {
            if (!rightNeighbor || _it2.b.left < rightNeighbor.b.left) rightNeighbor = _it2;
          }
        }
        markerX = rightNeighbor ? (closest.b.left + closest.b.width + rightNeighbor.b.left) / 2 : closest.b.left + closest.b.width + MARGIN;
      }

      var tgt = closest.i, src = excludeIdx, insertAt;
      if (tgt > src) insertAt = insertBefore ? tgt - 1 : tgt;
      else insertAt = insertBefore ? tgt : tgt + 1;
      if (insertAt === src) return null;

      return { idx: closest.i, insertBefore: insertBefore, markerX: markerX, markerY: closestLine.top, markerH: closestLine.height };
    },

    // _hecFindLegendLabel for a legend in a column (Chart.hecDrawLegendColumn): the label of
    // the row nearest cy, within the column; the insertion marker, horizontal, between rows
    _hecFindColumnLabel: function (cx, cy, excludeIdx, target) {
      var lg = this.legend, hb = lg.legendHitBoxes, rows = [];
      if (cx < lg.left - 6 || cx > lg.right + 6) return null;
      for (var i = 0; i < hb.length; i++) if (hb[i].width > 0 && !(target && i === excludeIdx)) rows.push({ b: hb[i], i: i });
      if (!rows.length) return null;
      var near = rows[0];
      rows.forEach(function (r) { if (Math.abs(cy - (r.b.top + r.b.height / 2)) < Math.abs(cy - (near.b.top + near.b.height / 2))) near = r; });
      var _first = rows[0].b.top, _last = rows[rows.length - 1].b.top + rows[rows.length - 1].b.height;
      if (cy < _first - near.b.height || cy > _last + near.b.height) return null;
      if (!target) return { idx: near.i };
      var insertBefore = cy < near.b.top + near.b.height / 2;
      var _k = rows.indexOf(near), _next = insertBefore ? rows[_k - 1] : rows[_k + 1];
      var markerY = insertBefore ? ( _next ? (_next.b.top + _next.b.height + near.b.top) / 2 : near.b.top - 2 )
                                 : ( _next ? (near.b.top + near.b.height + _next.b.top) / 2 : near.b.top + near.b.height + 2 );
      var tgt = near.i, src = excludeIdx, insertAt;
      if (tgt > src) insertAt = insertBefore ? tgt - 1 : tgt;
      else insertAt = insertBefore ? tgt : tgt + 1;
      if (insertAt === src) return null;
      return { idx: near.i, insertBefore: insertBefore, horizontal: true, markerX: lg.left, markerY: markerY, markerW: lg.right - lg.left };
    },

    // The insertion marker of a legend label found (_hecFindLegendLabel): vertical between
    // two labels in a row, horizontal between two rows of a column
    _hecShowLegendMarker: function (found, color) {
      var _r = this.canvas.getBoundingClientRect();
      if (found.horizontal) this._hecShowInsertionMarker(_r.left + found.markerX, _r.top + found.markerY, found.markerW, 3, true, color);
      else this._hecShowInsertionMarker(_r.left + found.markerX + 2, _r.top + found.markerY, 3, found.markerH, false, color);
    },

    // Drag ghost — a small floating label that follows the pointer during a
    // legend/label/handle drag, showing what's being moved. Every value it needs
    // (text, size, color) comes from this chart's own data — the card hands
    // nothing over.
    // position:fixed on document.body (not the canvas's own parent) since the
    // ghost must follow the pointer anywhere on screen, not stay confined to
    // the chart's own bounds. Gated by options.dragGhostEnabled, on by default.
    _hecShowDragGhost: function (text, width, height, clientX, clientY, anchor, color) {
      if (this.options.dragGhostEnabled === false) return;
      this._hecDestroyDragGhost();
      var _el = document.createElement('div');
      _el.id = '_hec_ghost';
      var _transform = anchor === 'topleft' ? 'translate(-9px,-18px)' : 'translate(-50%,-50%)';
      var _borderColor = color || 'var(--primary-color,#03a9f4)';
      _el.style.cssText = 'position:fixed;pointer-events:none;z-index:9999;opacity:0.65;' +
        'background:var(--card-background-color,#fff);border:2px solid ' + _borderColor + ';' +
        'border-radius:4px;padding:2px 8px;font-size:12px;white-space:nowrap;' +
        'box-shadow:0 2px 8px rgba(0,0,0,0.25);transform:' + _transform + ';' +
        'width:' + width + 'px;height:' + height + 'px;display:flex;align-items:center;justify-content:center;' +
        'overflow:hidden;text-overflow:ellipsis;';
      _el.textContent = text || '';
      document.body.appendChild(_el);
      this._hecDragGhostEl = _el;
      this._hecMoveDragGhost(clientX, clientY);
    },

    _hecMoveDragGhost: function (clientX, clientY) {
      var _el = this._hecDragGhostEl;
      if (_el) { _el.style.left = clientX + 'px'; _el.style.top = clientY + 'px'; }
    },

    _hecDestroyDragGhost: function () {
      if (this._hecDragGhostEl) { this._hecDragGhostEl.remove(); this._hecDragGhostEl = null; }
    },

    // Insertion marker — the small arrow-tipped line shown at a potential drop
    // position during a legend/label/handle drag. A single global element (not
    // per-chart) via Chart.prototype — only one drag can be in progress across
    // all charts at once.
    // (chain: a chain icon in its middle — a graph dropped into a group of linked graphs)
    _hecShowInsertionMarker: function (x, y, width, height, horizontal, color, chain) {
      if (this.options.dragGhostEnabled === false) return;
      var _el = document.getElementById('_hec_insert');
      if (!_el) {
        _el = document.createElement('div');
        _el.id = '_hec_insert';
        document.body.appendChild(_el);
      }
      var _c = color || 'var(--primary-color,#03a9f4)';
      if (horizontal) {
        _el.style.cssText = 'position:fixed;pointer-events:none;z-index:9999;' +
          'left:' + x + 'px;top:' + (y - 1) + 'px;width:' + width + 'px;height:3px;' +
          'background:' + _c + ';border-radius:2px;';
        _el.innerHTML = '<div style="position:absolute;left:-8px;top:-4px;width:0;height:0;' +
          'border-top:5px solid transparent;border-bottom:5px solid transparent;' +
          'border-left:8px solid ' + _c + ';"></div>' +
          ( chain ? '<div style="position:absolute;left:50%;top:1px;transform:translate(-50%,-50%);display:flex;padding:2px;border-radius:' + CTRL_H / 2 + 'px;background:' + _c + ';">' +
                    '<svg width="' + CHAIN_W + '" height="' + CHAIN_H + '" viewBox="2.75 2.25 18.5 19.5"><path fill="var(--text-primary-color,#fff)" d="' + CHAIN_PATH + '"/></svg></div>' : '' );
      } else {
        var _h15 = Math.round(height * 1.5);
        var _yOff = Math.round((height - _h15) / 2);
        _el.style.cssText = 'position:fixed;pointer-events:none;z-index:9999;' +
          'left:' + (x - 6) + 'px;top:' + (y + _yOff) + 'px;width:3px;height:' + _h15 + 'px;' +
          'background:' + _c + ';border-radius:2px;';
        _el.innerHTML = '<div style="position:absolute;top:-2px;left:-4px;width:0;height:0;' +
          'border-left:5px solid transparent;border-right:5px solid transparent;' +
          'border-top:5px solid ' + _c + ';"></div>';
      }
    },

    _hecHideInsertionMarker: function () {
      var _el = document.getElementById('_hec_insert');
      if (_el) _el.remove();
    },

    // Drop-target highlight — an outline around this chart's own canvas wrapper while
    // a compatible/incompatible drag hovers over it (Chart.hecUi.outline).
    _hecHighlightDropTarget: function (valid) {
      this._hecClearDropHighlight();
      var _wrapper = this.canvas && this.canvas.parentNode;
      if (!_wrapper) return;
      Chart.hecUi.outline(_wrapper, valid);
      this._hecHighlightEl = _wrapper;
    },

    _hecClearDropHighlight: function () {
      Chart.hecUi.clearOutline(this._hecHighlightEl);
      this._hecHighlightEl = null;
    },

    // Zoom-rectangle selection overlay — pure geometry, no knowledge of
    // startTime/endTime needed (that conversion stays the card's own
    // responsibility, since the resulting time range is shared across every
    // graph, not just this one).
    // The axes the elastic box zooms (options.zoomBoxAxes): 'x' the time, 'y' the Y axes,
    // 'xy' (the default) both
    _hecZoomBoxAxes: function () {
      var a = this.options.zoomBoxAxes;
      return a === 'x' || a === 'y' ? a : 'xy';
    },

    // The elastic box (zoomBox) from (x0, y0) to (x1, y1), canvas-relative
    _hecShowZoomSelection: function (x0, y0, x1, y1) {
      if (!this.canvas || !this.chartArea) return;
      var _el = this._hecZoomSelectionEl;
      if (!_el) {
        _el = document.createElement('canvas');
        _el.style.cssText = 'position:absolute;pointer-events:none;';
        this.canvas.parentNode.insertBefore(_el, this.canvas);
        this._hecZoomSelectionEl = _el;
      }
      // (the canvas' own resolution, at its CSS size: drawn in CSS pixels times _r)
      _el.width = this.canvas.width;
      _el.height = this.canvas.height;
      _el.style.width = this.canvas.offsetWidth + 'px';
      _el.style.height = this.canvas.offsetHeight + 'px';
      var _ctx = _el.getContext('2d');
      _ctx.clearRect(0, 0, _el.width, _el.height);
      var _cs = getComputedStyle(this.canvas.parentNode || this.canvas);
      var _themeColor = _cs.getPropertyValue('--secondary-text-color').trim() || '#888';
      var _r = this.canvas.width / (this.canvas.offsetWidth || this.canvas.width);
      var _x = Math.min(x0, x1) * _r, _y = Math.min(y0, y1) * _r, _w = Math.abs(x1 - x0) * _r, _h = Math.abs(y1 - y0) * _r;
      _ctx.globalAlpha = 0.13;
      _ctx.fillStyle = _themeColor;
      _ctx.fillRect(_x, _y, _w, _h);
      _ctx.globalAlpha = 0.6;
      _ctx.strokeStyle = _themeColor;
      _ctx.lineWidth = _r;
      _ctx.strokeRect(_x + _r / 2, _y + _r / 2, Math.max(0, _w - _r), Math.max(0, _h - _r));
    },

    // Every value Y axis zoomed to the values between two heights (canvas-relative), its
    // lock engaged (_hecSetYRanges) — the elastic box's
    _hecZoomYTo: function (y0, y1) {
      var _lo = Math.max(y0, y1), _hi = Math.min(y0, y1);
      this._hecSetYRanges(this._hecValueYAxes().map(function (a) {
        var _log = a.opts.type === 'logarithmic', _v = function (y) { var v = a.scale.getValueForPixel(y); return _log ? Math.log10(Math.max(v, 1e-12)) : v; };
        return [_v(_lo), _v(_hi)];
      }));
    },

    _hecHideZoomSelection: function () {
      if (this._hecZoomSelectionEl) { this._hecZoomSelectionEl.remove(); this._hecZoomSelectionEl = null; }
    },

    // ── The elements laid over the canvas (touch zones, relays) ──

    // Places el next to this chart's canvas, in the canvas's own parent (made a
    // positioned container if it isn't one yet) — shared by every element below
    // that's laid over the chart: lock icon, move handle, touch zones.
    _hecAttachToCanvasParent: function (el) {
      var _parent = this.canvas && this.canvas.parentNode;
      if (!_parent) return null;
      if (getComputedStyle(_parent).position === 'static') _parent.style.position = 'relative';
      // (the icons' z-index only orders them within the chart: the chart as a whole stays
      // under what covers it — a sticky toolbar, the page's header — when it's scrolled
      // there, as its canvas does)
      _parent.style.isolation = 'isolate';
      if (el.parentNode !== _parent) _parent.appendChild(el);
      return _parent;
    },

    // A touch zone laid over part of the chart (see "The touch-action workaround" in
    // Chart Custom.js.md): created once and kept under this[key], it relays every
    // pointer event it gets to the canvas, so the gesture detector still does 100% of
    // the work — only its touch-action differs from the canvas's. Single place for the
    // Y axis zone, the legend / label column zones and the lock+handle zone.
    _hecTouchOverlay: function (key, cursor) {
      var me = this;
      var _el = me[key];
      if (!_el) {
        _el = document.createElement('div');
        _el.style.cssText = 'position:absolute;z-index:0;cursor:' + cursor + ';';
        var _forward = function (ev) {
          // A press here keeps the browser's default actions to itself: with a mouse or pen, no text selection (dragging
          // out of the zone would leave one behind on the page, and the next press on
          // it would start the browser's own drag-and-drop instead — a pointercancel
          // that lost the drag); on touch, no focus change by the emulated mouse
          // events (the click that follows a long-press would otherwise take the focus
          // away from the curve menu it just opened, closing it). Scrolling isn't one of
          // these: on touch it's only ever governed by touch-action.
          if (ev.type === 'pointerdown' || ev.type === 'contextmenu') ev.preventDefault();
          // (leaving it for the canvas or another of its zones isn't leaving the graph)
          if (ev.type === 'pointerout' && me._hecInGraph(ev.relatedTarget)) return;
          me.canvas.dispatchEvent(new PointerEvent(ev.type, ev));
        };
        ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerout', 'contextmenu'].forEach(function (t) {
          _el.addEventListener(t, _forward);
        });
        hecKeepTouches(_el);
        _el._hecChart = me;
        me[key] = _el;
      }
      me._hecAttachToCanvasParent(_el);
      return _el;
    },

    // Dynamic touch-blocking for the canvas (the curves: a tap then drag pans the time) and
    // the overlays for the legend (line/bar) and label column (timeline/arrowline).
    // Mouse/pen: touch-action is irrelevant to them, drag always works via
    // the movement past the slop, same as everywhere else.
    // Touch: touch-action:none is only applied while me._hecTouchClickArmed (a tap, for the
    // long-press duration) or me._hecTouchDragAllowed is true — set on dblclickdown, wherever
    // (single flags shared by the canvas, the legend and the timeline's labels), cleared on
    // mouseup. The armed window used for the Y-axis zone
    // isn't needed here: touch-action:none set at the FIRST click of the
    // double-click already covers the whole gap up to the second click — once
    // that second mousedown fires (drag can now start), the block is already
    // in effect and stays in effect regardless of whether its own timer would
    // have expired, since the gesture is already underway by then. Same
    // relay-to-canvas pattern as before — Chart.js still does 100% of the
    // actual gesture work.
    _hecUpdateDragTouchOverlays: function () {
      var me = this;
      if (!me.canvas || !me.chartArea) return;

      // (the canvas: a finger's vertical move scrolls the page — except in zoom select mode,
      // where every finger's drag is the elastic box's, and from a tap to the end of the drag
      // that may follow it (a tap then a press and a drag: the time panned, whatever the way
      // the finger goes): the canvas takes the gesture, as a zone does — hecKeepTouches)
      me.canvas.style.touchAction = me.options.zoomSelectMode === true || me._hecTouchClickArmed || me._hecTouchDragAllowed || me._hecPanArmed ? 'none' : 'pan-y';
      if (!me._hecCanvasTouchesKept) { hecKeepTouches(me.canvas); me._hecCanvasTouchesKept = true; }

      function ensureOverlay(key) {
        var _el = me._hecTouchOverlay(key, 'move');
        _el.style.touchAction = (me._hecTouchDragAllowed || me._hecTouchClickArmed) ? 'none' : '';
        return _el;
      }

      if (me.config.type === 'line' || me.config.type === 'bar') {
        if (me.legend && me.legend.legendHitBoxes && me.legend.legendHitBoxes.length) {
          // Tight bounding box of the actual legend items (legendHitBoxes),
          // not legend.left/right — those describe the full layout box
          // reserved for the legend, which spans the entire chart width for
          // a horizontal/fullWidth legend regardless of how much of it the
          // labels actually occupy.
          var _hb = me.legend.legendHitBoxes;
          var _lgLeft = Infinity, _lgRight = -Infinity, _lgTop = Infinity, _lgBottom = -Infinity;
          for (var _hi = 0; _hi < _hb.length; _hi++) {
            var _b = _hb[_hi];
            if (_b.left < _lgLeft) _lgLeft = _b.left;
            if (_b.left + _b.width > _lgRight) _lgRight = _b.left + _b.width;
            if (_b.top < _lgTop) _lgTop = _b.top;
            if (_b.top + _b.height > _lgBottom) _lgBottom = _b.top + _b.height;
          }
          var _lgMargin = 4;
          var _lg = ensureOverlay('_hecLegendTouchEl');
          _lg.style.left = (me.canvas.offsetLeft + _lgLeft - _lgMargin) + 'px';
          _lg.style.top = (me.canvas.offsetTop + _lgTop - _lgMargin) + 'px';
          _lg.style.width = (_lgRight - _lgLeft + _lgMargin * 2) + 'px';
          _lg.style.height = (_lgBottom - _lgTop + _lgMargin * 2) + 'px';
        }
      } else if (me.config.type === 'timeline' || me.config.type === 'arrowline') {
        var _tl = ensureOverlay('_hecLabelTouchEl');
        _tl.style.left = me.canvas.offsetLeft + 'px';
        _tl.style.top = me.canvas.offsetTop + 'px';
        _tl.style.width = me.chartArea.left + 'px';
        _tl.style.height = me.canvas.offsetHeight + 'px';
      }

      // Grouped lock+handle touch zone — over the lock+handle zone's box
      // (_hecLockAndHandleRect), the handle and the padlock as ONE zone that
      // receives every click/drag and lets the gesture detector's own
      // consumers (lock toggle, graph reorder) sort out what to do with it:
      // a touch contact anywhere on it gets touch-action:none. Neutralized (0×0) when
      // moveHandleVisible is false (only one graph total, per the card) so it
      // can't intercept a contact for a handle the user can't even see —
      // the lock icon itself stays visible/clickable in that case via the
      // canvas's own native handling, just without this overlay's touch
      // workaround (acceptable: with only one graph, there's no handle drag
      // to protect from scroll interference in this zone, only the lock
      // toggle, which doesn't need touch-action changes at all).
      var _moVisible = me.options.moveHandleVisible !== false || !!me._hecHandleButtons();
      var _mo = ensureOverlay('_hecMoveHandleTouchEl');
      _mo.style.left = (me.canvas.offsetLeft + (_moVisible ? me._hecLockAndHandleRect().x : 0)) + 'px';
      _mo.style.top = me.canvas.offsetTop + 'px';
      _mo.style.width = _moVisible ? me._hecLockAndHandleWidth() + 'px' : '0px';
      _mo.style.height = _moVisible ? ( CTRL_TOP + CTRL_H + 4 ) + 'px' : '0px';
      // (with handleButtons, a swipe there is theirs, never the page's)
      if (me._hecHandleButtons()) _mo.style.touchAction = 'none';
    }
  });

  // ── The hover tooltip, shown as a floating element (methods added to Chart.Tooltip) ──

  // (as the page — or anything in it — scrolls: each tooltip open shown or hidden by where its
  // point is now, hecUi.showIfPointShown, once a frame at most)
  var _hecScrollFrame = 0;
  window.addEventListener('scroll', function () {
    if (_hecScrollFrame) return;
    _hecScrollFrame = requestAnimationFrame(function () {
      _hecScrollFrame = 0;
      for (var _id in Chart.instances) {
        var _t = Chart.instances[_id].tooltip, _el = _t && _t._hecHoverTooltipEl;
        if (_el && _el.parentNode) Chart.hecUi.showIfPointShown(_el);
      }
    });
  }, { capture: true, passive: true });

  helpers.extend(Chart.Tooltip.prototype, {
    // Only a gesture (justMoved) opens it; a redraw (a refresh of the data) only updates one
    // shown. onEnd: what goes with it when it ends, whatever ends it (Chart.hecUi.endFloating).
    _hecShowTooltip: function (content, x, y, anchorEl, backgroundColor, borderColor, textColor, caret, justMoved, onEnd) {
      var me = this;
      var _el = this._hecHoverTooltipEl;
      if (!justMoved && !(_el && _el.parentNode)) return;
      // (opened anew: its point not yet seen out of the screen — see hecUi.showIfPointShown)
      if (_el && !_el.parentNode) _el._hecPointOut = false;
      if (!_el) {
        _el = document.createElement('div');
        _el.id = 'hec-tooltip-hover';
        // (its z-index over the chart's own elements only: placed in the chart's box — its
        // anchor's offsetParent, attachFloating —, isolated (_hecAttachToCanvasParent): a card's
        // menu open over the chart covers it)
        _el.style.cssText = 'position:absolute;z-index:9999;pointer-events:none;border-radius:4px;font-size:12px;line-height:1.4;box-shadow:0 2px 6px rgba(0,0,0,0.25);width:max-content;max-width:calc(100vw - 8px);transition:opacity ' + Chart.hecUi.FADE / 1000 + 's ease;opacity:0;';
        this._hecHoverTooltipEl = _el;
      }
      _el._hecOnEnd = onEnd;
      if (!Chart.hecUi.attachFloating(_el, anchorEl)) return;
      _el.style.background = backgroundColor;
      _el.style.border = borderColor ? (borderWidth(caret) + 'px solid ' + borderColor) : 'none';
      _el.style.color = textColor;
      _el.style.padding = '4px 8px';

      // (read before content goes in — a fragment is emptied once appended —, one row
      // after the other: their texts would run into each other)
      var _readingTime = Chart.hecUi.readingTime(typeof content === 'string' ? content
        : content ? Array.prototype.map.call(content.childNodes, function (n) { return n.textContent; }).join(' ') : '');
      _el.innerHTML = '';
      if (typeof content === 'string') {
        _el.appendChild(document.createTextNode(content));
      } else if (content) {
        _el.appendChild(content);
      }

      var _caretEl = null;
      if (caret) {
        var _cs = caret.size, _cr = caret.cornerRadius, _bw = caret.borderWidth;
        _caretEl = document.createElement('div');
        _caretEl.style.cssText = 'position:absolute;width:0;height:0;border:' + _cs + 'px solid transparent;left:auto;right:auto;top:auto;bottom:auto;margin:0;';
        if (caret.yAlign === 'center') {
          _caretEl.style.top = '50%';
          _caretEl.style.marginTop = -_cs + 'px';
          if (caret.xAlign === 'left') { _caretEl.style.left = -(_bw + 8 + _cs - 2) + 'px'; _caretEl.style.borderRightColor = backgroundColor; }
          else { _caretEl.style.right = -(_bw + 8 + _cs - 2) + 'px'; _caretEl.style.borderLeftColor = backgroundColor; }
        } else {
          if (caret.xAlign === 'left') _caretEl.style.left = (_cr - 8) + 'px';
          else if (caret.xAlign === 'right') _caretEl.style.right = (_cr - 8) + 'px';
          else { _caretEl.style.left = '50%'; _caretEl.style.marginLeft = -_cs + 'px'; }
          if (caret.yAlign === 'top') { _caretEl.style.top = -(_bw + 4 + _cs) + 'px'; _caretEl.style.borderBottomColor = backgroundColor; }
          else { _caretEl.style.bottom = -(_bw + 4 + _cs) + 'px'; _caretEl.style.borderTopColor = backgroundColor; }
        }
        _el.appendChild(_caretEl);
      }

      _el.style.display = 'block';
      // (beside the point it shows — caret.x, caret.y —, as Chart.js places its own: by the
      // element's real size, not the one Chart.js measured for its own drawing, which
      // differs, so that it stands as far from the point on either side)
      if (caret && caret.x !== undefined) {
        var _at = backgroundPoint(caret, _el.offsetWidth, _el.offsetHeight);
        x = _at.x; y = _at.y;
      }
      var _origin = (_el.style.position === 'fixed') ? { left: 0, top: 0 } : _el.parentNode.getBoundingClientRect();
      _el.style.left = (x - _origin.left) + 'px';
      _el.style.top = (y - _origin.top) + 'px';
      // (the area to stay in: the card's, if it says which — floatingBoundsSelector)
      var _boundsSel = me._chart && me._chart.options.floatingBoundsSelector;
      Chart.hecUi.clampToViewport(_el, _boundsSel && anchorEl && anchorEl.closest ? anchorEl.closest(_boundsSel) : null);
      // (moved to stay within the card and the screen: its arrow still on the point, within
      // its rounded corners)
      if (_caretEl && caret.x !== undefined) {
        var _box = _el.getBoundingClientRect(), _half = caret.size, _in = caret.cornerRadius + _half;
        var _clampIn = function (v, len) { return Math.max(_in, Math.min(v, len - _in)); };
        if (caret.yAlign === 'center') {
          _caretEl.style.top = (_clampIn(caret.y - _box.top, _box.height) - caret.borderWidth - _half) + 'px';
          _caretEl.style.marginTop = '0px';
        } else {
          _caretEl.style.left = (_clampIn(caret.x - _box.left, _box.width) - caret.borderWidth - _half) + 'px';
          _caretEl.style.right = 'auto';
          _caretEl.style.marginLeft = '0px';
        }
      }
      // (shown only while its point is on the screen — hecUi.showIfPointShown —, checked
      // again as the page scrolls)
      if (caret && caret.x !== undefined) {
        var _ar = anchorEl.getBoundingClientRect();
        _el._hecPoint = { anchor: anchorEl, dx: caret.x - _ar.left, dy: caret.y - _ar.top };
      } else _el._hecPoint = null;
      Chart.hecUi.showIfPointShown(_el);
      Chart.hecUi.armAutoFade(_el, _readingTime, justMoved);

      function borderWidth(_caret) { return _caret ? _caret.borderWidth : 1; }
      // The top-left corner of a box w × h beside the point (c.x, c.y), on the side its
      // alignment says — Chart.js's own rule (getBackgroundPoint in deps/Chart.js)
      function backgroundPoint(c, w, h) {
        var _x = c.x, _y = c.y, _ps = c.size + c.padding, _rp = c.cornerRadius + c.padding;
        if (c.xAlign === 'right') _x -= w; else if (c.xAlign === 'center') _x -= w / 2;
        if (c.yAlign === 'top') _y += _ps; else if (c.yAlign === 'bottom') _y -= h + _ps; else _y -= h / 2;
        if (c.yAlign === 'center') { if (c.xAlign === 'left') _x += _ps; else if (c.xAlign === 'right') _x -= _ps; }
        else if (c.xAlign === 'left') _x -= _rp; else if (c.xAlign === 'right') _x += _rp;
        return { x: _x, y: _y };
      }
    },

    // Generic early-close: any caller can fade the hover tooltip out immediately
    // (duration 0) — never touches the others.
    _hecCloseTooltip: function () {
      if (this._hecHoverTooltipEl) Chart.hecUi.startFade(this._hecHoverTooltipEl, 0);
    },

    // Renders the tooltip as a floating DOM element instead of drawing on the canvas
    // — the on-canvas draw is hard-clipped to its own graph's canvas, so a short
    // graph or one near a viewport edge would truncate the tooltip with no way to fix
    // that from within canvas drawing. Called from draw() below in place of the old
    // on-canvas path. A pure consumer of _hecShowTooltip/_hecCloseTooltip: builds its
    // own structured content and knows its own early-close conditions (disabled,
    // no content) — the generic function knows neither.
    _hecRenderFloatingTooltip: function () {
      var _vm = this._view;

      var _justMoved = !!(_vm && _vm.hecJustMoved);
      if (_vm) _vm.hecJustMoved = false;

      // (none while the elastic box is drawn: _hecBoxing)
      if (!this._options.enabled || this._chart._hecBoxing || !_vm || _vm.tooltipActive !== true) {
        this._hecCloseTooltip();
        return;
      }
      // A model left half-built by a throw inside Tooltip.update() can still read
      // tooltipActive === true with its text arrays missing — treat it as empty.
      var _complete = _vm.title && _vm.beforeBody && _vm.body && _vm.afterBody;
      var _hasContent = _complete && (_vm.title.length || _vm.beforeBody.length || _vm.body.length || _vm.afterBody.length);
      if (!_hasContent) {
        this._hecCloseTooltip();
        return;
      }

      var _content = document.createDocumentFragment();
      var _addLine = function (text, color, swatch) {
        var _row = document.createElement('div');
        if (color) _row.style.color = color;
        if (swatch) {
          var _sw = document.createElement('span');
          _sw.style.cssText = 'display:inline-block;width:10px;height:10px;margin-right:5px;vertical-align:middle;border-radius:2px;border:1px solid ' + swatch.borderColor + ';background:' + swatch.backgroundColor + ';';
          _row.appendChild(_sw);
        }
        _row.appendChild(document.createTextNode(text));
        _content.appendChild(_row);
      };

      for (var _ti = 0; _ti < _vm.title.length; _ti++) {
        var _row = document.createElement('div');
        _row.style.fontWeight = '600';
        _row.style.marginBottom = '2px';
        _row.style.color = _vm.titleFontColor;
        _row.appendChild(document.createTextNode(_vm.title[_ti]));
        _content.appendChild(_row);
      }
      for (var _bi = 0; _bi < _vm.beforeBody.length; _bi++) _addLine(_vm.beforeBody[_bi]);
      _vm.body.forEach(function (_item, _i) {
        for (var _bj = 0; _bj < _item.before.length; _bj++) _addLine(_item.before[_bj]);
        for (var _lj = 0; _lj < _item.lines.length; _lj++) _addLine(_item.lines[_lj], _vm.labelTextColors[_i], _vm.displayColors ? _vm.labelColors[_i] : null);
        for (var _aj = 0; _aj < _item.after.length; _aj++) _addLine(_item.after[_aj]);
      });
      for (var _ai = 0; _ai < _vm.afterBody.length; _ai++) _addLine(_vm.afterBody[_ai]);

      var _canvasRect = this._chart.canvas.getBoundingClientRect();
      var _chart = this._chart;
      this._hecShowTooltip(
        _content,
        _canvasRect.left + _vm.x, _canvasRect.top + _vm.y,
        this._chart.canvas,
        _vm.backgroundColor, _vm.borderColor, _vm.bodyFontColor,
        { size: _vm.caretSize, xAlign: _vm.xAlign, yAlign: _vm.yAlign, cornerRadius: _vm.cornerRadius, borderWidth: _vm.borderWidth,
          padding: _vm.caretPadding, x: _canvasRect.left + _vm.caretX, y: _canvasRect.top + _vm.caretY },
        _justMoved,
        // (as it ends, the hover ends with it: the highlighted point fades out)
        function () { _chart._hecEndHover(); }
      );
    }
  });
})();

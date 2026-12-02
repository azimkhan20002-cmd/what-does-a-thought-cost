/* Charts drawn by the site itself. Each one is redrawn at the real width of its box,
   so labels stay a readable size on a phone as well as on a wide screen. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC = root.WDTC || {};
  var SVG = 'http://www.w3.org/2000/svg';
  var HEIGHT = 240;
  var MIN_WIDTH = 220;

  function s(tag, attrs, text) {
    var node = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (name) { node.setAttribute(name, attrs[name]); });
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* A box that holds one drawing and redraws it whenever its width changes.
     paint(svg, width, spec) adds the shapes. Returns the element, draw(spec) and destroy(). */
  function responsive(paint) {
    var host = document.createElement('div');
    host.className = 'chart-box';
    var lastSpec = null;
    var lastWidth = 0;

    function width() {
      return Math.max(MIN_WIDTH, Math.floor(host.clientWidth));
    }

    function draw(spec) {
      lastSpec = spec;
      lastWidth = width();
      var svg = s('svg', { width: lastWidth, height: HEIGHT, viewBox: '0 0 ' + lastWidth + ' ' + HEIGHT, 'aria-hidden': 'true', focusable: 'false' });
      paint(svg, lastWidth, spec);
      host.textContent = '';
      host.appendChild(svg);
    }

    var watcher = new ResizeObserver(function () {
      if (lastSpec && width() !== lastWidth) draw(lastSpec);
    });
    watcher.observe(host);

    return { el: host, draw: draw, destroy: function () { watcher.disconnect(); } };
  }

  /* ---------- keeping labels apart ---------- */

  // the heaviest style a chart label uses (see .chart-text in the stylesheet), so a label is never measured too narrow
  var LABEL_FONT = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  var LABEL_RISE = 12;   // how far a label reaches above the line it is written on
  var LABEL_DROP = 4;    // and below it
  var LABEL_GAP = 4;     // clear space kept to the left and right of every label
  var SAMPLE_STEP = 3;   // a line is checked against a label every few pixels along its length
  var ruler = document.createElement('canvas').getContext('2d');

  function textWidth(text) {
    ruler.font = LABEL_FONT;
    return ruler.measureText(text).width;
  }

  /* The room a label takes when written at (x, y), with its clear space. anchor is 'start', 'middle' or 'end'. */
  function labelBox(x, y, text, anchor) {
    var width = textWidth(text);
    var left = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
    return { left: left - LABEL_GAP, right: left + width + LABEL_GAP, top: y - LABEL_RISE, bottom: y + LABEL_DROP };
  }

  function overlaps(a, b) {
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  }

  function within(box, bounds) {
    return box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom;
  }

  /* Does this straight line (in pixels) pass through the box? */
  function crosses(box, line) {
    var steps = Math.max(1, Math.ceil(Math.hypot(line.x2 - line.x1, line.y2 - line.y1) / SAMPLE_STEP));
    for (var i = 0; i <= steps; i += 1) {
      var x = line.x1 + (line.x2 - line.x1) * i / steps;
      var y = line.y1 + (line.y2 - line.y1) * i / steps;
      if (x > box.left && x < box.right && y > box.top && y < box.bottom) return true;
    }
    return false;
  }

  /* Picks a place for a label from candidates listed nearest first: the first one that is inside the drawing,
     clear of everything already placed and not crossed by a line. When no place is that good, a line behind the
     label (labels carry a halo) is accepted before an overlap, and an overlap before leaving the drawing. */
  function choose(candidates, bounds, taken, lines) {
    var inside = candidates.filter(function (place) { return within(place.box, bounds); });
    var clear = inside.filter(function (place) {
      return !taken.some(function (other) { return overlaps(place.box, other); });
    });
    var uncrossed = clear.filter(function (place) {
      return !lines.some(function (line) { return crosses(place.box, line); });
    });
    return uncrossed[0] || clear[0] || inside[0] || candidates[0];
  }

  /* ---------- straight lines on plain axes, with labelled points ---------- */

  var LINE_PAD = { left: 64, right: 18, top: 26, bottom: 40 };
  var AXIS_LABEL_GAP = 14;   // the zero label is left out when it would sit this close to the top or bottom label
  var DOT_ROOM = 7;          // half the room kept free around a point's dot
  var POINT_SIDES = [12, 30]; // how far to the side of its dot a point's label may start, nearest first
  var ROWS_ABOVE_FIRST = [-8, 19, -24, 35, -40, 51, -56, 67]; // label rows around a point, nearest first
  var ROWS_BELOW_FIRST = [19, -8, 35, -24, 51, -40, 67, -56];
  var LINE_SPOTS = [1, 0.8, 0.6, 0.4, 0.2];          // places along a line for its label, the far end first
  var LINE_ROWS = [-8, 18];                          // just above the line, or just below it

  /* spec: { xMax, yMin, yMax, xTitle, xText(v), yText(v), zeroLine,
             lines: [{ from: [x, y], to: [x, y], kind, label }],
             points: [{ x, y, label, kind, below }] }  (below: try under the point first) */
  function lineChart() {
    return responsive(function (svg, width, spec) {
      var pad = LINE_PAD;
      var innerWidth = width - pad.left - pad.right;
      var innerHeight = HEIGHT - pad.top - pad.bottom;
      var ySpan = spec.yMax - spec.yMin || 1;
      function px(x) { return pad.left + innerWidth * x / spec.xMax; }
      function py(y) { return pad.top + innerHeight * (1 - (y - spec.yMin) / ySpan); }

      svg.appendChild(s('line', { class: 'chart-axis', x1: pad.left, y1: pad.top, x2: pad.left, y2: pad.top + innerHeight }));
      svg.appendChild(s('line', { class: 'chart-axis', x1: pad.left, y1: pad.top + innerHeight, x2: width - pad.right, y2: pad.top + innerHeight }));
      svg.appendChild(s('text', { class: 'chart-text', x: pad.left - 8, y: py(spec.yMax) + 4, 'text-anchor': 'end' }, spec.yText(spec.yMax)));
      svg.appendChild(s('text', { class: 'chart-text', x: pad.left - 8, y: py(spec.yMin) + 4, 'text-anchor': 'end' }, spec.yText(spec.yMin)));
      // the numbers and title under the plot; point labels may share that strip but must keep clear of them
      var under = [
        { x: pad.left, y: HEIGHT - 22, anchor: 'start', text: spec.xText(0), classes: 'chart-text' },
        { x: width - pad.right, y: HEIGHT - 22, anchor: 'end', text: spec.xText(spec.xMax), classes: 'chart-text' },
        { x: pad.left + innerWidth / 2, y: HEIGHT - 6, anchor: 'middle', text: spec.xTitle, classes: 'chart-text chart-title' }
      ];
      under.forEach(function (label) {
        svg.appendChild(s('text', { class: label.classes, x: label.x, y: label.y, 'text-anchor': label.anchor }, label.text));
      });

      if (spec.zeroLine && spec.yMin < 0 && spec.yMax > 0) {
        svg.appendChild(s('line', { class: 'chart-zero', x1: pad.left, y1: py(0), x2: width - pad.right, y2: py(0) }));
        if (Math.min(py(0) - py(spec.yMax), py(spec.yMin) - py(0)) >= AXIS_LABEL_GAP) {
          svg.appendChild(s('text', { class: 'chart-text', x: pad.left - 8, y: py(0) + 4, 'text-anchor': 'end' }, spec.yText(0)));
        }
      }

      var bounds = { left: pad.left + 2, right: width - 2, top: 0, bottom: HEIGHT - 2 };
      var lines = spec.lines.map(function (line) {
        return { x1: px(line.from[0]), y1: py(line.from[1]), x2: px(line.to[0]), y2: py(line.to[1]) };
      });
      var dots = spec.points.map(function (point) { return { x: px(point.x), y: py(point.y) }; });
      var taken = dots.map(function (dot) {
        return { left: dot.x - DOT_ROOM, right: dot.x + DOT_ROOM, top: dot.y - DOT_ROOM, bottom: dot.y + DOT_ROOM };
      }).concat(under.map(function (label) { return labelBox(label.x, label.y, label.text, label.anchor); }));
      lines.push({ x1: pad.left, y1: pad.top + innerHeight, x2: width - pad.right, y2: pad.top + innerHeight }); // the bottom axis counts as a line too

      function place(x, y, anchor, text) {
        return { x: x, y: y, anchor: anchor, box: labelBox(x, y, text, anchor) };
      }

      function write(spot, text, classes) {
        taken.push(spot.box);
        svg.appendChild(s('text', { class: 'chart-text ' + classes, x: spot.x, y: spot.y, 'text-anchor': spot.anchor }, text));
      }

      spec.lines.forEach(function (line, index) {
        var drawn = lines[index];
        svg.appendChild(s('line', { class: 'chart-line is-' + line.kind, x1: drawn.x1, y1: drawn.y1, x2: drawn.x2, y2: drawn.y2 }));
        if (!line.label) return;
        var candidates = [];
        LINE_SPOTS.forEach(function (share) {
          var x = drawn.x1 + (drawn.x2 - drawn.x1) * share;
          var y = drawn.y1 + (drawn.y2 - drawn.y1) * share;
          LINE_ROWS.forEach(function (row) {
            candidates.push(share === 1 ? place(x - 4, y + row, 'end', line.label) : place(x, y + row, 'middle', line.label));
          });
        });
        write(choose(candidates, bounds, taken, lines), line.label, 'is-' + line.kind);
      });

      spec.points.forEach(function (point, index) {
        var dot = dots[index];
        var candidates = [];
        (point.below ? ROWS_BELOW_FIRST : ROWS_ABOVE_FIRST).forEach(function (row) {
          POINT_SIDES.forEach(function (side) {
            candidates.push(place(dot.x + side, dot.y + row, 'start', point.label));
            candidates.push(place(dot.x - side, dot.y + row, 'end', point.label));
          });
          candidates.push(place(dot.x, dot.y + row, 'middle', point.label));
        });
        var spot = choose(candidates, bounds, taken, lines);
        svg.appendChild(s('circle', { class: 'chart-point is-' + point.kind, cx: dot.x, cy: dot.y, r: 6 }));
        write(spot, point.label, 'chart-point-label is-' + point.kind);
      });
    });
  }

  /* ---------- waterfall: bars that step from the first amount down to the last ---------- */

  var FALL_PAD = { left: 6, right: 6, top: 38, bottom: 44 };
  var BAR_SHARE = 0.62;      // how much of its slot a bar fills
  var NARROW_SLOT = 62;      // below this slot width the bar names sit on two rows so they cannot collide
  var MIN_BAR = 2;

  /* spec: { bars: [{ name, from, to, kind, amount, short, brief }] }
     (from and to are levels in dollars; amount, short and brief are the same label at three lengths) */
  function waterfall() {
    return responsive(function (svg, width, spec) {
      var pad = FALL_PAD;
      var innerHeight = HEIGHT - pad.top - pad.bottom;
      var slot = (width - pad.left - pad.right) / spec.bars.length;
      var levels = [0];
      spec.bars.forEach(function (bar) { levels.push(bar.from, bar.to); });
      var yMax = Math.max.apply(null, levels);
      var yMin = Math.min.apply(null, levels);
      var ySpan = yMax - yMin || 1;
      function py(y) { return pad.top + innerHeight * (1 - (y - yMin) / ySpan); }

      svg.appendChild(s('line', { class: 'chart-zero', x1: pad.left, y1: py(0), x2: width - pad.right, y2: py(0) }));
      var lastLabel = null;
      spec.bars.forEach(function (bar, index) {
        var centre = pad.left + slot * (index + 0.5);
        var top = py(Math.max(bar.from, bar.to));
        var bottom = py(Math.min(bar.from, bar.to));
        svg.appendChild(s('rect', {
          class: 'wf-bar is-' + bar.kind, x: centre - slot * BAR_SHARE / 2, y: top,
          width: slot * BAR_SHARE, height: Math.max(MIN_BAR, bottom - top), rx: 2
        }));
        // the longest form of the amount that fits its slot; if it would touch the label before it, it is lifted clear above that label
        var amount = [bar.amount, bar.short, bar.brief].filter(function (text) { return textWidth(text) + 2 * LABEL_GAP <= slot; })[0] || bar.brief;
        var labelY = top - 6;
        if (lastLabel && overlaps(labelBox(centre, labelY, amount, 'middle'), lastLabel)) labelY = lastLabel.top - LABEL_DROP - 1;
        lastLabel = labelBox(centre, labelY, amount, 'middle');
        svg.appendChild(s('text', { class: 'chart-text wf-amount', x: centre, y: labelY, 'text-anchor': 'middle' }, amount));
        svg.appendChild(s('text', {
          class: 'chart-text wf-name', x: Math.min(centre, width - textWidth(bar.name) / 2 - 1), y: HEIGHT - (slot < NARROW_SLOT && index % 2 ? 6 : 20), 'text-anchor': 'middle'
        }, bar.name));
      });
    });
  }

  WDTC.charts = { lineChart: lineChart, waterfall: waterfall };
})(window);

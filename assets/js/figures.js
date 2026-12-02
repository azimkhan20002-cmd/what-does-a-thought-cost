/* Pictures that more than one page uses. Each takes its numbers from the arithmetic file. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var fmt = WDTC.fmt;
  var ui = WDTC.ui;
  var charts = WDTC.charts;
  var h = ui.h;

  var MIN_USERS_AXIS = 100000;
  var AXIS_HEADROOM = 1.25;
  var TOP_ROOM = 0.25; // share of the fixed costs kept as empty space above the zero line
  var SHORT_DIGITS = 3; // waterfall labels on medium bars keep three meaningful digits, so small changes still show

  /* Operating profit against users: one straight line, the breakeven point and "you are here". */
  function breakeven() {
    var chart = charts.lineChart();
    var figure = ui.figure('Operating profit as users grow', chart.el);

    function update(inputs, result) {
      var even = result.breakevenUsers;
      var xMax = Math.max(inputs.users, even || 0, MIN_USERS_AXIS) * AXIS_HEADROOM;
      var profitAtEdge = model.profitAt(inputs, xMax);
      var operating = result.statement.operating;
      var points = [{ x: inputs.users, y: model.profitAt(inputs, inputs.users), label: 'You are here', kind: 'you', below: !result.pastBreakeven }];
      if (even !== null) points.push({ x: even, y: 0, label: 'Breakeven', kind: 'key', below: result.pastBreakeven });

      chart.draw({
        xMax: xMax,
        yMin: Math.min(-result.fixedCosts, profitAtEdge),
        yMax: Math.max(profitAtEdge, result.fixedCosts * TOP_ROOM),
        xTitle: 'Users', xText: fmt.bigCount, yText: fmt.shortMoney,
        zeroLine: true,
        lines: [{ from: [0, -result.fixedCosts], to: [xMax, profitAtEdge], kind: 'cost' }],
        points: points
      });
      figure.describe((even === null
        ? 'No breakeven: the line slopes down, so more users mean a bigger loss.'
        : 'Breakeven at about ' + fmt.bigCount(even) + ' users.')
        + ' You are here: ' + fmt.int(inputs.users) + ' users, '
        + (operating < 0 ? 'an operating loss of ' : 'an operating profit of ') + fmt.dollars(Math.abs(operating)) + ' a month.');
    }

    return { el: figure.el, update: update, destroy: chart.destroy };
  }

  /* From revenue down to operating profit, one step for each line of the statement. */
  function waterfall() {
    var chart = charts.waterfall();
    var figure = ui.figure('Where the money goes', chart.el);

    function update(statement) {
      var afterTraining = statement.grossProfit - statement.training;
      var steps = [
        { name: 'Revenue', words: 'Revenue', from: 0, to: statement.revenue, kind: 'total' },
        { name: 'Chips', words: 'chip bill', from: statement.revenue, to: statement.grossProfit, kind: 'cost' },
        { name: 'Gross', words: 'gross profit', from: 0, to: statement.grossProfit, kind: 'total' },
        { name: 'Training', words: 'training cost', from: statement.grossProfit, to: afterTraining, kind: 'cost' },
        { name: 'Running', words: 'running costs', from: afterTraining, to: statement.operating, kind: 'cost' },
        { name: 'Operating', words: statement.operating < 0 ? 'operating loss' : 'operating profit', from: 0, to: statement.operating, kind: statement.operating < 0 ? 'loss' : 'profit' }
      ];
      steps.forEach(function (step) {
        step.change = step.to - step.from;
        step.amount = fmt.signedDollars(step.change);
        step.short = fmt.shortMoney(step.change, SHORT_DIGITS);
        step.brief = fmt.shortMoney(step.change);
      });
      chart.draw({ bars: steps });
      figure.describe(steps.map(function (step) { return step.words + ' ' + fmt.signedDollars(step.change); }).join(', ').replace(/^r/, 'R') + '.');
    }

    return { el: figure.el, update: update, destroy: chart.destroy };
  }

  /* Which lever moves operating profit most: one row per lever, widest swing first. */
  function sensitivity() {
    var rows = h('div', { class: 'sens' });
    var legend = h('p', { class: 'sens-legend' }, [
      h('span', { class: 'sens-swatch is-up' }), ' raised 10% ', h('span', { class: 'sens-swatch is-down' }), ' cut 10%'
    ]);
    var guide = h('p', { class: 'sens-legend', text: 'Bars to the right add profit, bars to the left take it away.' });
    var figure = ui.figure('Which lever matters most', h('div', {}, [legend, guide, rows]));

    function bar(effect, widest, kind) {
      var share = widest > 0 ? Math.abs(effect) / widest * 50 : 0;
      var node = h('span', { class: 'sens-bar is-' + kind });
      node.style.width = share + '%';
      node.style[effect < 0 ? 'right' : 'left'] = '50%';
      return node;
    }

    function update(inputs) {
      var ranked = model.sensitivity(inputs);
      var widest = ranked.reduce(function (most, row) { return Math.max(most, Math.abs(row.up), Math.abs(row.down)); }, 0);
      rows.textContent = '';
      ranked.forEach(function (row) {
        rows.appendChild(h('div', { class: 'sens-row' }, [
          h('span', { class: 'sens-label', text: row.label }),
          h('span', { class: 'sens-track' }, [bar(row.up, widest, 'up'), bar(row.down, widest, 'down')]),
          h('span', { class: 'sens-values', text: 'Raise 10%: ' + fmt.signedDollars(row.up, true) + ' \u00B7 Cut 10%: ' + fmt.signedDollars(row.down, true) })
        ]));
      });
      var lead = 'Biggest mover: ' + ranked[0].label + '. Each row shows the change in monthly operating profit when that lever alone is raised or cut by 10%, never beyond its range.';
      figure.describe(lead, lead + ' ' + ranked.map(function (row) {
        return row.label + ': a 10% rise changes operating profit by ' + fmt.signedDollars(row.up, true) + ' a month, a 10% cut by ' + fmt.signedDollars(row.down, true) + '.';
      }).join(' '));
    }

    return { el: figure.el, update: update };
  }

  WDTC.figures = { breakeven: breakeven, waterfall: waterfall, sensitivity: sensitivity };
})(window);

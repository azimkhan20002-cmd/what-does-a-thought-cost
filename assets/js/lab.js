/* The Lab: every lever on one board, with the statement and the charts that follow from them.
   Every figure comes from the arithmetic file; nothing is calculated here. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var fmt = WDTC.fmt;
  var ui = WDTC.ui;
  var store = WDTC.store;
  var figures = WDTC.figures;
  var h = ui.h;

  /* The plain-English read: the margin, the result, the biggest cost and the distance to breakeven. */
  function readLine(r) {
    var st = r.statement;
    var result = fmt.dollars(Math.abs(st.operating));
    var drag = model.biggestCost(st);
    var parts = [];

    if (st.revenue === 0) {
      parts.push('Nobody pays, so there is no revenue and no margin to measure.');
    } else if (st.grossProfit < 0) {
      parts.push('The Chip bill is bigger than revenue, so the gross margin is ' + fmt.pct(st.grossMarginPct) + '.');
    } else {
      parts.push('Each revenue dollar leaves about ' + fmt.int(st.grossMarginPct) + ' cents of gross profit after the Chip bill, a gross margin of ' + fmt.pct(st.grossMarginPct) + '.');
    }
    parts.push('After the Training cost and Running costs the business ' + (st.operating < 0 ? 'loses ' : 'earns ') + result + ' a month.');
    parts.push('The biggest ' + (st.operating < 0 ? 'drag on profit' : 'cost') + ' is ' + drag.name + ', at ' + fmt.dollars(drag.amount) + ' a month.');
    if (r.breakevenUsers === null) {
      parts.push('Each user costs more than they bring in, so there is no breakeven: growth only makes the loss bigger.');
    } else if (r.pastBreakeven) {
      parts.push('It is past breakeven, which sits at about ' + fmt.bigCount(r.breakevenUsers) + ' users.');
    } else {
      parts.push('It needs about ' + fmt.bigCount(r.breakevenUsers) + ' users to break even.');
    }
    return parts.join(' ');
  }

  /* A short text version of the current numbers, for pasting somewhere else. */
  function summaryText(inputs, r) {
    var st = r.statement;
    var levers = model.LAB_KEYS.map(function (key) { return model.LEVERS[key].label + ' ' + model.LEVERS[key].show(inputs[key]); });
    return [
      document.querySelector('.brand-name').textContent + ' Lab summary.',
      'Monthly revenue ' + fmt.dollars(st.revenue) + '. Gross margin ' + fmt.pct(st.grossMarginPct) + '. '
        + ui.word(st.operating, 'Operating profit ', 'Operating loss ') + fmt.dollars(Math.abs(st.operating)) + ' a month. '
        + (r.breakevenUsers === null ? 'No breakeven: each user costs more than they bring in.' : 'Breakeven users ' + fmt.int(r.breakevenUsers) + ' (about ' + fmt.bigCount(r.breakevenUsers) + ').'),
      'Levers: ' + levers.join('; ') + '.',
      'Question: \u201C' + inputs.question + '\u201D (' + fmt.count(r.promptTokens, 'token', 'tokens') + ').',
      document.getElementById('illustrative-note').textContent
    ].join('\n');
  }

  function atStart(inputs) {
    return model.LAB_KEYS.every(function (key) { return inputs[key] === model.LEVERS[key].def; });
  }

  function render(view) {
    var controls = {};
    var questionNote = h('span', {});
    var groupNotes = {
      Pricing: h('p', { class: 'field-hint lab-note-price', text: 'The per-token price from Stop 3 is not used here, because this lab sells a subscription.' }),
      Compute: h('p', { class: 'field-hint lab-note-question' }, [questionNote, ' ', h('a', { href: '#/tour/1', text: 'Change it on Stop 1' }), '.'])
    };

    var board = model.LEVER_GROUPS.map(function (group) {
      var fields = group.keys.map(function (key) {
        controls[key] = ui.slider({ key: key, box: true });
        return controls[key].el;
      });
      return h('div', { class: 'lever-group' }, [h('h3', { text: group.title })].concat(fields, groupNotes[group.title] || []));
    });

    var revenue = ui.tile('Monthly revenue');
    var margin = ui.tile('Gross margin');
    var operating = ui.tile('Operating profit');
    var even = ui.tile('Breakeven users');
    var read = h('p', { class: 'read', 'aria-live': 'polite' });
    var tokenEcon = h('div', { class: 'token-econ-bar', 'aria-live': 'polite' });
    var table = ui.statementTable('Monthly income statement', true);
    var waterfall = figures.waterfall();
    var sensitivity = figures.sensitivity();
    var breakeven = figures.breakeven();
    waterfall.el.id = 'chart-waterfall';
    sensitivity.el.id = 'chart-sensitivity';
    breakeven.el.id = 'chart-breakeven';

    var presetButtons = {};
    var presetNote = h('p', { class: 'field-hint preset-note', role: 'status' });
    var presetBar = h('section', { class: 'panel preset-panel', 'aria-labelledby': 'presets-title' }, [
      h('div', { class: 'preset-head' }, [
        h('h2', { id: 'presets-title', text: 'Real-world AI economics presets' }),
        h('span', { class: 'preset-sub', text: 'One click loads realistic demand, input/output token ratios, prompt caching and training costs.' })
      ]),
      h('div', { class: 'preset-row', role: 'group', 'aria-label': 'Real-world AI presets' }, model.PRESETS.map(function (preset) {
        var btn = h('button', { type: 'button', class: 'preset-chip', text: preset.name, onclick: function () {
          undo = ui.inputs();
          store.patch('inputs', preset.values);
          ui.setText(presetNote, preset.name + ': ' + preset.note);
          ui.setText(status, 'Loaded preset: ' + preset.name + '.');
        } });
        presetButtons[preset.id] = btn;
        return btn;
      })),
      presetNote
    ]);

    var undo = null; // the visitor's values from just before a reset, for as long as Undo is on offer
    var status = h('p', { class: 'status-line', role: 'status' });
    var resetButton = h('button', { type: 'button', class: 'button', text: 'Reset to starting values', onclick: function () {
      var current = ui.inputs();
      if (atStart(current)) {
        // nothing to reset (a second click, say): an Undo already on offer keeps the visitor's values
        if (!undo) ui.setText(status, 'The levers are already at their starting values.');
        return;
      }
      var change = {};
      model.LAB_KEYS.forEach(function (key) { change[key] = model.LEVERS[key].def; });
      undo = current;
      store.patch('inputs', change);
      ui.setText(status, 'All fourteen levers are back to their starting values. Your question on Stop 1 is not a lever, so it was kept.');
    } });
    var undoButton = h('button', { type: 'button', class: 'button', text: 'Undo', hidden: '', onclick: function () {
      var earlier = undo;
      undo = null;
      store.set('inputs', earlier);
      ui.setText(status, 'Your earlier values are back.');
      resetButton.focus();
    } });

    var summary = h('textarea', { class: 'summary-text', id: 'summary-text', readonly: '', rows: '7', 'aria-label': 'Summary text', hidden: '' });
    var copyStatus = h('p', { class: 'status-line', id: 'copy-status', role: 'status' });

    function copySummary() {
      var inputs = ui.inputs();
      summary.value = summaryText(inputs, model.compute(inputs));
      summary.hidden = false;
      var copied = 'Copied. The same text is shown below.';
      function byHand() {
        // older route for browsers that block the clipboard on a page opened from a file
        var done = false;
        summary.focus();
        summary.select();
        try { done = document.execCommand('copy'); } catch (error) { done = false; }
        ui.setText(copyStatus, done ? copied : 'This browser blocked copying. The summary is shown below: select it and copy it by hand.');
      }
      if (root.navigator.clipboard && root.navigator.clipboard.writeText) {
        root.navigator.clipboard.writeText(summary.value).then(function () { ui.setText(copyStatus, copied); }, byHand);
      } else {
        byHand();
      }
    }

    var blocks = WDTC.lab.blocks.map(function (build) { return build(); });

    view.appendChild(h('div', { class: 'lab' }, [
      h('p', { class: 'kicker', text: 'The finance lead\u2019s desk' }),
      h('h1', { text: 'The Lab' }),
      h('p', { class: 'lede', text: 'Every lever from the Tour on one board, plus real-world input/output token pricing, prompt caching, and one-click business presets.' }),
      presetBar,
      h('div', { class: 'lab-grid' }, [
        h('section', { class: 'panel', 'aria-labelledby': 'levers-title' }, [
          h('h2', { id: 'levers-title', text: 'Levers' })
        ].concat(board, [h('div', { class: 'lab-actions' }, [resetButton, undoButton]), status])),
        h('section', { class: 'panel results', 'aria-labelledby': 'month-title' }, [
          h('p', { class: 'print-only print-title', text: document.querySelector('.brand-name').textContent + ' The Lab, monthly income statement.' }),
          h('h2', { id: 'month-title', text: 'This month' }),
          h('div', { class: 'tile-row is-lead' }, [revenue.el, margin.el, operating.el, even.el]),
          tokenEcon,
          read,
          h('div', { class: 'table-scroll' }, [table.el]),
          h('div', { class: 'lab-actions' }, [
            h('button', { type: 'button', class: 'button', text: 'Print statement', onclick: function () { root.print(); } }),
            h('button', { type: 'button', class: 'button', text: 'Copy summary', onclick: copySummary })
          ]),
          copyStatus,
          summary
        ]),
        h('section', { class: 'panel is-wide' }, [waterfall.el]),
        h('section', { class: 'panel' }, [sensitivity.el]),
        h('section', { class: 'panel' }, [breakeven.el])
      ].concat(blocks.map(function (block) { return block.el; })))
    ]));

    function update() {
      var inputs = ui.inputs();
      var r = model.compute(inputs);
      var st = r.statement;

      if (undo && !atStart(inputs)) {
        undo = null; // the visitor moved on, so the offer ends
        ui.setText(status, ''); // and the line about the reset no longer describes the levers
      }
      undoButton.hidden = !undo;
      model.LAB_KEYS.forEach(function (key) { controls[key].sync(); });
      ui.setText(questionNote, 'Your question adds ' + fmt.count(r.promptTokens, 'token', 'tokens') + ' to every answer.');

      revenue.set(fmt.dollars(st.revenue), fmt.int(r.payingUsers) + ' paying at ' + fmt.dollars(inputs.subPrice));
      margin.set(fmt.pct(st.grossMarginPct), st.grossMarginPct === null ? 'no revenue to measure against' : 'of each revenue dollar');
      operating.set(fmt.dollars(Math.abs(st.operating)), 'a month', ui.word(st.operating, 'Operating profit', 'Operating loss'));
      ui.markSign(operating, st.operating);
      if (r.breakevenUsers === null) even.set('No breakeven', 'each user costs more than they bring in');
      else even.set(fmt.bigCount(r.breakevenUsers), fmt.int(r.breakevenUsers) + ' users' + (r.pastBreakeven ? '. You are past it.' : ' at these settings'));

      model.PRESETS.forEach(function (preset) {
        var match = Object.keys(preset.values).every(function (k) { return inputs[k] === preset.values[k]; });
        presetButtons[preset.id].classList.toggle('is-active', match);
        presetButtons[preset.id].setAttribute('aria-pressed', match ? 'true' : 'false');
      });

      tokenEcon.textContent = '';
      var econItems = [
        { k: 'Effective input / 1M', v: fmt.money(r.inputCostPerMillion) },
        { k: 'Output / 1M', v: fmt.money(r.outputCostPerMillion) },
        { k: 'Cost / answer', v: fmt.smallMoney(r.costPerAnswer) },
        { k: 'Prompt cache savings', v: r.cacheSavingsMonthly > 0 ? fmt.dollars(r.cacheSavingsMonthly) + '/mo' : '$0/mo' }
      ];
      econItems.forEach(function (item) {
        tokenEcon.appendChild(h('div', { class: 'token-econ-cell' }, [
          h('span', { class: 'token-econ-k', text: item.k }),
          h('strong', { class: 'token-econ-v', text: item.v })
        ]));
      });

      ui.setText(read, readLine(r));
      if (!summary.hidden) {
        // a summary already on show follows the levers; the "Copied" line no longer applies to it
        summary.value = summaryText(inputs, r);
        ui.setText(copyStatus, '');
      }
      table.set(st);
      waterfall.update(st);
      sensitivity.update(inputs);
      breakeven.update(inputs, r);
    }

    update();
    var unsubscribe = store.subscribe(function (name) {
      if (name === 'inputs') update();
    });
    return function leave() {
      unsubscribe();
      waterfall.destroy();
      breakeven.destroy();
      blocks.forEach(function (block) { block.destroy(); });
    };
  }

  /* Other files add blocks to the Lab page: each is a function that returns { el, destroy }. */
  WDTC.lab = { blocks: [] };

  WDTC.sections.push({
    title: 'The Lab',
    text: 'All the levers on one board, with a full income statement, a waterfall, a sensitivity ranking and a breakeven chart.',
    href: '#/lab',
    action: 'Open the Lab'
  });

  WDTC.tour.afterLast.push({ href: '#/lab', text: 'Take these numbers to the Lab' });

  WDTC.registerPage({
    nav: 'lab',
    match: function (parts) {
      return parts.length === 1 && parts[0] === 'lab' ? {} : null;
    },
    title: function () { return 'The Lab'; },
    render: render
  });
})(window);

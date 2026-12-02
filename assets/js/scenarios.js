/* Scenarios: save the Lab's settings under a name, load them back, and compare two side by side.
   Both blocks live on the Lab page. Figures come from the arithmetic file. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var fmt = WDTC.fmt;
  var ui = WDTC.ui;
  var store = WDTC.store;
  var h = ui.h;

  var MAX_SAVED = 12;
  var NAME_MAX = 40;

  /* The second click of a double click. After Save or Delete the page has changed under the pointer,
     so that click would land on something the visitor did not aim at: it is ignored. */
  function secondClick(event) {
    return event.detail > 1;
  }

  function sameName(a, b) {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }

  function indexOfName(list, name) {
    for (var i = 0; i < list.length; i += 1) {
      if (sameName(list[i].name, name)) return i;
    }
    return -1;
  }

  /* Saved scenarios: a name and the full set of inputs. Anything damaged, unnamed, over-long, repeated or beyond the limit is dropped. */
  store.defineSlice('scenarios', {
    sanitize: function (raw) {
      var kept = [];
      if (!Array.isArray(raw)) return kept;
      raw.forEach(function (item) {
        if (kept.length >= MAX_SAVED || !item || typeof item.name !== 'string') return;
        var name = item.name.trim();
        if (!name || Array.from(name).length > NAME_MAX || indexOfName(kept, name) !== -1) return;
        kept.push({ name: name, inputs: WDTC.cleanInputs(item.inputs) });
      });
      return kept;
    }
  });

  function saved() {
    return store.get('scenarios');
  }

  function operatingLine(inputs) {
    var operating = model.compute(inputs).statement.operating;
    return ui.word(operating, 'Operating profit ', 'Operating loss ') + fmt.dollars(Math.abs(operating));
  }

  /* ---------- save, list, load, delete ---------- */

  function scenariosBlock() {
    var pending = null;  // the name waiting for a Replace or Cancel answer
    var removed = null;  // the scenario just deleted and where it was, while Undo is on offer

    var nameBox = h('input', { type: 'text', id: 'scenario-name', class: 'text-box', autocomplete: 'off', 'aria-describedby': 'scenario-message' });
    var message = h('p', { class: 'field-note', id: 'scenario-message', role: 'status', hidden: '' });
    var undoButton = h('button', { type: 'button', class: 'button small', text: 'Undo', hidden: '', onclick: undo });
    var confirmText = h('p', {});
    var replaceButton = h('button', { type: 'button', class: 'button small primary', text: 'Replace', onclick: replace });
    var confirmBox = h('div', { class: 'confirm', role: 'group', 'aria-label': 'Replace the existing scenario?', hidden: '' }, [
      confirmText,
      h('div', { class: 'row-actions' }, [replaceButton, h('button', { type: 'button', class: 'button small', text: 'Cancel', onclick: cancel })])
    ]);
    var count = h('p', { class: 'scenario-count' });
    var list = h('ul', { class: 'scenario-list' });

    function say(text) {
      ui.setText(message, text);
      message.hidden = !text;
    }

    function settle() {
      pending = null;
      removed = null;
      confirmBox.hidden = true;
      undoButton.hidden = true;
    }

    function save(event) {
      event.preventDefault();
      var name = nameBox.value.trim();
      var length = Array.from(name).length;
      var all = saved();
      var existing = indexOfName(all, name);
      settle();
      if (!name) return say('Give the scenario a name first.');
      if (length > NAME_MAX) return say('That name is ' + length + ' characters long. The limit is ' + NAME_MAX + '.');
      if (existing !== -1) {
        pending = name;
        ui.setText(confirmText, 'A scenario named \u201C' + all[existing].name + '\u201D already exists. Replace it with the current settings?');
        confirmBox.hidden = false;
        say('');
        replaceButton.focus();
        return;
      }
      if (all.length >= MAX_SAVED) return say('You already have ' + MAX_SAVED + ' scenarios saved, which is the limit. Delete one before saving another.');
      store.set('scenarios', all.concat({ name: name, inputs: ui.inputs() }));
      nameBox.value = '';
      say('Saved \u201C' + name + '\u201D.');
    }

    function replace() {
      var name = pending;
      var all = saved().slice();
      var existing = indexOfName(all, name);
      settle();
      if (existing === -1) return;
      name = all[existing].name; // the saved spelling is kept
      all[existing] = { name: name, inputs: ui.inputs() };
      store.set('scenarios', all);
      nameBox.value = '';
      say('Replaced \u201C' + name + '\u201D with the current settings.');
      nameBox.focus();
    }

    function cancel() {
      settle();
      say('Nothing was changed.');
      nameBox.focus();
    }

    function load(scenario) {
      settle();
      store.set('inputs', scenario.inputs);
      say('Loaded \u201C' + scenario.name + '\u201D: all eleven levers, the Stop 3 price and the question from Stop 1.');
    }

    function remove(scenario) {
      var all = saved();
      var at = all.indexOf(scenario);
      if (at === -1) return; // already deleted
      settle();
      removed = { scenario: scenario, at: at };
      store.set('scenarios', all.filter(function (item) { return item !== scenario; }));
      say('Deleted \u201C' + scenario.name + '\u201D.');
      undoButton.hidden = false;
      undoButton.focus();
    }

    function undo() {
      var back = removed;
      var all = saved().slice();
      settle();
      all.splice(back.at, 0, back.scenario);
      store.set('scenarios', all);
      say('\u201C' + back.scenario.name + '\u201D is back.');
      nameBox.focus();
    }

    function draw() {
      var all = saved();
      ui.setText(count, all.length + ' of ' + MAX_SAVED + ' saved');
      list.textContent = '';
      all.forEach(function (scenario) {
        list.appendChild(h('li', { class: 'scenario-row' }, [
          h('span', { class: 'scenario-name', text: scenario.name }),
          h('span', { class: 'scenario-figures', text: operatingLine(scenario.inputs) + ' a month \u00B7 ' + fmt.int(scenario.inputs.users) + ' users' }),
          h('span', { class: 'row-actions' }, [
            h('button', { type: 'button', class: 'button small', text: 'Load', 'aria-label': 'Load ' + scenario.name, onclick: function () { load(scenario); } }),
            h('button', { type: 'button', class: 'button small', text: 'Delete', 'aria-label': 'Delete ' + scenario.name, onclick: function (event) { if (!secondClick(event)) remove(scenario); } })
          ])
        ]));
      });
    }

    draw();
    var unsubscribe = store.subscribe(function (name) {
      if (name === 'scenarios') draw();
    });

    return {
      el: h('section', { class: 'panel is-wide', 'aria-labelledby': 'scenarios-title' }, [
        h('h2', { id: 'scenarios-title', text: 'Scenarios' }),
        h('p', { class: 'field-hint', text: 'Save the current settings under a name. A scenario keeps all eleven levers, the Stop 3 price and your question from Stop 1.' }),
        h('form', { class: 'scenario-form', onsubmit: save }, [
          h('label', { for: 'scenario-name', text: 'Scenario name' }),
          h('div', { class: 'row-actions' }, [nameBox, h('button', { type: 'submit', class: 'button primary', text: 'Save scenario', onclick: function (event) { if (secondClick(event)) event.preventDefault(); } })])
        ]),
        h('div', { class: 'row-actions' }, [message, undoButton]),
        confirmBox,
        count,
        list
      ]),
      destroy: unsubscribe
    };
  }

  /* ---------- compare two saved scenarios ---------- */

  function compareBlock() {
    var picked = { a: '', b: '' }; // the names chosen in the two pickers
    var pickers = {
      a: h('select', { id: 'compare-a', class: 'text-box', onchange: function () { picked.a = pickers.a.value; fill(); } }),
      b: h('select', { id: 'compare-b', class: 'text-box', onchange: function () { picked.b = pickers.b.value; fill(); } })
    };
    var empty = h('p', { class: 'compare-empty', text: 'Save at least two scenarios to compare them.' });
    var body = h('tbody', {});
    var table = h('table', { class: 'statement compare' }, [
      h('caption', { text: 'Scenario A against scenario B, dollars a month' }),
      h('thead', {}, [h('tr', {}, ['Line', 'A', 'B', 'Variance $', 'Variance %'].map(function (text) { return h('th', { scope: 'col', text: text }); }))]),
      body
    ]);
    var working = h('div', { class: 'compare-working' }, [
      h('div', { class: 'compare-pickers' }, [
        h('div', { class: 'field' }, [h('label', { for: 'compare-a', text: 'Scenario A' }), pickers.a]),
        h('div', { class: 'field' }, [h('label', { for: 'compare-b', text: 'Scenario B' }), pickers.b])
      ]),
      h('p', { class: 'field-hint scroll-hint', text: 'On a narrow screen, slide the table sideways to see the variance columns.' }),
      h('div', { class: 'table-scroll' }, [table]),
      h('p', { class: 'field-hint compare-rule', text: 'Costs are carried as negative amounts. Variance $ is B minus A. Variance % is that difference divided by the size of A, ignoring A\u2019s sign, so a worse result shows in brackets. \u201Cn/a\u201D means A is zero.' })
    ]);

    function cell(text, negative) {
      return h('td', { class: negative ? 'is-negative' : '', text: text });
    }

    function fill() {
      var all = saved();
      var a = all[indexOfName(all, picked.a)];
      var b = all[indexOfName(all, picked.b)];
      body.textContent = '';
      model.variance(model.compute(a.inputs).statement, model.compute(b.inputs).statement).forEach(function (line) {
        body.appendChild(h('tr', { class: line.row.total ? 'is-total' : line.row.subtotal ? 'is-subtotal' : '' }, [
          h('th', { scope: 'row', text: line.row.label }),
          cell(fmt.ledger(line.a), line.a < 0),
          cell(fmt.ledger(line.b), line.b < 0),
          cell(fmt.ledger(line.change), line.change < 0),
          cell(fmt.ledgerPct(line.pct), line.pct !== null && line.pct < 0)
        ]));
      });
    }

    function draw() {
      var all = saved();
      var enough = all.length >= 2;
      empty.hidden = enough;
      working.hidden = !enough;
      if (!enough) return;
      // a picked scenario that has been deleted or renamed falls back to the first two in the list
      if (indexOfName(all, picked.a) === -1) picked.a = all[0].name;
      if (indexOfName(all, picked.b) === -1) picked.b = all[sameName(all[0].name, picked.a) ? 1 : 0].name;
      ['a', 'b'].forEach(function (side) {
        pickers[side].textContent = '';
        all.forEach(function (scenario) {
          pickers[side].appendChild(h('option', { value: scenario.name, text: scenario.name }));
        });
        pickers[side].value = all[indexOfName(all, picked[side])].name;
      });
      fill();
    }

    draw();
    var unsubscribe = store.subscribe(function (name) {
      if (name === 'scenarios') draw();
    });

    return {
      el: h('section', { class: 'panel is-wide', 'aria-labelledby': 'compare-title' }, [h('h2', { id: 'compare-title', text: 'Compare' }), empty, working]),
      destroy: unsubscribe
    };
  }

  WDTC.lab.blocks.push(scenariosBlock, compareBlock);

  WDTC.sections.push({
    progress: function () { return 'Scenarios saved: ' + saved().length; }
  });
})(window);

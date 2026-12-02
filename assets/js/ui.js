/* Small building blocks shared by every page. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC = root.WDTC || {};
  var model = WDTC.model;
  var fmt = WDTC.fmt;
  var store = WDTC.store;

  /* Build an element. Text always goes in as text, never as HTML, so nothing a visitor types can run. */
  function h(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (name) {
      var value = props[name];
      if (name === 'class') node.className = value;
      else if (name === 'text') node.textContent = value;
      else if (name.indexOf('on') === 0) node.addEventListener(name.slice(2), value);
      else node.setAttribute(name, value);
    });
    [].concat(children || []).forEach(function (child) {
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  /* The inputs the page should show right now. */
  function inputs() {
    return store.get('inputs');
  }

  /* One lever on the page: a labelled slider and, when asked for, a box to type an exact value.
     options: key, hint, box (show the typed box), range (show the allowed range in words),
              limits ([lowest, highest], narrower than the lever's own), read() and write(value).
     Without read and write the lever works on the visitor's saved inputs.
     A stretched lever's slider runs over positions, which the arithmetic file turns into round values. */
  function slider(options) {
    var key = options.key;
    var lever = model.LEVERS[key];
    var limits = options.limits || [lever.min, lever.max];
    var read = options.read || function () { return inputs()[key]; };
    var write = options.write || function (value) {
      var change = {};
      change[key] = value;
      store.patch('inputs', change);
    };
    var id = 'lever-' + key;

    var valueText = h('output', { class: 'field-value', for: id });
    var range = h('input', {
      type: 'range', id: id,
      min: lever.stretched ? 0 : limits[0],
      max: lever.stretched ? model.POSITIONS : limits[1],
      step: lever.stretched ? 1 : lever.step,
      oninput: function () {
        showNote('');
        write(sliderValue());
      }
    });
    var box = null;
    var note = null;
    var label = h('label', { for: id, text: lever.label });
    if (options.box) {
      var unit = model.boxUnit(key);
      box = h('input', {
        type: 'text', id: 'box-' + key, class: 'field-box', inputmode: 'decimal', autocomplete: 'off',
        'aria-label': lever.label + ', exact value' + (unit ? ' in ' + unit : ''), 'aria-describedby': 'note-' + key,
        onchange: commit
      });
      note = h('p', { class: 'field-note', id: 'note-' + key, role: 'status', hidden: '' });
      if (unit) label.appendChild(h('span', { class: 'field-unit', text: (unit.length === 1 ? '\u00A0(' : ' (') + unit + ')' })); // a one-symbol unit never wraps onto a line of its own
    }
    // the box shows the value itself, so it takes the place of the separate readout
    var parts = [h('div', { class: 'field-head' + (box ? ' has-box' : '') }, [label, box || valueText]), range];
    if (note) parts.push(note);
    if (options.range) {
      parts.push(h('p', { class: 'field-hint lever-range', text: 'From ' + lever.show(limits[0]) + ' to ' + lever.show(limits[1]) }));
    }
    if (options.hint) parts.push(h('p', { class: 'field-hint', text: options.hint }));

    function sliderValue() {
      return lever.stretched ? model.fromPosition(key, Number(range.value), limits) : Number(range.value);
    }

    function showNote(text) {
      if (!note) return;
      setText(note, text);
      note.hidden = !text;
    }

    /* A typed value is taken when the visitor presses Enter or leaves the box. */
    function commit() {
      var typed = model.readTyped(key, box.value, limits);
      if (typed.value !== null) write(typed.value);
      showNote(typed.note);
      sync(true);
    }

    function sync(afterTyping) {
      var value = read();
      var text = lever.show(value);
      if (sliderValue() !== value) range.value = lever.stretched ? model.toPosition(key, value, limits) : value;
      range.setAttribute('aria-valuetext', text);
      setText(valueText, text);
      // never rewrite the box under the visitor's fingers
      if (box && (afterTyping || document.activeElement !== box)) box.value = model.boxText(key, value);
    }

    sync(true);
    return { el: h('div', { class: 'field' }, parts), sync: function () { sync(false); } };
  }

  /* "Profit" or "Loss" in words, so the sign never depends on colour. */
  function word(amount, gain, loss) {
    return amount < 0 ? loss : gain;
  }

  function markSign(tile, amount) {
    tile.el.classList.toggle('is-loss', amount < 0);
    tile.el.classList.toggle('is-profit', amount >= 0);
  }

  /* A result tile: small label, big number, optional line underneath. The label can change (profit or loss). */
  function tile(label) {
    var name = h('p', { class: 'tile-label', text: label });
    var value = h('p', { class: 'tile-value' });
    var note = h('p', { class: 'tile-note' });
    var el = h('div', { class: 'tile' }, [name, value, note]);
    return {
      el: el,
      set: function (valueText, noteText, labelText) {
        setText(value, valueText);
        setText(note, noteText || '');
        note.hidden = !noteText;
        if (labelText) setText(name, labelText);
      }
    };
  }

  /* A picture with its key numbers written beside it and a text description for screen readers. */
  function figure(title, picture) {
    var key = h('figcaption', { class: 'chart-key' });
    picture.setAttribute('role', 'img');
    var el = h('figure', { class: 'chart' }, [h('p', { class: 'tile-label', text: title }), picture, key]);
    return {
      el: el,
      describe: function (shortText, fullText) {
        picture.setAttribute('aria-label', fullText || shortText);
        setText(key, shortText);
      }
    };
  }

  /* The monthly income statement as a real table. Returns the element and a set() that refills it.
     With withPercent it gains a percent-of-revenue column, as in a full finance report. */
  function statementTable(caption, withPercent) {
    var ROWS = model.STATEMENT_ROWS;
    var amounts = {};
    var shares = {};
    var body = h('tbody', {}, ROWS.map(function (row) {
      amounts[row.key] = h('td', {});
      shares[row.key] = h('td', {});
      var classes = row.total ? 'is-total' : row.subtotal ? 'is-subtotal' : '';
      var label = withPercent && row.key === 'chipBill' ? row.label + ' (cost of revenue)' : row.label;
      var cells = [h('th', { scope: 'row', text: label }), amounts[row.key]];
      if (withPercent) cells.push(shares[row.key]);
      return h('tr', { class: classes }, cells);
    }));
    var heads = [h('th', { scope: 'col', text: 'Line' }), h('th', { scope: 'col', text: 'Dollars a month' })];
    if (withPercent) heads.push(h('th', { scope: 'col', text: '% of revenue' }));
    var el = h('table', { class: 'statement' }, [h('caption', { text: caption }), h('thead', {}, [h('tr', {}, heads)]), body]);

    function fill(cell, text, negative) {
      setText(cell, text);
      cell.classList.toggle('is-negative', negative); // lets plain figures line up with bracketed ones
    }

    return {
      el: el,
      set: function (statement) {
        ROWS.forEach(function (row) {
          var amount = row.sign * statement[row.key];
          var share = model.shareOfRevenue(statement, row.key);
          fill(amounts[row.key], fmt.ledger(amount), amount < 0);
          fill(shares[row.key], fmt.ledgerPct(share), share !== null && share < 0);
        });
      }
    };
  }

  WDTC.ui = { h: h, setText: setText, inputs: inputs, slider: slider, word: word, markSign: markSign, tile: tile, figure: figure, statementTable: statementTable };
})(window);

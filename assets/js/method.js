/* The Method page: what the model leaves out, starting values against the visitor's, and the button that erases everything saved. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var ui = WDTC.ui;
  var store = WDTC.store;
  var h = ui.h;

  var SIMPLIFIED = [
    'Input and output token pricing uses a single configurable output-to-input cost multiple (1\u00d7 to 8\u00d7) and an 80% discount on cached input tokens. Real serving clusters also vary with batch size and KV-cache memory pressure.',
    'Every user asks the same number of questions a day, whether they pay or not. Real usage is very uneven.',
    'Every answer is the same length.',
    'A month is ' + model.DAYS + ' days, and a chip can be rented by the hour with no setup time or minimum term.',
    'Revenue is a flat subscription only. The per-token price on Stop 3 is shown for one answer and is not part of the Lab.',
    'The Training cost is spread evenly over the useful life of the model. There are no research costs for models that never ship.',
    'Running costs are one fixed number a month. There are no separate lines for sales, marketing, tax or interest.',
    'The token split is a rule of thumb, not a real tokenizer.'
  ];

  /* The eleven Lab levers, then the one lever that only the Tour uses. */
  var KEYS = model.LAB_KEYS.concat(Object.keys(model.LEVERS).filter(function (key) { return model.LAB_KEYS.indexOf(key) === -1; }));

  function render(view) {
    var body = h('tbody', {});
    var done = h('p', { class: 'field-note erase-done', role: 'status', hidden: '' });
    var eraseButton = h('button', { type: 'button', class: 'button', text: 'Erase everything saved by this site', onclick: ask });
    var keepButton = h('button', { type: 'button', class: 'button small', text: 'Keep my data', onclick: keep });
    var confirmBox = h('div', { class: 'confirm erase-confirm', role: 'group', 'aria-label': 'Erase everything?', hidden: '' }, [
      h('p', { text: 'This removes your question, your lever settings, your tour progress, your saved scenarios, your mission results and your choice of look. It cannot be undone.' }),
      h('div', { class: 'row-actions' }, [h('button', { type: 'button', class: 'button small primary', text: 'Erase everything', onclick: erase }), keepButton])
    ]);

    function row(name, start, now) {
      var changed = start !== now;
      return h('tr', {}, [
        h('th', { scope: 'row', text: name }),
        h('td', { text: start }),
        h('td', { text: now }),
        h('td', { class: changed ? 'is-changed' : '', text: changed ? 'Changed' : 'Same' })
      ]);
    }

    function draw() {
      var start = model.defaultInputs();
      var now = ui.inputs();
      body.textContent = '';
      KEYS.forEach(function (key) {
        body.appendChild(row(model.LEVERS[key].label, model.LEVERS[key].show(start[key]), model.LEVERS[key].show(now[key])));
      });
      body.appendChild(row('Your question (Stop 1)', start.question, now.question || '(none typed)'));
    }

    function ask() {
      done.hidden = true;
      confirmBox.hidden = false;
      keepButton.focus();
    }

    function keep() {
      confirmBox.hidden = true;
      eraseButton.focus();
    }

    function erase() {
      confirmBox.hidden = true;
      store.erase();
      ui.setText(done, 'Everything saved by this site has been erased. The site is back to its starting values.');
      done.hidden = false;
      eraseButton.focus();
    }

    view.appendChild(h('div', { class: 'method' }, [
      h('p', { class: 'kicker', text: 'How the numbers are worked out' }),
      h('h1', { text: 'Method' }),
      h('p', { class: 'lede', text: 'This site is a simple model built to teach, not a forecast. Here is what it leaves out, where its numbers come from and what it keeps on your computer.' }),
      h('section', { class: 'panel', 'aria-labelledby': 'numbers-title' }, [
        h('h2', { id: 'numbers-title', text: 'About the numbers' }),
        h('p', { text: 'Every starting number on this site is an illustrative example, chosen to be reasonable and easy to follow. None is a real figure from any real company.' }),
        h('p', { text: 'Everything you enter stays in this browser, on this computer. Nothing is sent anywhere, and the site never contacts the internet.' })
      ]),
      h('section', { class: 'panel', 'aria-labelledby': 'simplify-title' }, [
        h('h2', { id: 'simplify-title', text: 'What the model simplifies' }),
        h('ol', { class: 'simplify' }, SIMPLIFIED.map(function (text) { return h('li', { text: text }); }))
      ]),
      h('section', { class: 'panel', 'aria-labelledby': 'values-title' }, [
        h('h2', { id: 'values-title', text: 'Starting values and yours' }),
        h('p', { class: 'field-hint scroll-hint', text: 'On a narrow screen, slide the table sideways to see every column.' }),
        h('div', { class: 'table-scroll' }, [
          h('table', { class: 'method-table' }, [
            h('caption', { text: 'Every lever, as the site starts and as you have it now' }),
            h('thead', {}, [h('tr', {}, ['Lever', 'Starting value', 'Your value', 'Status'].map(function (text) { return h('th', { scope: 'col', text: text }); }))]),
            body
          ])
        ])
      ]),
      h('section', { class: 'panel', 'aria-labelledby': 'erase-title' }, [
        h('h2', { id: 'erase-title', text: 'Start again' }),
        h('p', { text: 'The site remembers your question, lever settings, tour progress, scenarios, mission results and look in this browser only. You can remove all of it here.' }),
        h('div', { class: 'row-actions' }, [eraseButton]),
        confirmBox,
        done
      ])
    ]));

    draw();
    return store.subscribe(function (name) {
      if (name === 'inputs') draw();
    });
  }

  WDTC.sections.push({
    title: 'Method',
    text: 'What the model simplifies, where the numbers come from, and how to erase everything this site has saved.',
    href: '#/method',
    action: 'Read the Method'
  });

  WDTC.registerPage({
    nav: 'method',
    match: function (parts) { return parts.length === 1 && parts[0] === 'method' ? {} : null; },
    title: function () { return 'Method'; },
    render: render
  });
})(window);

/* The Field Guide: every term the site uses, with a search, and the formulas filled in with the visitor's numbers.
   The glossary text lives here and nowhere else. Every figure comes from the arithmetic file. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var fmt = WDTC.fmt;
  var ui = WDTC.ui;
  var h = ui.h;

  /* Where a term can be seen at work. */
  var PLACES = {
    stop1: ['#/tour/1', 'Stop 1'],
    stop2: ['#/tour/2', 'Stop 2'],
    stop3: ['#/tour/3', 'Stop 3'],
    stop5: ['#/tour/5', 'Stop 5'],
    stop6: ['#/tour/6', 'Stop 6'],
    lab: ['#/lab', 'the Lab'],
    challenge: ['#/challenge', 'the Challenge'],
    method: ['#/method', 'Method']
  };

  var KINDS = ['AI', 'Finance', 'This site'];

  /* Each term: name, kind, where to see it, definition. */
  var TERMS = [
    ['Token', 'AI', 'stop1', 'The small piece of text an AI reads and writes, often a short word or a slice of a long one. Everything on this site is counted and paid for in tokens.'],
    ['Tokenizer', 'AI', 'stop1', 'The rulebook that cuts text into tokens. Each AI system has its own, so the same sentence can give different counts. This site uses a simple rule of thumb instead.'],
    ['Prompt', 'AI', 'stop1', 'What you send to the AI: your question, plus anything sent along with it. Its tokens are counted in the cost of the answer.'],
    ['Reply', 'AI', 'stop1', 'What the AI sends back. Longer replies mean more tokens, more chip time and a higher cost for the answer.'],
    ['Model', 'AI', 'stop6', 'The trained system that turns a prompt into a reply. Building one is the large up-front cost that the Tour reaches at Stop 6.'],
    ['Training', 'AI', 'stop6', 'The one-off job of building a model by running huge amounts of text through chips for weeks or months. It is paid for before the first customer arrives.'],
    ['Inference', 'AI', 'stop2', 'Running a finished model to produce an answer. Each answer uses chip time, which is why every answer has a cost.'],
    ['Chip (GPU)', 'AI', 'stop2', 'The specialised processor that produces tokens. Chips are rented or owned by the hour, and the meter runs whether they are busy or idle.'],
    ['Chip speed', 'AI', 'stop2', 'How many tokens one chip produces each second while it is working, across everyone it is serving. A faster chip makes each token cheaper.'],
    ['Busy share', 'AI', 'stop2', 'The part of each hour a chip spends answering questions. Idle minutes still cost money, so a higher busy share lowers the cost of every token.'],
    ['Revenue', 'Finance', 'stop5', 'Money coming in from customers before any cost is taken off. In the Lab it is users times the share who pay times the subscription price.'],
    ['Cost of revenue', 'Finance', 'stop5', 'The cost that rises directly with each unit sold. On this site that is the Chip bill: the chip time used to produce answers.'],
    ['Gross profit', 'Finance', 'lab', 'Revenue minus cost of revenue. It is what is left to pay for everything else.'],
    ['Gross margin', 'Finance', 'stop5', 'Gross profit as a percent of revenue. It says how many cents of each revenue dollar survive the Chip bill.'],
    ['Operating profit', 'Finance', 'lab', 'Gross profit minus the Training cost and the Running costs. Shown as an operating loss, in brackets, when it is below zero.'],
    ['Operating margin', 'Finance', 'challenge', 'Operating profit as a percent of revenue. Two of the Challenge missions set a target for it.'],
    ['Amortization', 'Finance', 'stop6', 'Spreading a large one-off cost evenly over the months it is useful. Here the Training cost is divided by the useful life of the model to give a monthly share.'],
    ['Fixed cost', 'Finance', 'stop6', 'A cost that stays the same however many customers there are, such as Running costs and the monthly share of the Training cost.'],
    ['Variable cost', 'Finance', 'stop5', 'A cost that grows with use. The Chip bill is variable: more questions mean more chip time.'],
    ['Breakeven', 'Finance', 'stop6', 'The point where profit is exactly zero. Breakeven users is the number of users at which operating profit reaches zero.'],
    ['Unit economics', 'Finance', 'stop3', 'The profit or loss on one unit of the business: one answer, one subscriber or one user. If one unit loses money, growth makes the loss bigger.'],
    ['Variance', 'Finance', 'lab', 'The difference between two versions of the same number. In Compare it is scenario B minus scenario A, in dollars and as a percent.'],
    ['Lever', 'This site', 'lab', 'Any number on this site that you can change with a slider or by typing.'],
    ['Scenario', 'This site', 'lab', 'A saved set of lever values with a name, so you can come back to an idea or compare two.'],
    ['Sensitivity chart', 'This site', 'lab', 'A ranking of the levers by how much operating profit moves when each one is cut or raised by 10%. The longest bar is the lever that matters most.'],
    ['Waterfall chart', 'This site', 'lab', 'A step-by-step picture that starts at revenue and takes off each cost in turn until it lands on operating profit.'],
    ['Illustrative number', 'This site', 'method', 'An example value chosen to be reasonable and easy to follow. Every starting number on this site is one. None comes from a real company.'],
    ['Free user', 'This site', 'stop5', 'Someone who uses the product without paying. Free users bring no revenue but still add to the Chip bill.']
  ];

  var TIMES = ' \u00D7 ';
  var OVER = ' \u00F7 ';
  var LESS = ' \u2212 ';

  /* The formulas in words, then with the visitor's numbers, then the result. Written from the levers themselves so each can be redone by hand. */
  function formulas(inputs, r) {
    var st = r.statement;
    var chipTime = '(' + fmt.int(inputs.tps) + TIMES + '3,600' + TIMES + inputs.util + '%)';
    var answers = fmt.int(r.monthlyAnswers) + TIMES + fmt.int(r.tokensPerAnswer) + OVER + chipTime;
    var gross = ui.word(st.grossProfit, '', LESS.trim()) + fmt.dollars(Math.abs(st.grossProfit));
    return [
      { name: 'Tokens per answer',
        words: 'tokens in your question + reply length',
        sum: fmt.int(r.promptTokens) + ' + ' + fmt.int(inputs.answerTokens),
        result: fmt.count(r.tokensPerAnswer, 'token', 'tokens') },
      { name: 'Chip cost per million tokens',
        words: 'chip cost per hour \u00F7 (chip speed \u00D7 3,600\u00A0seconds \u00D7 busy share) \u00D7 1,000,000',
        sum: fmt.money(inputs.gpuCost) + OVER + chipTime + TIMES + '1,000,000',
        result: fmt.smallMoney(r.costPerMillionTokens) },
      { name: 'Cost of one answer',
        words: 'tokens per answer \u00D7 chip cost per hour \u00F7 (chip speed \u00D7 3,600\u00A0seconds \u00D7 busy share)',
        sum: fmt.int(r.tokensPerAnswer) + TIMES + fmt.money(inputs.gpuCost) + OVER + chipTime,
        result: fmt.smallMoney(r.costPerAnswer) },
      { name: 'Monthly revenue',
        words: 'users \u00D7 share who pay \u00D7 subscription price',
        sum: fmt.int(inputs.users) + TIMES + inputs.paidShare + '%' + TIMES + fmt.dollars(inputs.subPrice),
        result: fmt.dollars(st.revenue) },
      { name: 'Monthly answers',
        words: 'users \u00D7 questions per day \u00D7 ' + model.DAYS + ' days',
        sum: fmt.int(inputs.users) + TIMES + fmt.int(inputs.qPerDay) + TIMES + model.DAYS,
        result: fmt.count(r.monthlyAnswers, 'answer', 'answers') },
      { name: 'Chip bill',
        words: 'monthly answers \u00D7 tokens per answer \u00F7 (chip speed \u00D7 3,600\u00A0seconds \u00D7 busy share) \u00D7 chip cost per hour',
        sum: answers + TIMES + fmt.money(inputs.gpuCost),
        result: fmt.dollars(st.chipBill) },
      { name: 'Chips needed',
        words: 'monthly answers \u00D7 tokens per answer \u00F7 (chip speed \u00D7 3,600\u00A0seconds \u00D7 busy share) \u00F7 ' + model.HOURS + ' hours in a month, rounded up',
        sum: answers + OVER + model.HOURS + ', rounded\u00A0up',
        result: fmt.count(r.chipsNeeded, 'chip', 'chips') },
      { name: 'Gross profit',
        words: 'monthly revenue \u2212 chip bill',
        sum: fmt.dollars(st.revenue) + LESS + fmt.dollars(st.chipBill),
        result: ui.word(st.grossProfit, '', 'a gross loss of ') + fmt.dollars(Math.abs(st.grossProfit)) },
      { name: 'Training cost per month',
        words: 'training cost \u00F7 useful life of the model',
        sum: fmt.dollars(inputs.trainCost) + OVER + fmt.count(inputs.lifeMonths, 'month', 'months'),
        result: fmt.dollars(st.training) },
      { name: 'Operating profit (loss)',
        words: 'gross profit \u2212 training cost per month \u2212 running costs',
        sum: gross + LESS + fmt.dollars(st.training) + LESS + fmt.dollars(st.running),
        result: ui.word(st.operating, 'an operating profit of ', 'an operating loss of ') + fmt.dollars(Math.abs(st.operating)) },
      { name: 'Breakeven users',
        words: '(training cost per month + running costs) \u00F7 (gross profit \u00F7 users)',
        sum: '(' + fmt.dollars(st.training) + ' + ' + fmt.dollars(st.running) + ')' + OVER + '(' + gross + OVER + fmt.int(inputs.users) + ')',
        result: r.breakevenUsers === null ? 'No breakeven: each user costs more than they bring in, so growth only makes the loss bigger.' : fmt.count(r.breakevenUsers, 'user', 'users') }
    ];
  }

  function render(view) {
    var kind = ''; // '' shows every kind
    var search = h('input', { type: 'search', id: 'guide-search', class: 'text-box', autocomplete: 'off', placeholder: 'For example: margin', oninput: draw });
    var count = h('p', { class: 'guide-count', role: 'status' });
    var emptyText = h('p', {});
    var empty = h('div', { class: 'guide-empty', hidden: '' }, [
      emptyText,
      h('button', { type: 'button', class: 'button small', text: 'Clear search', onclick: function () { search.value = ''; draw(); search.focus(); } })
    ]);
    var list = h('ul', { class: 'term-list' });

    var buttons = [''].concat(KINDS).map(function (name) {
      var total = TERMS.filter(function (term) { return !name || term[1] === name; }).length;
      return h('button', {
        type: 'button', class: 'button small kind-button', 'aria-pressed': 'false', 'data-kind': name,
        text: (name || 'All') + ' (' + total + ')',
        onclick: function () { kind = name; draw(); }
      });
    });

    function draw() {
      var typed = search.value.trim();
      var wanted = typed.toLowerCase();
      var shown = TERMS.filter(function (term) {
        return (!kind || term[1] === kind) && (term[0] + ' ' + term[3]).toLowerCase().indexOf(wanted) !== -1;
      });
      buttons.forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-kind') === kind));
      });
      ui.setText(count, 'Showing ' + shown.length + ' of ' + TERMS.length + ' terms');
      empty.hidden = shown.length > 0;
      ui.setText(emptyText, typed ? 'Nothing matches \u201C' + typed + '\u201D' + (kind ? ' in ' + kind : '') + '. Try a shorter word.' : '');
      list.textContent = '';
      shown.forEach(function (term) {
        var place = PLACES[term[2]];
        list.appendChild(h('li', { class: 'term' }, [
          h('div', { class: 'term-head' }, [h('h3', { class: 'term-name', text: term[0] }), h('span', { class: 'term-kind', text: term[1] })]),
          h('p', { class: 'term-text', text: term[3] }),
          h('a', { class: 'term-link', href: place[0], 'aria-label': 'See ' + term[0] + ' on ' + place[1], text: 'See it: ' + place[1] })
        ]));
      });
    }

    var inputs = ui.inputs();
    view.appendChild(h('div', { class: 'guide' }, [
      h('p', { class: 'kicker', text: 'Reference' }),
      h('h1', { text: 'Field Guide' }),
      h('p', { class: 'lede', text: 'Every term this site uses, in plain words, with a link to the place where you can see it at work. Below the glossary, every formula is filled in with your own numbers.' }),
      h('section', { class: 'panel', 'aria-labelledby': 'glossary-title' }, [
        h('h2', { id: 'glossary-title', text: 'Glossary' }),
        h('div', { class: 'guide-tools' }, [
          h('div', { class: 'field' }, [h('label', { for: 'guide-search', text: 'Search terms and definitions' }), search]),
          h('div', { class: 'row-actions', role: 'group', 'aria-label': 'Kind of term' }, buttons)
        ]),
        count,
        empty,
        list
      ]),
      h('section', { class: 'panel', 'aria-labelledby': 'formulas-title' }, [
        h('h2', { id: 'formulas-title', text: 'The formulas, with your numbers' }),
        h('p', { class: 'field-hint', text: 'Each formula is written in words, then with your current values, then the result. Large amounts in the sums are shown to the nearest dollar, so a hand check can differ in the last digit.' }),
        h('ol', { class: 'formula-list' }, formulas(inputs, model.compute(inputs)).map(function (formula) {
          return h('li', { class: 'formula' }, [
            h('h3', { class: 'formula-name', text: formula.name }),
            h('p', { class: 'formula-words', text: formula.words }),
            h('p', { class: 'formula-sum', text: formula.sum }),
            h('p', { class: 'formula-result', text: '= ' + formula.result })
          ]);
        }))
      ])
    ]));
    draw();
  }

  WDTC.sections.push({
    title: 'The Field Guide',
    text: TERMS.length + ' terms in plain words, with a search, and every formula filled in with your own numbers.',
    href: '#/guide',
    action: 'Open the Field Guide'
  });

  WDTC.registerPage({
    nav: 'guide',
    match: function (parts) { return parts.length === 1 && parts[0] === 'guide' ? {} : null; },
    title: function () { return 'Field Guide'; },
    render: render
  });
})(window);

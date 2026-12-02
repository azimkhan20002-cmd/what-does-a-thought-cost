/* Home: what this is, how it works, and where the visitor left off. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var fmt = WDTC.fmt;
  var ui = WDTC.ui;
  var tour = WDTC.tour;
  var h = ui.h;
  var QUOTE_LIMIT = 80;

  var STEPS = [
    { title: 'Type a real question', text: 'Start with something you would actually ask. The tour prices that exact question, not a textbook example.' },
    { title: 'Drag the levers', text: 'Chip cost, speed, how busy the chip is. Move one and watch every number that depends on it move with it.' },
    { title: 'Read it in one line', text: 'Each stop ends with a single plain sentence that says what the numbers mean, so you never have to decode a chart.' }
  ];

  function shortQuote(text) {
    var letters = Array.from(text.trim());
    return letters.length > QUOTE_LIMIT ? letters.slice(0, QUOTE_LIMIT).join('') + '\u2026' : letters.join('');
  }

  /* One sentence that prices the visitor's own question with the same sum the Tour uses. */
  function liveLine() {
    var inputs = ui.inputs();
    var result = model.compute(inputs);
    var cost = fmt.smallMoney(result.costPerAnswer);
    if (result.promptTokens === 0) {
      return 'You have not typed a question yet. A reply of ' + fmt.count(inputs.answerTokens, 'token', 'tokens') + ' on its own costs about ' + cost + ' to make.';
    }
    return 'Right now your question, \u201C' + shortQuote(inputs.question) + '\u201D, costs about ' + cost + ' to answer.';
  }

  WDTC.registerPage({
    nav: 'home',
    match: function (parts) {
      return parts.length === 0 ? {} : null;
    },
    title: function () { return 'Home'; },
    render: function (view) {
      var visited = tour.visitedStops().length;
      var scored = WDTC.sections.filter(function (section) { return section.progress; });

      view.appendChild(h('section', { class: 'hero' }, [
        h('p', { class: 'kicker', text: 'An interactive field trip' }),
        h('h1', { text: 'What does a thought cost?' }),
        h('p', { class: 'lede', text: 'Every answer an AI gives is made of tokens, and every token rents a slice of an expensive chip. Follow one answer from your keyboard to the bill, and see where the money goes.' }),
        h('p', { class: 'hero-live', text: liveLine() }),
        h('div', { class: 'hero-actions' }, [
          h('a', { class: 'button primary', href: tour.address(tour.nextStop()), text: visited === 0 ? 'Start the tour' : 'Continue the tour' }),
          h('div', { class: 'progress-lines' }, scored.map(function (section) {
            return h('p', { class: 'progress', text: section.progress() });
          }))
        ])
      ]));

      view.appendChild(h('section', { class: 'how', 'aria-labelledby': 'sections-title' }, [
        h('h2', { id: 'sections-title', text: 'Where to go' }),
        h('ul', { class: 'steps' }, WDTC.sections.filter(function (section) { return section.href; }).map(function (section) {
          return h('li', { class: 'step section-card' }, [
            h('h3', { text: section.title }),
            h('p', { text: section.text }),
            h('a', { class: 'button', href: section.href, text: section.action })
          ]);
        }))
      ]));

      view.appendChild(h('section', { class: 'how', 'aria-labelledby': 'how-title' }, [
        h('h2', { id: 'how-title', text: 'How it works' }),
        h('ol', { class: 'steps' }, STEPS.map(function (step, index) {
          return h('li', { class: 'step' }, [
            h('span', { class: 'step-number', 'aria-hidden': 'true', text: String(index + 1) }),
            h('h3', { text: step.title }),
            h('p', { text: step.text })
          ]);
        }))
      ]));

      view.appendChild(h('section', { class: 'promise', 'aria-labelledby': 'promise-title' }, [
        h('h2', { id: 'promise-title', text: 'Honest numbers' }),
        h('p', { text: 'Nothing here is a real company\u2019s figure. Every starting number is an example chosen to be reasonable and easy to follow, and every one of them is yours to change. What you type and choose is kept in this browser only.' })
      ]));
    }
  });
})(window);

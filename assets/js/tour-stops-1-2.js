/* Tour stops 1 and 2. Each stop draws itself once and returns a function that refreshes its numbers. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var fmt = WDTC.fmt;
  var store = WDTC.store;
  var ui = WDTC.ui;
  var h = ui.h;
  var CHIP_TINTS = 4;

  function tokensText(n) {
    return fmt.count(n, 'token', 'tokens');
  }

  /* ---------- Stop 1: A question becomes tokens ---------- */

  WDTC.tour.stops.push({
    title: 'A question becomes tokens',
    lede: 'An AI does not read words. It reads tokens: small pieces of text, often a short word or a slice of a long one. Tokens are the unit everything else on this tour is counted and paid in.',
    render: function (body) {
      var question = h('textarea', {
        id: 'question', rows: '3', spellcheck: 'false',
        'aria-describedby': 'question-length',
        oninput: function () { store.patch('inputs', { question: question.value }); }
      });
      var length = h('p', { class: 'field-hint', id: 'question-length' });
      var chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Tokens in your question' });
      var promptCount = h('p', { class: 'chips-count' });
      var reply = ui.slider({
        key: 'answerTokens',
        hint: 'A one-line reply is about 50 tokens. A long, detailed one can run to thousands.'
      });
      var total = ui.tile('Tokens per answer');
      var read = h('p', { class: 'read', 'aria-live': 'polite' });

      body.appendChild(h('div', { class: 'stop-grid' }, [
        h('section', { class: 'panel', 'aria-label': 'Your question' }, [
          h('div', { class: 'field' }, [
            h('div', { class: 'field-head' }, [h('label', { for: 'question', text: 'Your question' })]),
            question,
            length
          ]),
          chips,
          promptCount,
          reply.el
        ]),
        h('section', { class: 'panel results', 'aria-label': 'Result' }, [
          total.el,
          read,
          h('p', { class: 'fine-print', text: 'The split shown here is an approximation. Real AI systems cut text with their own rulebooks, so real counts differ. A common rule of thumb in English is about four characters per token.' })
        ])
      ]));

      return function update() {
        var inputs = ui.inputs();
        var result = model.compute(inputs);
        var tokens = model.tokenize(inputs.question);

        if (question.value !== inputs.question) question.value = inputs.question;
        ui.setText(length, Array.from(inputs.question).length + ' of ' + model.QUESTION_MAX + ' characters');

        chips.textContent = '';
        if (tokens.length === 0) {
          chips.appendChild(h('p', { class: 'chips-empty', text: 'Type a question above to see its tokens.' }));
        }
        tokens.forEach(function (token, index) {
          chips.appendChild(h('span', { class: 'chip tint-' + (index % CHIP_TINTS), text: token }));
        });

        ui.setText(promptCount, tokensText(result.promptTokens) + ' in your question (approximate)');
        reply.sync();
        total.set(fmt.int(result.tokensPerAnswer), tokensText(result.promptTokens) + ' in the question + ' + tokensText(inputs.answerTokens) + ' in the reply');
        ui.setText(read, result.promptTokens === 0
          ? 'With no question typed, the answer is just the reply: ' + tokensText(result.tokensPerAnswer) + ' for the machine to produce.'
          : 'Your question is ' + tokensText(result.promptTokens) + '. With a reply of ' + tokensText(inputs.answerTokens) + ', the machine handles ' + fmt.int(result.tokensPerAnswer) + ' tokens per answer.');
      };
    }
  });

  /* ---------- Stop 2: Tokens rent a chip ---------- */

  WDTC.tour.stops.push({
    title: 'Tokens rent a chip',
    lede: 'Tokens are produced by specialised chips that are rented or owned by the hour. The meter runs whether the chip is busy or idle, so three things set the cost of an answer: the hourly rate, the speed, and how much of the hour is spent working.',
    render: function (body) {
      var controls = [
        ui.slider({ key: 'gpuCost', hint: 'What one chip costs to run for an hour, busy or not.' }),
        ui.slider({ key: 'tps', hint: 'How many tokens one chip produces each second while working, across everyone it is serving.' }),
        ui.slider({ key: 'util', hint: 'The part of each hour the chip is actually answering questions.' })
      ];
      var perMillion = ui.tile('Chip cost per million tokens');
      var perAnswer = ui.tile('Cost of this answer');
      var chipTime = ui.tile('Chip time for this answer');
      var minutes = [];
      for (var i = 0; i < 60; i += 1) minutes.push(h('span', { class: 'minute' }));
      var hourBar = h('div', { class: 'hour-bar', role: 'img' }, minutes);
      var hourCaption = h('p', { class: 'hour-caption' });
      var read = h('p', { class: 'read', 'aria-live': 'polite' });
      var sum = h('p', { class: 'sum' });

      body.appendChild(h('div', { class: 'stop-grid' }, [
        h('section', { class: 'panel', 'aria-label': 'The chip' }, controls.map(function (control) { return control.el; })),
        h('section', { class: 'panel results', 'aria-label': 'Result' }, [
          perMillion.el,
          h('div', { class: 'tile-row' }, [perAnswer.el, chipTime.el]),
          h('div', { class: 'hour' }, [
            h('p', { class: 'tile-label', text: 'One hour of chip time' }),
            hourBar,
            hourCaption
          ]),
          read,
          h('details', { class: 'working' }, [h('summary', { text: 'Show the arithmetic' }), sum])
        ])
      ]));

      return function update() {
        var inputs = ui.inputs();
        var result = model.compute(inputs);
        var perMillionText = fmt.smallMoney(result.costPerMillionTokens);
        var minutesText = result.busyMinutes + ' busy minutes, ' + result.idleMinutes + ' idle minutes';

        controls.forEach(function (control) { control.sync(); });
        perMillion.set(perMillionText);
        perAnswer.set(fmt.smallMoney(result.costPerAnswer), fmt.answersPerDollar(result.answersPerDollar));
        chipTime.set(fmt.seconds(result.chipSeconds), fmt.int(result.tokensPerAnswer) + ' tokens at ' + fmt.int(inputs.tps) + ' a second');

        minutes.forEach(function (minute, index) {
          minute.classList.toggle('is-busy', index < result.busyMinutes);
        });
        hourBar.setAttribute('aria-label', minutesText);
        ui.setText(hourCaption, minutesText + '. You pay for all 60.');

        ui.setText(read, 'At ' + fmt.money(inputs.gpuCost) + ' an hour, a chip that is busy ' + inputs.util + '% of the time makes a million tokens for ' + perMillionText + '. Your ' + fmt.int(result.tokensPerAnswer) + '\u2011token answer costs about ' + fmt.plainCost(result.costPerAnswer) + '.');
        ui.setText(sum, fmt.money(inputs.gpuCost) + ' \u00F7 (' + fmt.int(inputs.tps) + ' tokens a second \u00D7 3,600 seconds \u00D7 ' + inputs.util + '% busy) \u00D7 1,000,000 = ' + perMillionText + ' per million tokens. Then ' + fmt.int(result.tokensPerAnswer) + ' tokens \u00D7 that rate = ' + fmt.smallMoney(result.costPerAnswer) + ' for this answer.');
      };
    }
  });
})(window);

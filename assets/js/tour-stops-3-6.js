/* Tour stops 3 to 6. Each stop draws itself once and returns a function that refreshes its numbers.
   Every figure comes from the arithmetic file; nothing is calculated here. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var fmt = WDTC.fmt;
  var ui = WDTC.ui;
  var charts = WDTC.charts;
  var figures = WDTC.figures;
  var tour = WDTC.tour;
  var h = ui.h;

  var EVEN_BAND = 0.5;        // a margin within this many percent of zero is called break-even
  var QUESTIONS_AXIS = model.LEVERS.qPerDay.max;
  var MAX_DOTS = 120;

  function panel(label, children) {
    return h('section', { class: 'panel', 'aria-label': label }, children);
  }

  function results(children) {
    return h('section', { class: 'panel results', 'aria-label': 'Result' }, children);
  }

  function sliders(specs) {
    return specs.map(function (spec) { return ui.slider(spec); });
  }

  function els(controls) {
    return controls.map(function (control) { return control.el; });
  }

  function syncAll(controls) {
    controls.forEach(function (control) { control.sync(); });
  }

  var word = ui.word;
  var markSign = ui.markSign;

  /* ---------- Stop 3: The price tag ---------- */

  tour.stops.push({
    title: 'The price tag',
    lede: 'Businesses that build on an AI usually pay by the token: a price for every million tokens that go in and come out. Set that price and see what one answer earns, and whether it covers the chip time from the last stop.',
    render: function (body) {
      var controls = sliders([{ key: 'pricePerM', hint: 'What a customer is charged for every million tokens. This price applies to this stop only.' }]);
      var pays = ui.tile('Customer pays for this answer');
      var costs = ui.tile('It costs');
      var margin = ui.tile('Profit on this answer');
      var even = ui.tile('Breakeven price');
      var priceBar = h('span', { class: 'bar is-price' });
      var costBar = h('span', { class: 'bar is-cost' });
      var priceLabel = h('span', { class: 'bar-label' });
      var costLabel = h('span', { class: 'bar-label' });
      var picture = ui.figure('Price against cost, one answer', h('div', { class: 'bars' }, [
        h('div', { class: 'bar-row' }, [h('span', { class: 'bar-name', text: 'Price' }), h('span', { class: 'bar-track' }, [priceBar]), priceLabel]),
        h('div', { class: 'bar-row' }, [h('span', { class: 'bar-name', text: 'Cost' }), h('span', { class: 'bar-track' }, [costBar]), costLabel])
      ]));
      var read = h('p', { class: 'read', 'aria-live': 'polite' });

      body.appendChild(h('div', { class: 'stop-grid' }, [
        panel('The price', els(controls)),
        results([margin.el, h('div', { class: 'tile-row' }, [pays.el, costs.el, even.el]), picture.el, read])
      ]));

      return function update() {
        var inputs = ui.inputs();
        var r = model.compute(inputs);
        var price = fmt.money(inputs.pricePerM);
        var paid = fmt.smallMoney(r.pricePerAnswer);
        var cost = fmt.smallMoney(r.costPerAnswer);
        var gap = fmt.smallMoney(Math.abs(r.marginPerAnswer));
        var evenPrice = fmt.smallMoney(r.costPerMillionTokens);
        var widest = Math.max(r.pricePerAnswer, r.costPerAnswer);

        syncAll(controls);
        pays.set(paid, fmt.int(r.tokensPerAnswer) + ' tokens at ' + price + ' per million');
        costs.set(cost, 'chip time, from Stop 2');
        margin.set(gap, 'Margin ' + fmt.pct(r.marginPct), word(r.marginPerAnswer, 'Profit on this answer', 'Loss on this answer'));
        markSign(margin, r.marginPerAnswer);
        even.set(evenPrice, 'per million tokens');

        priceBar.style.width = (r.pricePerAnswer / widest * 100) + '%';
        costBar.style.width = (r.costPerAnswer / widest * 100) + '%';
        ui.setText(priceLabel, paid);
        ui.setText(costLabel, cost);
        picture.describe('Price ' + paid + ' against cost ' + cost + ' for this answer: a ' + word(r.marginPerAnswer, 'profit', 'loss') + ' of ' + gap + '.');

        if (Math.abs(r.marginPct) < EVEN_BAND) {
          ui.setText(read, 'At ' + price + ' per million tokens the customer pays ' + paid + ' for this answer, which is almost exactly what it costs to make. This answer roughly breaks even.');
        } else if (r.marginPerAnswer > 0) {
          ui.setText(read, 'At ' + price + ' per million tokens the customer pays ' + paid + ' for this answer and it costs ' + cost + ' to make. You keep ' + gap + ', a margin of ' + fmt.pct(r.marginPct) + '. Below ' + evenPrice + ' per million tokens this answer loses money.');
        } else {
          ui.setText(read, 'At ' + price + ' per million tokens the customer pays ' + paid + ', but the answer costs ' + cost + ' to make. That is a loss of ' + gap + ' on every answer, a margin of ' + fmt.pct(r.marginPct) + '. The price has to reach ' + evenPrice + ' per million tokens to break even.');
        }
      };
    }
  });

  /* ---------- Stop 4: The all-you-can-eat problem ---------- */

  tour.stops.push({
    title: 'The all-you-can-eat problem',
    lede: 'Most people do not pay by the token. They pay a flat monthly subscription and ask as much as they like. The price is fixed, but the cost grows with every question, so the same plan is very profitable for a light user and a loss on a heavy one.',
    render: function (body) {
      var controls = sliders([
        { key: 'subPrice', hint: 'What one subscriber pays each month, however much they use it.' },
        { key: 'qPerDay', hint: 'How many questions this subscriber asks on an average day.' }
      ]);
      var cost = ui.tile('Monthly cost to serve this subscriber');
      var margin = ui.tile('Profit per subscriber');
      var cross = ui.tile('Turns unprofitable above');
      var chart = charts.lineChart();
      var picture = ui.figure('Cost of a subscriber as questions rise', chart.el);
      var read = h('p', { class: 'read', 'aria-live': 'polite' });

      body.appendChild(h('div', { class: 'stop-grid' }, [
        panel('The subscriber', els(controls)),
        results([margin.el, h('div', { class: 'tile-row' }, [cost.el, cross.el]), picture.el, read])
      ]));

      function update() {
        var inputs = ui.inputs();
        var r = model.compute(inputs);
        var price = fmt.dollars(inputs.subPrice);
        var served = fmt.smallMoney(r.subscriberCost);
        var gap = fmt.money(Math.abs(r.subscriberMargin));
        var crossing = fmt.int(r.crossoverQuestions);
        var costAtEdge = model.subscriberCostAt(inputs, QUESTIONS_AXIS);
        var onChart = inputs.subPrice > 0 && r.crossoverQuestions <= QUESTIONS_AXIS;
        var questions = fmt.count(inputs.qPerDay, 'question', 'questions') + ' a day';

        syncAll(controls);
        cost.set(served, questions + ' for 30 days');
        margin.set(gap, 'a month', word(r.subscriberMargin, 'Profit per subscriber', 'Loss per subscriber'));
        markSign(margin, r.subscriberMargin);
        if (inputs.subPrice === 0) cross.set('0', 'questions a day: every question is a loss');
        else cross.set(crossing, 'questions a day');

        var points = [{ x: inputs.qPerDay, y: r.subscriberCost, label: 'This subscriber', kind: 'you', below: true }];
        if (onChart) points.push({ x: r.crossoverQuestions, y: inputs.subPrice, label: 'Cost meets price', kind: 'key' });
        chart.draw({
          xMax: QUESTIONS_AXIS, yMin: 0, yMax: Math.max(costAtEdge, inputs.subPrice) * 1.15,
          xTitle: 'Questions per day', xText: fmt.int, yText: fmt.shortMoney,
          lines: [
            { from: [0, 0], to: [QUESTIONS_AXIS, costAtEdge], kind: 'cost', label: 'Cost to serve' },
            { from: [0, inputs.subPrice], to: [QUESTIONS_AXIS, inputs.subPrice], kind: 'price', label: 'Price ' + price }
          ],
          points: points
        });

        var chartText;
        if (inputs.subPrice === 0) chartText = 'At a price of $0 the cost line is above the price from the first question. This subscriber asks ' + fmt.int(inputs.qPerDay) + ' a day and costs ' + served + ' a month.';
        else if (onChart) chartText = 'Cost reaches the ' + price + ' price at about ' + crossing + ' questions a day. This subscriber asks ' + fmt.int(inputs.qPerDay) + ' and costs ' + served + ' a month.';
        else chartText = 'The cost line does not reach the ' + price + ' price on this chart. It would take about ' + crossing + ' questions a day. This subscriber asks ' + fmt.int(inputs.qPerDay) + ' and costs ' + served + ' a month.';
        picture.describe(chartText);

        if (inputs.subPrice === 0) {
          ui.setText(read, 'At a price of $0, every question is a loss: this subscriber costs ' + served + ' a month to serve and pays nothing.');
        } else if (r.subscriberMargin >= 0) {
          ui.setText(read, 'A subscriber who asks ' + questions + ' costs ' + served + ' a month to serve and pays ' + price + ', so you keep ' + gap + '. The same subscriber turns unprofitable above about ' + crossing + ' questions a day.');
        } else {
          ui.setText(read, 'A subscriber who asks ' + questions + ' costs ' + served + ' a month to serve but pays only ' + price + '. That is a loss of ' + gap + ' a month on this subscriber, who is past the limit of about ' + crossing + ' questions a day.');
        }
      }

      update.destroy = chart.destroy;
      return update;
    }
  });

  /* ---------- Stop 5: Now multiply ---------- */

  /* The smallest round number of chips per dot that keeps the picture to MAX_DOTS dots. */
  function chipsPerDot(chips) {
    var sizes = [1, 2, 5];
    for (var scale = 1; ; scale *= 10) {
      for (var i = 0; i < sizes.length; i += 1) {
        if (chips / (sizes[i] * scale) <= MAX_DOTS) return sizes[i] * scale;
      }
    }
  }

  tour.stops.push({
    title: 'Now multiply',
    lede: 'One subscriber is a rounding error. A product has millions of users, and most of them never pay. Everyone who asks a question adds to the chip bill. Only the paying share adds to revenue.',
    render: function (body) {
      var controls = sliders([
        { key: 'users', hint: 'Everyone who uses the product in a month, paying or not.' },
        { key: 'paidShare', hint: 'The part of those users who have a subscription. The rest use it free.' }
      ]);
      var revenue = ui.tile('Monthly revenue');
      var bill = ui.tile('Chip bill');
      var gross = ui.tile('Gross profit');
      var grossMargin = ui.tile('Gross margin');
      var chips = ui.tile('Chips needed');
      var free = ui.tile('Free users cost');
      var dots = h('div', { class: 'dots' });
      var picture = ui.figure('The chips behind the product', dots);
      var read = h('p', { class: 'read', 'aria-live': 'polite' });

      body.appendChild(h('div', { class: 'stop-grid' }, [
        panel('The user base', els(controls)),
        results([
          gross.el,
          h('div', { class: 'tile-row' }, [revenue.el, bill.el, grossMargin.el, free.el, chips.el]),
          picture.el,
          read
        ])
      ]));

      return function update() {
        var inputs = ui.inputs();
        var r = model.compute(inputs);
        var st = r.statement;
        var perDot = chipsPerDot(r.chipsNeeded);
        var dotCount = Math.ceil(r.chipsNeeded / perDot);
        var users = fmt.int(inputs.users);
        var answers = fmt.int(r.monthlyAnswers);

        syncAll(controls);
        revenue.set(fmt.dollars(st.revenue), fmt.int(r.payingUsers) + ' paying at ' + fmt.dollars(inputs.subPrice));
        bill.set(fmt.dollars(st.chipBill), answers + ' answers a month');
        gross.set(fmt.dollars(Math.abs(st.grossProfit)), 'a month, after the chip bill', word(st.grossProfit, 'Gross profit', 'Gross loss'));
        markSign(gross, st.grossProfit);
        grossMargin.set(fmt.pct(st.grossMarginPct), st.grossMarginPct === null ? 'no revenue to measure against' : 'of each revenue dollar');
        chips.set(fmt.int(r.chipsNeeded), 'running all month at ' + inputs.util + '% busy');
        free.set(fmt.dollars(r.freeUsersCost), 'a month, for ' + fmt.int(r.freeUsers) + ' who pay nothing');

        if (dots.childElementCount !== dotCount) {
          dots.textContent = '';
          for (var i = 0; i < dotCount; i += 1) dots.appendChild(h('span', { class: 'dot' }));
        }
        picture.describe(fmt.count(r.chipsNeeded, 'chip', 'chips') + ' running around the clock. Each dot is ' + fmt.count(perDot, 'chip', 'chips') + '.');

        if (st.revenue === 0) {
          ui.setText(read, 'Nobody pays, so there is no revenue. Answering ' + answers + ' questions a month still costs ' + fmt.dollars(st.chipBill) + ' in chip time, and all of it is a loss.');
        } else if (st.grossProfit >= 0) {
          ui.setText(read, users + ' users bring in ' + fmt.dollars(st.revenue) + ' a month, because ' + inputs.paidShare + '% of them pay. Answering all ' + answers + ' questions costs ' + fmt.dollars(st.chipBill) + ' in chip time, which leaves ' + fmt.dollars(st.grossProfit) + ': a gross margin of ' + fmt.pct(st.grossMarginPct) + '. Free users account for ' + fmt.dollars(r.freeUsersCost) + ' of the chip bill.');
        } else {
          ui.setText(read, users + ' users bring in ' + fmt.dollars(st.revenue) + ' a month, but answering all ' + answers + ' questions costs ' + fmt.dollars(st.chipBill) + ' in chip time. That is a gross loss of ' + fmt.dollars(-st.grossProfit) + ' a month before any other cost. Free users account for ' + fmt.dollars(r.freeUsersCost) + ' of the chip bill.');
        }
      };
    }
  });

  /* ---------- Stop 6: The bill that came first ---------- */

  tour.stops.push({
    title: 'The bill that came first',
    lede: 'Long before the first question, someone paid to train the model, and someone pays the people and the offices every month. Those costs do not shrink when users are few. Spread the training bill over the model\u2019s useful life, add the running costs, and see how many users it takes to cover them.',
    render: function (body) {
      var controls = sliders([
        { key: 'trainCost', hint: 'The one-off cost of training the model, paid before launch.' },
        { key: 'lifeMonths', hint: 'How long the model earns money before a newer one replaces it.' },
        { key: 'fixedMonthly', hint: 'Staff, offices and everything else that does not change with usage.' }
      ]);
      var training = ui.tile('Training cost per month');
      var operating = ui.tile('Operating profit');
      var breakeven = ui.tile('Breakeven users');
      var picture = figures.breakeven();
      var table = ui.statementTable('Monthly income statement');
      var read = h('p', { class: 'read', 'aria-live': 'polite' });
      var close = h('p', { class: 'tour-close' });

      body.appendChild(h('div', { class: 'stop-grid' }, [
        panel('The fixed costs', els(controls).concat([table.el])),
        results([operating.el, h('div', { class: 'tile-row' }, [training.el, breakeven.el]), picture.el, read])
      ]));
      body.appendChild(close);

      function update() {
        var inputs = ui.inputs();
        var r = model.compute(inputs);
        var st = r.statement;
        var result = fmt.dollars(Math.abs(st.operating));
        var evenWords = r.breakevenUsers === null ? '' : fmt.bigCount(r.breakevenUsers);

        syncAll(controls);
        training.set(fmt.dollars(st.training), fmt.dollars(inputs.trainCost) + ' over ' + fmt.count(inputs.lifeMonths, 'month', 'months'));
        operating.set(result, 'a month', word(st.operating, 'Operating profit', 'Operating loss'));
        markSign(operating, st.operating);
        if (r.breakevenUsers === null) breakeven.set('No breakeven', 'each user costs more than they bring in');
        else breakeven.set(evenWords, fmt.int(r.breakevenUsers) + ' users' + (r.pastBreakeven ? '. You are past it.' : ' at these settings'));
        table.set(st);
        picture.update(inputs, r);

        var opening = 'The model cost ' + fmt.dollars(inputs.trainCost) + ' to train. Spread over ' + fmt.count(inputs.lifeMonths, 'month', 'months') + ' that is ' + fmt.dollars(st.training) + ' a month, plus ' + fmt.dollars(st.running) + ' of running costs. Against a ' + word(st.grossProfit, 'gross profit', 'gross loss') + ' of ' + fmt.dollars(Math.abs(st.grossProfit)) + ', the business ';
        if (r.breakevenUsers === null) {
          ui.setText(read, opening + 'loses ' + result + ' a month. Each user costs more than they bring in, so there is no breakeven: growth only makes the loss bigger.');
        } else if (r.pastBreakeven) {
          ui.setText(read, opening + 'earns ' + result + ' a month. It is past breakeven, which sits at about ' + evenWords + ' users.');
        } else {
          ui.setText(read, opening + 'loses ' + result + ' a month. It needs about ' + evenWords + ' users to break even.');
        }

        var visited = tour.visitedStops().length;
        ui.setText(close, visited === tour.stops.length
          ? 'That is the whole journey: one question, six stops, one income statement. You have finished the Tour.'
          : 'You have visited ' + visited + ' of ' + tour.stops.length + ' stops. The earlier stops show where these numbers come from.');
      }

      update.destroy = picture.destroy;
      return update;
    }
  });
})(window);

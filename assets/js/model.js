/* The arithmetic for the whole site lives here. No page does its own sums. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC = root.WDTC || {};

  var DEFAULT_QUESTION = 'Why is the sky blue?';
  var QUESTION_MAX = 300;
  var WORD_TOKEN_MAX = 6;   // a word up to this long counts as one token
  var WORD_CHUNK = 4;       // longer words are cut into pieces this long
  var DAYS = 30;            // days in the model's month
  var HOURS = DAYS * 24;    // chip hours in that month
  var POSITIONS = 1000;     // slider positions for the stretched-scale levers

  /* ---------- how numbers are written ---------- */

  function int(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  function fixed(n, decimals) {
    return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  /* Amounts in tiles and sentences are never negative: a loss is written as a positive amount with the word "loss".
     Only the statement (brackets) and chart axes (minus sign) show a sign, through ledger() and shortMoney(). */
  function money(n) {
    return '$' + fixed(n, 2);
  }

  var BIG_UNITS = [[1e15, 'quadrillion', 'Q'], [1e12, 'trillion', 'T'], [1e9, 'billion', 'B'], [1e6, 'million', 'M']];

  /* A large count in words: 7.1 million, 850 thousand. One decimal until the number has three digits. */
  function bigCount(n) {
    for (var i = 0; i < BIG_UNITS.length; i += 1) {
      var scaled = n / BIG_UNITS[i][0];
      if (scaled >= 1) return fixed(scaled, scaled >= 100 ? 0 : 1) + ' ' + BIG_UNITS[i][1];
    }
    return n >= 1e4 ? fixed(n / 1e3, 0) + ' thousand' : int(n);
  }

  /* Whole dollars, for the big monthly figures. From ten billion up it switches to words so it always fits its tile. */
  function dollars(n) {
    return '$' + (n >= 1e10 ? bigCount(n) : int(n));
  }

  /* Money that may be far below one cent: keep two meaningful digits instead of showing $0.00. */
  function smallMoney(n) {
    if (n === 0 || n >= 0.01) return money(n);
    return '$' + n.toFixed(Math.min(8, 1 - Math.floor(Math.log10(n))));
  }

  /* A number cut to this many meaningful digits: 3.47 or 0.13. Whole numbers with more digits are left whole. */
  function meaningful(n, digits) {
    if (n === 0) return '0';
    var size = Math.abs(n);
    if (size >= Math.pow(10, digits)) return int(n);
    var decimals = Math.max(0, Math.min(8, digits - 1 - Math.floor(Math.log10(size))));
    return fixed(n, decimals);
  }

  /* A cost in everyday words: cents below one dollar, dollars from one dollar up. */
  function plainCost(amount) {
    if (amount >= 1) return money(amount);
    var value = amount * 100;
    return meaningful(value, 2) + (value === 1 ? ' cent' : ' cents');
  }

  function seconds(n) {
    var text = n >= 10 ? fixed(n, 1) : fixed(n, 2);
    return text + (text === '1.00' ? ' second' : ' seconds');
  }

  function count(n, singular, plural) {
    return int(n) + ' ' + (n === 1 ? singular : plural);
  }

  /* How many answers a dollar buys. When one answer costs more than a dollar, say what one answer costs instead. */
  function answersPerDollar(perDollar) {
    if (perDollar < 1) return 'about ' + money(1 / perDollar) + ' per answer';
    return count(Math.round(perDollar), 'answer per dollar', 'answers per dollar');
  }

  /* A percent with one decimal. A percent of nothing (no revenue) is written "n/a". */
  function pct(n) {
    return n === null ? 'n/a' : fixed(n, 1) + '%';
  }

  /* Money for a chart, where room is tight: $1.2M, -$4.8M, $850K, $20. Two meaningful digits unless more are asked for. */
  function shortMoney(n, digits) {
    var size = Math.abs(n);
    var sign = n < 0 ? '-$' : '$';
    var keep = digits || 2;
    for (var i = 0; i < BIG_UNITS.length; i += 1) {
      if (size >= BIG_UNITS[i][0]) return sign + meaningful(size / BIG_UNITS[i][0], keep) + BIG_UNITS[i][2];
    }
    return sign + meaningful(size >= 1e3 ? size / 1e3 : size, keep) + (size >= 1e3 ? 'K' : '');
  }

  /* Whole dollars with a minus sign for a fall. With plus, a rise gets a plus sign: +$200,000. */
  function signedDollars(n, plus) {
    var whole = Math.round(n);
    return (whole < 0 ? '-' : plus && whole > 0 ? '+' : '') + '$' + int(Math.abs(whole));
  }

  /* Finance-table style: no dollar sign, negatives in brackets. */
  function ledger(n) {
    return n < 0 ? '(' + int(-n) + ')' : int(n);
  }

  /* A percent in the same style: brackets when negative, "n/a" when there is nothing to measure against. */
  function ledgerPct(n) {
    if (n === null) return 'n/a';
    return n < 0 ? '(' + pct(-n) + ')' : pct(n);
  }

  /* ---------- the levers ---------- */

  /* Every adjustable number: its range, its step, its illustrative starting value and how it is shown.
     'stretched' levers cover a huge range, so their sliders move in round numbers instead of even steps. */
  var LEVERS = {
    answerTokens: { label: 'Reply length', min: 50, max: 4000, step: 50, def: 500,
      show: function (v) { return count(v, 'token', 'tokens'); } },
    contextTokens: { label: 'Context & history (input)', min: 0, max: 20000, step: 100, def: 0,
      show: function (v) { return count(v, 'token', 'tokens'); } },
    outputRatio: { label: 'Output / input cost ratio', min: 1, max: 8, step: 0.5, def: 1,
      show: function (v) { return fixed(v, 1) + '\u00d7'; } },
    cacheHit: { label: 'Prompt cache hit rate', min: 0, max: 90, step: 5, def: 0,
      show: function (v) { return v + '%'; } },
    gpuCost: { label: 'Chip cost per hour', min: 0.5, max: 10, step: 0.1, def: 3,
      show: function (v) { return money(v) + ' an hour'; } },
    tps: { label: 'Chip speed', min: 100, max: 5000, step: 50, def: 800,
      show: function (v) { return int(v) + ' tokens a second'; } },
    util: { label: 'Busy share of the hour', min: 5, max: 100, step: 5, def: 40,
      show: function (v) { return v + '%'; } },
    pricePerM: { label: 'Price per million tokens', min: 0.1, max: 30, step: 0.1, def: 6,
      show: function (v) { return money(v); } },
    subPrice: { label: 'Subscription price per month', min: 0, max: 100, step: 1, def: 20,
      show: function (v) { return dollars(v) + ' a month'; } },
    qPerDay: { label: 'Questions per day', min: 1, max: 1000, step: 1, def: 8,
      show: function (v) { return int(v) + ' a day'; } },
    users: { label: 'Users', min: 10000, max: 50000000, step: 1, def: 2000000, stretched: true,
      show: function (v) { return int(v); } },
    paidShare: { label: 'Share who pay', min: 0, max: 100, step: 1, def: 5,
      show: function (v) { return v + '%'; } },
    trainCost: { label: 'Training cost', min: 1000000, max: 1000000000, step: 1, def: 60000000, stretched: true,
      show: function (v) { return dollars(v); } },
    lifeMonths: { label: 'Useful life of the model', min: 6, max: 48, step: 1, def: 18,
      show: function (v) { return count(v, 'month', 'months'); } },
    fixedMonthly: { label: 'Running costs per month', min: 0, max: 20000000, step: 100000, def: 1500000,
      show: function (v) { return dollars(v) + ' a month'; } }
  };

  function decimalsOf(step) {
    var text = String(step);
    var dot = text.indexOf('.');
    return dot === -1 ? 0 : text.length - dot - 1;
  }

  /* Force a value into a lever's range and onto its step. Anything that is not a real number becomes the starting value. */
  function snap(key, value) {
    var lever = LEVERS[key];
    if (typeof value !== 'number' || !isFinite(value)) return lever.def;
    var bounded = Math.min(lever.max, Math.max(lever.min, value));
    var steps = Math.round((bounded - lever.min) / lever.step);
    return Number((lever.min + steps * lever.step).toFixed(decimalsOf(lever.step)));
  }

  /* Stretched-scale sliders: slider position (0 to POSITIONS) to a value with two leading digits, and back. */
  /* limits is [lowest, highest] when a page allows less than the lever's full range. */
  function fromPosition(key, position, limits) {
    var low = limits ? limits[0] : LEVERS[key].min;
    var high = limits ? limits[1] : LEVERS[key].max;
    if (position <= 0) return low;
    if (position >= POSITIONS) return high;
    var raw = low * Math.pow(high / low, position / POSITIONS);
    var unit = Math.pow(10, Math.floor(Math.log10(raw)) - 1);
    return Math.min(high, Math.max(low, Math.round(raw / unit) * unit));
  }

  function toPosition(key, value, limits) {
    var low = limits ? limits[0] : LEVERS[key].min;
    var high = limits ? limits[1] : LEVERS[key].max;
    return Math.round(POSITIONS * Math.log(value / low) / Math.log(high / low));
  }

  function cleanQuestion(text) {
    if (typeof text !== 'string') return DEFAULT_QUESTION;
    return Array.from(text).slice(0, QUESTION_MAX).join('');
  }

  function defaultInputs() {
    var inputs = { question: DEFAULT_QUESTION };
    Object.keys(LEVERS).forEach(function (key) { inputs[key] = LEVERS[key].def; });
    return inputs;
  }

  /* ---------- the sums ---------- */

  /* Rule-of-thumb token split: short words are one token, long words are cut into
     four-letter pieces, and every punctuation mark or symbol is its own token. */
  function tokenize(text) {
    var tokens = [];
    String(text).trim().split(/\s+/).forEach(function (word) {
      var parts = word.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]/gu) || [];
      parts.forEach(function (part) {
        var letters = Array.from(part);
        var isWord = /^[\p{L}\p{N}]/u.test(part);
        if (!isWord || letters.length <= WORD_TOKEN_MAX) {
          tokens.push(part);
          return;
        }
        for (var i = 0; i < letters.length; i += WORD_CHUNK) {
          tokens.push(letters.slice(i, i + WORD_CHUNK).join(''));
        }
      });
    });
    return tokens;
  }

  /* The lines of the statement in order. sign: -1 for a cost, which is shown and compared as a negative amount. */
  var STATEMENT_ROWS = [
    { key: 'revenue', label: 'Revenue', sign: 1 },
    { key: 'chipBill', label: 'Chip bill', sign: -1 },
    { key: 'grossProfit', label: 'Gross profit', sign: 1, subtotal: true },
    { key: 'training', label: 'Training cost, monthly share', sign: -1 },
    { key: 'running', label: 'Running costs', sign: -1 },
    { key: 'operating', label: 'Operating profit (loss)', sign: 1, total: true }
  ];

  /* Monthly income statement in whole dollars. Subtotals are taken from the rounded lines, so the table always adds up. */
  function buildStatement(revenue, chipBill, training, running) {
    var lines = {
      revenue: Math.round(revenue),
      chipBill: Math.round(chipBill),
      training: Math.round(training),
      running: Math.round(running)
    };
    lines.grossProfit = lines.revenue - lines.chipBill;
    lines.operating = lines.grossProfit - lines.training - lines.running;
    lines.grossMarginPct = lines.revenue > 0 ? lines.grossProfit / lines.revenue * 100 : null;
    lines.operatingMarginPct = lines.revenue > 0 ? lines.operating / lines.revenue * 100 : null;
    return lines;
  }

  function compute(inputs) {
    // one answer (models separate input prefill vs output decode cost & prompt cache discount)
    var promptTokens = tokenize(inputs.question).length;
    var inputTokens = promptTokens + (inputs.contextTokens || 0);
    var tokensPerAnswer = inputTokens + inputs.answerTokens;
    var busyShare = inputs.util / 100;
    var outputCostPerToken = inputs.gpuCost / (inputs.tps * 3600 * busyShare);
    var outRatio = inputs.outputRatio || 1;
    var cacheFrac = (inputs.cacheHit || 0) / 100;
    var rawInputCostPerToken = outputCostPerToken / outRatio;
    var inputCostPerToken = rawInputCostPerToken * (1 - 0.8 * cacheFrac);
    var costPerAnswer = inputTokens * inputCostPerToken + inputs.answerTokens * outputCostPerToken;
    var uncachedAnswerCost = inputTokens * rawInputCostPerToken + inputs.answerTokens * outputCostPerToken;
    var costPerToken = tokensPerAnswer > 0 ? costPerAnswer / tokensPerAnswer : outputCostPerToken;
    var weightedTokens = inputTokens * (1 / outRatio) * (1 - 0.8 * cacheFrac) + inputs.answerTokens;
    var busyMinutes = Math.round(60 * busyShare);

    // one answer sold by the token (Stop 3)
    var pricePerAnswer = tokensPerAnswer * inputs.pricePerM / 1e6;
    var marginPerAnswer = pricePerAnswer - costPerAnswer;

    // one subscriber (Stop 4)
    var costPerUser = inputs.qPerDay * DAYS * costPerAnswer;

    // the whole user base (Stop 5)
    var paidFraction = inputs.paidShare / 100;
    var payingUsers = inputs.users * paidFraction;
    var monthlyAnswers = inputs.users * inputs.qPerDay * DAYS;
    var chipHours = monthlyAnswers * weightedTokens / (inputs.tps * 3600 * busyShare);
    var cacheSavingsMonthly = monthlyAnswers * (uncachedAnswerCost - costPerAnswer);

    // fixed costs and breakeven (Stop 6)
    var trainingPerMonth = inputs.trainCost / inputs.lifeMonths;
    var fixedCosts = trainingPerMonth + inputs.fixedMonthly;
    var contributionPerUser = paidFraction * inputs.subPrice - costPerUser;
    var statement = buildStatement(payingUsers * inputs.subPrice, inputs.users * costPerUser, trainingPerMonth, inputs.fixedMonthly);

    return {
      promptTokens: promptTokens,
      inputTokens: inputTokens,
      tokensPerAnswer: tokensPerAnswer,
      costPerToken: costPerToken,
      costPerMillionTokens: costPerToken * 1e6,
      inputCostPerMillion: inputCostPerToken * 1e6,
      outputCostPerMillion: outputCostPerToken * 1e6,
      cacheSavingsMonthly: cacheSavingsMonthly,
      costPerAnswer: costPerAnswer,
      answersPerDollar: 1 / costPerAnswer,
      chipSeconds: weightedTokens / inputs.tps,
      busyMinutes: busyMinutes,
      idleMinutes: 60 - busyMinutes,

      pricePerAnswer: pricePerAnswer,
      marginPerAnswer: marginPerAnswer,
      marginPct: marginPerAnswer / pricePerAnswer * 100,

      subscriberCost: costPerUser,
      subscriberMargin: inputs.subPrice - costPerUser,
      crossoverQuestions: inputs.subPrice / (DAYS * costPerAnswer),

      payingUsers: payingUsers,
      freeUsers: inputs.users - payingUsers,
      monthlyAnswers: monthlyAnswers,
      chipsNeeded: Math.ceil(chipHours / HOURS),
      freeUsersCost: (inputs.users - payingUsers) * costPerUser,

      fixedCosts: fixedCosts,
      contributionPerUser: contributionPerUser,
      breakevenUsers: contributionPerUser > 0 ? Math.round(fixedCosts / contributionPerUser) : null,
      pastBreakeven: statement.operating >= 0,
      statement: statement
    };
  }

  /* Operating profit, unrounded, if the business had this many users and everything else stayed the same. */
  function profitAt(inputs, users) {
    var result = compute(inputs);
    return users * result.contributionPerUser - result.fixedCosts;
  }

  /* What one user costs to serve in a month if they asked this many questions a day. */
  function subscriberCostAt(inputs, questionsPerDay) {
    return questionsPerDay * DAYS * compute(inputs).costPerAnswer;
  }

  /* ---------- the Lab ---------- */

  /* The levers on the Lab's board, in their four groups. */
  var LEVER_GROUPS = [
    { title: 'Demand', keys: ['users', 'paidShare', 'qPerDay'] },
    { title: 'Pricing', keys: ['subPrice'] },
    { title: 'Compute', keys: ['answerTokens', 'contextTokens', 'outputRatio', 'cacheHit', 'gpuCost', 'tps', 'util'] },
    { title: 'Fixed costs', keys: ['trainCost', 'lifeMonths', 'fixedMonthly'] }
  ];
  var LAB_KEYS = LEVER_GROUPS.reduce(function (all, group) { return all.concat(group.keys); }, []);
  var SENSITIVITY_STEP = 0.1; // each lever is tried ten percent lower and ten percent higher

  /* Illustrative real-world AI unit-economics presets for one-click exploration in The Lab. */
  var PRESETS = [
    {
      id: 'baseline',
      name: 'Baseline Model',
      note: 'Illustrative starting model (2M users, 5% paid at $20, equal token cost).',
      values: { users: 2000000, paidShare: 5, qPerDay: 8, subPrice: 20, answerTokens: 500, contextTokens: 0, outputRatio: 1, cacheHit: 0, gpuCost: 3, tps: 800, util: 40, trainCost: 60000000, lifeMonths: 18, fixedMonthly: 1500000 }
    },
    {
      id: 'freemium',
      name: 'Consumer Freemium AI',
      note: 'Huge free tier subsidised by 4% subscribers; 3\u00d7 output/input cost ratio & 30% prompt caching.',
      values: { users: 12000000, paidShare: 4, qPerDay: 12, subPrice: 20, answerTokens: 650, contextTokens: 1500, outputRatio: 3, cacheHit: 30, gpuCost: 3, tps: 1000, util: 50, trainCost: 120000000, lifeMonths: 18, fixedMonthly: 3000000 }
    },
    {
      id: 'reasoning',
      name: 'Reasoning Model (Heavy Output)',
      note: 'Long chain-of-thought replies (2,500 tokens) at 5\u00d7 output cost ratio & slower decode speed.',
      values: { users: 3000000, paidShare: 12, qPerDay: 6, subPrice: 40, answerTokens: 2500, contextTokens: 2000, outputRatio: 5, cacheHit: 40, gpuCost: 4.5, tps: 450, util: 45, trainCost: 150000000, lifeMonths: 18, fixedMonthly: 2500000 }
    },
    {
      id: 'enterprise',
      name: 'Enterprise RAG SaaS',
      note: 'High seat conversion (75% paid at $35) with heavy 6K context rescued by 75% prompt caching.',
      values: { users: 400000, paidShare: 75, qPerDay: 18, subPrice: 35, answerTokens: 500, contextTokens: 6000, outputRatio: 4, cacheHit: 75, gpuCost: 3, tps: 1200, util: 60, trainCost: 30000000, lifeMonths: 24, fixedMonthly: 1800000 }
    },
    {
      id: 'openweight',
      name: 'Open-Weight Fine-Tune Host',
      note: 'No frontier training bill ($8M fine-tune), faster quantized serving (1,600 tok/s), lean $1.50/hr chips.',
      values: { users: 4000000, paidShare: 10, qPerDay: 10, subPrice: 15, answerTokens: 600, contextTokens: 1200, outputRatio: 3, cacheHit: 50, gpuCost: 1.5, tps: 1600, util: 55, trainCost: 8000000, lifeMonths: 18, fixedMonthly: 1000000 }
    }
  ];

  /* The unit each lever's typed box is in (shown after the lever's name), and how many decimals the box shows. */
  var BOX_UNITS = {
    users: ['', 0], paidShare: ['%', 0], qPerDay: ['', 0], subPrice: ['$', 0],
    answerTokens: ['tokens', 0], contextTokens: ['tokens', 0], outputRatio: ['\u00d7', 1], cacheHit: ['%', 0],
    gpuCost: ['$', 2], tps: ['tokens a second', 0], util: ['%', 0],
    trainCost: ['$', 0], lifeMonths: ['months', 0], fixedMonthly: ['$', 0]
  };

  function boxUnit(key) {
    return BOX_UNITS[key][0];
  }

  function boxText(key, value) {
    return fixed(value, BOX_UNITS[key][1]);
  }

  /* Turn what a visitor typed into a lever value. Commas, spaces, "$", "%" and "×" are ignored.
     Returns the value to use (null when the text is not a number) and a short note when the value was changed. */
  function readTyped(key, text, limits) {
    var lever = LEVERS[key];
    var cleaned = String(text).replace(/[$,%\u00d7x\s]/gi, '');
    var number = cleaned === '' ? NaN : Number(cleaned);
    if (!isFinite(number)) return { value: null, note: 'That was not a number, so the value was kept.' };
    if (number > limits[1]) return { value: limits[1], note: 'Capped at the maximum of ' + lever.show(limits[1]) + '.' };
    if (number < limits[0]) return { value: limits[0], note: 'Raised to the minimum of ' + lever.show(limits[0]) + '.' };
    var snapped = snap(key, number);
    if (snapped !== number) return { value: snapped, note: 'Rounded to ' + lever.show(snapped) + '.' };
    return { value: number, note: '' };
  }

  /* A line of the statement as a percent of revenue. Costs are given as a plain share; profit lines keep their sign.
     With no revenue there is nothing to measure against, so the answer is null ("n/a"). */
  function shareOfRevenue(statement, key) {
    if (statement.revenue <= 0) return null;
    return statement[key] / statement.revenue * 100;
  }

  /* Statement B against statement A, line by line. Costs are carried as negative amounts. The dollar variance is B minus A.
     The percent variance is that difference over the size of A, ignoring A's sign; null ("n/a") when A is zero. */
  function variance(a, b) {
    return STATEMENT_ROWS.map(function (row) {
      var first = row.sign * a[row.key];
      var second = row.sign * b[row.key];
      var change = second - first;
      return { row: row, a: first, b: second, change: change, pct: first === 0 ? null : change / Math.abs(first) * 100 };
    });
  }

  /* The largest of the three cost lines: what drags hardest on profit. */
  function biggestCost(statement) {
    var costs = [
      { key: 'chipBill', name: 'the Chip bill', amount: statement.chipBill },
      { key: 'training', name: 'the Training cost', amount: statement.training },
      { key: 'running', name: 'Running costs', amount: statement.running }
    ];
    return costs.reduce(function (biggest, cost) { return cost.amount > biggest.amount ? cost : biggest; });
  }

  /* For each Lab lever: how monthly operating profit changes if that lever alone is cut or raised by ten percent
     (never beyond the lever's range). Sorted so the lever with the widest swing comes first. */
  function sensitivity(inputs) {
    var base = profitAt(inputs, inputs.users);
    function effect(key, factor) {
      var trial = {};
      Object.keys(inputs).forEach(function (name) { trial[name] = inputs[name]; });
      trial[key] = Math.min(LEVERS[key].max, Math.max(LEVERS[key].min, inputs[key] * factor));
      return profitAt(trial, trial.users) - base;
    }
    return LAB_KEYS.map(function (key) {
      var up = effect(key, 1 + SENSITIVITY_STEP);
      var down = effect(key, 1 - SENSITIVITY_STEP);
      return { key: key, label: LEVERS[key].label, up: up, down: down, swing: Math.abs(up - down) };
    }).sort(function (a, b) { return b.swing - a.swing; });
  }

  WDTC.model = {
    DAYS: DAYS,
    HOURS: HOURS,
    LEVERS: LEVERS,
    POSITIONS: POSITIONS,
    QUESTION_MAX: QUESTION_MAX,
    snap: snap,
    fromPosition: fromPosition,
    toPosition: toPosition,
    cleanQuestion: cleanQuestion,
    defaultInputs: defaultInputs,
    tokenize: tokenize,
    compute: compute,
    profitAt: profitAt,
    subscriberCostAt: subscriberCostAt,
    STATEMENT_ROWS: STATEMENT_ROWS,
    variance: variance,
    LEVER_GROUPS: LEVER_GROUPS,
    LAB_KEYS: LAB_KEYS,
    PRESETS: PRESETS,
    boxUnit: boxUnit,
    boxText: boxText,
    readTyped: readTyped,
    shareOfRevenue: shareOfRevenue,
    biggestCost: biggestCost,
    sensitivity: sensitivity
  };

  WDTC.fmt = {
    int: int,
    money: money,
    dollars: dollars,
    smallMoney: smallMoney,
    plainCost: plainCost,
    seconds: seconds,
    count: count,
    answersPerDollar: answersPerDollar,
    pct: pct,
    bigCount: bigCount,
    shortMoney: shortMoney,
    signedDollars: signedDollars,
    ledger: ledger,
    ledgerPct: ledgerPct
  };
})(typeof window !== 'undefined' ? window : globalThis);

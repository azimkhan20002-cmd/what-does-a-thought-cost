/* The five missions of the Challenge: their starting positions, limits, goals and scoring.
   Data and rules only. Every figure is worked out by the arithmetic file; the page that shows a mission is challenge.js. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var fmt = WDTC.fmt;

  /* What a goal can measure, taken from the monthly statement. */
  var MEASURES = {
    grossMarginPct: { label: 'Gross margin', show: fmt.pct },
    operatingMarginPct: { label: 'Operating margin', show: fmt.pct },
    operating: { label: 'Operating profit', show: function (value) { return (value < 0 ? 'Loss of ' : '') + fmt.dollars(Math.abs(value)); } }
  };

  /* start: values that differ from the site's starting values.
     limits: the levers the player may move, each with its lowest and highest value for this mission. Every other lever is locked.
     goals: every one must be met. par: three stars at this many levers moved or fewer. */
  var list = [
    {
      id: 1,
      title: 'Stop the bleeding',
      brief: 'A free-for-all launch went too well. Five million people use the product, only 2% pay, and they ask 25 long questions a day. Every revenue dollar costs almost four dollars of chip time. The chips are under contract and the user count is what it is, so fix the product: who pays, what they pay, how much they ask and how long the replies are.',
      start: { users: 5000000, paidShare: 2, qPerDay: 25, answerTokens: 800 },
      limits: { paidShare: [2, 4], subPrice: [20, 30], qPerDay: [5, 25], answerTokens: [300, 800] },
      goals: [{ measure: 'grossMarginPct', atLeast: 50 }],
      par: 2
    },
    {
      id: 2,
      title: 'Find breakeven',
      brief: 'The site\u2019s starting business loses about $3.5 million a month. The model is already trained, so Training cost and Useful life are locked, and the chip contract is signed. Growth and pricing are yours. Get the monthly operating result to zero or better.',
      start: {},
      limits: { users: [2000000, 5000000], paidShare: [5, 8], qPerDay: [4, 8], subPrice: [20, 25] },
      goals: [{ measure: 'operating', atLeast: 0 }],
      par: 2
    },
    {
      id: 3,
      title: 'The price war',
      brief: 'A rival has cut its price, so yours is stuck at $10 a month, and your 12 million users are not growing. With price and growth off the table, earn an operating margin of at least 10% from conversion, usage, chip scheduling and overheads.',
      start: { subPrice: 10, users: 12000000 },
      limits: { paidShare: [5, 7], qPerDay: [6, 8], util: [40, 80], fixedMonthly: [1000000, 1500000] },
      goals: [{ measure: 'operatingMarginPct', atLeast: 10 }],
      par: 2
    },
    {
      id: 4,
      title: 'The chip crunch',
      brief: 'Chips are scarce and the rental price has doubled to $6.00 an hour. You have 8 million users and cannot touch prices. Find the efficiency on the compute side that brings the monthly operating result back to zero or better.',
      start: { gpuCost: 6, users: 8000000 },
      limits: { qPerDay: [6, 8], answerTokens: [400, 500], tps: [800, 1100], util: [40, 60] },
      goals: [{ measure: 'operating', atLeast: 0 }],
      par: 2
    },
    {
      id: 5,
      title: 'The frugal lab',
      brief: 'The board wants a business that is good, not just big: an operating margin of at least 30% while the gross margin is at least 85%. You start from the site\u2019s starting values. The model and the overheads are fixed. Both conditions must hold at once.',
      start: {},
      limits: { users: [2000000, 8000000], paidShare: [5, 10], qPerDay: [6, 8], subPrice: [20, 24], util: [40, 80] },
      goals: [{ measure: 'operatingMarginPct', atLeast: 30 }, { measure: 'grossMarginPct', atLeast: 85 }],
      par: 3
    }
  ];

  var MAX_STARS = 3;

  function movableKeys(mission) {
    return model.LAB_KEYS.filter(function (key) { return mission.limits[key]; });
  }

  function lockedKeys(mission) {
    return model.LAB_KEYS.filter(function (key) { return !mission.limits[key]; });
  }

  function limits(mission, key) {
    return mission.limits[key];
  }

  /* The mission's own sandbox at its starting position. It never reads the visitor's Lab numbers. */
  function startInputs(mission) {
    var inputs = model.defaultInputs();
    Object.keys(mission.start).forEach(function (key) { inputs[key] = mission.start[key]; });
    return inputs;
  }

  /* The starting position with the player's saved moves laid over it. Anything outside the mission's limits is pulled back in. */
  function sandbox(mission, moves) {
    var inputs = startInputs(mission);
    movableKeys(mission).forEach(function (key) {
      var value = moves ? moves[key] : undefined;
      if (typeof value !== 'number' || !isFinite(value)) return;
      inputs[key] = Math.min(mission.limits[key][1], Math.max(mission.limits[key][0], model.snap(key, value)));
    });
    return inputs;
  }

  /* Is the goal met? Each condition is reported on its own, with its current value and target in words. */
  function check(mission, inputs) {
    var statement = model.compute(inputs).statement;
    var parts = mission.goals.map(function (goal) {
      var measure = MEASURES[goal.measure];
      var value = statement[goal.measure];
      return {
        label: measure.label,
        now: measure.show(value),
        target: measure.show(goal.atLeast) + ' or more',
        met: value !== null && value >= goal.atLeast
      };
    });
    return { parts: parts, met: parts.every(function (part) { return part.met; }) };
  }

  /* A lever counts as moved only while it differs from the mission's starting value. */
  function movedCount(mission, inputs) {
    var start = startInputs(mission);
    return movableKeys(mission).filter(function (key) { return inputs[key] !== start[key]; }).length;
  }

  function stars(mission, moved) {
    return Math.max(1, MAX_STARS - Math.max(0, moved - mission.par));
  }

  /* The goal as one line, for the mission list and the mission screen. */
  function goalLine(mission) {
    return mission.goals.map(function (goal) {
      var measure = MEASURES[goal.measure];
      return measure.label + ' of ' + measure.show(goal.atLeast) + ' or more';
    }).join(', while keeping ') + '. Three stars for ' + mission.par + ' levers moved or fewer.';
  }

  WDTC.missions = {
    list: list,
    MAX_STARS: MAX_STARS,
    movableKeys: movableKeys,
    lockedKeys: lockedKeys,
    limits: limits,
    startInputs: startInputs,
    sandbox: sandbox,
    check: check,
    movedCount: movedCount,
    stars: stars,
    goalLine: goalLine
  };
})(typeof window !== 'undefined' ? window : globalThis);

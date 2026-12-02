/* The Challenge pages: the list of missions and one screen per mission.
   The missions themselves (starting positions, limits, goals, stars) are in missions.js. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var ui = WDTC.ui;
  var store = WDTC.store;
  var missions = WDTC.missions;
  var h = ui.h;

  var TOTAL_STARS = missions.list.length * missions.MAX_STARS;

  /* What is remembered: each mission's lever positions in progress, and the best result earned.
     Positions outside a mission's limits are pulled back in; a best result that is not a real score is dropped. */
  store.defineSlice('missions', {
    sanitize: function (raw) {
      var clean = { moves: {}, best: {} };
      var moves = raw && raw.moves && typeof raw.moves === 'object' ? raw.moves : {};
      var best = raw && raw.best && typeof raw.best === 'object' ? raw.best : {};
      missions.list.forEach(function (mission) {
        var inputs = missions.sandbox(mission, moves[mission.id] && typeof moves[mission.id] === 'object' ? moves[mission.id] : null);
        var result = best[mission.id];
        clean.moves[mission.id] = {};
        missions.movableKeys(mission).forEach(function (key) { clean.moves[mission.id][key] = inputs[key]; });
        if (result && Number.isInteger(result.stars) && result.stars >= 1 && result.stars <= missions.MAX_STARS
            && Number.isInteger(result.moved) && result.moved >= 0) {
          clean.best[mission.id] = { stars: result.stars, moved: result.moved };
        }
      });
      return clean;
    }
  });

  function address(mission) {
    return '#/challenge/' + mission.id;
  }

  function totalStars() {
    var best = store.get('missions').best;
    return missions.list.reduce(function (sum, mission) { return sum + (best[mission.id] ? best[mission.id].stars : 0); }, 0);
  }

  function leversWord(count) {
    return count + (count === 1 ? ' lever' : ' levers') + ' moved';
  }

  /* Stars as symbols and in words, so the score never depends on the symbols alone. */
  function starsLine(stars) {
    var symbols = '';
    for (var i = 1; i <= missions.MAX_STARS; i += 1) symbols += i <= stars ? '\u2605' : '\u2606';
    return h('span', { class: 'stars' }, [
      h('span', { class: 'stars-symbols', 'aria-hidden': 'true', text: symbols }),
      ' ' + stars + ' of ' + missions.MAX_STARS + ' stars'
    ]);
  }

  function bestLine(mission) {
    var best = store.get('missions').best[mission.id];
    if (!best) return h('p', { class: 'mission-best', text: 'Best so far: No result yet' });
    return h('p', { class: 'mission-best' }, ['Best so far: ', starsLine(best.stars), ', ' + leversWord(best.moved)]);
  }

  /* ---------- the list of missions ---------- */

  function renderList(view) {
    view.appendChild(h('div', { class: 'challenge' }, [
      h('p', { class: 'kicker', text: 'Five missions' }),
      h('h1', { text: 'The Challenge' }),
      h('p', { class: 'lede', text: 'You are the finance lead. Each mission hands you a business in trouble, a goal and a few levers. Reach the goal by moving as few levers as you can: the fewer you move, the more stars you earn.' }),
      h('p', { class: 'challenge-total', text: totalStars() + ' of ' + TOTAL_STARS + ' stars' }),
      h('ol', { class: 'mission-list' }, missions.list.map(function (mission) {
        return h('li', { class: 'panel mission-card' }, [
          h('h2', { text: 'Mission ' + mission.id + ': ' + mission.title }),
          h('p', { text: 'Goal: ' + missions.goalLine(mission) }),
          bestLine(mission),
          h('a', { class: 'button', href: address(mission), text: 'Open mission ' + mission.id })
        ]);
      }))
    ]));
  }

  /* ---------- one mission ---------- */

  function renderMission(view, mission) {
    var result = h('p', { class: 'field-note mission-result', role: 'status', hidden: '' });
    var bestSlot = h('div', {});
    var moved = h('p', { class: 'mission-moved' });
    var meters = h('div', { class: 'meters' });
    var table = ui.statementTable('This mission\u2019s monthly income statement', true);
    var lockHint = h('p', { class: 'field-hint', id: 'lock-hint' });
    var lockButton = h('button', { type: 'button', id: 'lock-in', class: 'button primary', text: 'Lock in this plan', 'aria-describedby': 'lock-hint', onclick: lockIn });

    function current() {
      return missions.sandbox(mission, store.get('missions').moves[mission.id]);
    }

    function saveMoves(moves) {
      var state = store.get('missions');
      var all = {};
      Object.keys(state.moves).forEach(function (id) { all[id] = state.moves[id]; });
      all[mission.id] = moves;
      store.set('missions', { moves: all, best: state.best });
    }

    function say(text) {
      ui.setText(result, text);
      result.hidden = !text;
    }

    var controls = missions.movableKeys(mission).map(function (key) {
      return ui.slider({
        key: key, box: true, range: true, limits: missions.limits(mission, key),
        read: function () { return current()[key]; },
        write: function (value) {
          var moves = {};
          var inputs = current();
          missions.movableKeys(mission).forEach(function (name) { moves[name] = inputs[name]; });
          moves[key] = value;
          say(''); // an earlier result no longer describes the levers on screen
          saveMoves(moves);
        }
      });
    });

    var start = missions.startInputs(mission);
    var locked = h('ul', { class: 'locked-list' }, missions.lockedKeys(mission).map(function (key) {
      return h('li', { class: 'locked-lever' }, [
        h('span', { class: 'locked-name', text: model.LEVERS[key].label }),
        h('span', { class: 'locked-value', text: model.LEVERS[key].show(start[key]) }),
        h('span', { class: 'locked-badge', text: 'Locked' })
      ]);
    }));

    function lockIn() {
      var inputs = current();
      if (!missions.check(mission, inputs).met) return; // the button is disabled then; this guards a forced click
      var count = missions.movedCount(mission, inputs);
      var stars = missions.stars(mission, count);
      var state = store.get('missions');
      var best = state.best[mission.id];
      if (!best || stars > best.stars || (stars === best.stars && count < best.moved)) {
        var all = {};
        Object.keys(state.best).forEach(function (id) { all[id] = state.best[id]; });
        all[mission.id] = { stars: stars, moved: count };
        store.set('missions', { moves: state.moves, best: all });
      }
      say(stars + (stars === 1 ? ' star: ' : ' stars: ') + leversWord(count) + ', target ' + mission.par + ' or fewer.');
    }

    function restart() {
      saveMoves({});
      say('Mission restarted. Your best result is kept.');
    }

    var next = missions.list[mission.id]; // ids start at 1, so this is the mission after this one
    view.appendChild(h('div', { class: 'challenge' }, [
      h('p', { class: 'kicker', text: 'Mission ' + mission.id + ' of ' + missions.list.length }),
      h('h1', { text: mission.title }),
      h('p', { class: 'lede', text: mission.brief }),
      h('p', { class: 'mission-goal', text: 'Goal: ' + missions.goalLine(mission) }),
      h('div', { class: 'lab-grid' }, [
        h('section', { class: 'panel', 'aria-labelledby': 'mission-levers' }, [
          h('h2', { id: 'mission-levers', text: 'Your levers' })
        ].concat(controls.map(function (control) { return control.el; }), [
          h('div', { class: 'lever-group' }, [h('h3', { text: 'Locked in this mission' }), locked])
        ])),
        h('section', { class: 'panel results', 'aria-labelledby': 'meter-title' }, [
          h('h2', { id: 'meter-title', text: 'Goal meter' }),
          meters,
          moved,
          h('div', { class: 'lab-actions' }, [lockButton, h('button', { type: 'button', class: 'button', text: 'Restart mission', onclick: restart })]),
          lockHint,
          result,
          bestSlot,
          h('div', { class: 'table-scroll' }, [table.el])
        ])
      ]),
      h('div', { class: 'stop-nav' }, [h('a', { class: 'button', href: '#/challenge', text: 'All missions' })].concat(
        next ? [h('a', { class: 'button', href: address(next), text: 'Next mission' })] : []))
    ]));

    function update() {
      var inputs = current();
      var goal = missions.check(mission, inputs);
      controls.forEach(function (control) { control.sync(); });
      meters.textContent = '';
      goal.parts.forEach(function (part) {
        meters.appendChild(h('div', { class: 'meter' + (part.met ? ' is-met' : '') }, [
          h('p', { class: 'tile-label', text: part.label }),
          h('p', { class: 'meter-now', text: part.now }),
          h('p', { class: 'tile-note', text: 'Target: ' + part.target }),
          h('p', { class: 'meter-state', text: part.met ? 'Goal met' : 'Not yet' })
        ]));
      });
      ui.setText(moved, 'Levers moved: ' + missions.movedCount(mission, inputs));
      lockButton.disabled = !goal.met;
      ui.setText(lockHint, goal.met ? 'The goal is met. Lock in to score this plan.' : 'Meet the goal first. Then you can lock in your plan.');
      table.set(model.compute(inputs).statement);
      bestSlot.textContent = '';
      bestSlot.appendChild(bestLine(mission));
    }

    update();
    return store.subscribe(function (name) {
      if (name === 'missions') update();
    });
  }

  WDTC.sections.push({
    title: 'The Challenge',
    text: 'Five missions for a finance lead. Hit the goal by moving as few levers as you can and collect up to ' + TOTAL_STARS + ' stars.',
    href: '#/challenge',
    action: 'Open the Challenge',
    progress: function () { return 'Stars: ' + totalStars() + ' of ' + TOTAL_STARS; }
  });

  WDTC.registerPage({
    nav: 'challenge',
    match: function (parts) {
      if (parts[0] !== 'challenge') return null;
      if (parts.length === 1) return {};
      var mission = /^\d+$/.test(parts[1]) ? missions.list[Number(parts[1]) - 1] : null;
      return parts.length === 2 && mission ? { mission: mission } : null;
    },
    title: function (details) {
      return details.mission ? 'Mission ' + details.mission.id + ': ' + details.mission.title : 'The Challenge';
    },
    render: function (view, details) {
      return details.mission ? renderMission(view, details.mission) : renderList(view);
    }
  });
})(window);

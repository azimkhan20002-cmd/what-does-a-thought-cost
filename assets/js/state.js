/* What the site remembers, and how each saved part is repaired if it is missing or damaged. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var model = WDTC.model;
  var store = WDTC.store;

  /* The numbers and the question the visitor has chosen. */
  function cleanInputs(raw) {
    var clean = model.defaultInputs();
    if (!raw || typeof raw !== 'object') return clean;
    if (typeof raw.question === 'string') clean.question = model.cleanQuestion(raw.question);
    Object.keys(model.LEVERS).forEach(function (key) {
      if (typeof raw[key] === 'number') clean[key] = model.snap(key, raw[key]);
    });
    return clean;
  }

  WDTC.cleanInputs = cleanInputs; // saved scenarios are repaired by the same rule
  store.defineSlice('inputs', { sanitize: cleanInputs });

  /* Which Tour stops have been opened, and the one opened most recently. */
  store.defineSlice('tour', {
    sanitize: function (raw) {
      var visited = [];
      if (raw && Array.isArray(raw.visited)) {
        raw.visited.forEach(function (n) {
          if (Number.isInteger(n) && n >= 1 && visited.indexOf(n) === -1) visited.push(n);
        });
      }
      visited.sort(function (a, b) { return a - b; });
      var last = raw && Number.isInteger(raw.lastStop) && raw.lastStop >= 1 ? raw.lastStop : 1;
      return { visited: visited, lastStop: last };
    }
  });

  /* 'day', 'night', or '' when the visitor has not chosen and the computer's own setting is followed. */
  store.defineSlice('theme', {
    sanitize: function (raw) {
      return raw === 'day' || raw === 'night' ? raw : '';
    }
  });
})(window);

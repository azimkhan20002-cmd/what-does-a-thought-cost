/* The Tour: one idea per screen, a numbered rail, next and back. Stops add themselves to WDTC.tour.stops. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var store = WDTC.store;
  var h = WDTC.ui.h;

  var stops = [];
  var afterLast = []; // links other sections add to the end of the last stop: { href, text }

  function visitedStops() {
    return store.get('tour').visited.filter(function (n) { return n <= stops.length; });
  }

  /* The stop the "Continue the tour" button should open. */
  function nextStop() {
    var visited = visitedStops();
    for (var n = 1; n <= stops.length; n += 1) {
      if (visited.indexOf(n) === -1) return n;
    }
    return 1;
  }

  function address(n) {
    return '#tour--' + n;
  }

  function rememberVisit(n) {
    var tour = store.get('tour');
    if (tour.lastStop === n && tour.visited.indexOf(n) !== -1) return;
    store.set('tour', { visited: tour.visited.concat(n), lastStop: n });
  }

  function buildRail(current) {
    var visited = visitedStops();
    var items = stops.map(function (stop, index) {
      var n = index + 1;
      var seen = visited.indexOf(n) !== -1;
      var link = h('a', { href: address(n), class: 'rail-link' + (seen ? ' is-visited' : '') }, [
        h('span', { class: 'rail-number', text: String(n) }),
        h('span', { class: 'rail-title', text: stop.title }),
        h('span', { class: 'visually-hidden', text: seen ? ' (visited)' : ' (not visited yet)' })
      ]);
      if (n === current) link.setAttribute('aria-current', 'step');
      return h('li', {}, [link]);
    });
    return h('nav', { class: 'rail', 'aria-label': 'Tour stops' }, [h('ol', {}, items)]);
  }

  function buildStopNav(n) {
    var links = [];
    if (n > 1) links.push(h('a', { class: 'button', href: address(n - 1), text: 'Back' }));
    if (n < stops.length) links.push(h('a', { class: 'button primary', href: address(n + 1), text: 'Next stop' }));
    else {
      afterLast.forEach(function (link) { links.push(h('a', { class: 'button primary', href: link.href, text: link.text })); });
      links.push(h('a', { class: 'button' + (afterLast.length ? '' : ' primary'), href: '#home', text: 'Back to Home' }));
    }
    return h('div', { class: 'stop-nav' }, links);
  }

  WDTC.tour = { stops: stops, afterLast: afterLast, visitedStops: visitedStops, nextStop: nextStop, address: address };

  WDTC.sections.push({
    title: 'The Tour',
    text: 'Six stops, one idea per screen. Follow one answer from your keyboard to the income statement.',
    href: '#tour',
    action: 'Open the Tour',
    progress: function () { return 'Tour: ' + visitedStops().length + ' of ' + stops.length + ' stops visited'; }
  });

  WDTC.registerPage({
    nav: 'tour',
    match: function (parts) {
      if (parts[0] !== 'tour') return null;
      if (parts.length === 1) {
        return { redirect: address(Math.min(store.get('tour').lastStop, stops.length)) };
      }
      var n = /^\d+$/.test(parts[1]) ? Number(parts[1]) : 0;
      return parts.length === 2 && n >= 1 && n <= stops.length ? { stop: n } : null;
    },
    title: function (details) {
      return 'Stop ' + details.stop + ': ' + stops[details.stop - 1].title;
    },
    render: function (view, details) {
      var n = details.stop;
      var stop = stops[n - 1];
      rememberVisit(n);

      var body = h('div', { class: 'stop-body' });
      view.appendChild(h('div', { class: 'tour' }, [
        buildRail(n),
        h('article', { class: 'stop' }, [
          h('p', { class: 'kicker', text: 'Stop ' + n + ' of ' + stops.length }),
          h('h1', { text: stop.title }),
          h('p', { class: 'lede', text: stop.lede }),
          body,
          buildStopNav(n)
        ])
      ]));

      var update = stop.render(body);
      update();
      var unsubscribe = store.subscribe(function (name) {
        if (name === 'inputs') update();
      });
      return function leave() {
        unsubscribe();
        if (update.destroy) update.destroy();
      };
    }
  });
})(window);

/* The frame of the site: which page is showing, the menu, the day and night look. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC;
  var store = WDTC.store;
  var h = WDTC.ui.h;
  var SITE_NAME = 'What Does a Thought Cost?';

  var pages = [];

  /* The parts of the site that Home leads to. Each adds { title, text, href, action } and, if it keeps a score, progress(). */
  WDTC.sections = [];
  var leavePage = null;
  var firstRender = true;

  /* A page says which addresses it answers to, its title, and how to draw itself.
     match() returns the page's details, a { redirect } to another address, or null. */
  WDTC.registerPage = function (page) {
    pages.push(page);
  };

  var notFoundPage = {
    nav: '',
    title: function () { return 'Page not found'; },
    render: function (view) {
      view.appendChild(h('section', { class: 'notfound' }, [
        h('p', { class: 'kicker', text: 'Wrong turn' }),
        h('h1', { text: 'Page not found' }),
        h('p', { class: 'lede', text: 'There is nothing at this address. The rest of the site is one click away.' }),
        h('a', { class: 'button primary', href: '#home', text: 'Back to Home' })
      ]));
    }
  };

  function addressParts() {
    var currentHash = root.location.hash;
    var hash = currentHash.replace(/^#\/?/, '');
    if (currentHash.indexOf('#/') === 0) {
      var legacyParts = hash.split('/').filter(Boolean);
      var canonicalHash = legacyParts.length ? legacyParts.join('--') : 'home';
      root.history.replaceState(null, '', root.location.pathname + root.location.search + '#' + canonicalHash);
      return legacyParts;
    }
    if (!hash || hash === 'home') return [];

    return hash.split('--').filter(Boolean);
  }

  function findPage(parts) {
    for (var i = 0; i < pages.length; i += 1) {
      var details = pages[i].match(parts);
      if (details) return { page: pages[i], details: details };
    }
    return { page: notFoundPage, details: {} };
  }

  function markMenu(current) {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      if (link.getAttribute('data-nav') === current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function render() {
    var view = document.getElementById('view');
    var found = findPage(addressParts());
    if (found.details.redirect) {
      root.location.replace(found.details.redirect);
      return;
    }
    if (leavePage) leavePage();
    view.textContent = '';
    leavePage = found.page.render(view, found.details) || null;
    document.title = found.page.title(found.details) + ' · ' + SITE_NAME;
    markMenu(found.page.nav);
    if (!firstRender) {
      root.scrollTo(0, 0);
      var heading = view.querySelector('h1');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }
    firstRender = false;
  }

  /* ---------- day and night look ---------- */

  function systemPrefersNight() {
    return Boolean(root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function activeTheme() {
    return store.get('theme') || (systemPrefersNight() ? 'night' : 'day');
  }

  function applyTheme() {
    var theme = activeTheme();
    var other = theme === 'night' ? 'day' : 'night';
    var button = document.getElementById('theme-toggle');
    document.documentElement.setAttribute('data-theme', theme);
    button.hidden = false; // the button only appears once it can work
    button.setAttribute('aria-label', 'Switch to ' + other + ' look');
    button.querySelector('.theme-icon').textContent = other === 'night' ? '\u263E' : '\u2600';
    button.querySelector('.theme-text').textContent = other === 'night' ? 'Night look' : 'Day look';
  }

  function showSavingNote() {
    document.getElementById('saving-note').hidden = store.isSaving();
  }

  function start() {
    store.init();
    applyTheme();
    showSavingNote();
    store.subscribe(function (name) {
      if (name === 'theme') applyTheme();
      showSavingNote();
    });
    document.getElementById('theme-toggle').addEventListener('click', function () {
      store.set('theme', activeTheme() === 'night' ? 'day' : 'night');
    });
    document.getElementById('skip-link').addEventListener('click', function () {
      document.getElementById('view').focus();
    });
    root.addEventListener('hashchange', render);
    render();
  }

  document.addEventListener('DOMContentLoaded', start);
})(window);

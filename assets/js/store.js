/* Saved data. Everything the site remembers is kept in this browser under one key.
   Each part of the site owns one "slice" and says how to repair it if the saved copy is damaged. */
(function (root) {
  'use strict';

  var WDTC = root.WDTC = root.WDTC || {};
  var KEY = 'wdtc.v1'; // the small look script at the top of index.html reads this same key

  var slices = {};
  var state = {};
  var listeners = [];
  var saving = true;

  function defineSlice(name, definition) {
    slices[name] = definition;
  }

  function readSaved() {
    try {
      var parsed = JSON.parse(root.localStorage.getItem(KEY));
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function init() {
    var saved = readSaved();
    Object.keys(slices).forEach(function (name) {
      state[name] = slices[name].sanitize(saved[name]);
    });
    save(); // writes the repaired copy back, and finds out early whether this browser allows saving
  }

  function save() {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(state));
      saving = true;
    } catch (error) {
      saving = false;
    }
  }

  function get(name) {
    return state[name];
  }

  /* Replace a slice. The value is passed through the slice's own repair rule, so nothing invalid is ever stored. */
  function set(name, value) {
    state[name] = slices[name].sanitize(value);
    save();
    listeners.slice().forEach(function (listener) { listener(name); });
  }

  function patch(name, changes) {
    var next = {};
    Object.keys(state[name]).forEach(function (key) { next[key] = state[name][key]; });
    Object.keys(changes).forEach(function (key) { next[key] = changes[key]; });
    set(name, next);
  }

  /* Forget everything: every slice goes back to what its repair rule gives when nothing is saved. */
  function erase() {
    var names = Object.keys(slices);
    names.forEach(function (name) { state[name] = slices[name].sanitize(undefined); });
    save();
    names.forEach(function (name) {
      listeners.slice().forEach(function (listener) { listener(name); });
    });
  }

  function subscribe(listener) {
    listeners.push(listener);
    return function unsubscribe() {
      listeners = listeners.filter(function (item) { return item !== listener; });
    };
  }

  WDTC.store = {
    defineSlice: defineSlice,
    init: init,
    get: get,
    set: set,
    patch: patch,
    erase: erase,
    subscribe: subscribe,
    isSaving: function () { return saving; }
  };
})(window);

'use strict';

var $ = function(sel) { return document.querySelector(sel); };
var $$ = function(sel) { return document.querySelectorAll(sel); };

var LANG_NAMES = {
  en: 'English',
  ja: '日本語',
  zh: '中文'
};

var uiLang = 'zh';

function t(key) {
  var args = Array.prototype.slice.call(arguments, 1);
  args.unshift(key);
  args.unshift(uiLang);
  return glintT.apply(null, args);
}

// Unified applyI18n: handles data-i18n, data-i18n-title, data-i18n-placeholder
function applyI18n() {
  $$('[data-i18n]').forEach(function(el) {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  $$('[data-i18n-title]').forEach(function(el) {
    el.title = t(el.getAttribute('data-i18n-title'));
  });
  $$('[data-i18n-placeholder]').forEach(function(el) {
    el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
  });
}

/* Glint Vocabulary Page Script */

'use strict';

var $ = function(sel) { return document.querySelector(sel); };
var $$ = function(sel) { return document.querySelectorAll(sel); };

var vocabulary = {};
var currentFilter = 'all';
var searchQuery = '';
var langFilter = '';  // '' = all languages
var uiLang = 'zh';

var LANG_NAMES = {
  en: 'English',
  ja: '日本語',
  zh: '中文'
};

function t(key) {
  var args = Array.prototype.slice.call(arguments, 1);
  args.unshift(key);
  args.unshift(uiLang);
  return glintT.apply(null, args);
}

// --- Apply i18n to all data-i18n elements ---
function applyI18n() {
  $$('[data-i18n]').forEach(function(el) {
    var key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  $$('[data-i18n-placeholder]').forEach(function(el) {
    var key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = t(key);
  });
}

// --- Load settings to get UI language ---
function loadSettingsAndInit() {
  chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, function(response) {
    if (response && response.success) {
      uiLang = response.data.nativeLang || 'zh';
    }
    applyI18n();
    loadVocabulary();
  });
}

// --- Load vocabulary ---

function loadVocabulary() {
  chrome.runtime.sendMessage({ type: 'GET_VOCABULARY' }, function(response) {
    if (response && response.success) {
      vocabulary = response.data;
      updateLangFilter();
      updateStats();
      renderWordList();
    }
  });
}

// --- Update language filter dropdown ---

function updateLangFilter() {
  var langs = new Set();
  var words = Object.values(vocabulary);
  for (var i = 0; i < words.length; i++) {
    if (words[i].targetLang) {
      langs.add(words[i].targetLang);
    }
  }

  var select = $('#langFilter');
  var currentValue = select.value || '';
  select.innerHTML = '';

  var allOption = document.createElement('option');
  allOption.value = '';
  allOption.textContent = t('langFilterAll');
  select.appendChild(allOption);

  langs.forEach(function(lang) {
    var option = document.createElement('option');
    option.value = lang;
    option.textContent = LANG_NAMES[lang] || lang;
    select.appendChild(option);
  });

  // Hide select if only one language or no language data
  if (langs.size <= 1) {
    select.style.display = 'none';
  } else {
    select.style.display = '';
  }

  // Restore previous selection
  if (currentValue && langs.has(currentValue)) {
    select.value = currentValue;
    langFilter = currentValue;
  } else {
    langFilter = '';
  }
}

// --- Update stats ---

function updateStats() {
  var words = Object.values(vocabulary);
  // Apply lang filter to stats
  if (langFilter) {
    words = words.filter(function(w) { return w.targetLang === langFilter; });
  }
  $('#statsTotal').textContent = t('vocabStatsTotal', words.length);
  $('#statsMastered').textContent = t('vocabStatsMastered', words.filter(function(w) { return w.mastered; }).length);
}

// --- Filter and sort words ---

function getFilteredWords() {
  var words = Object.values(vocabulary);

  // Apply language filter
  if (langFilter) {
    words = words.filter(function(w) { return w.targetLang === langFilter; });
  }

  // Apply mastered filter
  if (currentFilter === 'mastered') {
    words = words.filter(function(w) { return w.mastered; });
  } else if (currentFilter === 'unmastered') {
    words = words.filter(function(w) { return !w.mastered; });
  }

  // Apply search
  if (searchQuery) {
    var q = searchQuery.toLowerCase();
    words = words.filter(function(w) {
      return w.word.toLowerCase().indexOf(q) !== -1 ||
        w.lookups.some(function(l) { return l.translation.indexOf(q) !== -1; });
    });
  }

  // Sort by most recent lookup, descending
  words.sort(function(a, b) {
    var aTime = a.lookups.length > 0 ? a.lookups[a.lookups.length - 1].timestamp : 0;
    var bTime = b.lookups.length > 0 ? b.lookups[b.lookups.length - 1].timestamp : 0;
    return bTime - aTime;
  });

  return words;
}

// --- Format date ---

function formatDate(timestamp) {
  var d = new Date(timestamp);
  var now = new Date();
  var diffMs = now - d;
  var diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return t('today');
  if (diffDays === 1) return t('yesterday');
  if (diffDays < 7) return t('daysAgo', diffDays);

  var year = d.getFullYear();
  var month = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  if (year === now.getFullYear()) return month + '-' + day;
  return year + '-' + month + '-' + day;
}

// --- Render word list ---

function renderWordList() {
  var words = getFilteredWords();
  var container = $('#wordList');
  var emptyState = $('#emptyState');

  if (words.length === 0) {
    container.innerHTML = '';
    emptyState.style.display = 'block';
    return;
  }

  emptyState.style.display = 'none';

  container.innerHTML = words.map(function(word) {
    var lastLookup = word.lookups[word.lookups.length - 1];
    var lastTranslation = (lastLookup && lastLookup.translation) || '';
    var lastDate = (lastLookup && lastLookup.timestamp) ? formatDate(lastLookup.timestamp) : '';
    var targetLang = word.targetLang || 'en';

    return '<div class="word-card" data-word="' + escapeHtml(word.word) + '" data-target-lang="' + escapeHtml(targetLang) + '">' +
      '<div class="word-card-header">' +
        '<div class="word-main">' +
          '<span class="word-text">' + escapeHtml(word.word) + '</span>' +
          '<span class="word-translation">' + escapeHtml(lastTranslation) + '</span>' +
          (word.phonetic ? '<span class="word-phonetic">' + escapeHtml(word.phonetic) + '</span>' : '') +
        '</div>' +
        '<div class="word-meta">' +
          '<span class="word-count">' + t('lookupCount', word.familiarity) + '</span>' +
          (word.mastered ? '<span class="word-mastered-badge">' + t('masteredBadge') + '</span>' : '') +
          '<span>' + lastDate + '</span>' +
        '</div>' +
        '<span class="expand-icon">▶</span>' +
      '</div>' +
      '<div class="word-detail">' +
        renderDefinitions(word) +
        renderLookups(word) +
        '<div class="word-actions">' +
          (word.mastered
            ? '<button class="action-btn unmaster-btn" data-action="unmaster" data-word="' + escapeHtml(word.word) + '" data-target-lang="' + escapeHtml(targetLang) + '">' + t('unmaster') + '</button>'
            : '<button class="action-btn master-btn" data-action="master" data-word="' + escapeHtml(word.word) + '" data-target-lang="' + escapeHtml(targetLang) + '">' + t('markMastered') + '</button>'
          ) +
          '<button class="action-btn delete-btn" data-action="delete" data-word="' + escapeHtml(word.word) + '" data-target-lang="' + escapeHtml(targetLang) + '">' + t('deleteWord') + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }).join('');

  // Attach event listeners
  container.querySelectorAll('.word-card-header').forEach(function(header) {
    header.addEventListener('click', function() {
      header.closest('.word-card').classList.toggle('expanded');
    });
  });

  container.querySelectorAll('.action-btn').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      handleAction(btn.dataset.action, btn.dataset.word, btn.dataset.targetLang);
    });
  });
}

function renderDefinitions(word) {
  if (!word.definitions || word.definitions.length === 0) return '';

  return '<div class="detail-section">' +
    '<h3>' + t('definitions') + '</h3>' +
    word.definitions.map(function(def) {
      return '<div class="definition-item">' +
        '<span class="definition-pos">' + escapeHtml(def.pos || '') + '</span>' +
        '<span class="definition-meaning">' + escapeHtml(def.meaning || '') + '</span>' +
        (def.example ? '<div class="definition-example">' + escapeHtml(def.example) + '</div>' : '') +
        (def.example_cn ? '<div class="definition-example-cn">' + escapeHtml(def.example_cn) + '</div>' : '') +
      '</div>';
    }).join('') +
  '</div>';
}

function renderLookups(word) {
  if (!word.lookups || word.lookups.length === 0) return '';

  return '<div class="detail-section">' +
    '<h3>' + t('lookupRecords', word.lookups.length) + '</h3>' +
    word.lookups.slice().reverse().map(function(lookup) {
      return '<div class="lookup-item">' +
        (lookup.context ? '<div class="lookup-context">"' + escapeHtml(lookup.context) + '"</div>' : '') +
        (lookup.context_explanation ? '<div class="lookup-explanation">' + escapeHtml(lookup.context_explanation) + '</div>' : '') +
        '<div class="lookup-meta">' +
          '<span>' + escapeHtml(lookup.translation) + '</span>' +
          (lookup.url ? '<a href="' + escapeHtml(lookup.url) + '" target="_blank" rel="noopener">' + t('sourcePage') + '</a>' : '') +
          '<span>' + (lookup.timestamp ? formatDate(lookup.timestamp) : '') + '</span>' +
        '</div>' +
      '</div>';
    }).join('') +
  '</div>';
}

// --- Actions ---

function handleAction(action, word, targetLang) {
  if (!targetLang) targetLang = 'en';
  var key = targetLang + ':' + word.toLowerCase();

  if (action === 'master') {
    chrome.runtime.sendMessage({
      type: 'UPDATE_WORD',
      word: word,
      targetLang: targetLang,
      updates: { mastered: true }
    }, function(response) {
      if (response && response.success) {
        if (vocabulary[key]) vocabulary[key].mastered = true;
        updateStats();
        renderWordList();
      }
    });
  } else if (action === 'unmaster') {
    chrome.runtime.sendMessage({
      type: 'UPDATE_WORD',
      word: word,
      targetLang: targetLang,
      updates: { mastered: false }
    }, function(response) {
      if (response && response.success) {
        if (vocabulary[key]) vocabulary[key].mastered = false;
        updateStats();
        renderWordList();
      }
    });
  } else if (action === 'delete') {
    if (!confirm(t('confirmDelete', word))) return;
    chrome.runtime.sendMessage({
      type: 'DELETE_WORD',
      word: word,
      targetLang: targetLang
    }, function(response) {
      if (response && response.success) {
        delete vocabulary[key];
        updateStats();
        renderWordList();
      }
    });
  }
}

// --- Export ---

function exportJSON() {
  var words = getFilteredWords();
  var data = JSON.stringify(words, null, 2);
  downloadFile(data, 'glint-vocabulary.json', 'application/json');
}

function exportCSV() {
  var words = getFilteredWords();
  var header = 'Word,Translation,Phonetic,Familiarity,Mastered,TargetLang,Last Context,Last URL,Last Date\n';
  var rows = words.map(function(w) {
    var last = w.lookups[w.lookups.length - 1] || {};
    return [
      csvEscape(w.word),
      csvEscape(last.translation || ''),
      csvEscape(w.phonetic || ''),
      w.familiarity,
      w.mastered ? 'Yes' : 'No',
      w.targetLang || 'en',
      csvEscape(last.context || ''),
      csvEscape(last.url || ''),
      last.timestamp ? new Date(last.timestamp).toISOString() : ''
    ].join(',');
  }).join('\n');

  // Add BOM for Excel UTF-8 compatibility
  downloadFile('\uFEFF' + header + rows, 'glint-vocabulary.csv', 'text/csv;charset=utf-8');
}

function csvEscape(str) {
  if (str.indexOf(',') !== -1 || str.indexOf('"') !== -1 || str.indexOf('\n') !== -1) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function downloadFile(content, filename, mimeType) {
  var blob = new Blob([content], { type: mimeType });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --- Utility ---

function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// --- Event listeners ---

// Search
$('#searchInput').addEventListener('input', function(e) {
  searchQuery = e.target.value.trim();
  renderWordList();
});

// Language filter
$('#langFilter').addEventListener('change', function() {
  langFilter = this.value;
  updateStats();
  renderWordList();
});

// Filter buttons
$$('.filter-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    $$('.filter-btn').forEach(function(b) { b.classList.remove('active'); });
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderWordList();
  });
});

// Export
$('#exportJson').addEventListener('click', exportJSON);
$('#exportCsv').addEventListener('click', exportCSV);

// --- Init ---
document.addEventListener('DOMContentLoaded', loadSettingsAndInit);

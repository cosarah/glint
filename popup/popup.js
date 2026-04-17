/* Glint Popup Script */

'use strict';

// --- Load recent words ---
function loadRecentWords() {
  chrome.runtime.sendMessage({ type: 'GET_VOCABULARY' }, function(response) {
    var listEl = $('#recentWordList');
    var emptyEl = $('#recentEmpty');
    listEl.innerHTML = '';

    if (!response || !response.success || !response.data) {
      emptyEl.style.display = '';
      return;
    }

    // Convert to array, sort by most recent lookup timestamp descending
    var words = Object.keys(response.data).map(function(key) {
      return response.data[key];
    });

    words.sort(function(a, b) {
      var aTime = 0, bTime = 0;
      if (a.lookups && a.lookups.length) aTime = a.lookups[a.lookups.length - 1].timestamp || 0;
      if (b.lookups && b.lookups.length) bTime = b.lookups[b.lookups.length - 1].timestamp || 0;
      return bTime - aTime;
    });

    var recent = words.slice(0, 20);

    if (recent.length === 0) {
      emptyEl.style.display = '';
      return;
    }

    emptyEl.style.display = 'none';

    recent.forEach(function(entry) {
      var translation = '';
      if (entry.lookups && entry.lookups.length) {
        translation = entry.lookups[entry.lookups.length - 1].translation || '';
      }

      var div = document.createElement('div');
      div.className = 'recent-word-item' + (entry.mastered ? ' mastered' : '');
      div.setAttribute('data-word', entry.word);

      div.innerHTML =
        '<span class="recent-word-text">' + escapeHtml(entry.word) + '</span>' +
        '<span class="recent-word-sep">&mdash;</span>' +
        '<span class="recent-word-translation">' + escapeHtml(translation) + '</span>' +
        '<span class="recent-word-actions">' +
          '<button class="btn-master" title="' + (entry.mastered ? t('unmaster') : t('markMastered')) + '">' +
            (entry.mastered ? '↩' : '✓') +
          '</button>' +
          '<button class="btn-delete" title="' + t('deleteWord') + '">✕</button>' +
        '</span>';

      listEl.appendChild(div);
    });
  });
}

function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// --- Load stats ---
function loadStats() {
  chrome.runtime.sendMessage({ type: 'GET_STATS' }, function(response) {
    if (response && response.success) {
      $('#totalWords').textContent = response.data.total;
      $('#todayWords').textContent = response.data.todayNew;
      $('#masteredWords').textContent = response.data.mastered;
    }
  });
}

// --- Load settings ---
function loadSettings() {
  chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, function(response) {
    if (response && response.success) {
      var s = response.data;
      if (s.baseUrl) $('#baseUrl').value = s.baseUrl;
      if (s.apiKey) $('#apiKey').value = s.apiKey;
      if (s.modelId) $('#modelId').value = s.modelId;

      // Language settings
      var nativeLang = s.nativeLang || 'zh';
      var targetLangs = s.targetLangs || ['en'];
      var activeTargetLang = s.activeTargetLang || 'en';

      $('#nativeLangSelect').value = nativeLang;

      // Update UI language
      uiLang = nativeLang;
      applyI18n();

      // Set target language checkboxes
      var checkboxes = $$('#targetLangGroup input[type="checkbox"]');
      checkboxes.forEach(function(cb) {
        cb.checked = targetLangs.indexOf(cb.value) !== -1;
        // Disable if same as native
        cb.disabled = cb.value === nativeLang;
        if (cb.value === nativeLang) cb.checked = false;
      });

      // Populate active target select
      updateActiveTargetSelect(targetLangs, activeTargetLang, nativeLang);
    }
  });
}

function updateActiveTargetSelect(targetLangs, activeTargetLang, nativeLang) {
  var select = $('#activeTargetSelect');
  select.innerHTML = '';

  // Insert Auto option first
  var autoOption = document.createElement('option');
  autoOption.value = 'auto';
  autoOption.textContent = t('auto');
  select.appendChild(autoOption);

  var validLangs = targetLangs.filter(function(l) { return l !== nativeLang; });
  validLangs.forEach(function(lang) {
    var option = document.createElement('option');
    option.value = lang;
    option.textContent = LANG_NAMES[lang] || lang;
    select.appendChild(option);
  });

  if (activeTargetLang === 'auto') {
    select.value = 'auto';
  } else if (validLangs.indexOf(activeTargetLang) !== -1) {
    select.value = activeTargetLang;
  } else if (validLangs.length > 0) {
    select.value = validLangs[0];
  }
}

// --- Show status message ---
function showStatus(msg, type) {
  if (!type) type = 'success';
  var el = $('#statusMsg');
  el.textContent = msg;
  el.className = 'status-msg ' + type;
  clearTimeout(showStatus._timer);
  showStatus._timer = setTimeout(function() {
    el.textContent = '';
    el.className = 'status-msg';
  }, 5000);
}

// --- Auto-save settings (debounced) ---
var saveTimer = null;

function autoSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function() {
    var apiKey = $('#apiKey').value.trim();
    var baseUrl = $('#baseUrl').value.trim();
    var modelId = $('#modelId').value.trim();

    // Only save if at least the API key is present
    if (!apiKey) return;

    chrome.runtime.sendMessage({
      type: 'SAVE_SETTINGS',
      settings: {
        apiKey: apiKey,
        baseUrl: baseUrl || undefined,
        modelId: modelId || undefined
      }
    });
  }, 500);
}

$('#baseUrl').addEventListener('input', autoSave);
$('#apiKey').addEventListener('input', autoSave);
$('#modelId').addEventListener('input', autoSave);

// --- Language settings event handlers ---

$('#nativeLangSelect').addEventListener('change', function() {
  var nativeLang = this.value;
  uiLang = nativeLang;
  applyI18n();

  // Disable target checkbox for native language
  var checkboxes = $$('#targetLangGroup input[type="checkbox"]');
  checkboxes.forEach(function(cb) {
    cb.disabled = cb.value === nativeLang;
    if (cb.value === nativeLang) cb.checked = false;
  });

  // Collect current target langs
  var targetLangs = [];
  checkboxes.forEach(function(cb) {
    if (cb.checked && !cb.disabled) targetLangs.push(cb.value);
  });

  var activeTarget = $('#activeTargetSelect').value;
  updateActiveTargetSelect(targetLangs, activeTarget, nativeLang);

  // Save — preserve 'auto' if currently selected
  var activeVal = $('#activeTargetSelect').value;
  chrome.runtime.sendMessage({
    type: 'SAVE_SETTINGS',
    settings: {
      nativeLang: nativeLang,
      targetLangs: targetLangs,
      activeTargetLang: activeVal || targetLangs[0] || ''
    }
  });
});

$$('#targetLangGroup input[type="checkbox"]').forEach(function(cb) {
  cb.addEventListener('change', function() {
    var nativeLang = $('#nativeLangSelect').value;
    var targetLangs = [];
    $$('#targetLangGroup input[type="checkbox"]').forEach(function(c) {
      if (c.checked && !c.disabled) targetLangs.push(c.value);
    });

    var activeTarget = $('#activeTargetSelect').value;
    updateActiveTargetSelect(targetLangs, activeTarget, nativeLang);

    var activeVal = $('#activeTargetSelect').value;
    chrome.runtime.sendMessage({
      type: 'SAVE_SETTINGS',
      settings: {
        targetLangs: targetLangs,
        activeTargetLang: activeVal || targetLangs[0] || ''
      }
    });
  });
});

$('#activeTargetSelect').addEventListener('change', function() {
  chrome.runtime.sendMessage({
    type: 'SET_ACTIVE_TARGET',
    targetLang: this.value
  });
});

// --- Test connection (saves first, then tests via stored settings) ---
$('#testBtn').addEventListener('click', function() {
  var btn = $('#testBtn');
  var apiKey = $('#apiKey').value.trim();
  var baseUrl = $('#baseUrl').value.trim();
  var modelId = $('#modelId').value.trim();

  if (!apiKey) {
    showStatus(t('noApiKey'), 'error');
    return;
  }

  btn.disabled = true;
  btn.textContent = t('testing');

  // Save first, then test
  chrome.runtime.sendMessage({
    type: 'SAVE_SETTINGS',
    settings: {
      apiKey: apiKey,
      baseUrl: baseUrl || undefined,
      modelId: modelId || undefined
    }
  }, function() {
    chrome.runtime.sendMessage({ type: 'TEST_CONNECTION' }, function(response) {
      btn.disabled = false;
      btn.textContent = t('testConnection');

      if (response && response.success) {
        showStatus(t('connectionSuccess', response.latency, response.model || ''), 'success');
      } else {
        var latency = (response && response.latency) ? ' (' + response.latency + 'ms)' : '';
        showStatus(((response && response.error) || t('connectionFail')) + latency, 'error');
      }
    });
  });
});

// --- Toggle API key visibility ---
$('#toggleKey').addEventListener('click', function() {
  var input = $('#apiKey');
  input.type = input.type === 'password' ? 'text' : 'password';
});

// --- Scan page ---
$('#scanBtn').addEventListener('click', async function() {
  var btn = $('#scanBtn');
  btn.disabled = true;
  var scanSpan = btn.querySelector('[data-i18n="scanPage"]');
  if (scanSpan) scanSpan.textContent = t('scanning');

  try {
    var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    var tab = tabs[0];
    if (!tab || !tab.id) {
      showStatus(t('cannotGetTab'), 'error');
      return;
    }

    chrome.tabs.sendMessage(tab.id, { type: 'SCAN_PAGE' }, function(response) {
      btn.disabled = false;
      if (scanSpan) scanSpan.textContent = t('scanPage');

      if (chrome.runtime.lastError) {
        showStatus(t('pageNotReady'), 'error');
        return;
      }

      if (response && response.success) {
        showStatus(t('scanDone', response.count));
        loadStats();
      } else {
        showStatus((response && response.error) || t('scanFail'), 'error');
      }
    });
  } catch (err) {
    btn.disabled = false;
    if (scanSpan) scanSpan.textContent = t('scanPage');
    showStatus(err.message, 'error');
  }
});

// --- Open vocabulary page ---
$('#vocabLink').addEventListener('click', function(e) {
  e.preventDefault();
  chrome.tabs.create({ url: chrome.runtime.getURL('vocabulary/vocabulary.html') });
});

// --- Recent word list actions (event delegation) ---
$('#recentWordList').addEventListener('click', function(e) {
  var btn = e.target.closest('button');
  if (!btn) return;
  var item = btn.closest('.recent-word-item');
  if (!item) return;
  var word = item.getAttribute('data-word');

  if (btn.classList.contains('btn-master')) {
    var isMastered = item.classList.contains('mastered');
    chrome.runtime.sendMessage({
      type: 'UPDATE_WORD',
      word: word,
      updates: { mastered: !isMastered }
    }, function() {
      loadRecentWords();
      loadStats();
    });
  } else if (btn.classList.contains('btn-delete')) {
    if (confirm(t('confirmDeletePopup', word))) {
      chrome.runtime.sendMessage({
        type: 'DELETE_WORD',
        word: word
      }, function() {
        loadRecentWords();
        loadStats();
      });
    }
  }
});

// --- Init ---
document.addEventListener('DOMContentLoaded', function() {
  // Apply default i18n first
  applyI18n();
  loadStats();
  loadSettings();
  loadRecentWords();
});

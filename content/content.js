/* Glint Content Script — main entry (state + event handlers) */

(function () {
  'use strict';

  // Avoid double injection
  if (window.__glint_loaded) return;
  window.__glint_loaded = true;

  // --- Cached settings ---
  var cachedSettings = null;

  function loadCachedSettings(cb) {
    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, function(response) {
      if (response && response.success) {
        cachedSettings = response.data;
      }
      if (cb) cb(cachedSettings);
    });
  }

  // Load on init
  loadCachedSettings();

  // Keep in sync
  chrome.storage.onChanged.addListener(function(changes) {
    if (changes.glint_settings) {
      loadCachedSettings();
    }
  });

  function getNativeLang() {
    return (cachedSettings && cachedSettings.nativeLang) || 'zh';
  }

  // --- Auto language detection ---

  var cachedPageLang = null;

  function detectPageLang() {
    if (cachedPageLang !== null) return cachedPageLang;

    // 1. <html lang> attribute
    var htmlLang = (document.documentElement.lang || '').substring(0, 2).toLowerCase();
    if (htmlLang === 'ja' || htmlLang === 'zh' || htmlLang === 'en') {
      cachedPageLang = htmlLang;
      return cachedPageLang;
    }

    // 2. Character statistics fallback (first 3000 non-empty chars of body)
    var sample = (document.body && document.body.innerText || '').substring(0, 3000);
    var latin = 0, cjk = 0, kana = 0, total = 0;
    for (var i = 0; i < sample.length; i++) {
      var ch = sample[i];
      if (/\s/.test(ch)) continue;
      total++;
      if (/[a-zA-Z]/.test(ch)) { latin++; }
      else if (isKanaChar(ch)) { kana++; }
      else if (isCJKChar(ch)) { cjk++; }
    }

    if (total === 0) { cachedPageLang = 'en'; return 'en'; }
    if (kana / total > 0.05) { cachedPageLang = 'ja'; }
    else if (cjk / total > 0.3) { cachedPageLang = 'zh'; }
    else { cachedPageLang = 'en'; }
    return cachedPageLang;
  }

  function detectCharLang(text, offset) {
    if (offset < 0 || offset >= text.length) return null;
    var ch = text[offset];
    if (/[a-zA-Z]/.test(ch)) return 'en';
    if (isKanaChar(ch)) return 'ja';
    if (isCJKChar(ch)) {
      // Check nearby ±10 chars for kana to distinguish Japanese kanji from Chinese
      var start = Math.max(0, offset - 10);
      var end = Math.min(text.length, offset + 10);
      for (var i = start; i < end; i++) {
        if (isKanaChar(text[i])) return 'ja';
      }
      // Fall back to page language
      var pageLang = detectPageLang();
      if (pageLang === 'ja') return 'ja';
      return 'zh';
    }
    return null; // punctuation, numbers, etc.
  }

  function resolveTargetLang(detectedLang) {
    var nativeLang = getNativeLang();
    var targetLangs = (cachedSettings && cachedSettings.targetLangs) || ['en'];

    // Detected language is in target list and is not native → use it
    if (detectedLang && detectedLang !== nativeLang && targetLangs.indexOf(detectedLang) !== -1) {
      return detectedLang;
    }

    // Fallback: first target language that isn't native
    for (var i = 0; i < targetLangs.length; i++) {
      if (targetLangs[i] !== nativeLang) return targetLangs[i];
    }

    return targetLangs[0] || 'en';
  }

  // --- Alt + right-click word detection ---
  document.addEventListener('contextmenu', function(event) {
    // Only handle Alt + right-click
    if (!event.altKey) return;

    // Don't handle clicks on our own annotations
    if (event.target.closest('.glint-annotation')) return;

    // Prevent the context menu from appearing
    event.preventDefault();
    event.stopPropagation();

    var nativeLang = getNativeLang();

    // Get the text position under the cursor
    var range;
    if (document.caretRangeFromPoint) {
      range = document.caretRangeFromPoint(event.clientX, event.clientY);
    } else if (document.caretPositionFromPoint) {
      var pos = document.caretPositionFromPoint(event.clientX, event.clientY);
      if (pos) {
        range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        range.setEnd(pos.offsetNode, pos.offset);
      }
    }

    if (!range) return;

    var textNode = range.startContainer;
    if (textNode.nodeType !== Node.TEXT_NODE) return;

    var offset = range.startOffset;
    var text = textNode.textContent;

    // Determine target language: manual override or auto-detect from character
    var override = cachedSettings && cachedSettings.activeTargetLang;
    var targetLang;
    if (override && override !== 'auto') {
      targetLang = override;
    } else {
      var charLang = detectCharLang(text, offset);
      if (!charLang) return; // untranslatable character (punctuation, number, etc.)
      targetLang = resolveTargetLang(charLang);
    }

    var detection = getWordAtOffset(text, offset, targetLang);

    if (!detection) return;

    if (detection.type === 'word') {
      // Space-separated language: direct word translation
      if (!isTargetWord(detection.word, targetLang)) return;

      var word = detection.word;
      var parentText = textNode.parentNode ? textNode.parentNode.textContent : text;
      var context = extractSentence(parentText,
        parentText.indexOf(word),
        parentText.indexOf(word) + word.length
      );

      // Check if word is already annotated
      var existing = document.querySelector(
        '.glint-annotation[data-glint-word="' + word.toLowerCase() + '"]'
      );
      if (existing) {
        // Toggle: remove existing annotation
        var txt = document.createTextNode(existing.textContent.replace(
          existing.querySelector('.glint-rt') ? existing.querySelector('.glint-rt').textContent : '', ''
        ));
        existing.parentNode.replaceChild(txt, existing);
        txt.parentNode.normalize();
        return;
      }

      // Show loading indicator
      var loadingRuby = showLoading(textNode, detection.start, detection.end);
      loadingRuby.classList.add('glint-loading');

      // Send translation request to background
      chrome.runtime.sendMessage({
        type: 'TRANSLATE_WORD',
        word: word,
        context: context,
        url: window.location.href,
        nativeLang: nativeLang,
        targetLang: targetLang
      }, function(response) {
        if (chrome.runtime.lastError) {
          updateAnnotation(loadingRuby, glintT(nativeLang, 'translateFail'));
          console.error('Glint:', chrome.runtime.lastError.message);
          return;
        }
        if (response && response.success) {
          updateAnnotation(loadingRuby, response.data.translation, 'manual');
        } else {
          var errMsg = (response && response.error) || glintT(nativeLang, 'translateFail');
          updateAnnotation(loadingRuby, errMsg);
        }
      });

    } else if (detection.type === 'segment') {
      // CJK language: LLM-based word identification
      var segment = detection.segment;
      var offsetInSegment = detection.offsetInSegment;

      // Show loading on ~3 characters around the click
      var loadStart = Math.max(0, offset - 1);
      var loadEnd = Math.min(text.length, offset + 2);
      // Ensure we grab at least 1 character
      if (loadStart === loadEnd) loadEnd = Math.min(text.length, loadStart + 1);

      var loadingRubyCJK = showLoading(textNode, loadStart, loadEnd);
      loadingRubyCJK.classList.add('glint-loading');

      chrome.runtime.sendMessage({
        type: 'IDENTIFY_AND_TRANSLATE',
        segment: segment,
        offset: offsetInSegment,
        url: window.location.href,
        nativeLang: nativeLang,
        targetLang: targetLang
      }, function(response) {
        if (chrome.runtime.lastError) {
          updateAnnotation(loadingRubyCJK, glintT(nativeLang, 'translateFail'));
          console.error('Glint:', chrome.runtime.lastError.message);
          return;
        }
        if (response && response.success) {
          var data = response.data;
          // The LLM returned the identified word and offsets
          // Update the loading annotation with actual translation
          // Replace the loading ruby text with the actual word
          var rb = loadingRubyCJK.firstChild;
          if (rb && rb.nodeType === Node.TEXT_NODE) {
            rb.textContent = data.word;
          } else {
            // If firstChild is not text, set textContent directly (preserving rt)
            var rtEl = loadingRubyCJK.querySelector('.glint-rt');
            if (rtEl) {
              loadingRubyCJK.textContent = data.word;
              loadingRubyCJK.appendChild(rtEl);
            }
          }
          loadingRubyCJK.dataset.glintWord = data.word.toLowerCase();
          updateAnnotation(loadingRubyCJK, data.translation, 'manual');
        } else {
          var errMsg = (response && response.error) || glintT(nativeLang, 'translateFail');
          updateAnnotation(loadingRubyCJK, errMsg);
        }
      });
    }
  }, true); // Use capture phase

  // --- Message listener for commands from popup/background ---
  chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse) {
    if (msg.type === 'SCAN_PAGE') {
      var nativeLang = getNativeLang();

      // Determine target language: manual override or auto-detect from page
      var override = cachedSettings && cachedSettings.activeTargetLang;
      var targetLang;
      if (override && override !== 'auto') {
        targetLang = override;
      } else {
        var pageLang = detectPageLang();
        targetLang = resolveTargetLang(pageLang);
      }

      if (isSpaceSeparated(targetLang)) {
        // Space-separated language scan (English, etc.)
        var allWords = extractPageWords();

        // Stage 1: Local filtering - remove common words and mastered words
        chrome.storage.local.get(['glint_vocabulary'], function(data) {
          var vocab = data.glint_vocabulary || {};
          var masteredWords = new Set();
          var vocabKeys = Object.keys(vocab);
          for (var i = 0; i < vocabKeys.length; i++) {
            var entry = vocab[vocabKeys[i]];
            if (entry.mastered) {
              masteredWords.add(entry.word ? entry.word.toLowerCase() : vocabKeys[i].replace(/^[^:]+:/, ''));
            }
          }

          var filteredWords = allWords.filter(function(w) {
            var lower = w.toLowerCase();
            return !COMMON_WORDS.has(lower) && !masteredWords.has(lower) && lower.length > 2;
          });

          if (filteredWords.length === 0) {
            sendResponse({ success: true, count: 0 });
            return;
          }

          var pageTopic = getPageTopic();

          // Stage 2: Send to background for LLM filtering
          chrome.runtime.sendMessage({
            type: 'SCAN_PAGE_WORDS',
            words: filteredWords,
            topic: pageTopic,
            url: window.location.href,
            nativeLang: nativeLang,
            targetLang: targetLang
          }, function(response) {
            if (chrome.runtime.lastError) {
              sendResponse({ success: false, error: chrome.runtime.lastError.message });
              return;
            }
            if (response && response.success && response.data.words) {
              var count = annotateScanResultsWords(response.data.words);
              sendResponse({ success: true, count: count });
            } else {
              sendResponse({ success: false, error: (response && response.error) || glintT(nativeLang, 'scanFail') });
            }
          });
        });

      } else {
        // CJK language scan — extract text chunks, send to LLM
        var chunks = extractPageChunks(targetLang);

        if (chunks.length === 0) {
          sendResponse({ success: true, count: 0 });
          return false;
        }

        var pageTopic = getPageTopic();

        chrome.runtime.sendMessage({
          type: 'SCAN_PAGE_CHUNKS',
          chunks: chunks,
          topic: pageTopic,
          url: window.location.href,
          nativeLang: nativeLang,
          targetLang: targetLang
        }, function(response) {
          if (chrome.runtime.lastError) {
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
            return;
          }
          if (response && response.success && response.data.words) {
            var count = annotateScanResultsCJK(response.data.words);
            sendResponse({ success: true, count: count });
          } else {
            sendResponse({ success: false, error: (response && response.error) || glintT(nativeLang, 'scanFail') });
          }
        });
      }

      return true; // Keep channel open for async response
    }

    if (msg.type === 'CLEAR_ANNOTATIONS') {
      var annotations = document.querySelectorAll('.glint-annotation');
      annotations.forEach(function(ruby) {
        var word = ruby.dataset.glintWord;
        var firstChild = ruby.firstChild;
        var text = (firstChild && firstChild.textContent) || word || '';
        var textNode = document.createTextNode(text);
        ruby.parentNode.replaceChild(textNode, ruby);
        textNode.parentNode.normalize();
      });
      sendResponse({ success: true, count: annotations.length });
      return false;
    }
  });

})();

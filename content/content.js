/* Glint Content Script */

(function () {
  'use strict';

  // Avoid double injection
  if (window.__glint_loaded) return;
  window.__glint_loaded = true;

  // --- Cached settings ---
  let cachedSettings = null;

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

  function isKanaChar(ch) {
    var code = ch.charCodeAt(0);
    // Hiragana
    if (code >= 0x3040 && code <= 0x309F) return true;
    // Katakana
    if (code >= 0x30A0 && code <= 0x30FF) return true;
    // Katakana Phonetic Extensions
    if (code >= 0x31F0 && code <= 0x31FF) return true;
    return false;
  }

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

  // --- Script detection helpers ---

  function isSpaceSeparated(targetLang) {
    // Languages that use spaces between words
    return targetLang === 'en' || targetLang === 'fr' || targetLang === 'de' ||
           targetLang === 'es' || targetLang === 'it' || targetLang === 'pt' ||
           targetLang === 'ru';
  }

  function isCJKChar(ch) {
    var code = ch.charCodeAt(0);
    // CJK Unified Ideographs
    if (code >= 0x4E00 && code <= 0x9FFF) return true;
    // CJK Extension A
    if (code >= 0x3400 && code <= 0x4DBF) return true;
    // CJK Extension B (surrogate pairs, check codePointAt)
    var cp = ch.codePointAt(0);
    if (cp >= 0x20000 && cp <= 0x2A6DF) return true;
    // CJK Compatibility Ideographs
    if (code >= 0xF900 && code <= 0xFAFF) return true;
    return false;
  }

  function isJapaneseChar(ch) {
    var code = ch.charCodeAt(0);
    // Hiragana
    if (code >= 0x3040 && code <= 0x309F) return true;
    // Katakana
    if (code >= 0x30A0 && code <= 0x30FF) return true;
    // Katakana Phonetic Extensions
    if (code >= 0x31F0 && code <= 0x31FF) return true;
    // Also includes CJK (kanji)
    return isCJKChar(ch);
  }

  function containsTargetScript(text, targetLang) {
    if (targetLang === 'en') {
      return /[a-zA-Z]{2,}/.test(text);
    }
    if (targetLang === 'ja') {
      for (var i = 0; i < text.length; i++) {
        if (isJapaneseChar(text[i])) return true;
      }
      return false;
    }
    if (targetLang === 'zh') {
      for (var j = 0; j < text.length; j++) {
        if (isCJKChar(text[j])) return true;
      }
      return false;
    }
    return false;
  }

  // --- Common 3000 high-frequency words (subset for local filtering, English only) ---
  const COMMON_WORDS = new Set([
    'the','be','to','of','and','a','in','that','have','i','it','for','not','on','with',
    'he','as','you','do','at','this','but','his','by','from','they','we','her','she','or',
    'an','will','my','one','all','would','there','their','what','so','up','out','if','about',
    'who','get','which','go','me','when','make','can','like','time','no','just','him','know',
    'take','people','into','year','your','good','some','could','them','see','other','than',
    'then','now','look','only','come','its','over','think','also','back','after','use','two',
    'how','our','work','first','well','way','even','new','want','because','any','these','give',
    'day','most','us','great','between','need','large','often','those','long','small','must',
    'right','still','find','here','thing','many','very','much','before','every','turn','does',
    'same','another','tell','help','through','line','never','own','where','while','last','each',
    'again','run','may','part','move','try','change','point','play','why','ask','went','men',
    'read','few','should','been','call','has','more','write','number','had','did','word','was',
    'are','were','said','is','am','being','have','has','had','do','does','did','will','would',
    'shall','should','may','might','can','could','must','need','dare','ought','used','able',
    'begin','began','begun','break','broke','broken','bring','brought','build','built','buy',
    'bought','catch','caught','choose','chose','chosen','come','came','cut','deal','dealt',
    'dig','dug','draw','drew','drawn','drink','drank','drunk','drive','drove','driven','eat',
    'ate','eaten','fall','fell','fallen','feel','felt','fight','fought','find','found','fly',
    'flew','flown','forget','forgot','forgotten','get','got','give','gave','given','go','went',
    'gone','grow','grew','grown','hang','hung','hear','heard','hide','hid','hidden','hit','hold',
    'held','hurt','keep','kept','know','knew','known','lay','laid','lead','led','leave','left',
    'lend','lent','let','lie','light','lit','lose','lost','make','made','mean','meant','meet',
    'met','pay','paid','put','read','ride','rode','ridden','ring','rang','rung','rise','rose',
    'risen','run','ran','say','see','saw','seen','sell','sold','send','sent','set','shake',
    'shook','shaken','shine','shone','shoot','shot','show','showed','shown','shut','sing','sang',
    'sung','sit','sat','sleep','slept','speak','spoke','spoken','spend','spent','stand','stood',
    'steal','stole','stolen','stick','stuck','strike','struck','swim','swam','swum','take','took',
    'taken','teach','taught','tear','tore','torn','tell','told','think','thought','throw','threw',
    'thrown','understand','understood','wake','woke','woken','wear','wore','worn','win','won',
    'write','wrote','written','man','woman','child','children','world','life','hand','high','old',
    'different','head','house','school','country','home','book','eye','room','water','away','face',
    'group','end','important','big','three','four','five','six','seven','eight','nine','ten',
    'next','open','possible','company','place','case','girl','boy','week','young','really','name',
    'state','city','best','during','start','might','side','kind','enough','keep','under','though',
    'late','early','hard','against','little','along','off','always','around','both','anything',
    'once','quite','already','ever','door','sure','half','night','upon','close','nothing','whole',
    'above','such','second','third','across','area','table','real','almost','until','without',
    'white','black','small','possible','money','family','government','system','program','question',
    'however','power','health','right','left','look','result','idea','public','business','service',
    'study','problem','issue','report','fact','different','able','development','local','social',
    'history','interest','economic','too','down','let','put','say','still','try','much','less',
    'body','mind','letter','car','street','food','week','month','heart','mother','father',
    'morning','story','return','actually','maybe','among','class','love','either','number',
    'less','live','anything','nothing','something','everything','everyone','morning','evening',
    'today','tomorrow','yesterday','age','often','several','hundred','thousand','million',
    'perhaps','enough','whether','whose','rather','nor','seem','became','done','gone','since',
    'behind','full','near','piece','south','north','east','west','far','toward','within',
    'form','order','level','course','war','bit','game','yet','low','art','free','god','able',
    'human','certain','until','center','thus','true','per','dog','cat','bed','cup','hat',
    'sun','red','blue','green','air','land','fire','sea','cold','hot','bad','nice','poor','rich',
    'happy','sad','short','tall','fast','slow','clean','dark','color','clear','deep','dead',
    'front','wrong','stop','set','run','top','plan','book','baby','love','rest','step','drive',
    'walk','talk','move','check','sing','song','music','film','news','paper','food','garden',
    'rock','bird','fish','tree','river','weather','rain','snow','wind','spring','summer',
    'winter','fall','wait','watch','town','village','field','meet','wear','window','wall','floor',
    'door','road','car','bus','train','ship','boat','plane','station','office','hospital','hotel',
    'market','shop','store','bank','church','date','class','test','game','match','team','sport',
    'ball','club','race','fight','war','army','law','court','police','price','cost','tax',
    'rate','pay','bill','trade','sale','job','post','list','note','note','card','board','sign',
    'mark','cross','space','size','bit','couple','double','age','page','stage','range','charge',
    'touch','hit','cut','drop','cover','cause','matter','share','stock','deal','chance','risk',
    'claim','rise','demand','supply','account','act','action','attention','performance','offer',
    'support','growth','view','record','measure','figure','present','model','source','patient',
    'machine','press','plant','picture','screen','born','sound','voice','staff','sir','million',
    'clearly','certainly','finally','actually','recently','simply','directly','recently','exactly',
    'especially','generally','pretty','please','thank','sorry','hello','yes','no','mr','mrs',
    'dr','also','much','well','quite','still','already','really','just','only','always','never',
    'sometimes','usually','often','before','after','again','once','ever','yet','soon','also',
    'been','having','being','doing','going','coming','taking','making','looking','working',
    'using','trying','called','getting','saying','seeing','leaving','thinking','looking','having',
    'feeling','giving','following','showing','however','although','though','while','since','until',
    'unless','whether','because','if','when','where','what','which','who','whom','whose','how',
    'why','that','not','but','or','so','then','than','too','very','much','more','most','less',
    'least','just','only','even','still','already','always','never','often','sometimes','usually',
    'here','there','up','down','in','out','on','off','over','under','between','through','into',
    'back','away','around','across','along','together','apart','above','below'
  ]);

  /**
   * Check if a string looks like a target language word (space-separated languages)
   */
  function isTargetWord(str, targetLang) {
    if (targetLang === 'en') {
      return /^[a-zA-Z'-]{2,}$/.test(str) && /[a-zA-Z]{2,}/.test(str);
    }
    // For CJK languages, local word detection isn't applicable
    return false;
  }

  /**
   * Extract the word or segment at a given offset within a text string.
   * For space-separated languages: returns { type: 'word', word, start, end }
   * For CJK languages: returns { type: 'segment', segment, offsetInSegment, nodeStart, nodeEnd }
   */
  function getWordAtOffset(text, offset, targetLang) {
    if (isSpaceSeparated(targetLang)) {
      // Existing English-like word extraction
      var regex = /[a-zA-Z'-]+/g;
      var match;
      while ((match = regex.exec(text)) !== null) {
        var start = match.index;
        var end = start + match[0].length;
        if (offset >= start && offset <= end) {
          return { type: 'word', word: match[0], start: start, end: end };
        }
      }
      return null;
    }

    // CJK: extract a segment around the click position (~15 chars each side)
    var segRadius = 15;
    var segStart = Math.max(0, offset - segRadius);
    var segEnd = Math.min(text.length, offset + segRadius);
    var segment = text.substring(segStart, segEnd).trim();
    if (segment.length === 0) return null;

    return {
      type: 'segment',
      segment: segment,
      offsetInSegment: offset - segStart,
      nodeStart: segStart,
      nodeEnd: segEnd
    };
  }

  /**
   * Extract the sentence containing the word from the surrounding text
   */
  function extractSentence(text, wordStart, wordEnd) {
    // Find sentence boundaries
    var sentStart = wordStart;
    var sentEnd = wordEnd;

    // Search backward for sentence start
    while (sentStart > 0 && !/[.!?]\s/.test(text.substring(sentStart - 2, sentStart))) {
      sentStart--;
    }

    // Search forward for sentence end
    while (sentEnd < text.length && !/[.!?]/.test(text[sentEnd])) {
      sentEnd++;
    }
    if (sentEnd < text.length) sentEnd++; // Include the punctuation

    return text.substring(sentStart, sentEnd).trim();
  }

  /**
   * Create a ruby annotation element for a word
   */
  function createAnnotation(word, translation, type) {
    if (type === undefined) type = 'manual';
    var ruby = document.createElement('ruby');
    ruby.className = 'glint-annotation';
    ruby.dataset.glintWord = word.toLowerCase();
    if (type === 'scan') {
      ruby.classList.add('glint-scan');
    }

    ruby.textContent = word;

    var rt = document.createElement('rt');
    rt.className = 'glint-rt';
    if (type === 'scan') {
      rt.classList.add('glint-rt-scan');
    }
    rt.textContent = translation;

    // Click on rt to remove annotation
    rt.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      var textNode = document.createTextNode(word);
      ruby.parentNode.replaceChild(textNode, ruby);
      // Merge adjacent text nodes
      textNode.parentNode.normalize();
    });

    ruby.appendChild(rt);
    return ruby;
  }

  /**
   * Annotate a specific word in a text node
   */
  function annotateTextNode(textNode, wordStart, wordEnd, translation, type) {
    if (type === undefined) type = 'manual';
    var text = textNode.textContent;
    var word = text.substring(wordStart, wordEnd);

    // Split the text node to isolate the word
    var beforeText = text.substring(0, wordStart);
    var afterText = text.substring(wordEnd);

    var ruby = createAnnotation(word, translation, type);

    var parent = textNode.parentNode;
    var frag = document.createDocumentFragment();

    if (beforeText) {
      frag.appendChild(document.createTextNode(beforeText));
    }
    frag.appendChild(ruby);
    if (afterText) {
      frag.appendChild(document.createTextNode(afterText));
    }

    parent.replaceChild(frag, textNode);
    return ruby;
  }

  /**
   * Show a loading indicator at the annotation position
   */
  function showLoading(textNode, wordStart, wordEnd) {
    return annotateTextNode(textNode, wordStart, wordEnd, '...', 'loading');
  }

  /**
   * Update a loading annotation with the actual translation
   */
  function updateAnnotation(rubyElement, translation, type) {
    if (type === undefined) type = 'manual';
    var rt = rubyElement.querySelector('.glint-rt');
    if (rt) {
      rt.textContent = translation;
      rt.classList.remove('glint-rt-loading');
      if (type === 'scan') {
        rt.classList.add('glint-rt-scan');
        rubyElement.classList.add('glint-scan');
      }
    }
    rubyElement.classList.remove('glint-loading');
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

  // --- Page scanning functionality ---

  /**
   * Standard text node filter for tree walkers
   */
  function createTextNodeFilter() {
    return {
      acceptNode: function(node) {
        var parent = node.parentNode;
        if (!parent) return NodeFilter.FILTER_REJECT;
        var tag = parent.tagName ? parent.tagName.toLowerCase() : '';
        if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'rt') {
          return NodeFilter.FILTER_REJECT;
        }
        if (parent.closest('.glint-annotation')) {
          return NodeFilter.FILTER_REJECT;
        }
        var style = window.getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden') {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    };
  }

  /**
   * Extract all unique English words from visible page text (for space-separated target langs)
   */
  function extractPageWords() {
    var walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      createTextNodeFilter()
    );

    var words = new Set();
    var node;
    while ((node = walker.nextNode())) {
      var matches = node.textContent.match(/[a-zA-Z'-]+/g);
      if (matches) {
        for (var i = 0; i < matches.length; i++) {
          var w = matches[i];
          if (isTargetWord(w, 'en') && w.length > 1) {
            words.add(w.toLowerCase());
          }
        }
      }
    }
    return Array.from(words);
  }

  /**
   * Extract text chunks from page for CJK target languages (~300 chars per chunk)
   */
  function extractPageChunks(targetLang) {
    var walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      createTextNodeFilter()
    );

    var chunks = [];
    var currentChunk = '';
    var CHUNK_SIZE = 300;
    var node;

    while ((node = walker.nextNode())) {
      var text = node.textContent.trim();
      if (!text || !containsTargetScript(text, targetLang)) continue;

      if (currentChunk.length + text.length > CHUNK_SIZE && currentChunk.length > 0) {
        chunks.push(currentChunk);
        currentChunk = '';
      }
      currentChunk += (currentChunk ? ' ' : '') + text;
    }
    if (currentChunk.length > 0) {
      chunks.push(currentChunk);
    }

    return chunks;
  }

  /**
   * Get a brief summary of the page topic
   */
  function getPageTopic() {
    var title = document.title || '';
    var metaDesc = (document.querySelector('meta[name="description"]') || {}).content || '';
    var h1 = (document.querySelector('h1') || {}).textContent || '';
    return (title + '. ' + h1 + '. ' + metaDesc).substring(0, 200);
  }

  /**
   * Annotate words found by scanning — for space-separated languages (word regex matching)
   */
  function annotateScanResultsWords(wordsToAnnotate) {
    // Build a map: word -> translation
    var wordMap = new Map();
    for (var i = 0; i < wordsToAnnotate.length; i++) {
      var item = wordsToAnnotate[i];
      wordMap.set(item.word.toLowerCase(), item.translation);
    }

    var walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function(node) {
          var parent = node.parentNode;
          if (!parent) return NodeFilter.FILTER_REJECT;
          var tag = parent.tagName ? parent.tagName.toLowerCase() : '';
          if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'rt' || tag === 'ruby') {
            return NodeFilter.FILTER_REJECT;
          }
          if (parent.closest('.glint-annotation')) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    // Collect text nodes first
    var textNodes = [];
    var node;
    while ((node = walker.nextNode())) {
      textNodes.push(node);
    }

    // Track which words we've already annotated
    var annotated = new Set();

    for (var ti = 0; ti < textNodes.length; ti++) {
      var textNode = textNodes[ti];
      var text = textNode.textContent;
      var regex = /[a-zA-Z'-]+/g;
      var match;
      var replacements = [];

      while ((match = regex.exec(text)) !== null) {
        var lower = match[0].toLowerCase();
        if (wordMap.has(lower) && !annotated.has(lower)) {
          replacements.push({
            start: match.index,
            end: match.index + match[0].length,
            word: match[0],
            translation: wordMap.get(lower)
          });
          annotated.add(lower);
        }
      }

      if (replacements.length > 0) {
        var frag = document.createDocumentFragment();
        var lastIndex = 0;

        for (var ri = 0; ri < replacements.length; ri++) {
          var rep = replacements[ri];
          if (rep.start > lastIndex) {
            frag.appendChild(document.createTextNode(text.substring(lastIndex, rep.start)));
          }
          frag.appendChild(createAnnotation(rep.word, rep.translation, 'scan'));
          lastIndex = rep.end;
        }

        if (lastIndex < text.length) {
          frag.appendChild(document.createTextNode(text.substring(lastIndex)));
        }

        textNode.parentNode.replaceChild(frag, textNode);
      }
    }

    return annotated.size;
  }

  /**
   * Annotate words found by scanning — for CJK languages (substring matching)
   */
  function annotateScanResultsCJK(wordsToAnnotate) {
    var wordMap = new Map();
    for (var i = 0; i < wordsToAnnotate.length; i++) {
      var item = wordsToAnnotate[i];
      var key = item.word.toLowerCase();
      if (!wordMap.has(key)) {
        wordMap.set(key, item.translation);
      }
    }

    var walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function(node) {
          var parent = node.parentNode;
          if (!parent) return NodeFilter.FILTER_REJECT;
          var tag = parent.tagName ? parent.tagName.toLowerCase() : '';
          if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'rt' || tag === 'ruby') {
            return NodeFilter.FILTER_REJECT;
          }
          if (parent.closest('.glint-annotation')) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    var textNodes = [];
    var node;
    while ((node = walker.nextNode())) {
      textNodes.push(node);
    }

    var annotated = new Set();

    for (var ti = 0; ti < textNodes.length; ti++) {
      var textNode = textNodes[ti];
      var text = textNode.textContent;
      var replacements = [];

      // For each word in the map, find first occurrence in this text node
      wordMap.forEach(function(translation, wordLower) {
        if (annotated.has(wordLower)) return;
        var idx = text.toLowerCase().indexOf(wordLower);
        if (idx !== -1) {
          var originalWord = text.substring(idx, idx + wordLower.length);
          replacements.push({
            start: idx,
            end: idx + originalWord.length,
            word: originalWord,
            translation: translation
          });
          annotated.add(wordLower);
        }
      });

      if (replacements.length > 0) {
        // Sort by position
        replacements.sort(function(a, b) { return a.start - b.start; });

        // Remove overlapping replacements
        var filtered = [replacements[0]];
        for (var ri = 1; ri < replacements.length; ri++) {
          if (replacements[ri].start >= filtered[filtered.length - 1].end) {
            filtered.push(replacements[ri]);
          }
        }

        var frag = document.createDocumentFragment();
        var lastIndex = 0;

        for (var fi = 0; fi < filtered.length; fi++) {
          var rep = filtered[fi];
          if (rep.start > lastIndex) {
            frag.appendChild(document.createTextNode(text.substring(lastIndex, rep.start)));
          }
          frag.appendChild(createAnnotation(rep.word, rep.translation, 'scan'));
          lastIndex = rep.end;
        }

        if (lastIndex < text.length) {
          frag.appendChild(document.createTextNode(text.substring(lastIndex)));
        }

        textNode.parentNode.replaceChild(frag, textNode);
      }
    }

    return annotated.size;
  }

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

/* Glint Content Script */

(function () {
  'use strict';

  // Avoid double injection
  if (window.__glint_loaded) return;
  window.__glint_loaded = true;

  // --- Common 3000 high-frequency words (subset for local filtering) ---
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
   * Check if a string looks like an English word
   */
  function isEnglishWord(str) {
    return /^[a-zA-Z'-]{2,}$/.test(str) && /[a-zA-Z]{2,}/.test(str);
  }

  /**
   * Extract the word at a given offset within a text string
   */
  function getWordAtOffset(text, offset) {
    const regex = /[a-zA-Z'-]+/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (offset >= start && offset <= end) {
        return { word: match[0], start, end };
      }
    }
    return null;
  }

  /**
   * Extract the sentence containing the word from the surrounding text
   */
  function extractSentence(text, wordStart, wordEnd) {
    // Find sentence boundaries
    let sentStart = wordStart;
    let sentEnd = wordEnd;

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
  function createAnnotation(word, translation, type = 'manual') {
    const ruby = document.createElement('ruby');
    ruby.className = 'glint-annotation';
    ruby.dataset.glintWord = word.toLowerCase();
    if (type === 'scan') {
      ruby.classList.add('glint-scan');
    }

    ruby.textContent = word;

    const rt = document.createElement('rt');
    rt.className = 'glint-rt';
    if (type === 'scan') {
      rt.classList.add('glint-rt-scan');
    }
    rt.textContent = translation;

    // Click on rt to remove annotation
    rt.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const textNode = document.createTextNode(word);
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
  function annotateTextNode(textNode, wordStart, wordEnd, translation, type = 'manual') {
    const text = textNode.textContent;
    const word = text.substring(wordStart, wordEnd);

    // Split the text node to isolate the word
    const beforeText = text.substring(0, wordStart);
    const afterText = text.substring(wordEnd);

    const ruby = createAnnotation(word, translation, type);

    const parent = textNode.parentNode;
    const frag = document.createDocumentFragment();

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
  function updateAnnotation(rubyElement, translation, type = 'manual') {
    const rt = rubyElement.querySelector('.glint-rt');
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
  // Use contextmenu event: fires on right-click, check altKey to activate
  document.addEventListener('contextmenu', (event) => {
    // Only handle Alt + right-click
    if (!event.altKey) return;

    // Don't handle clicks on our own annotations
    if (event.target.closest('.glint-annotation')) return;

    // Prevent the context menu from appearing
    event.preventDefault();
    event.stopPropagation();

    // Get the text position under the cursor
    let range;
    if (document.caretRangeFromPoint) {
      range = document.caretRangeFromPoint(event.clientX, event.clientY);
    } else if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(event.clientX, event.clientY);
      if (pos) {
        range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        range.setEnd(pos.offsetNode, pos.offset);
      }
    }

    if (!range) return;

    const textNode = range.startContainer;
    if (textNode.nodeType !== Node.TEXT_NODE) return;

    const offset = range.startOffset;
    const text = textNode.textContent;
    const wordInfo = getWordAtOffset(text, offset);

    if (!wordInfo) return;
    if (!isEnglishWord(wordInfo.word)) return;

    const word = wordInfo.word;
    const parentText = textNode.parentNode ? textNode.parentNode.textContent : text;
    const context = extractSentence(parentText,
      parentText.indexOf(word),
      parentText.indexOf(word) + word.length
    );

    // Check if word is already annotated nearby
    const existing = document.querySelector(
      `.glint-annotation[data-glint-word="${word.toLowerCase()}"]`
    );
    if (existing) {
      // Toggle: remove existing annotation
      const txt = document.createTextNode(existing.textContent.replace(
        existing.querySelector('.glint-rt')?.textContent || '', ''
      ));
      existing.parentNode.replaceChild(txt, existing);
      txt.parentNode.normalize();
      return;
    }

    // Show loading indicator
    const loadingRuby = showLoading(textNode, wordInfo.start, wordInfo.end);
    loadingRuby.classList.add('glint-loading');

    // Send translation request to background
    chrome.runtime.sendMessage({
      type: 'TRANSLATE_WORD',
      word: word,
      context: context,
      url: window.location.href
    }, (response) => {
      if (chrome.runtime.lastError) {
        updateAnnotation(loadingRuby, '翻译失败');
        console.error('Glint:', chrome.runtime.lastError.message);
        return;
      }
      if (response && response.success) {
        updateAnnotation(loadingRuby, response.data.translation, 'manual');
      } else {
        const errMsg = response?.error || '翻译失败';
        updateAnnotation(loadingRuby, errMsg);
      }
    });
  }, true); // Use capture phase

  // --- Page scanning functionality ---

  /**
   * Extract all unique English words from visible page text
   */
  function extractPageWords() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          // Skip script, style, and our own annotations
          const parent = node.parentNode;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const tag = parent.tagName?.toLowerCase();
          if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'rt') {
            return NodeFilter.FILTER_REJECT;
          }
          if (parent.closest('.glint-annotation')) {
            return NodeFilter.FILTER_REJECT;
          }
          // Skip hidden elements
          const style = window.getComputedStyle(parent);
          if (style.display === 'none' || style.visibility === 'hidden') {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    const words = new Set();
    let node;
    while ((node = walker.nextNode())) {
      const matches = node.textContent.match(/[a-zA-Z'-]+/g);
      if (matches) {
        for (const w of matches) {
          if (isEnglishWord(w) && w.length > 1) {
            words.add(w.toLowerCase());
          }
        }
      }
    }
    return Array.from(words);
  }

  /**
   * Get a brief summary of the page topic
   */
  function getPageTopic() {
    const title = document.title || '';
    const metaDesc = document.querySelector('meta[name="description"]')?.content || '';
    const h1 = document.querySelector('h1')?.textContent || '';
    return `${title}. ${h1}. ${metaDesc}`.substring(0, 200);
  }

  /**
   * Annotate words found by scanning throughout the page DOM
   */
  function annotateScanResults(wordsToAnnotate) {
    // Build a map: word -> translation
    const wordMap = new Map();
    for (const item of wordsToAnnotate) {
      wordMap.set(item.word.toLowerCase(), item.translation);
    }

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          const parent = node.parentNode;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const tag = parent.tagName?.toLowerCase();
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

    // Collect text nodes first to avoid modifying DOM during traversal
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      textNodes.push(node);
    }

    // Track which words we've already annotated (only annotate first occurrence)
    const annotated = new Set();

    for (const textNode of textNodes) {
      const text = textNode.textContent;
      const regex = /[a-zA-Z'-]+/g;
      let match;
      const replacements = [];

      while ((match = regex.exec(text)) !== null) {
        const lower = match[0].toLowerCase();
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

      // Apply replacements in reverse order to preserve offsets
      if (replacements.length > 0) {
        const frag = document.createDocumentFragment();
        let lastIndex = 0;

        for (const rep of replacements) {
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
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'SCAN_PAGE') {
      const allWords = extractPageWords();

      // Stage 1: Local filtering - remove common words and mastered words
      chrome.storage.local.get(['glint_vocabulary'], (data) => {
        const vocab = data.glint_vocabulary || {};
        const masteredWords = new Set(
          Object.keys(vocab).filter(w => vocab[w].mastered)
        );

        const filteredWords = allWords.filter(w => {
          const lower = w.toLowerCase();
          return !COMMON_WORDS.has(lower) && !masteredWords.has(lower) && lower.length > 2;
        });

        if (filteredWords.length === 0) {
          sendResponse({ success: true, count: 0 });
          return;
        }

        const pageTopic = getPageTopic();

        // Stage 2: Send to background for LLM filtering
        chrome.runtime.sendMessage({
          type: 'SCAN_PAGE_WORDS',
          words: filteredWords,
          topic: pageTopic,
          url: window.location.href
        }, (response) => {
          if (chrome.runtime.lastError) {
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
            return;
          }
          if (response && response.success && response.data.words) {
            const count = annotateScanResults(response.data.words);
            sendResponse({ success: true, count });
          } else {
            sendResponse({ success: false, error: response?.error || '扫描失败' });
          }
        });
      });

      return true; // Keep channel open for async response
    }

    if (msg.type === 'CLEAR_ANNOTATIONS') {
      const annotations = document.querySelectorAll('.glint-annotation');
      annotations.forEach(ruby => {
        const word = ruby.dataset.glintWord;
        const text = ruby.firstChild?.textContent || word || '';
        const textNode = document.createTextNode(text);
        ruby.parentNode.replaceChild(textNode, ruby);
        textNode.parentNode.normalize();
      });
      sendResponse({ success: true, count: annotations.length });
      return false;
    }
  });

})();

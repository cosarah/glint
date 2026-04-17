/* Glint — Scanning utilities (depends on detection.js & annotation.js) */

'use strict';

// --- Common 3000 high-frequency words (subset for local filtering, English only) ---
var COMMON_WORDS = new Set([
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

/* Glint Background Service Worker */

'use strict';

importScripts('../i18n/strings.js');

const DEFAULT_BASE_URL = 'https://api.deepseek.com';
const DEFAULT_MODEL = 'deepseek-chat';
const STORAGE_VOCAB_KEY = 'glint_vocabulary';
const STORAGE_SETTINGS_KEY = 'glint_settings';
const BATCH_SIZE = 50;

// --- Settings ---

async function getSettings() {
  const data = await chrome.storage.local.get([STORAGE_SETTINGS_KEY]);
  return {
    apiKey: '',
    baseUrl: DEFAULT_BASE_URL,
    modelId: DEFAULT_MODEL,
    enabled: true,
    nativeLang: 'zh',
    targetLangs: ['en'],
    activeTargetLang: 'auto',
    ...data[STORAGE_SETTINGS_KEY]
  };
}

async function saveSettings(settings) {
  const current = await getSettings();
  const merged = { ...current, ...settings };
  await chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: merged });
  return merged;
}

// Helper to get nativeLang for error messages in service worker
async function getNativeLang() {
  const s = await getSettings();
  return s.nativeLang || 'zh';
}

// --- Language pair prompt configuration ---

const LANG_PAIR_CONFIG = {
  'zh->en': {
    translateSystem: '你是一个专业的英语翻译助手，输出 JSON 格式。',
    translatePrompt(word, context) {
      return `你是一个英语翻译助手。用户在阅读英文网页时遇到了一个不认识的单词，请根据上下文给出准确的中文翻译。

单词: "${word}"
上下文句子: "${context}"

请返回 JSON 格式：
{
  "word": "原单词",
  "translation": "该语境下最准确的中文释义（简短，2-6个字）",
  "phonetic": "音标",
  "pos": "词性",
  "definitions": [
    { "pos": "词性", "meaning": "中文释义", "example": "英文例句", "example_cn": "例句中文翻译" }
  ],
  "context_explanation": "在此上下文中为什么是这个意思（一句话）"
}`;
    },
    scanSystem: '你是一个专业的英语翻译助手，帮助中国学习者识别生词。输出 JSON 格式。',
    scanPrompt(batch, topic) {
      return `以下是用户正在阅读的网页中出现的英文单词列表。请判断哪些单词对于中级英语水平（CET-6）的中国学习者来说可能是生词，并给出中文翻译。

单词列表: ${JSON.stringify(batch)}
页面主题: "${topic}"

返回 JSON: { "words": [ { "word": "原单词", "translation": "中文释义（简短，2-6个字）" }, ... ] }
只返回可能是生词的单词，常见简单词不要包含。翻译要简短精确。`;
    }
  },
  'zh->ja': {
    translateSystem: '你是一个专业的日语翻译助手，输出 JSON 格式。',
    translatePrompt(word, context) {
      return `你是一个日语翻译助手。用户在阅读日文网页时遇到了一个不认识的词汇，请根据上下文给出准确的中文翻译。

词汇: "${word}"
上下文句子: "${context}"

请返回 JSON 格式：
{
  "word": "原词汇",
  "translation": "该语境下最准确的中文释义（简短，2-6个字）",
  "phonetic": "假名读音",
  "pos": "词性",
  "definitions": [
    { "pos": "词性", "meaning": "中文释义", "example": "日文例句", "example_cn": "例句中文翻译" }
  ],
  "context_explanation": "在此上下文中为什么是这个意思（一句话）"
}`;
    },
    scanSystem: '你是一个专业的日语翻译助手，帮助中国学习者识别日语生词。输出 JSON 格式。',
    scanChunksSystem: '你是一个专业的日语翻译助手，帮助中国学习者识别日语生词。输出 JSON 格式。',
    scanChunksPrompt(chunks, topic) {
      return `以下是用户正在阅读的日文网页中的文本片段。请从中提取对于通过日语 N2 水平的中国学习者来说可能是生词的日语词汇，并给出中文翻译。

文本片段:
${chunks.map((c, i) => `[${i + 1}] ${c}`).join('\n')}

页面主题: "${topic}"

返回 JSON: { "words": [ { "word": "日语词汇", "translation": "中文释义（简短，2-6个字）" }, ... ] }
只返回可能是生词的词汇，常见简单词不要包含。翻译要简短精确。`;
    },
    identifyWordSystem: '你是一个日语语言专家，擅长分词和翻译。输出 JSON 格式。',
    identifyWordPrompt(segment, offset) {
      return `用户在阅读日文网页时，点击了以下文本片段中大约第 ${offset} 个字符的位置。请识别用户想要查询的日语词汇，并给出中文翻译。

文本片段: "${segment}"
点击位置: 第 ${offset} 个字符附近

请返回 JSON 格式：
{
  "word": "识别出的日语词汇",
  "translation": "中文释义（简短，2-6个字）",
  "phonetic": "假名读音",
  "pos": "词性",
  "definitions": [
    { "pos": "词性", "meaning": "中文释义", "example": "日文例句", "example_cn": "例句中文翻译" }
  ],
  "context_explanation": "在此上下文中为什么是这个意思（一句话）",
  "startOffset": 0,
  "endOffset": 2
}
其中 startOffset 和 endOffset 是该词汇在文本片段中的起止字符位置（0-indexed）。`;
    }
  },
  'en->zh': {
    translateSystem: 'You are a professional Chinese translation assistant. Output JSON format.',
    translatePrompt(word, context) {
      return `You are a Chinese translation assistant. The user encountered an unfamiliar Chinese word while reading a Chinese web page. Please provide an accurate English translation based on the context.

Word: "${word}"
Context sentence: "${context}"

Return JSON:
{
  "word": "original word",
  "translation": "concise English translation (2-6 words)",
  "phonetic": "pinyin with tones",
  "pos": "part of speech",
  "definitions": [
    { "pos": "part of speech", "meaning": "English definition", "example": "Chinese example sentence", "example_cn": "English translation of example" }
  ],
  "context_explanation": "why this meaning in this context (one sentence)"
}`;
    },
    scanSystem: 'You are a professional Chinese translation assistant helping English speakers learn Chinese vocabulary. Output JSON format.',
    scanChunksSystem: 'You are a professional Chinese translation assistant helping English speakers learn Chinese vocabulary. Output JSON format.',
    scanChunksPrompt(chunks, topic) {
      return `Below are text segments from a Chinese web page the user is reading. Please identify Chinese words that may be unfamiliar to an intermediate Chinese learner (HSK 5 level) and provide English translations.

Text segments:
${chunks.map((c, i) => `[${i + 1}] ${c}`).join('\n')}

Page topic: "${topic}"

Return JSON: { "words": [ { "word": "Chinese word", "translation": "concise English translation (2-6 words)" }, ... ] }
Only return words that are likely unfamiliar. Keep translations concise.`;
    },
    identifyWordSystem: 'You are a Chinese language expert skilled in word segmentation and translation. Output JSON format.',
    identifyWordPrompt(segment, offset) {
      return `The user clicked near character position ${offset} in the following Chinese text segment while reading a web page. Please identify the Chinese word the user wants to look up and provide an English translation.

Text segment: "${segment}"
Click position: near character ${offset}

Return JSON:
{
  "word": "identified Chinese word",
  "translation": "concise English translation (2-6 words)",
  "phonetic": "pinyin with tones",
  "pos": "part of speech",
  "definitions": [
    { "pos": "part of speech", "meaning": "English definition", "example": "Chinese example", "example_cn": "English translation" }
  ],
  "context_explanation": "why this meaning in this context (one sentence)",
  "startOffset": 0,
  "endOffset": 2
}
startOffset and endOffset are the character positions (0-indexed) of the word in the text segment.`;
    }
  }
};

function getLangPairConfig(nativeLang, targetLang) {
  const key = nativeLang + '->' + targetLang;
  return LANG_PAIR_CONFIG[key] || null;
}

// --- Vocabulary ---

async function getVocabulary() {
  const data = await chrome.storage.local.get([STORAGE_VOCAB_KEY]);
  return data[STORAGE_VOCAB_KEY] || {};
}

async function saveVocabulary(vocab) {
  await chrome.storage.local.set({ [STORAGE_VOCAB_KEY]: vocab });
}

/**
 * Migrate old vocabulary format (plain word keys) to composite keys (targetLang:word).
 * Idempotent — only converts entries whose key doesn't contain ':'.
 */
async function migrateVocabulary() {
  const vocab = await getVocabulary();
  const keys = Object.keys(vocab);
  let migrated = false;

  for (const key of keys) {
    if (key.indexOf(':') === -1) {
      // Old format — assume english target
      const newKey = 'en:' + key;
      if (!vocab[newKey]) {
        vocab[newKey] = { ...vocab[key], targetLang: 'en' };
      }
      delete vocab[key];
      migrated = true;
    }
  }

  if (migrated) {
    await saveVocabulary(vocab);
  }
}

function vocabKey(targetLang, word) {
  return targetLang + ':' + word.toLowerCase();
}

async function addWordToVocabulary(wordData, targetLang) {
  const vocab = await getVocabulary();
  const key = vocabKey(targetLang, wordData.word);
  const now = Date.now();

  if (vocab[key]) {
    // Word already exists - add a new lookup entry and bump familiarity
    vocab[key].lookups.push({
      translation: wordData.translation,
      context: wordData.context || '',
      context_explanation: wordData.context_explanation || '',
      url: wordData.url || '',
      timestamp: now
    });
    vocab[key].familiarity += 1;
    // Update definitions if we got new ones
    if (wordData.definitions && wordData.definitions.length > 0) {
      vocab[key].definitions = wordData.definitions;
    }
    if (wordData.phonetic) {
      vocab[key].phonetic = wordData.phonetic;
    }
  } else {
    // New word
    vocab[key] = {
      word: wordData.word,
      targetLang: targetLang,
      lookups: [{
        translation: wordData.translation,
        context: wordData.context || '',
        context_explanation: wordData.context_explanation || '',
        url: wordData.url || '',
        timestamp: now
      }],
      definitions: wordData.definitions || [],
      phonetic: wordData.phonetic || '',
      familiarity: 1,
      mastered: false
    };
  }

  await saveVocabulary(vocab);
  return vocab[key];
}

// --- API call (OpenAI-compatible) ---

function buildApiUrl(baseUrl) {
  // Normalize: strip trailing slash, append /chat/completions if not already present
  let url = baseUrl.replace(/\/+$/, '');
  if (!url.endsWith('/chat/completions')) {
    if (!url.endsWith('/v1')) {
      url += '/v1';
    }
    url += '/chat/completions';
  }
  return url;
}

async function callLLM(messages, nativeLang, jsonMode) {
  if (jsonMode === undefined) jsonMode = true;
  const settings = await getSettings();
  if (!settings.apiKey) {
    throw new Error(glintT(nativeLang || settings.nativeLang, 'apiKeyMissing'));
  }

  const apiUrl = buildApiUrl(settings.baseUrl || DEFAULT_BASE_URL);
  const model = settings.modelId || DEFAULT_MODEL;

  const body = {
    model,
    messages,
    temperature: 0.3
  };

  if (jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${settings.apiKey}`
    },
    body: JSON.stringify(body)
  });

  const lang = nativeLang || settings.nativeLang;
  if (!response.ok) {
    const errorText = await response.text().catch(function() { return ''; });
    if (response.status === 401) {
      throw new Error(glintT(lang, 'apiKeyInvalid'));
    }
    if (response.status === 402 || response.status === 429) {
      throw new Error(glintT(lang, 'apiQuotaExceeded'));
    }
    throw new Error(glintT(lang, 'apiRequestFail', response.status, errorText));
  }

  const result = await response.json();
  const content = result.choices && result.choices[0] && result.choices[0].message && result.choices[0].message.content;

  if (!content) {
    throw new Error(glintT(lang, 'apiEmptyResponse'));
  }

  if (jsonMode) {
    return JSON.parse(content);
  }
  return content;
}

// --- Translation ---

async function translateWord(word, context, url, nativeLang, targetLang) {
  const config = getLangPairConfig(nativeLang, targetLang);
  if (!config) {
    throw new Error('Unsupported language pair: ' + nativeLang + '->' + targetLang);
  }

  const data = await callLLM([
    { role: 'system', content: config.translateSystem },
    { role: 'user', content: config.translatePrompt(word, context) }
  ], nativeLang);

  // Save to vocabulary
  await addWordToVocabulary({
    word: data.word || word,
    translation: data.translation,
    context: context,
    context_explanation: data.context_explanation || '',
    url: url,
    definitions: data.definitions || [],
    phonetic: data.phonetic || ''
  }, targetLang);

  return data;
}

// --- Identify word (CJK) ---

async function identifyAndTranslate(segment, offset, url, nativeLang, targetLang) {
  const config = getLangPairConfig(nativeLang, targetLang);
  if (!config || !config.identifyWordPrompt) {
    throw new Error('Unsupported language pair for word identification: ' + nativeLang + '->' + targetLang);
  }

  const data = await callLLM([
    { role: 'system', content: config.identifyWordSystem },
    { role: 'user', content: config.identifyWordPrompt(segment, offset) }
  ], nativeLang);

  // Save to vocabulary
  await addWordToVocabulary({
    word: data.word,
    translation: data.translation,
    context: segment,
    context_explanation: data.context_explanation || '',
    url: url,
    definitions: data.definitions || [],
    phonetic: data.phonetic || ''
  }, targetLang);

  return data;
}

// --- Page scanning ---

async function scanPageWords(words, topic, url, nativeLang, targetLang) {
  const config = getLangPairConfig(nativeLang, targetLang);
  if (!config) {
    throw new Error('Unsupported language pair: ' + nativeLang + '->' + targetLang);
  }

  // Process in batches
  const allResults = [];

  for (let i = 0; i < words.length; i += BATCH_SIZE) {
    const batch = words.slice(i, i + BATCH_SIZE);

    const data = await callLLM([
      { role: 'system', content: config.scanSystem },
      { role: 'user', content: config.scanPrompt(batch, topic) }
    ], nativeLang);

    if (data.words && Array.isArray(data.words)) {
      allResults.push.apply(allResults, data.words);

      // Save each word to vocabulary
      for (const w of data.words) {
        await addWordToVocabulary({
          word: w.word,
          translation: w.translation,
          context: '',
          context_explanation: '',
          url: url
        }, targetLang);
      }
    }
  }

  return { words: allResults };
}

// --- Scan page chunks (CJK targets) ---

async function scanPageChunks(chunks, topic, url, nativeLang, targetLang) {
  const config = getLangPairConfig(nativeLang, targetLang);
  if (!config || !config.scanChunksPrompt) {
    throw new Error('Unsupported language pair for chunk scanning: ' + nativeLang + '->' + targetLang);
  }

  const allResults = [];
  // Process chunks in groups of 5
  const CHUNK_BATCH = 5;

  for (let i = 0; i < chunks.length; i += CHUNK_BATCH) {
    const batch = chunks.slice(i, i + CHUNK_BATCH);

    const data = await callLLM([
      { role: 'system', content: config.scanChunksSystem },
      { role: 'user', content: config.scanChunksPrompt(batch, topic) }
    ], nativeLang);

    if (data.words && Array.isArray(data.words)) {
      allResults.push.apply(allResults, data.words);

      for (const w of data.words) {
        await addWordToVocabulary({
          word: w.word,
          translation: w.translation,
          context: '',
          context_explanation: '',
          url: url
        }, targetLang);
      }
    }
  }

  return { words: allResults };
}

// --- Run migration on startup ---
migrateVocabulary();

// --- Message handling ---

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'TRANSLATE_WORD') {
    (async () => {
      const settings = await getSettings();
      const nativeLang = msg.nativeLang || settings.nativeLang;
      const targetLang = msg.targetLang || settings.activeTargetLang;
      translateWord(msg.word, msg.context, msg.url, nativeLang, targetLang)
        .then(function(data) { sendResponse({ success: true, data: data }); })
        .catch(function(err) { sendResponse({ success: false, error: err.message }); });
    })();
    return true;
  }

  if (msg.type === 'IDENTIFY_AND_TRANSLATE') {
    (async () => {
      const settings = await getSettings();
      const nativeLang = msg.nativeLang || settings.nativeLang;
      const targetLang = msg.targetLang || settings.activeTargetLang;
      identifyAndTranslate(msg.segment, msg.offset, msg.url, nativeLang, targetLang)
        .then(function(data) { sendResponse({ success: true, data: data }); })
        .catch(function(err) { sendResponse({ success: false, error: err.message }); });
    })();
    return true;
  }

  if (msg.type === 'SCAN_PAGE_WORDS') {
    (async () => {
      const settings = await getSettings();
      const nativeLang = msg.nativeLang || settings.nativeLang;
      const targetLang = msg.targetLang || settings.activeTargetLang;
      scanPageWords(msg.words, msg.topic, msg.url, nativeLang, targetLang)
        .then(function(data) { sendResponse({ success: true, data: data }); })
        .catch(function(err) { sendResponse({ success: false, error: err.message }); });
    })();
    return true;
  }

  if (msg.type === 'SCAN_PAGE_CHUNKS') {
    (async () => {
      const settings = await getSettings();
      const nativeLang = msg.nativeLang || settings.nativeLang;
      const targetLang = msg.targetLang || settings.activeTargetLang;
      scanPageChunks(msg.chunks, msg.topic, msg.url, nativeLang, targetLang)
        .then(function(data) { sendResponse({ success: true, data: data }); })
        .catch(function(err) { sendResponse({ success: false, error: err.message }); });
    })();
    return true;
  }

  if (msg.type === 'GET_VOCABULARY') {
    getVocabulary()
      .then(function(vocab) { sendResponse({ success: true, data: vocab }); })
      .catch(function(err) { sendResponse({ success: false, error: err.message }); });
    return true;
  }

  if (msg.type === 'UPDATE_WORD') {
    (async () => {
      const vocab = await getVocabulary();
      const targetLang = msg.targetLang || 'en';
      const key = vocabKey(targetLang, msg.word);
      if (vocab[key]) {
        Object.assign(vocab[key], msg.updates);
        await saveVocabulary(vocab);
        sendResponse({ success: true });
      } else {
        const lang = (await getSettings()).nativeLang;
        sendResponse({ success: false, error: glintT(lang, 'wordNotFound') });
      }
    })();
    return true;
  }

  if (msg.type === 'DELETE_WORD') {
    (async () => {
      const vocab = await getVocabulary();
      const targetLang = msg.targetLang || 'en';
      const key = vocabKey(targetLang, msg.word);
      delete vocab[key];
      await saveVocabulary(vocab);
      sendResponse({ success: true });
    })();
    return true;
  }

  if (msg.type === 'GET_SETTINGS') {
    getSettings()
      .then(function(settings) { sendResponse({ success: true, data: settings }); })
      .catch(function(err) { sendResponse({ success: false, error: err.message }); });
    return true;
  }

  if (msg.type === 'SAVE_SETTINGS') {
    saveSettings(msg.settings)
      .then(function(settings) { sendResponse({ success: true, data: settings }); })
      .catch(function(err) { sendResponse({ success: false, error: err.message }); });
    return true;
  }

  if (msg.type === 'SET_ACTIVE_TARGET') {
    saveSettings({ activeTargetLang: msg.targetLang })
      .then(function(settings) { sendResponse({ success: true, data: settings }); })
      .catch(function(err) { sendResponse({ success: false, error: err.message }); });
    return true;
  }

  if (msg.type === 'TEST_CONNECTION') {
    (async () => {
      const start = Date.now();
      try {
        const settings = await getSettings();
        const lang = settings.nativeLang;
        if (!settings.apiKey) {
          sendResponse({ success: false, error: glintT(lang, 'noApiKey') });
          return;
        }

        const apiUrl = buildApiUrl(settings.baseUrl || DEFAULT_BASE_URL);
        const model = settings.modelId || DEFAULT_MODEL;

        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${settings.apiKey}`
          },
          body: JSON.stringify({
            model,
            messages: [{ role: 'user', content: 'Hi' }],
            max_tokens: 5
          })
        });

        const latency = Date.now() - start;

        if (!response.ok) {
          if (response.status === 401) {
            sendResponse({ success: false, error: glintT(lang, 'apiKeyInvalidShort'), latency: latency });
          } else if (response.status === 402 || response.status === 429) {
            sendResponse({ success: false, error: glintT(lang, 'apiQuotaShort'), latency: latency });
          } else {
            const text = await response.text().catch(function() { return ''; });
            sendResponse({ success: false, error: glintT(lang, 'apiRequestFailShort', response.status, text.substring(0, 100)), latency: latency });
          }
          return;
        }

        const result = await response.json();
        sendResponse({ success: true, latency: latency, model: result.model || model });
      } catch (err) {
        const latency = Date.now() - start;
        sendResponse({ success: false, error: err.message, latency: latency });
      }
    })();
    return true;
  }

  if (msg.type === 'GET_STATS') {
    (async () => {
      const vocab = await getVocabulary();
      const words = Object.values(vocab);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayTs = today.getTime();

      // Optional targetLang filter
      const filtered = msg.targetLang
        ? words.filter(function(w) { return w.targetLang === msg.targetLang; })
        : words;

      const todayCount = filtered.filter(function(w) {
        return w.lookups.some(function(l) { return l.timestamp >= todayTs; });
      }).length;

      sendResponse({
        success: true,
        data: {
          total: filtered.length,
          todayNew: todayCount,
          mastered: filtered.filter(function(w) { return w.mastered; }).length
        }
      });
    })();
    return true;
  }
});

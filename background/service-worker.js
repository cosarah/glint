/* Glint Background Service Worker */

'use strict';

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
    ...data[STORAGE_SETTINGS_KEY]
  };
}

async function saveSettings(settings) {
  const current = await getSettings();
  const merged = { ...current, ...settings };
  await chrome.storage.local.set({ [STORAGE_SETTINGS_KEY]: merged });
  return merged;
}

// --- Vocabulary ---

async function getVocabulary() {
  const data = await chrome.storage.local.get([STORAGE_VOCAB_KEY]);
  return data[STORAGE_VOCAB_KEY] || {};
}

async function saveVocabulary(vocab) {
  await chrome.storage.local.set({ [STORAGE_VOCAB_KEY]: vocab });
}

async function addWordToVocabulary(wordData) {
  const vocab = await getVocabulary();
  const key = wordData.word.toLowerCase();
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

async function callLLM(messages, jsonMode = true) {
  const settings = await getSettings();
  if (!settings.apiKey) {
    throw new Error('请先在插件设置中填写 API Key');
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

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    if (response.status === 401) {
      throw new Error('API Key 无效，请检查设置');
    }
    if (response.status === 402 || response.status === 429) {
      throw new Error('API 额度不足或请求过于频繁');
    }
    throw new Error(`API 请求失败 (${response.status}): ${errorText}`);
  }

  const result = await response.json();
  const content = result.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('API 返回内容为空');
  }

  if (jsonMode) {
    return JSON.parse(content);
  }
  return content;
}

// --- Translation ---

async function translateWord(word, context, url) {
  const prompt = `你是一个英语翻译助手。用户在阅读英文网页时遇到了一个不认识的单词，请根据上下文给出准确的中文翻译。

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

  const data = await callLLM([
    { role: 'system', content: '你是一个专业的英语翻译助手，输出 JSON 格式。' },
    { role: 'user', content: prompt }
  ]);

  // Save to vocabulary
  await addWordToVocabulary({
    word: data.word || word,
    translation: data.translation,
    context: context,
    context_explanation: data.context_explanation || '',
    url: url,
    definitions: data.definitions || [],
    phonetic: data.phonetic || ''
  });

  return data;
}

// --- Page scanning ---

async function scanPageWords(words, topic, url) {
  // Process in batches
  const allResults = [];

  for (let i = 0; i < words.length; i += BATCH_SIZE) {
    const batch = words.slice(i, i + BATCH_SIZE);

    const prompt = `以下是用户正在阅读的网页中出现的英文单词列表。请判断哪些单词对于中级英语水平（CET-6）的中国学习者来说可能是生词，并给出中文翻译。

单词列表: ${JSON.stringify(batch)}
页面主题: "${topic}"

返回 JSON: { "words": [ { "word": "原单词", "translation": "中文释义（简短，2-6个字）" }, ... ] }
只返回可能是生词的单词，常见简单词不要包含。翻译要简短精确。`;

    const data = await callLLM([
      { role: 'system', content: '你是一个专业的英语翻译助手，帮助中国学习者识别生词。输出 JSON 格式。' },
      { role: 'user', content: prompt }
    ]);

    if (data.words && Array.isArray(data.words)) {
      allResults.push(...data.words);

      // Save each word to vocabulary
      for (const w of data.words) {
        await addWordToVocabulary({
          word: w.word,
          translation: w.translation,
          context: '',
          context_explanation: '',
          url: url
        });
      }
    }
  }

  return { words: allResults };
}

// --- Message handling ---

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'TRANSLATE_WORD') {
    translateWord(msg.word, msg.context, msg.url)
      .then(data => sendResponse({ success: true, data }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (msg.type === 'SCAN_PAGE_WORDS') {
    scanPageWords(msg.words, msg.topic, msg.url)
      .then(data => sendResponse({ success: true, data }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (msg.type === 'GET_VOCABULARY') {
    getVocabulary()
      .then(vocab => sendResponse({ success: true, data: vocab }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (msg.type === 'UPDATE_WORD') {
    (async () => {
      const vocab = await getVocabulary();
      const key = msg.word.toLowerCase();
      if (vocab[key]) {
        Object.assign(vocab[key], msg.updates);
        await saveVocabulary(vocab);
        sendResponse({ success: true });
      } else {
        sendResponse({ success: false, error: '单词不存在' });
      }
    })();
    return true;
  }

  if (msg.type === 'DELETE_WORD') {
    (async () => {
      const vocab = await getVocabulary();
      const key = msg.word.toLowerCase();
      delete vocab[key];
      await saveVocabulary(vocab);
      sendResponse({ success: true });
    })();
    return true;
  }

  if (msg.type === 'GET_SETTINGS') {
    getSettings()
      .then(settings => sendResponse({ success: true, data: settings }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (msg.type === 'SAVE_SETTINGS') {
    saveSettings(msg.settings)
      .then(settings => sendResponse({ success: true, data: settings }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (msg.type === 'TEST_CONNECTION') {
    (async () => {
      const start = Date.now();
      try {
        const settings = await getSettings();
        if (!settings.apiKey) {
          sendResponse({ success: false, error: '请先填写 API Key' });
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
            sendResponse({ success: false, error: 'API Key 无效', latency });
          } else if (response.status === 402 || response.status === 429) {
            sendResponse({ success: false, error: 'API 额度不足或请求频率限制', latency });
          } else {
            const text = await response.text().catch(() => '');
            sendResponse({ success: false, error: `请求失败 (${response.status}): ${text.substring(0, 100)}`, latency });
          }
          return;
        }

        const result = await response.json();
        sendResponse({ success: true, latency, model: result.model || model });
      } catch (err) {
        const latency = Date.now() - start;
        sendResponse({ success: false, error: err.message, latency });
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

      const todayCount = words.filter(w =>
        w.lookups.some(l => l.timestamp >= todayTs)
      ).length;

      sendResponse({
        success: true,
        data: {
          total: words.length,
          todayNew: todayCount,
          mastered: words.filter(w => w.mastered).length
        }
      });
    })();
    return true;
  }
});

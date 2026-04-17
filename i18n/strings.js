/* Glint i18n String Module */

'use strict';

const GLINT_STRINGS = {
  zh: {
    auto: '自动',
    // Popup header
    subtitle: '划词翻译 · 生词管理',
    // Popup stats
    totalWords: '生词总数',
    todayNew: '今日新增',
    mastered: '已掌握',
    // Popup actions
    scanPage: '扫描当前页面',
    openVocab: '打开生词本',
    // Popup settings
    langSettings: '语言设置',
    nativeLang: '母语',
    targetLang: '学习语言',
    activeTarget: '当前目标',
    apiSettings: 'API 设置',
    testConnection: '测试连接',
    testing: '测试中...',
    showHide: '显示/隐藏',
    // Popup status messages
    noApiKey: '请先填写 API Key',
    connectionSuccess: (latency, model) => `连接成功 · ${latency}ms · ${model}`,
    connectionFail: '连接失败',
    cannotGetTab: '无法获取当前标签页',
    pageNotReady: '页面未加载完成，请刷新后重试',
    scanDone: (n) => `已标注 ${n} 个生词`,
    scanFail: '扫描失败',
    scanning: '扫描中...',
    // Popup footer
    footerHint: 'Alt + 右键点击单词即可翻译',
    // Content script messages
    translateFail: '翻译失败',
    // Service worker messages
    apiKeyMissing: '请先在插件设置中填写 API Key',
    apiKeyInvalid: 'API Key 无效，请检查设置',
    apiQuotaExceeded: 'API 额度不足或请求过于频繁',
    apiRequestFail: (status, text) => `API 请求失败 (${status}): ${text}`,
    apiEmptyResponse: 'API 返回内容为空',
    apiKeyInvalidShort: 'API Key 无效',
    apiQuotaShort: 'API 额度不足或请求频率限制',
    apiRequestFailShort: (status, text) => `请求失败 (${status}): ${text}`,
    wordNotFound: '单词不存在',
    // Vocabulary page
    vocabTitle: 'Glint 生词本',
    vocabStatsTotal: (n) => `${n} 个单词`,
    vocabStatsMastered: (n) => `${n} 个已掌握`,
    searchPlaceholder: '搜索单词...',
    filterAll: '全部',
    filterUnmastered: '未掌握',
    filterMastered: '已掌握',
    exportJson: '导出 JSON',
    exportCsv: '导出 CSV',
    emptyState: '还没有生词记录',
    emptyHint: '在网页上 Alt + 右键点击单词开始收集生词',
    definitions: '释义',
    lookupRecords: (n) => `查询记录 (${n})`,
    lookupCount: (n) => `查 ${n} 次`,
    masteredBadge: '已掌握',
    markMastered: '标记已掌握',
    unmaster: '取消掌握',
    deleteWord: '删除',
    confirmDelete: (word) => `确认删除单词 "${word}" 吗？`,
    sourcePage: '来源页面',
    today: '今天',
    yesterday: '昨天',
    daysAgo: (n) => `${n} 天前`,
    // Language filter
    langFilterAll: '所有语言',
    langFilterLabel: '语言',
    // Popup recent words
    recentWords: '最近生词',
    popupEmpty: '还没有生词，Alt+右键点击单词开始收集',
    confirmDeletePopup: (word) => `确认删除 "${word}" 吗？`,
  },
  en: {
    auto: 'Auto',
    // Popup header
    subtitle: 'Translate · Vocabulary',
    // Popup stats
    totalWords: 'Total',
    todayNew: 'Today',
    mastered: 'Mastered',
    // Popup actions
    scanPage: 'Scan Page',
    openVocab: 'Vocabulary',
    // Popup settings
    langSettings: 'Language',
    nativeLang: 'Native Language',
    targetLang: 'Target Languages',
    activeTarget: 'Active Target',
    apiSettings: 'API Settings',
    testConnection: 'Test Connection',
    testing: 'Testing...',
    showHide: 'Show/Hide',
    // Popup status messages
    noApiKey: 'Please enter your API Key first',
    connectionSuccess: (latency, model) => `Connected · ${latency}ms · ${model}`,
    connectionFail: 'Connection failed',
    cannotGetTab: 'Cannot access current tab',
    pageNotReady: 'Page not ready, please refresh and retry',
    scanDone: (n) => `Annotated ${n} words`,
    scanFail: 'Scan failed',
    scanning: 'Scanning...',
    // Popup footer
    footerHint: 'Alt + right-click a word to translate',
    // Content script messages
    translateFail: 'Failed',
    // Service worker messages
    apiKeyMissing: 'Please set your API Key in extension settings',
    apiKeyInvalid: 'Invalid API Key, please check settings',
    apiQuotaExceeded: 'API quota exceeded or rate limited',
    apiRequestFail: (status, text) => `API request failed (${status}): ${text}`,
    apiEmptyResponse: 'API returned empty response',
    apiKeyInvalidShort: 'Invalid API Key',
    apiQuotaShort: 'Quota exceeded or rate limited',
    apiRequestFailShort: (status, text) => `Request failed (${status}): ${text}`,
    wordNotFound: 'Word not found',
    // Vocabulary page
    vocabTitle: 'Glint Vocabulary',
    vocabStatsTotal: (n) => `${n} words`,
    vocabStatsMastered: (n) => `${n} mastered`,
    searchPlaceholder: 'Search words...',
    filterAll: 'All',
    filterUnmastered: 'Unmastered',
    filterMastered: 'Mastered',
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    emptyState: 'No vocabulary yet',
    emptyHint: 'Alt + right-click words on web pages to start collecting',
    definitions: 'Definitions',
    lookupRecords: (n) => `Lookup History (${n})`,
    lookupCount: (n) => `${n} lookups`,
    masteredBadge: 'Mastered',
    markMastered: 'Mark Mastered',
    unmaster: 'Unmaster',
    deleteWord: 'Delete',
    confirmDelete: (word) => `Delete "${word}"?`,
    sourcePage: 'Source',
    today: 'Today',
    yesterday: 'Yesterday',
    daysAgo: (n) => `${n} days ago`,
    // Language filter
    langFilterAll: 'All Languages',
    langFilterLabel: 'Language',
    // Popup recent words
    recentWords: 'Recent Words',
    popupEmpty: 'No words yet. Alt+right-click to start collecting',
    confirmDeletePopup: (word) => `Delete "${word}"?`,
  }
};

/**
 * Get a localized string by key.
 * If the value is a function, pass remaining args to it.
 * Falls back to 'en' then returns key itself.
 */
function glintT(lang, key) {
  const args = Array.prototype.slice.call(arguments, 2);
  const val = (GLINT_STRINGS[lang] && GLINT_STRINGS[lang][key])
    || GLINT_STRINGS.en[key]
    || key;
  if (typeof val === 'function') {
    return val.apply(null, args);
  }
  return val;
}

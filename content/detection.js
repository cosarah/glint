/* Glint — Character / script detection (pure functions, no state) */

'use strict';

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

function isSpaceSeparated(targetLang) {
  // Languages that use spaces between words
  return targetLang === 'en' || targetLang === 'fr' || targetLang === 'de' ||
         targetLang === 'es' || targetLang === 'it' || targetLang === 'pt' ||
         targetLang === 'ru';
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

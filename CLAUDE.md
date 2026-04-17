# Glint

Chrome extension for immersive word translation and vocabulary management while reading foreign-language web pages.

## Architecture

Chrome Extension Manifest V3. Vanilla JS/HTML/CSS, no build tools, no dependencies.

### File Structure

```
├── manifest.json                # MV3 manifest
├── icons/                       # PNG icons (16/48/128)
├── background/
│   └── service-worker.js        # LLM API calls, vocabulary CRUD, message hub
├── content/
│   ├── content.js               # Word detection, DOM annotation, page scanning
│   └── content.css              # Ruby/rt annotation styles
├── popup/
│   ├── popup.html               # Settings UI, scan trigger, stats
│   ├── popup.js                 # Auto-save, connection test, scan dispatch
│   └── popup.css
└── vocabulary/
    ├── vocabulary.html           # Full-page vocabulary manager
    ├── vocabulary.js             # List/search/filter/export
    └── vocabulary.css
```

### Core Interaction

**Alt + right-click** on a word → content script detects word via `caretRangeFromPoint` → sends `TRANSLATE_WORD` to service worker → LLM returns contextual translation → word is wrapped in `<ruby>` with `<rt>` annotation inline.

### Message Protocol

All communication uses `chrome.runtime.sendMessage` / `onMessage`. Service worker is the central hub.

| Message Type | Direction | Purpose |
|---|---|---|
| `TRANSLATE_WORD` | content → background | Translate single word with context |
| `SCAN_PAGE` | popup → content | Trigger full-page scan |
| `SCAN_PAGE_WORDS` | content → background | Batch word filtering via LLM |
| `GET_VOCABULARY` | any → background | Read full vocabulary |
| `UPDATE_WORD` | any → background | Update word fields (e.g. mastered) |
| `DELETE_WORD` | any → background | Remove word from vocabulary |
| `GET_SETTINGS` / `SAVE_SETTINGS` | popup → background | Read/write settings |
| `TEST_CONNECTION` | popup → background | Validate API config, measure latency |
| `GET_STATS` | popup → background | Total/today/mastered counts |
| `CLEAR_ANNOTATIONS` | any → content | Remove all annotations from page |

### Storage Schema (chrome.storage.local)

**`glint_settings`**:
```js
{ apiKey, baseUrl, modelId, enabled }
```

**`glint_vocabulary`** — keyed by lowercase word:
```js
{
  "ambiguous": {
    word: "ambiguous",
    lookups: [{ translation, context, context_explanation, url, timestamp }],
    definitions: [{ pos, meaning, example, example_cn }],
    phonetic: "/æmˈbɪɡjuəs/",
    familiarity: 3,       // lookup count
    mastered: false
  }
}
```

### LLM Integration

- Any OpenAI-compatible API (configurable base URL, API key, model ID)
- Default: DeepSeek (`https://api.deepseek.com`, `deepseek-chat`)
- `buildApiUrl()` normalizes base URL → appends `/v1/chat/completions`
- JSON mode via `response_format: { type: "json_object" }`
- Single-word translation: full prompt with context sentence, returns structured JSON
- Page scan: two-stage — local filter (built-in 3000 common words + mastered words), then LLM batch filter (50 words/batch)

### Page Scanning

1. `extractPageWords()` — TreeWalker collects all English words from visible text nodes
2. Local filter removes common words (hardcoded set) and user-mastered words
3. Remaining words sent to LLM in batches with page topic for difficulty assessment
4. `annotateScanResults()` — TreeWalker finds first occurrence of each word, wraps in `<ruby>`
5. Scan annotations use blue color (`glint-rt-scan`) vs orange for manual lookups

### CSS Classes

- `glint-annotation` — ruby container
- `glint-rt` — translation text (orange for manual, blue for scan)
- `glint-loading` — pulse animation while waiting for API
- `glint-scan` — scan-origin marker
- Data attribute: `data-glint-word` stores lowercase word for dedup

### Popup

- Stats: total / today / mastered word counts
- API settings: base URL, API key (with show/hide toggle), model ID
- Auto-save on input change (500ms debounce)
- Test connection: saves first, then hits API with minimal request, shows latency + model name
- Scan button dispatches to content script
- Link to vocabulary page

### Vocabulary Page

- Opens as `chrome-extension://` page
- Sorted by most recent lookup (descending)
- Search by word or translation
- Filter: all / unmastered / mastered
- Expandable card: definitions, all lookup records with context + source URL
- Actions: mark mastered, delete
- Export: JSON, CSV (with BOM for Excel)

## Conventions

- All files use `'use strict'`
- Content script wrapped in IIFE to avoid global pollution
- `__glint_loaded` guard prevents double injection
- Storage keys prefixed with `glint_`
- CSS classes prefixed with `glint-`

## Development

1. `chrome://extensions` → Developer mode → Load unpacked → select project root
2. After code changes: click reload button on the extension card
3. Content script changes require page refresh
4. Service worker changes require extension reload
5. Inspect service worker via "Service worker" link on extension card

## Roadmap

### Multi-language Support

Current state: hardcoded for Chinese speakers learning English. Needs generalization:

- **User settings**: native language (母语) and target language(s) (学习语言)
- **Priority language pairs**:
  - Chinese → English (current)
  - Chinese → Japanese
  - English → Chinese
- **Prompt system**: `translateWord()` and `scanPageWords()` prompts must be parameterized by language pair — the system prompt, expected output language, difficulty baseline (CET-6 is China-specific), and common word filter all depend on the pair
- **Word detection**: `isEnglishWord()` and the regex `/[a-zA-Z'-]+/` only match Latin script — Japanese needs kanji/kana detection, Chinese needs CJK range detection
- **Common word filter**: the `COMMON_WORDS` set is English-only — need equivalent frequency lists per target language, or skip local filter for non-English and rely entirely on LLM stage
- **Ruby annotation**: `<ruby>/<rt>` works well for CJK over Latin and Latin over CJK — good fit for all planned pairs
- **Storage**: vocabulary entries need a `targetLang` field so the vocabulary page can filter/group by language

### Polysemy & Phrases

- Current single-word translation already returns multiple definitions via `definitions[]` — but the annotation only shows the top contextual translation
- **Click-to-expand**: clicking the `<rt>` annotation could show a small popup with all senses, not just remove it
- **Phrase detection**: extend `getWordAtOffset()` to detect multi-word phrases (phrasal verbs like "give up", collocations like "make sense") — send surrounding N-gram to LLM and let it decide if a phrase boundary exists
- **Vocabulary storage**: phrases stored alongside single words, keyed by normalized form

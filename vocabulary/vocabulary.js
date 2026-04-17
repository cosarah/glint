/* Glint Vocabulary Page Script */

'use strict';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

let vocabulary = {};
let currentFilter = 'all';
let searchQuery = '';

// --- Load vocabulary ---

function loadVocabulary() {
  chrome.runtime.sendMessage({ type: 'GET_VOCABULARY' }, (response) => {
    if (response?.success) {
      vocabulary = response.data;
      updateStats();
      renderWordList();
    }
  });
}

// --- Update stats ---

function updateStats() {
  const words = Object.values(vocabulary);
  $('#statsTotal').textContent = `${words.length} 个单词`;
  $('#statsMastered').textContent = `${words.filter(w => w.mastered).length} 个已掌握`;
}

// --- Filter and sort words ---

function getFilteredWords() {
  let words = Object.values(vocabulary);

  // Apply filter
  if (currentFilter === 'mastered') {
    words = words.filter(w => w.mastered);
  } else if (currentFilter === 'unmastered') {
    words = words.filter(w => !w.mastered);
  }

  // Apply search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    words = words.filter(w =>
      w.word.toLowerCase().includes(q) ||
      w.lookups.some(l => l.translation.includes(q))
    );
  }

  // Sort by most recent lookup, descending
  words.sort((a, b) => {
    const aTime = a.lookups.length > 0 ? a.lookups[a.lookups.length - 1].timestamp : 0;
    const bTime = b.lookups.length > 0 ? b.lookups[b.lookups.length - 1].timestamp : 0;
    return bTime - aTime;
  });

  return words;
}

// --- Format date ---

function formatDate(timestamp) {
  const d = new Date(timestamp);
  const now = new Date();
  const diffMs = now - d;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';
  if (diffDays < 7) return `${diffDays} 天前`;

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  if (year === now.getFullYear()) return `${month}-${day}`;
  return `${year}-${month}-${day}`;
}

// --- Render word list ---

function renderWordList() {
  const words = getFilteredWords();
  const container = $('#wordList');
  const emptyState = $('#emptyState');

  if (words.length === 0) {
    container.innerHTML = '';
    emptyState.style.display = 'block';
    return;
  }

  emptyState.style.display = 'none';

  container.innerHTML = words.map(word => {
    const lastLookup = word.lookups[word.lookups.length - 1];
    const lastTranslation = lastLookup?.translation || '';
    const lastDate = lastLookup?.timestamp ? formatDate(lastLookup.timestamp) : '';

    return `
      <div class="word-card" data-word="${escapeHtml(word.word)}">
        <div class="word-card-header">
          <div class="word-main">
            <span class="word-text">${escapeHtml(word.word)}</span>
            <span class="word-translation">${escapeHtml(lastTranslation)}</span>
            ${word.phonetic ? `<span class="word-phonetic">${escapeHtml(word.phonetic)}</span>` : ''}
          </div>
          <div class="word-meta">
            <span class="word-count">查 ${word.familiarity} 次</span>
            ${word.mastered ? '<span class="word-mastered-badge">已掌握</span>' : ''}
            <span>${lastDate}</span>
          </div>
          <span class="expand-icon">▶</span>
        </div>
        <div class="word-detail">
          ${renderDefinitions(word)}
          ${renderLookups(word)}
          <div class="word-actions">
            ${word.mastered
              ? `<button class="action-btn unmaster-btn" data-action="unmaster" data-word="${escapeHtml(word.word)}">取消掌握</button>`
              : `<button class="action-btn master-btn" data-action="master" data-word="${escapeHtml(word.word)}">标记已掌握</button>`
            }
            <button class="action-btn delete-btn" data-action="delete" data-word="${escapeHtml(word.word)}">删除</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Attach event listeners
  container.querySelectorAll('.word-card-header').forEach(header => {
    header.addEventListener('click', () => {
      header.closest('.word-card').classList.toggle('expanded');
    });
  });

  container.querySelectorAll('.action-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleAction(btn.dataset.action, btn.dataset.word);
    });
  });
}

function renderDefinitions(word) {
  if (!word.definitions || word.definitions.length === 0) return '';

  return `
    <div class="detail-section">
      <h3>释义</h3>
      ${word.definitions.map(def => `
        <div class="definition-item">
          <span class="definition-pos">${escapeHtml(def.pos || '')}</span>
          <span class="definition-meaning">${escapeHtml(def.meaning || '')}</span>
          ${def.example ? `<div class="definition-example">${escapeHtml(def.example)}</div>` : ''}
          ${def.example_cn ? `<div class="definition-example-cn">${escapeHtml(def.example_cn)}</div>` : ''}
        </div>
      `).join('')}
    </div>
  `;
}

function renderLookups(word) {
  if (!word.lookups || word.lookups.length === 0) return '';

  return `
    <div class="detail-section">
      <h3>查询记录 (${word.lookups.length})</h3>
      ${word.lookups.slice().reverse().map(lookup => `
        <div class="lookup-item">
          ${lookup.context ? `<div class="lookup-context">"${escapeHtml(lookup.context)}"</div>` : ''}
          ${lookup.context_explanation ? `<div class="lookup-explanation">${escapeHtml(lookup.context_explanation)}</div>` : ''}
          <div class="lookup-meta">
            <span>${escapeHtml(lookup.translation)}</span>
            ${lookup.url ? `<a href="${escapeHtml(lookup.url)}" target="_blank" rel="noopener">来源页面</a>` : ''}
            <span>${lookup.timestamp ? formatDate(lookup.timestamp) : ''}</span>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

// --- Actions ---

function handleAction(action, word) {
  if (action === 'master') {
    chrome.runtime.sendMessage({
      type: 'UPDATE_WORD',
      word: word,
      updates: { mastered: true }
    }, (response) => {
      if (response?.success) {
        vocabulary[word.toLowerCase()].mastered = true;
        updateStats();
        renderWordList();
      }
    });
  } else if (action === 'unmaster') {
    chrome.runtime.sendMessage({
      type: 'UPDATE_WORD',
      word: word,
      updates: { mastered: false }
    }, (response) => {
      if (response?.success) {
        vocabulary[word.toLowerCase()].mastered = false;
        updateStats();
        renderWordList();
      }
    });
  } else if (action === 'delete') {
    if (!confirm(`确认删除单词 "${word}" 吗？`)) return;
    chrome.runtime.sendMessage({
      type: 'DELETE_WORD',
      word: word
    }, (response) => {
      if (response?.success) {
        delete vocabulary[word.toLowerCase()];
        updateStats();
        renderWordList();
      }
    });
  }
}

// --- Export ---

function exportJSON() {
  const words = getFilteredWords();
  const data = JSON.stringify(words, null, 2);
  downloadFile(data, 'glint-vocabulary.json', 'application/json');
}

function exportCSV() {
  const words = getFilteredWords();
  const header = 'Word,Translation,Phonetic,Familiarity,Mastered,Last Context,Last URL,Last Date\n';
  const rows = words.map(w => {
    const last = w.lookups[w.lookups.length - 1] || {};
    return [
      csvEscape(w.word),
      csvEscape(last.translation || ''),
      csvEscape(w.phonetic || ''),
      w.familiarity,
      w.mastered ? 'Yes' : 'No',
      csvEscape(last.context || ''),
      csvEscape(last.url || ''),
      last.timestamp ? new Date(last.timestamp).toISOString() : ''
    ].join(',');
  }).join('\n');

  // Add BOM for Excel UTF-8 compatibility
  downloadFile('\uFEFF' + header + rows, 'glint-vocabulary.csv', 'text/csv;charset=utf-8');
}

function csvEscape(str) {
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --- Utility ---

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// --- Event listeners ---

// Search
$('#searchInput').addEventListener('input', (e) => {
  searchQuery = e.target.value.trim();
  renderWordList();
});

// Filter buttons
$$('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderWordList();
  });
});

// Export
$('#exportJson').addEventListener('click', exportJSON);
$('#exportCsv').addEventListener('click', exportCSV);

// --- Init ---
document.addEventListener('DOMContentLoaded', loadVocabulary);

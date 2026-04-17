/* Glint Popup Script */

'use strict';

const $ = (sel) => document.querySelector(sel);

// --- Load stats ---
function loadStats() {
  chrome.runtime.sendMessage({ type: 'GET_STATS' }, (response) => {
    if (response?.success) {
      $('#totalWords').textContent = response.data.total;
      $('#todayWords').textContent = response.data.todayNew;
      $('#masteredWords').textContent = response.data.mastered;
    }
  });
}

// --- Load settings ---
function loadSettings() {
  chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (response) => {
    if (response?.success) {
      const s = response.data;
      if (s.baseUrl) $('#baseUrl').value = s.baseUrl;
      if (s.apiKey) $('#apiKey').value = s.apiKey;
      if (s.modelId) $('#modelId').value = s.modelId;
    }
  });
}

// --- Show status message ---
function showStatus(msg, type = 'success') {
  const el = $('#statusMsg');
  el.textContent = msg;
  el.className = `status-msg ${type}`;
  clearTimeout(showStatus._timer);
  showStatus._timer = setTimeout(() => {
    el.textContent = '';
    el.className = 'status-msg';
  }, 5000);
}

// --- Auto-save settings (debounced) ---
let saveTimer = null;

function autoSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const apiKey = $('#apiKey').value.trim();
    const baseUrl = $('#baseUrl').value.trim();
    const modelId = $('#modelId').value.trim();

    // Only save if at least the API key is present
    if (!apiKey) return;

    chrome.runtime.sendMessage({
      type: 'SAVE_SETTINGS',
      settings: {
        apiKey,
        baseUrl: baseUrl || undefined,
        modelId: modelId || undefined
      }
    });
  }, 500);
}

$('#baseUrl').addEventListener('input', autoSave);
$('#apiKey').addEventListener('input', autoSave);
$('#modelId').addEventListener('input', autoSave);

// --- Test connection (saves first, then tests via stored settings) ---
$('#testBtn').addEventListener('click', () => {
  const btn = $('#testBtn');
  const apiKey = $('#apiKey').value.trim();
  const baseUrl = $('#baseUrl').value.trim();
  const modelId = $('#modelId').value.trim();

  if (!apiKey) {
    showStatus('请先填写 API Key', 'error');
    return;
  }

  btn.disabled = true;
  btn.textContent = '测试中...';

  // Save first, then test — ensures test reads the same settings as translation
  chrome.runtime.sendMessage({
    type: 'SAVE_SETTINGS',
    settings: {
      apiKey,
      baseUrl: baseUrl || undefined,
      modelId: modelId || undefined
    }
  }, () => {
    chrome.runtime.sendMessage({ type: 'TEST_CONNECTION' }, (response) => {
      btn.disabled = false;
      btn.textContent = '测试连接';

      if (response?.success) {
        showStatus(`连接成功 · ${response.latency}ms · ${response.model || ''}`, 'success');
      } else {
        const latency = response?.latency ? ` (${response.latency}ms)` : '';
        showStatus(`${response?.error || '连接失败'}${latency}`, 'error');
      }
    });
  });
});

// --- Toggle API key visibility ---
$('#toggleKey').addEventListener('click', () => {
  const input = $('#apiKey');
  input.type = input.type === 'password' ? 'text' : 'password';
});

// --- Scan page ---
$('#scanBtn').addEventListener('click', async () => {
  const btn = $('#scanBtn');
  btn.disabled = true;
  btn.textContent = '扫描中...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      showStatus('无法获取当前标签页', 'error');
      return;
    }

    chrome.tabs.sendMessage(tab.id, { type: 'SCAN_PAGE' }, (response) => {
      btn.disabled = false;
      btn.innerHTML = '<span class="btn-icon">🔍</span> 扫描当前页面';

      if (chrome.runtime.lastError) {
        showStatus('页面未加载完成，请刷新后重试', 'error');
        return;
      }

      if (response?.success) {
        showStatus(`已标注 ${response.count} 个生词`);
        loadStats();
      } else {
        showStatus(response?.error || '扫描失败', 'error');
      }
    });
  } catch (err) {
    btn.disabled = false;
    btn.innerHTML = '<span class="btn-icon">🔍</span> 扫描当前页面';
    showStatus(err.message, 'error');
  }
});

// --- Open vocabulary page ---
$('#vocabBtn').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('vocabulary/vocabulary.html') });
});

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
  loadStats();
  loadSettings();
});

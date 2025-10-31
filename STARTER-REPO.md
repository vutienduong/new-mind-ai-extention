# NewsMind — Chrome Extension (Starter Repository)

A build‑free, MV3‑compliant starter you can load **unpacked** right now. It injects a floating button on any article page, creates a local **TL;DR (key points)** with Chrome’s built‑in AI (when available), offers **tone flip** and **translate** controls (with graceful fallbacks), and includes a minimal popup feed view scaffold.

---

## 📁 Folder Structure
```
newsmind-extension/
├─ manifest.json
├─ README.md
├─ LICENSE
├─ icons/
│  ├─ 16.png
│  ├─ 48.png
│  └─ 128.png
├─ src/
│  ├─ background/
│  │  └─ index.js
│  ├─ content/
│  │  ├─ index.js
│  │  └─ panel.css
│  ├─ offscreen/
│  │  ├─ index.html
│  │  └─ index.js
│  ├─ options/
│  │  ├─ index.html
│  │  └─ options.js
│  ├─ popup/
│  │  ├─ index.html
│  │  └─ popup.js
│  └─ shared/
│     └─ util.js
```

> **Note:** This starter avoids a build step (no bundler) so judges can load it instantly. If you later want React/Tailwind, drop a `vite` setup and compile into the same paths.

---

## 📦 `manifest.json`
```json
{
  "name": "NewsMind — Local AI Summaries",
  "description": "On‑device TL;DR, tone flip, bias chip, and translate — privacy‑first.",
  "version": "0.1.0",
  "manifest_version": 3,
  "minimum_chrome_version": "138",
  "icons": {
    "16": "icons/16.png",
    "48": "icons/48.png",
    "128": "icons/128.png"
  },
  "permissions": ["storage", "scripting", "offscreen", "alarms"],
  "host_permissions": ["*://*/*"],
  "action": {
    "default_popup": "src/popup/index.html",
    "default_title": "NewsMind"
  },
  "options_page": "src/options/index.html",
  "background": {
    "service_worker": "src/background/index.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["*://*/*"],
      "js": ["src/content/index.js"],
      "css": ["src/content/panel.css"],
      "run_at": "document_idle"
    }
  ]
}
```

---

## 🧠 `src/content/index.js`
*Injects a floating button; summarizes page text with built‑in AI; tone toggle & translate; graceful fallbacks.*
```javascript
(() => {
  // ----- Utilities (no import to keep build-free)
  const support = {
    summarizer: typeof self !== 'undefined' && 'Summarizer' in self,
    translator: typeof self !== 'undefined' && 'Translator' in self,
    prompt: typeof self !== 'undefined' && 'LanguageModel' in self,
    rewriter: typeof self !== 'undefined' && 'Rewriter' in self // may require EPP / origin trial
  };

  const el = (tag, attrs = {}, children = []) => {
    const n = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'class') n.className = v; else if (k === 'style') Object.assign(n.style, v); else n.setAttribute(k, v);
    });
    children.forEach(c => n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  };

  const clampText = (s, n = 40000) => (s || '').replace(/\s+/g, ' ').slice(0, n);

  const getArticleText = () => clampText(document.body?.innerText || '');

  // ----- Panel UI
  const root = el('div', { id: 'newsmind-root', class: 'nm-root' });
  const btn = el('button', { class: 'nm-fab', title: 'NewsMind TL;DR' }, ['📰 TL;DR']);
  const panel = el('div', { class: 'nm-panel hidden' });
  const header = el('div', { class: 'nm-header' }, [
    el('span', { class: 'nm-title' }, ['NewsMind']),
    el('div', { class: 'nm-actions' }, [
      el('select', { id: 'nm-tone' }, [
        el('option', { value: 'neutral' }, ['Neutral']),
        el('option', { value: 'optimistic' }, ['Optimistic']),
        el('option', { value: 'humorous' }, ['Humorous'])
      ]),
      el('select', { id: 'nm-lang' }, [
        el('option', { value: '' }, ['Lang: auto']),
        el('option', { value: 'vi' }, ['Vietnamese']),
        el('option', { value: 'en' }, ['English']),
        el('option', { value: 'ja' }, ['Japanese'])
      ]),
      el('button', { id: 'nm-close', class: 'nm-close' }, ['✕'])
    ])
  ]);
  const body = el('div', { class: 'nm-body' }, [el('div', { id: 'nm-status', class: 'nm-status' }, ['Ready']), el('div', { id: 'nm-output', class: 'nm-output' })]);
  panel.appendChild(header);
  panel.appendChild(body);
  root.appendChild(btn);
  root.appendChild(panel);
  document.documentElement.appendChild(root);

  const setStatus = (t) => (document.getElementById('nm-status').textContent = t);
  const setOutput = (html) => (document.getElementById('nm-output').innerHTML = html);

  const summarizeLocal = async (text) => {
    if (!support.summarizer) throw new Error('Summarizer API unavailable on this device.');
    const availability = await Summarizer.availability();
    if (availability === 'unavailable') throw new Error('Summarizer model unavailable.');
    const summarizer = await Summarizer.create({
      type: 'key-points',
      length: 'short',
      format: 'markdown',
      monitor: (m) => m.addEventListener('downloadprogress', (e) => setStatus(`Downloading model… ${e.loaded || ''}`))
    });
    const res = await summarizer.summarize(text, { context: 'Audience: general news readers; avoid sensationalism; be balanced.' });
    return res;
  };

  const rewriteToneLocal = async (text, tone) => {
    if (!support.rewriter || !tone || tone === 'neutral') return text;
    try {
      return await Rewriter.rewrite(text, { tone, format: 'headline' });
    } catch { return text; }
  };

  const translateLocal = async (text, lang) => {
    if (!support.translator || !lang) return text;
    const t = await Translator.create({ sourceLanguage: 'auto', targetLanguage: lang });
    return t.translate(text);
  };

  const classifyBiasLocal = async (text) => {
    if (!support.prompt) return { stance: 'unknown', sensational: false };
    try {
      const lm = await LanguageModel.create();
      const schema = { type: 'object', properties: { stance: { enum: ['pro','neutral','con','unknown'] }, sensational: { type:'boolean' } }, required: ['stance','sensational'] };
      const out = await lm.prompt(`Classify stance and whether the language is sensational. Return JSON only.\nText: ${text.slice(0, 4000)}`, { responseConstraint: schema });
      return JSON.parse(out);
    } catch { return { stance: 'unknown', sensational: false }; }
  };

  const mdToHtml = (md) => {
    // ultra-light markdown list renderer for key points
    return md
      .split('\n')
      .map(line => {
        if (/^\s*[-*•]/.test(line)) return `<li>${line.replace(/^\s*[-*•]\s*/, '')}</li>`;
        return `<p>${line}</p>`;
      })
      .join('')
      .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
  };

  const run = async () => {
    panel.classList.remove('hidden');
    setStatus('Summarizing…');
    setOutput('');

    try {
      const raw = getArticleText();
      const summary = await summarizeLocal(raw);
      const bias = await classifyBiasLocal(raw);
      let title = document.title || '';
      const tone = document.getElementById('nm-tone').value;
      const lang = document.getElementById('nm-lang').value;
      if (tone && tone !== 'neutral') title = await rewriteToneLocal(title, tone);
      const finalSummary = await translateLocal(summary, lang);

      const biasChip = `<span class="nm-chip">${bias.stance || 'neutral'}${bias.sensational ? ' • sensational' : ''}</span>`;
      setStatus('Done');
      setOutput(`<h3 class="nm-h">${biasChip} ${title}</h3>${mdToHtml(finalSummary)}`);
    } catch (e) {
      setStatus('Error');
      setOutput(`<p class="nm-error">${e.message || e}</p>`);
    }
  };

  btn.addEventListener('click', run);
  document.getElementById('nm-close').addEventListener('click', () => panel.classList.add('hidden'));
})();
```

---

## 🎨 `src/content/panel.css`
```css
.nm-root { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; }
.nm-fab { background:#111; color:#fff; border:0; padding:10px 14px; border-radius:999px; box-shadow: 0 4px 12px rgba(0,0,0,.2); cursor:pointer; font-weight:600; }
.nm-fab:hover { filter: brightness(1.1); }
.nm-panel { position: fixed; right: 16px; bottom: 66px; width: min(520px, 90vw); max-height: 70vh; overflow:auto; background:#fff; color:#111; border-radius:14px; box-shadow: 0 14px 36px rgba(0,0,0,.22); border:1px solid #e6e6e6; }
.nm-panel.hidden { display:none; }
.nm-header { display:flex; justify-content:space-between; align-items:center; padding:10px 12px; border-bottom:1px solid #eee; position: sticky; top:0; background:#fff; border-top-left-radius:14px; border-top-right-radius:14px; }
.nm-title { font-weight:700; }
.nm-actions select, .nm-actions button { margin-left:8px; }
.nm-close { background:transparent; border:0; font-size:18px; cursor:pointer; }
.nm-body { padding:12px; }
.nm-status { font-size:12px; color:#666; margin-bottom:6px; }
.nm-output { line-height:1.5; }
.nm-output ul { padding-left: 1.25rem; margin: .5rem 0; }
.nm-h { font-size:16px; margin: 4px 0 8px; }
.nm-chip { display:inline-block; font-size:12px; background:#f4f4f5; color:#111; border-radius:999px; padding:2px 8px; margin-right:6px; border:1px solid #eee; }
.nm-error { color:#b00020; }
@media (prefers-color-scheme: dark) {
  .nm-fab { background:#222; }
  .nm-panel { background:#1a1a1a; color:#f3f3f3; border-color:#333; }
  .nm-header { background:#1a1a1a; border-bottom-color:#333; }
  .nm-chip { background:#2a2a2a; color:#ddd; border-color:#333; }
}
```

---

## 🧩 `src/background/index.js`
*Lightweight scheduler + optional offscreen bootstrap for future caching.*
```javascript
// MV3 service worker (module)
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('newsmind-refresh', { periodInMinutes: 15 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'newsmind-refresh') return;
  // Placeholder: fetch/update feeds here if you enable the popup reader.
});

// Offscreen doc helper (not strictly required yet)
export async function ensureOffscreen() {
  if (!chrome.offscreen) return false;
  const exists = await chrome.offscreen.hasDocument?.();
  if (exists) return true;
  await chrome.offscreen.createDocument({
    url: 'src/offscreen/index.html',
    reasons: ['BLOBS'],
    justification: 'Potential IndexedDB caching for summaries and feeds.'
  });
  return true;
}
```

---

## 🪄 `src/offscreen/index.html`
```html
<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>NewsMind Offscreen</title></head>
  <body>
    <script src="index.js"></script>
  </body>
</html>
```

## 🪄 `src/offscreen/index.js`
```javascript
// Placeholder for IndexedDB/Dexie if you want persistent caches beyond chrome.storage
// Listen for messages from background to read/write cache
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'ping-offscreen') sendResponse({ ok: true });
});
```

---

## 🧰 `src/shared/util.js`
```javascript
export const storage = {
  async get(key, fallback) {
    const s = await chrome.storage.local.get(key);
    return s[key] ?? fallback;
  },
  async set(key, value) {
    await chrome.storage.local.set({ [key]: value });
  }
};
```

---

## 📌 `src/popup/index.html`
```html
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>NewsMind</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; margin: 12px; width: 320px; }
    h1 { font-size: 16px; margin: 0 0 8px; }
    input, button { font: inherit; }
    #feedList { margin-top: 8px; }
    .item { padding: 6px 0; border-bottom: 1px solid #eee; font-size: 13px; }
  </style>
</head>
<body>
  <h1>NewsMind</h1>
  <div>
    <input id="feedUrl" type="url" placeholder="Add RSS/Atom URL" style="width: 100%;" />
    <button id="addBtn" style="margin-top: 6px;">Add Feed</button>
  </div>
  <div id="feedList"></div>
  <script src="popup.js"></script>
</body>
</html>
```

## 📌 `src/popup/popup.js`
```javascript
const qs = (s) => document.querySelector(s);
const feedUrl = qs('#feedUrl');
const feedList = qs('#feedList');

async function load() {
  const { feeds = [] } = await chrome.storage.local.get('feeds');
  render(feeds);
}

function render(feeds) {
  feedList.innerHTML = feeds.map((f, i) => `<div class="item">${f} <button data-i="${i}">Remove</button></div>`).join('');
  feedList.querySelectorAll('button').forEach(b => b.onclick = async (e) => {
    const i = +e.target.dataset.i;
    const { feeds = [] } = await chrome.storage.local.get('feeds');
    feeds.splice(i, 1);
    await chrome.storage.local.set({ feeds });
    render(feeds);
  });
}

qs('#addBtn').onclick = async () => {
  const url = feedUrl.value.trim();
  if (!url) return;
  const { feeds = [] } = await chrome.storage.local.get('feeds');
  if (!feeds.includes(url)) feeds.push(url);
  await chrome.storage.local.set({ feeds });
  feedUrl.value = '';
  render(feeds);
};

load();
```

---

## ⚙️ `src/options/index.html`
```html
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>NewsMind Options</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; margin: 16px; max-width: 680px; }
    label { display:block; margin:.75rem 0 .25rem; }
  </style>
</head>
<body>
  <h1>NewsMind Settings</h1>
  <label>Default tone</label>
  <select id="tone">
    <option value="neutral">Neutral</option>
    <option value="optimistic">Optimistic</option>
    <option value="humorous">Humorous</option>
  </select>
  <label>Default language</label>
  <select id="lang">
    <option value="">Auto</option>
    <option value="vi">Vietnamese</option>
    <option value="en">English</option>
    <option value="ja">Japanese</option>
  </select>
  <p id="status" style="color:#666; margin-top: 12px;"></p>
  <script src="options.js"></script>
</body>
</html>
```

## ⚙️ `src/options/options.js`
```javascript
const toneEl = document.getElementById('tone');
const langEl = document.getElementById('lang');
const statusEl = document.getElementById('status');

(async function init() {
  const { defaults = {} } = await chrome.storage.local.get('defaults');
  toneEl.value = defaults.tone || 'neutral';
  langEl.value = defaults.lang || '';
})();

document.body.addEventListener('change', async () => {
  const defaults = { tone: toneEl.value, lang: langEl.value };
  await chrome.storage.local.set({ defaults });
  statusEl.textContent = 'Saved.';
  setTimeout(() => (statusEl.textContent = ''), 1200);
});
```

---

## 🧾 `README.md`
```markdown
# NewsMind — Chrome Extension (Starter)

Local-first, privacy-preserving news summaries inside Chrome. One click to TL;DR, tone flip, and translate — using Chrome’s built-in AI (Gemini Nano) when available.

## Quick Start (Unpacked)
1. Clone or download this folder.
2. Open **chrome://extensions** → enable **Developer mode**.
3. Click **Load unpacked** → select the project folder.
4. Pin **NewsMind**. Visit any news article and click the floating **📰 TL;DR** button.

> If the summarizer model needs to download, you’ll see a progress message in the panel status.

## Features (MVP)
- **On-page TL;DR (key points)** via Summarizer API
- **Tone flip** of the page title (neutral/optimistic/humorous) via Rewriter API (falls back if unavailable)
- **Translate** the summary via Translator API
- **Bias chip (lightweight)** via Prompt API structured output (falls back to unknown if unavailable)
- **Popup feed list** scaffold (add/remove RSS URLs; fetching is a TODO in background script)

## Requirements & Notes
- **Chrome 138+** recommended
- Built-in AI APIs must be available on your device. The extension **gracefully degrades** when an API is missing.
- No build step required; purely static files.

## Project Layout
See the repository tree in this README or the top of the canvas.

## Roadmap
- Feed fetching and caching (background + offscreen + IndexedDB)
- Per-feed default tone/language
- Keyboard shortcuts (S/R/T)
- Better article extraction (Readability.js or heuristics)

## License
MIT
```

---

## 🪪 `LICENSE` (MIT)
```text
MIT License

Copyright (c) 2025 NewsMind

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### ✅ Next Steps
- Drop your PNG icons into `/icons`.
- Load the folder as an unpacked extension and test on a few articles.
- If you want **feeds + offline cache**, I can extend `background/` + `offscreen/` with a tiny RSS parser & IndexedDB layer.


# NewsMind — Summarized News Dashboard (Chrome Extension)

## What it does

* **On any article page:** one-click **TL;DR** + **key points** (local **Summarizer API**).
* **Tone flip for headlines:** *neutral / optimistic / humorous* (local **Rewriter API**; fall back if not available).
* **Bias check badge:** light, local **Prompt API** structured output (stance + sensationalism flags).
* **Translate** summaries to the reader’s language (local **Translator API**).
* **Feed view (popup):** optional mini reader aggregating user-added RSS feeds (cached offline).

APIs & status docs: **Prompt** ([Chrome for Developers][1]) • **Summarizer** ([Chrome for Developers][2]) • **Translator** ([Chrome for Developers][3]) • **Rewriter** (origin trial/EPP) ([Chrome for Developers][4]) • **Proofreader** (not required, can be a stretch) ([Chrome for Developers][5]) • **Built-in AI EPP** ([Chrome for Developers][6])

---

## Extension UX (MVP)

1. **Context button (content script):** on article pages inject a small floating action.

   * Click = summarize page → show **key points** panel.
   * Controls: **Tone**, **Translate**, **Copy**, **Open source**.
2. **Popup (“Feeds”)**: add RSS/Atom URLs → article cards with local summaries; search & filter.
3. **Options page:** default language, default tone, bias flag visibility, feed list import/export.

---

## Architecture (MV3)

```
[Manifest V3]
  ├─ background.service_worker (lightweight task routing, RSS fetching)
  ├─ content_script (extract article text; inject UI panel)
  ├─ action popup (feed reader UI; quick summarize of current tab)
  ├─ options page (settings)
  └─ offscreen document (long tasks + IndexedDB cache so SW can sleep)

Storage: chrome.storage + IndexedDB (Dexie) in the offscreen doc
Networking: background fetch with host_permissions for RSS & pages
AI: call built-in APIs from content/offscreen where available (feature detect)
```

**Why offscreen?** MV3 service workers are ephemeral; the offscreen doc keeps **IndexedDB**/parsing alive when needed. (MV3 platform overview) ([Chrome for Developers][7])

---

## manifest.json (minimal, MV3)

```json
{
  "name": "NewsMind — Local AI Summaries",
  "description": "On-device TL;DR, tone flip, bias flags, and translate — privacy-first.",
  "version": "0.1.0",
  "manifest_version": 3,
  "action": { "default_popup": "popup/index.html", "default_title": "NewsMind" },
  "options_page": "options/index.html",
  "background": { "service_worker": "background/index.js", "type": "module" },
  "permissions": ["storage", "scripting", "offscreen"],
  "host_permissions": [
    "*://*/*"
  ],
  "content_scripts": [{
    "matches": ["*://*/*"],
    "js": ["content/index.js"],
    "css": ["content/styles.css"],
    "run_at": "document_idle"
  }],
  "icons": {
    "16": "icons/16.png",
    "48": "icons/48.png",
    "128": "icons/128.png"
  },
  "minimum_chrome_version": "138"
}
```

* `host_permissions` lets background fetch RSS/pages.
* `minimum_chrome_version` aligns with built-in AI availability tables. ([Chrome for Developers][3])

---

## Feature detection (shared util)

```js
export const support = {
  summarizer: 'Summarizer' in self,
  translator: 'Translator' in self,
  prompt: 'LanguageModel' in self,
  rewriter: 'Rewriter' in self // may require EPP / origin trial
};
```

---

## Content script: extract + summarize

```js
import { summarize, rewriteTone, translateText, classifyBias } from "../shared/ai.js";
import { mountPanel } from "./panel.js";

(async function init() {
  // naive extraction; upgrade to Readability or custom rules
  const articleText = document.body.innerText.slice(0, 40000); // keep it reasonable

  // Inject UI button
  const ui = mountPanel();

  ui.onSummarize(async ({ tone, lang }) => {
    const summary = await summarize(articleText, { type: 'key-points', length: 'short', format: 'markdown' });
    const bias = await classifyBias(articleText); // lightweight JSON
    let headline = document.title || '';
    if (tone && tone !== 'neutral') headline = await rewriteTone(headline, tone);
    if (lang) ui.update({ summary: await translateText(summary, lang), headline, bias });
    else ui.update({ summary, headline, bias });
  });
})();
```

**APIs mapping:** Summarizer create/availability, structured output via Prompt API, Translator availability, Rewriter (graceful fallback). Docs: Prompt ([Chrome for Developers][1]) • Summarizer ([Chrome for Developers][2]) • Translator ([Chrome for Developers][3]) • Rewriter ([Chrome for Developers][4])

---

## shared/ai.js (wrappers)

```js
export async function summarize(text, opts={ type:'key-points', length:'short', format:'markdown' }) {
  if (!('Summarizer' in self)) throw new Error('Summarizer unavailable');
  const avail = await Summarizer.availability();
  if (avail === 'unavailable') throw new Error('Model unavailable');
  const summarizer = await Summarizer.create({
    ...opts,
    monitor: m => m.addEventListener('downloadprogress', e => console.debug('model', e.loaded))
  });
  return summarizer.summarize(text, { context: 'Audience: general news readers; avoid sensationalism.' });
}

export async function classifyBias(text) {
  if (!('LanguageModel' in self)) return { stance: 'unknown', sensational: false, triggers: [] };
  const lm = await LanguageModel.create();
  const schema = {
    type:"object",
    properties:{
      stance:{ enum:["pro","neutral","con","unknown"] },
      sensational:{ type:"boolean" },
      triggers:{ type:"array", items:{ type:"string" } }
    },
    required:["stance","sensational"]
  };
  const out = await lm.prompt(`Classify stance and sensationalism:\n${text}`, { responseConstraint: schema });
  return JSON.parse(out);
}

export async function rewriteTone(text, tone='neutral') {
  if (!('Rewriter' in self)) return text; // EPP/Origin Trial may be required
  return await Rewriter.rewrite(text, { tone, format: 'headline' });
}

export async function translateText(text, target='en') {
  if (!('Translator' in self)) return text;
  const t = await Translator.create({ sourceLanguage:'auto', targetLanguage: target });
  return t.translate(text);
}
```

References: Summarizer usage & `availability()` ([Chrome for Developers][2]) • Prompt structured output ([Chrome for Developers][1]) • Translator create/availability ([Chrome for Developers][3]) • Rewriter API status ([Chrome for Developers][4])

---

## Background: RSS fetching + offscreen cache

* **background/index.js**

  * maintains feed list from `chrome.storage.sync`.
  * schedules refresh (alarms) and fetches RSS/Atom (use `DOMParser` client-side).
  * ensures **offscreen** doc exists for IndexedDB writes:

    ```js
    async function ensureOffscreen() {
      const exists = await chrome.offscreen.hasDocument?.();
      if (!exists) {
        await chrome.offscreen.createDocument({
          url: 'offscreen/index.html',
          reasons: ['BLOBS'],
          justification: 'Cache feed data and AI outputs in IndexedDB'
        });
      }
    }
    ```

* **offscreen/**

  * holds Dexie DB for `articles`, `summaries`, `labels`, `settings`.
  * background posts messages to persist & retrieve.

---

## Permissions & flags you’ll document in README

* **Minimum Chrome version** and **API availability** matrix (Summarizer/Translator/Prompt stable ranges; Rewriter/Proofreader via EPP or origin trial). ([Chrome for Developers][3])
* **Early Preview Program** link for judges to understand origin-trial bits. ([Chrome for Developers][6])

---

## Judge demo (≤3 minutes)

1. **Open article** → click NewsMind button → **key points** appear; show download progress once (model availability). ([Chrome for Developers][2])
2. **Bias badge** → expand to show JSON (stance/sensational/triggers) from **Prompt API** structured output. ([Chrome for Developers][1])
3. **Tone** → flip headline to *humorous* (note: works when Rewriter is enabled/EPP). ([Chrome for Developers][4])
4. **Translate** → switch to Vietnamese instantly (on-device). ([Chrome for Developers][3])
5. **Popup “Feeds”** → two RSS sources cached; toggle Wi-Fi off to show offline summaries.

---

## Repo scaffold

```
/newsmind-extension
  /public/icons
  /src
    /background/index.js
    /content/index.js
    /content/panel.js
    /offscreen/index.html
    /offscreen/index.js
    /popup/index.html /index.tsx
    /options/index.html /index.tsx
    /shared/ai.js
    /shared/db.js
  manifest.json
  README.md
  LICENSE
```

**README must include:** build/run steps, minimum Chrome version, feature detection & fallbacks, EPP/origin-trial setup (if you enable Rewriter), and a **support matrix** with links to the official docs (Prompt/Summarizer/Translator/Rewriter). ([Chrome for Developers][1])

---

## Submission checklist (extension-specific)

* Public **GitHub** repo (Apache-2.0/MIT), instructions, and a packed **.zip** release.
* Public demo video (<3 min) showing: on-page summarize → bias JSON → tone flip → translate → offline feed view.
* Clear **English** write-up naming the APIs: **Summarizer, Prompt, Translator, (Rewriter optional)** and the user problem.
* Public installable artifact (unpacked instructions OK) + note if Rewriter requires EPP/flags.
* Make sure it’s **new for 2025** (state explicitly). ([Google Chrome Built-in AI Challenge 2025][8])

---

## Nice-to-haves (fast polish)

* **Keyboard**: `S` summarize, `R` tone, `T` translate, `J/K` navigate cards.
* **Theming**: light/dark auto.
* **Privacy page**: “All AI runs on device; nothing leaves your browser.” (Backed by Chrome built-in AI docs). ([Chrome for Developers][9])
* **Fallback mode**: If Summarizer unavailable, the UI shows source links + copy-to-clipboard.

---
## Sources

[1]: https://developer.chrome.com/docs/ai/prompt-api?utm_source=chatgpt.com "The Prompt API | AI on Chrome"
[2]: https://developer.chrome.com/docs/ai/summarizer-api?utm_source=chatgpt.com "Summarize with built-in AI | AI on Chrome"
[3]: https://developer.chrome.com/docs/ai/translator-api?utm_source=chatgpt.com "Translation with built-in AI | AI on Chrome"
[4]: https://developer.chrome.com/docs/ai/rewriter-api?utm_source=chatgpt.com "Rewriter API | AI on Chrome"
[5]: https://developer.chrome.com/docs/ai/proofreader-api?utm_source=chatgpt.com "The Proofreader API | AI on Chrome"
[6]: https://developer.chrome.com/docs/ai/join-epp?utm_source=chatgpt.com "Join the early preview program | AI on Chrome"
[7]: https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3?utm_source=chatgpt.com "Extensions / Manifest V3 - Chrome for Developers"
[8]: https://googlechromeai2025.devpost.com/?utm_source=chatgpt.com "Google Chrome Built-in AI Challenge 2025 : Innovate with ..."
[9]: https://developer.chrome.com/docs/ai/get-started?utm_source=chatgpt.com "Get started with built-in AI | AI on Chrome"

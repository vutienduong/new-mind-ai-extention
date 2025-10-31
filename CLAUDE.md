# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**NewsMind** is a Chrome Manifest V3 extension that provides privacy-first, on-device news summarization and analysis using Chrome's built-in AI APIs (Gemini Nano). The extension has zero build steps and can be loaded unpacked directly into Chrome.

### Core Features
- **On-page TL;DR**: Click a floating button on any article to generate key-point summaries using the Summarizer API
- **Tone rewriting**: Transform headlines with different tones (neutral/optimistic/humorous) via the Rewriter API
- **Translation**: Translate summaries on-device using the Translator API
- **Bias detection**: Lightweight classification of article stance and sensationalism using the Prompt API with structured output
- **Feed reader**: Popup interface for managing RSS/Atom feeds (scaffold in place, fetching to be implemented)

### Technical Requirements
- **Chrome 138+** minimum (for built-in AI APIs)
- All AI processing happens on-device; no external API calls
- Gracefully degrades when APIs are unavailable
- No build system required (vanilla JS/HTML/CSS)

## Development Setup

### Loading the Extension
1. Open `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked" and select the project directory
4. The extension will be available immediately

### Testing
- Visit any news article page
- Click the floating "📰 TL;DR" button that appears in the bottom-right
- The first run may show model download progress
- Test tone changes, translation, and bias detection using the panel controls

## Project Architecture

### File Structure
```
src/
├── background/         Service worker (MV3); alarms, offscreen management
├── content/           Content script injected into article pages
├── offscreen/         Offscreen document for IndexedDB caching
├── popup/             Extension popup (feed reader UI)
├── options/           Settings page
└── shared/            Shared utilities (storage helpers)
```

### Key Files
- **manifest.json**: MV3 manifest with permissions for storage, scripting, offscreen, alarms, and host_permissions for all URLs
- **src/content/index.js**: Main content script that injects the floating UI, extracts article text, and orchestrates AI API calls
- **src/content/panel.css**: Styling for the floating button and summary panel (includes dark mode support)
- **src/background/index.js**: Lightweight service worker for scheduled tasks and offscreen document management
- **src/shared/util.js**: Chrome storage wrapper utilities

### Chrome Built-in AI APIs Used

All feature detection happens via checking for API availability in `self`:

```javascript
const support = {
  summarizer: 'Summarizer' in self,
  translator: 'Translator' in self,
  prompt: 'LanguageModel' in self,
  rewriter: 'Rewriter' in self
};
```

**Summarizer API**: Creates key-point summaries with configurable length/format. Must check `availability()` before use and handle model download progress.

**Prompt API**: Used for bias classification via structured output (JSON schema constraint). Returns stance (pro/neutral/con/unknown) and sensationalism flag.

**Translator API**: On-device translation with auto source language detection. Create with target language, then call `.translate()`.

**Rewriter API**: Tone transformation for headlines. May require Early Preview Program (EPP) enrollment or origin trial. Falls back gracefully if unavailable.

### Content Script Pattern

The content script (`src/content/index.js`) is build-free and self-contained:
1. Creates DOM elements programmatically (no JSX/templates)
2. Extracts article text via `document.body.innerText` (clamped to 40KB)
3. Calls AI APIs directly (not via background messaging)
4. Renders results in a fixed-position panel with controls
5. Uses inline event handlers (no separate listeners file)

### Graceful Degradation Strategy

Each AI feature checks for availability before use:
- If Summarizer unavailable, show error message in panel
- If Rewriter unavailable, skip tone transformation
- If Translator unavailable, skip translation
- If Prompt API unavailable, return `{stance: 'unknown', sensational: false}`

This allows the extension to function in environments with partial API support.

## Extension Architecture (MV3)

### Service Worker Pattern
The background service worker is ephemeral in MV3. It:
- Sets up periodic alarms for future feed refresh functionality
- Manages offscreen document lifecycle for IndexedDB access
- Does NOT maintain long-lived state

### Offscreen Document
Used for operations that require a document context while the service worker is inactive:
- Potential IndexedDB caching for summaries and feeds
- Created with reason `BLOBS` and justification for caching
- Responds to ping messages from background for health checks

### Storage Strategy
- **chrome.storage.local**: User settings (default tone/language), feed list
- **IndexedDB (planned)**: Cached summaries, articles, and offline data via offscreen document
- No chrome.storage.sync currently (could be added for cross-device settings)

## Code Style & Patterns

### Build-Free Approach
The entire extension uses vanilla JavaScript with no transpilation:
- No npm packages or bundler
- ES6 module syntax in manifest (`"type": "module"`)
- Direct Chrome API usage
- Manual DOM manipulation with helper functions

### DOM Helper Pattern
```javascript
const el = (tag, attrs = {}, children = []) => {
  const n = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'class') n.className = v;
    else if (k === 'style') Object.assign(n.style, v);
    else n.setAttribute(k, v);
  });
  children.forEach(c => n.appendChild(
    typeof c === 'string' ? document.createTextNode(c) : c
  ));
  return n;
};
```

### Text Processing
- Article text clamped to 40KB to avoid API limits
- Lightweight markdown-to-HTML converter for rendering summaries
- Whitespace normalization before API calls

### Error Handling
Try-catch blocks around all AI API calls with user-facing error messages in the panel.

## Permissions Explained

- **storage**: Chrome storage for settings and feed list
- **scripting**: Inject content scripts programmatically if needed
- **offscreen**: Create offscreen documents for background IndexedDB access
- **alarms**: Schedule periodic feed refresh tasks
- **host_permissions (`*://*/*`)**: Required for RSS feed fetching and content script injection on all pages

## Future Implementation Areas

### Feed Fetching (Background Script)
The background alarm handler is a placeholder. To implement:
1. Fetch RSS/Atom URLs from `chrome.storage.local.feeds`
2. Parse XML with `DOMParser` in offscreen document
3. Store articles in IndexedDB with timestamps
4. Trigger summary generation for new articles

### Article Extraction Improvement
Current extraction uses raw `document.body.innerText`. Consider:
- Integration with Readability.js or similar for better content extraction
- Heuristics for identifying main article content vs. navigation/ads
- Support for single-page app article detection

### Keyboard Shortcuts
Planned shortcuts mentioned in PRD:
- **S**: Summarize current article
- **R**: Cycle through tones
- **T**: Toggle translation
- **J/K**: Navigate feed items in popup

Implement via `chrome.commands` API in manifest.

## Important Constraints

### API Availability
Built-in AI APIs are only available on:
- Chrome 138+ (some APIs may have different minimum versions)
- Devices with sufficient resources for on-device models
- Specific platforms (check Chrome AI documentation for availability matrix)

Always feature-detect and provide fallbacks.

### Content Script Isolation
Content scripts run in an isolated world separate from page scripts. They:
- Cannot directly access page JavaScript variables
- Share the same DOM but not the same JavaScript namespace
- Must use `window.postMessage` for page script communication if needed

### Service Worker Limitations
Background service workers in MV3:
- Can terminate at any time after 30 seconds of inactivity
- Cannot use DOM APIs or `window`
- Cannot directly access IndexedDB (use offscreen document instead)
- Should complete async operations before termination or use alarms for persistence

## Testing Scenarios

When making changes, verify:
1. **First-time experience**: Summarizer model download shows progress correctly
2. **Degraded mode**: Extension works when AI APIs are unavailable (feature flags)
3. **Dark mode**: Panel styling adapts to system color scheme preference
4. **Long articles**: Text clamping works correctly (no API errors)
5. **Multiple tabs**: Each tab gets independent panel state
6. **Extension reload**: Settings persist across extension reload

## Resources

- **Chrome AI APIs Documentation**: https://developer.chrome.com/docs/ai/
- **Manifest V3 Migration**: https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3
- **Built-in AI Early Preview Program**: https://developer.chrome.com/docs/ai/join-epp
- **Chrome Extensions Getting Started**: https://developer.chrome.com/docs/extensions/get-started

## Design Principles

1. **Privacy-first**: All processing happens on-device; no data leaves the browser
2. **Graceful degradation**: Core functionality works even with partial API support
3. **Build-free simplicity**: Judges and developers can load unpacked immediately
4. **Minimal UI**: Floating button + panel pattern doesn't obstruct article reading
5. **Lightweight**: No heavy dependencies; fast injection and execution

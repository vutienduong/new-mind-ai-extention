# NewsMind — Chrome Extension

> Local-first, privacy-preserving news summaries powered by Chrome's built-in AI (Gemini Nano)

NewsMind is a Chrome Manifest V3 extension that provides on-device AI-powered summarization, tone transformation, translation, and bias detection for news articles. All processing happens locally on your device using Chrome's built-in AI APIs — no data leaves your browser.

## Features

### 🧠 On-Page Summarization
- Click the floating "📰 TL;DR" button on any article
- Get key-point summaries generated on-device
- Model downloads automatically on first use

### 🎭 Tone Transformation
- Transform headlines with different tones:
  - Neutral (default)
  - Optimistic
  - Humorous
- Powered by Chrome's Rewriter API

### 🌍 Translation
- Translate summaries on-device
- Supported languages:
  - Vietnamese
  - English
  - Japanese
  - More can be added

### 🎯 Bias Detection
- Lightweight classification of article stance
- Sensationalism indicators
- Powered by Chrome's Prompt API with structured output

### 📰 Feed Reader (Popup)
- Add RSS/Atom feed URLs
- Manage your news sources
- Feed fetching to be implemented

## Requirements

- **Chrome 138+** (for built-in AI APIs)
- Device with sufficient resources for on-device AI models
- Built-in AI APIs must be available on your device

### Checking AI Availability

Visit `chrome://flags` and ensure these are enabled:
- `#optimization-guide-on-device-model`
- `#summarization-api-for-gemini-nano`
- `#translation-api`
- `#prompt-api-for-gemini-nano`

For Rewriter API (optional), you may need to join the [Early Preview Program](https://developer.chrome.com/docs/ai/join-epp).

## Development Setup

### Prerequisites

- Node.js 18+ and npm/pnpm
- Chrome 138+ (Canary or Dev channel recommended for latest AI features)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd newsmind-extension
```

2. Install dependencies:
```bash
npm install
```

3. Build the extension:
```bash
npm run build
```

The built extension will be in the `dist/` directory.

### Loading the Extension

1. Open Chrome and navigate to `chrome://extensions`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `dist/` directory from this project

### Development Mode

For development with hot reloading:

```bash
npm run dev
```

Note: You'll need to manually reload the extension in `chrome://extensions` after changes.

## Project Structure

```
src/
├── background/        # Service worker (alarms, offscreen management)
├── content/          # Content script (React components injected into pages)
├── offscreen/        # Offscreen document (for IndexedDB caching)
├── popup/            # Extension popup (feed reader UI)
├── options/          # Settings page
├── shared/           # Shared utilities, types, and AI functions
│   ├── ai.ts         # Chrome AI API wrappers
│   ├── storage.ts    # Chrome storage utilities
│   └── types.ts      # TypeScript type definitions
└── styles/           # Global Tailwind CSS styles
```

## Technology Stack

- **React 19** - UI components
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Vite** - Build tool
- **Chrome Manifest V3** - Extension platform
- **Chrome Built-in AI APIs**:
  - Summarizer API
  - Prompt API
  - Translator API
  - Rewriter API (optional)

## Usage

### Summarizing an Article

1. Visit any news article page
2. Click the floating "📰 TL;DR" button in the bottom-right
3. Wait for the summary to generate (first time may download model)
4. View key points with bias indicators

### Changing Tone or Language

1. Open the summary panel
2. Use the dropdowns in the header to select:
   - Tone (Neutral, Optimistic, Humorous)
   - Language (Auto, Vietnamese, English, Japanese)
3. Close and reopen to apply changes

### Managing Feeds

1. Click the NewsMind icon in the toolbar
2. Enter RSS/Atom feed URLs
3. Click "Add Feed"
4. Remove feeds with the "Remove" button

### Settings

1. Right-click the NewsMind icon
2. Select "Options"
3. Configure:
   - Default tone
   - Default language
   - Bias badge visibility

## Privacy & Security

- **100% On-Device**: All AI processing happens locally using Chrome's built-in models
- **No External APIs**: No data is sent to external servers
- **No Tracking**: No analytics or tracking code
- **Open Source**: Full source code available for inspection

## Graceful Degradation

NewsMind gracefully handles unavailable AI APIs:
- If Summarizer is unavailable, shows error message
- If Rewriter is unavailable, skips tone transformation
- If Translator is unavailable, skips translation
- If Prompt API is unavailable, shows "unknown" bias classification

## Known Limitations

- Requires Chrome 138+ with built-in AI enabled
- Model download required on first use (automatic)
- Some APIs (Rewriter) may require Early Preview Program enrollment
- Feed fetching not yet implemented (scaffold in place)
- Article extraction uses simple `innerText` (can be improved with Readability.js)

## Roadmap

- [ ] Implement RSS/Atom feed fetching
- [ ] Add IndexedDB caching for summaries
- [ ] Improve article content extraction
- [ ] Add keyboard shortcuts (S/R/T)
- [ ] Support more languages
- [ ] Better dark mode support
- [ ] Per-feed settings

## Contributing

Contributions welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - see [LICENSE](LICENSE) file for details

## Resources

- [Chrome AI Documentation](https://developer.chrome.com/docs/ai/)
- [Manifest V3 Guide](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
- [Built-in AI Early Preview Program](https://developer.chrome.com/docs/ai/join-epp)

## Support

For issues, questions, or suggestions:
- Open an issue on GitHub
- Check existing issues first
- Provide detailed information about your environment

---

**Built for the Google Chrome Built-in AI Challenge 2025**

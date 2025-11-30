# Barbanee AI

A Chrome extension that connects to LM Studio (local LLM) to provide writing and reading assistance directly in your browser.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-green) ![Manifest V3](https://img.shields.io/badge/Manifest-V3-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)

## Features

### Text Generation
Generate text from a prompt and insert it directly into any text field (textarea, input, contentEditable, rich editors like ProtonMail, Google Docs, etc.)

### Spelling & Grammar Correction
Select text on any page and get it corrected for spelling and grammar mistakes. Works with iframes and rich text editors.

### Translation
Translate selected text into 9 languages: French, English, Spanish, German, Italian, Portuguese, Chinese, Japanese, Arabic.

### Page Summarization
Summarize the content of any web page with two styles: short (5-10 sentences) or detailed (10-20 sentences).

## Screenshots

The extension uses a **Side Panel** that stays open while you work on the page:

- **Generate tab**: Enter a prompt and generate text
- **Correct tab**: Select text and fix spelling/grammar
- **Translate tab**: Select text and translate it
- **Summarize tab**: Summarize the current page

## Requirements

- **Google Chrome** (version 114+)
- **LM Studio** installed and running with a loaded model
- **Node.js 18+** (for building)

## Installation

### 1. Clone and Build

```bash
git clone https://github.com/yourusername/barbanee-ai.git
cd barbanee-ai

# Install dependencies
npm install

# Build the extension
npm run build
```

### 2. Load in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top right)
3. Click **Load unpacked**
4. Select the `dist/` folder from this project

### 3. Configure LM Studio

1. Launch LM Studio
2. Load a model of your choice
3. Start the local server (Local Server tab)
4. Verify the URL matches the extension settings (default: `http://localhost:1234/v1/chat/completions`)

## Usage

### Opening the Panel
Click the Barbanee AI icon in your browser toolbar to open the side panel.

**Keyboard shortcuts:**
- `Ctrl+Shift+B` (Windows/Linux) or `Cmd+Shift+B` (Mac) - Open panel
- `Ctrl+Enter` in prompt field - Generate text

### Generating Text
1. Click in a text field on any page
2. Open the Barbanee AI panel
3. Enter your prompt (e.g., "Write a polite email to announce a delivery delay")
4. Click **Generate**
5. Click **Insert** to add the text to your field

### Correcting Text
1. Select text on a page (works in editors, emails, etc.)
2. Open the panel → **Correct** tab
3. Click **Correct selection**
4. Click **Replace** to substitute the original text

### Translating Text
1. Select text on a page
2. Open the panel → **Translate** tab
3. Choose target language
4. Click **Translate selection**
5. Copy or Replace the text

### Summarizing a Page
1. Navigate to any article or page
2. Open the panel → **Summarize** tab
3. Click **Summarize this page**

## Configuration

Click the ⚙️ icon in the panel to access settings:

| Setting | Description | Default |
|---------|-------------|---------|
| API URL | LM Studio server URL | `http://localhost:1234/v1/chat/completions` |
| Model Name | Model identifier | `local-model` |
| Default Language | Target language for translations | French |
| Summary Style | Short or detailed summaries | Short |

## Development

```bash
# Build once
npm run build

# Watch mode (auto-rebuild on changes)
npm run watch

# Clean build folder
npm run clean
```

### Project Structure

```
barbanee-ai/
├── src/
│   ├── background/      # Service worker (menus, API calls, messaging)
│   ├── content/         # Content script (DOM manipulation, iframes)
│   ├── sidepanel/       # Side panel UI
│   ├── popup/           # Popup UI (legacy, replaced by sidepanel)
│   ├── options/         # Settings page
│   ├── lib/
│   │   ├── types.ts     # TypeScript types
│   │   ├── storage.ts   # Chrome storage management
│   │   └── llm.ts       # LLM API calls
│   └── styles/
│       └── overlay.css  # Overlay styles for translations
├── public/
│   └── icons/           # Extension icons
├── manifest.json        # Chrome extension manifest (V3)
├── package.json
├── tsconfig.json
└── README.md
```

## Privacy & Security

- **100% Local**: All requests go only to your local LM Studio server
- **No External Data**: No data is sent to any cloud service
- **No Tracking**: No usage data collection
- **Open Source**: Full source code available for review

## Compatibility

Works with:
- Standard text fields (textarea, input)
- Rich text editors (contentEditable)
- Email composers (ProtonMail, Gmail, etc.)
- Online editors (Google Docs, Notion, etc.)
- Iframes (same-origin)

Does NOT work on:
- `chrome://` pages
- `about:` pages
- Chrome Web Store
- Cross-origin iframes (security restriction)

## Troubleshooting

### "Could not establish connection" error
- Refresh the page after installing/updating the extension
- Make sure the page is not a `chrome://` URL

### Text not detected in email composer
- Refresh the email page
- Check the console for "Barbanee AI: iframe configurée" message
- Some iframes may be cross-origin and inaccessible

### LM Studio connection failed
- Verify LM Studio is running with a loaded model
- Check the API URL in extension settings
- Ensure the local server is started in LM Studio

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

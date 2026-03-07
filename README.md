# Accessibility Flow Auditor

An Adobe Express add-on that audits multi-page documents for narrative accessibility. Detects accessibility traps, generates alt-text suggestions, simulates screen-reader playback, and exports WCAG compliance reports.

## Features

### Path A — Standalone (No AI Required)
- **Trap Detection**: Finds images blocking headings, reading-order anomalies, and missing alt text
- **WCAG Contrast Audit**: Checks text against WCAG 2.2 AA (4.5:1 ratio) with one-click fix
- **Alt-Text Suggestions**: Layer-name and size-based heuristics with editable manual entry
- **Reading Order**: Top-to-bottom/left-to-right sort with drag-drop reordering
- **Screen Reader Simulation**: Web Speech API playback with Play/Pause/Stop and speed control
- **WCAG Score**: Composite score from traps, contrast, and alt-text coverage
- **Export**: PDF and CSV reports with issues, reading order, alt text, and score

### Path B — AI-Enhanced (Optional)
- **AI Alt-Text**: Generates context-aware image descriptions via external backend (GPT-4 Vision, Cloud Vision, etc.)
- Toggle on/off in Settings; falls back to Path A when AI is unavailable

## Prerequisites

- Node.js 18+
- npm 10+
- Adobe Express account with Add-on Development enabled

## Quick Start

```bash
# Install dependencies
npm install

# Build
npm run build

# Start dev server
npm run start
```

Then open [https://www.adobe.com/go/addon-cli](https://www.adobe.com/go/addon-cli) in your browser to sideload the add-on into Adobe Express.

## Local Preview

Open `preview.html` in any browser to test the UI with mock data (no Adobe Express required):

```bash
npx serve . -p 8899
# Then open http://localhost:8899/preview.html
```

## Project Structure

```text
accessibility-flow-auditor/
├── LICENSE
├── README.md
├── package.json
├── package-lock.json
├── tsconfig.json
├── .gitignore
├── preview.html
├── src/
│   ├── manifest.json
│   ├── index.html
│   ├── ui/
│   │   ├── index.js
│   │   └── tsconfig.json
│   └── sandbox/
│       ├── code.js
│       └── tsconfig.json
└── dist/
    └── generated build output (ignored by git)
```

### File Guide

- `LICENSE`: MIT license for the repository
- `README.md`: setup, architecture, deployment, and feature documentation
- `package.json`: scripts and project metadata
- `package-lock.json`: locked dependency tree for reproducible installs
- `tsconfig.json`: root TypeScript configuration from the Adobe scaffold
- `.gitignore`: excludes build output, dependencies, caches, logs, and local env files
- `preview.html`: standalone browser demo that simulates the add-on with mock audit data

### Source Directory

- `src/manifest.json`: Adobe Express add-on manifest and entry point configuration
- `src/index.html`: add-on panel UI shell, styles, and DOM layout
- `src/ui/index.js`: iframe-side logic for rendering audits, exporting reports, speech playback, AI toggle, and user interactions
- `src/ui/tsconfig.json`: UI-specific TypeScript config from the scaffold
- `src/sandbox/code.js`: document sandbox logic for scene traversal, accessibility trap detection, contrast auditing, fixes, reading-order reordering, and alt-text persistence
- `src/sandbox/tsconfig.json`: sandbox-specific TypeScript config from the scaffold

## How It Works

1. **Run Flow Audit** parses all pages, artboards, and nested groups
2. Detects three trap types: image-over-text overlaps, reading order breaks, missing alt text
3. Audits text contrast against artboard background (WCAG 2.2 relative luminance)
4. Generates alt-text suggestions per image (Path A: rule-based; Path B: AI)
5. Calculates WCAG score from severity-weighted issues
6. Screen reader builds a readout interleaving text and image alt by Y-position

## Architecture

```
┌─────────────────────┐     ┌──────────────────────────┐
│  UI Panel (iframe)   │◄───►│  Document Sandbox         │
│                      │     │                           │
│  - Render issues     │     │  - parseDocumentFlow()    │
│  - Drag-drop reorder │ API │  - auditContrast()        │
│  - Screen reader sim │Proxy│  - fixContrast()          │
│  - PDF/CSV export    │     │  - reorderNodes()         │
│  - AI alt-text fetch │     │  - saveAltText()          │
└─────────────────────┘     └──────────────────────────┘
                                      │
                              Express Document SDK
                              (editor, colorUtils)
```

## Path B: AI Backend Setup

The add-on calls your backend URL with `POST { imageId, imageName, context }` and expects `{ description }` in response. Example Cloud Function:

```javascript
// Your backend (not included in add-on)
app.post("/alt-text", async (req, res) => {
    const { imageName, context } = req.body;
    const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{
            role: "user",
            content: `Describe this image for accessibility. Max 125 chars. Context: ${context}. Image name: ${imageName}`
        }]
    });
    res.json({ description: response.choices[0].message.content });
});
```

## Deployment

```bash
npm run build
npm run package
# Submit ZIP to https://developer.adobe.com/express/add-ons/publish
```

## Tech Stack

- Adobe Express Document SDK (`express-document-sdk`)
- Adobe Add-on SDK (`add-on-sdk-document-sandbox`, `addOnUISdk`)
- Web Speech API (screen reader)
- jsPDF (PDF export, loaded from CDN)
- Vanilla JS + CSS (no framework dependencies)

## License

MIT

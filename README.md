# WorkLogger

**WorkLogger** is a professional desktop application for capturing daily work log entries and generating AI-powered monthly reports. Built with Electron, React, and SQLite, it runs entirely offline with optional cloud AI support.

![WorkLogger Screenshot](resources/icon.png)

---

## Features

- **Quick Capture Overlay** — Global hotkey (`Ctrl+Shift+Space`) opens a floating window to log entries instantly
- **Git Integration** — Import today's commits directly from any local Git repository
- **Redmine Integration** — Auto-fill entry fields by looking up Redmine ticket IDs
- **AI Report Generation** — Generate structured monthly reports using OpenAI API or local Ollama
- **Multiple Export Formats** — Export reports as DOCX, PDF, or Markdown
- **Customizable Templates** — Create and edit report templates with drag-and-drop section ordering
- **Analytics Dashboard** — Visualize productivity with charts, heatmaps, and statistics
- **Full-Text Search** — Search entries across all fields with highlight matching
- **Data Backup & Restore** — Export/import full database archives as JSON

---

## Installation

```bash
# Clone the repository
git clone https://github.com/your-org/worklogger.git
cd worklogger

# Install dependencies (also rebuilds native modules for Electron)
npm install

# Start in development mode
npm run dev
```

### Prerequisites

- **Node.js** >= 18.x
- **Git** (for Git integration features)
- **Ollama** (optional, for local AI — install from [ollama.com](https://ollama.com))

---

## Build

```bash
# Compile TypeScript + Vite production build
npm run build

# Package as installable application
npm run package

# Platform-specific packaging
npm run package:win     # Windows NSIS installer
npm run package:mac     # macOS DMG
npm run package:linux   # Linux AppImage
```

Built installers are output to the `release/` directory.

---

## Configuration

### AI Provider

WorkLogger supports two AI providers for report generation:

#### OpenAI API (Cloud)

1. Go to **Settings** → **AI Processing Engine Provider**
2. Select **OpenAI API (Cloud)**
3. Enter your API key (`sk-proj-...`)
4. Model defaults to `gpt-4o-mini` (fast and cost-effective)
5. Click **Test Connection** to verify

#### Ollama (Local AI)

1. Install Ollama from [ollama.com](https://ollama.com)
2. Pull a model: `ollama pull llama3`
3. Ensure Ollama is running on `http://localhost:11434`
4. Go to **Settings** → select **Ollama (Local AI)**
5. Set model name (default: `llama3`)

### Git Integration

1. Go to **Settings** → **Git Repository Integration**
2. Toggle **Enabled**
3. Enter the absolute path to your Git repository root
4. The overlay capture window will show an **Import from Git** button to pull recent commits

### Redmine Integration

1. Go to **Settings** → **Redmine Ticket Integration**
2. Toggle **Enabled**
3. Enter your Redmine instance base URL (e.g., `https://redmine.company.com`)
4. Enter your Redmine API key (found in your Redmine account settings)
5. The overlay will allow ticket ID lookup to auto-fill entry fields

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + Shift + Space` | Open Quick Capture Overlay |
| `Ctrl + F` | Navigate to Search |
| `Ctrl + N` | Toggle Quick Capture |
| `Ctrl + E` | Navigate to Report Editor |
| `Ctrl + ,` | Navigate to Settings |
| `?` | Open Keyboard Shortcuts Help |
| `Escape` | Close Overlay / Modals |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Electron 43 |
| **Frontend** | React 19 + TypeScript 6 |
| **Styling** | Tailwind CSS 4 |
| **Bundler** | Vite 8 |
| **Database** | SQLite (better-sqlite3) |
| **AI** | OpenAI API / Ollama |
| **Charts** | Recharts |
| **DOCX Export** | docx.js |
| **PDF Export** | pdf-lib |
| **Packaging** | electron-builder |

---

## Project Structure

```
worklogger/
├── src/
│   ├── main/                    # Electron main process
│   │   ├── index.ts             # App entry, window creation
│   │   ├── database/db.ts       # SQLite database layer
│   │   ├── ai/aiService.ts      # AI provider service
│   │   ├── ipc/handlers.ts      # IPC handler registration
│   │   ├── overlay/             # Overlay window management
│   │   ├── report/              # DOCX, PDF, Markdown exporters
│   │   └── services/            # Git, Redmine, Image services
│   ├── renderer/                # React frontend
│   │   ├── App.tsx              # Root component + routing
│   │   ├── pages/               # Dashboard, Timeline, Calendar, etc.
│   │   ├── components/          # Sidebar, Titlebar, Icons, Modals
│   │   └── overlay/             # Quick capture overlay UI
│   └── preload.ts               # Context bridge API
├── resources/                   # App icons and assets
├── electron-builder.yml         # Packaging configuration
├── vite.config.ts               # Vite build configuration
├── tsconfig.main.json           # Main process TypeScript config
└── package.json
```

---

## Data Storage

All application data is stored locally in the user's app data directory:

- **Database**: `{userData}/worklogger.db` (SQLite)
- **Images**: `{userData}/WorkLogger/images/{YYYY-MM}/`

On Windows, `{userData}` is typically `%APPDATA%/worklogger`.

---

## License

MIT License

Copyright (c) 2026 WorkLogger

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

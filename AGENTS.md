# AGENTS.md — WorkLogger AI Complete Project Knowledge Base & Context

> **Note for AI Assistant / Agent (Antigravity, Gemini, Claude, Codex, Cursor, Copilot, ChatGPT):**
> Read this file first! It contains the full architectural overview, technical stack, database schemas, IPC channel registry, preload API contract, component inventory, service internals, build pipeline, and developer conventions for **WorkLogger AI**. Do not re-analyze the entire codebase unless requested.

---

## 1. Project Overview

- **Product Name:** WorkLogger AI
- **App Identity:** `PrathmeshBondar.WorkLoggerAI`
- **Store ID:** `9PHLLDDN3RTL`
- **Publisher ID:** `CN=ADD08F09-1233-4B53-A7CD-D6360531AF9D`
- **Publisher Display Name:** Prathmesh Bondar
- **Application Purpose:** Professional desktop work logging, task chronology tracking, Git/Redmine ticket sync, AI-assisted monthly report generation, and Microsoft Store (MSIX) packaging.

### What the App Does (User Workflow)

1. **Daily Work Logging** — User logs work entries (title, description, commit messages, MR descriptions, Redmine tickets, tags, screenshots) via the main window or a quick-capture overlay (`Cmd/Ctrl+Shift+Space`).
2. **Task Lifecycle** — Entries have `in_progress` / `completed` status with start/end dates and daily progress logs.
3. **Git Integration** — Fetches recent commits from local git repos, analyzes specific commits for file changes and diffs.
4. **Redmine Integration** — Fetches ticket details and open tickets from a Redmine server.
5. **AI Report Generation** — Uses OpenAI API or local Ollama to generate professional monthly reports from logged entries, following customizable templates.
6. **Report Export** — Exports generated reports to DOCX (Word), PDF, and Markdown formats.
7. **Template System** — Users can create/edit/import report templates from DOCX/PDF files, with AI-fillable section placeholders and custom header fields.
8. **Analytics** — Visualizes tag distribution, daily activity, project distribution, and contribution heatmaps.
9. **System Tray** — App lives in system tray, starts hidden, always available via global shortcuts.

---

## 2. Technical Stack

- **Core & Desktop Framework:** Electron 43+ (CommonJS main, ESNext renderer)
- **Frontend UI:** React 19, TypeScript 6, Vite 8, Tailwind CSS v4
- **Database & Storage:** SQLite via `better-sqlite3` (WAL mode, synchronous=NORMAL)
- **OS Credential Security:** Native OS vault encryption via Electron `safeStorage` API
- **AI Providers:** OpenAI SDK (`openai` package) and local Ollama (via `fetch`)
- **Exporters:** `docx` v9 (Word Document), `pdf-lib` v1 (PDF Generation), Markdown (plain string)
- **Importers:** `mammoth` (DOCX text extraction), `pdf-parse` (PDF text extraction)
- **Charts:** `recharts` (for Analytics page)
- **Routing:** `react-router-dom` v7 with `HashRouter`
- **Packaging:** `electron-builder` targeting Windows Store AppX/MSIX (dual x64 & ARM64)
- **CI/CD Pipeline:** GitHub Actions (`.github/workflows/build-msix.yml`) running on `windows-latest`

### Key Dependencies (package.json)

| Package | Purpose | Notes |
|---|---|---|
| `better-sqlite3` | SQLite database | Synchronous API, WAL mode |
| `openai` | OpenAI API client | Creates new client per-call |
| `docx` | DOCX generation | Heavy — loads Document/Paragraph/TextRun classes |
| `pdf-lib` | PDF generation | Heavy — embeds fonts, custom word-wrapping |
| `mammoth` | DOCX text extraction | For template import |
| `pdf-parse` | PDF text extraction | For template import |
| `sharp` | Image processing | Bundled but currently unused in code |
| `recharts` | Charts/graphs | Used only in Analytics page |
| `react-router-dom` | Page routing | HashRouter for Electron compatibility |
| `dayjs` | Date utilities | Bundled but lightly used |
| `zod` | Schema validation | Bundled in deps |
| `zustand` | State management | Bundled in deps |
| `react-hook-form` | Form handling | Bundled in deps |

---

## 3. Directory Structure & Key Files

```
MonthlyReportGenerator/
├── AGENTS.md                   # This universal AI agent context file
├── CLAUDE.md                   # Context entrypoint for Claude Code / Claude Desktop
├── .cursorrules                # Context rules for Cursor / Copilot / Codex
├── electron-builder.yml        # Windows AppX / MSIX packaging config & Store Identity
├── package.json                # Scripts, dependencies, product metadata (worklogger-ai)
├── tsconfig.json               # Root TS project reference
├── tsconfig.main.json          # Main process strict TS config (outDir: ./dist, target: ES2022, module: CommonJS)
├── tsconfig.app.json           # Renderer process strict TS config (target: ES2023, module: ESNext)
├── vite.config.ts              # Vite multi-entry build config (main index & overlay)
├── index.html                  # Main renderer HTML entry (Vite root)
├── .github/
│   └── workflows/
│       └── build-msix.yml      # Cloud Windows runner workflow for MSIX packaging
├── resources/                  # App icons & Microsoft Store visual tile assets
│   ├── icon.ico                # Windows application icon
│   ├── Square44x44Logo.png     # Store Tile Logo (44x44)
│   ├── Square150x150Logo.png   # Store Tile Logo (150x150)
│   ├── Square310x310Logo.png   # Store Tile Logo (310x310)
│   ├── Wide310x150Logo.png     # Store Wide Tile Logo (310x150)
│   └── StoreLogo.png           # Microsoft Store Badge (50x50)
├── scripts/
│   └── dev.cjs                 # Dev script (concurrent Vite + Electron)
└── src/
    ├── preload.ts              # Type-safe contextBridge exposing window.api (WorkLoggerAPI)
    ├── index.css               # Root-level CSS (imported by renderer)
    ├── App.css                 # Root-level App CSS
    ├── App.tsx                 # Root-level App component (entry for Vite)
    ├── main.tsx                # Root-level React DOM render entrypoint
    ├── types/
    │   └── electron.d.ts       # Global Window interface declaration for window.api
    ├── main/
    │   ├── index.ts            # Main process entry (303 lines): window creation, tray, global shortcuts, CSP
    │   ├── ai/
    │   │   └── aiService.ts    # AI providers (318 lines): OpenAI & Ollama, report generation pipeline
    │   ├── database/
    │   │   └── db.ts           # SQLite database (1217 lines): schema, CRUD, analytics, backup/restore, encryption
    │   ├── ipc/
    │   │   └── handlers.ts     # IPC handler registry (369 lines): 45+ handlers bridging renderer to main
    │   ├── overlay/
    │   │   └── overlayWindow.ts # Overlay window (117 lines): frameless, transparent, singleton, quick-capture
    │   ├── report/
    │   │   ├── docxExporter.ts  # DOCX export (227 lines): document tree builder with Packer.toBuffer()
    │   │   ├── pdfExporter.ts   # PDF export (176 lines): custom word-wrapping, page breaks, footer
    │   │   └── markdownExporter.ts # Markdown export (31 lines): simple string concatenation
    │   └── services/
    │       ├── gitService.ts    # Git integration (239 lines): child_process git commands, commit analysis
    │       ├── redmineService.ts # Redmine API (92 lines): REST fetch for tickets
    │       ├── imageStore.ts    # Image storage (46 lines): base64/file save to userData
    │       └── templateImporter.ts # Template import (164 lines): DOCX/PDF parsing, field detection
    └── renderer/
        ├── App.tsx             # Main React layout (103 lines): HashRouter, keyboard shortcuts, navigation
        ├── main.tsx            # Renderer DOM mount (React 19 createRoot)
        ├── index.css           # Renderer-specific CSS
        ├── components/
        │   ├── EntryCard.tsx        # Work entry card (236 lines): project badge, tags, actions
        │   ├── EntryDetailModal.tsx  # Entry detail/edit modal (23578 bytes): full CRUD form
        │   ├── ErrorBoundary.tsx     # React error boundary (2043 bytes)
        │   ├── Icons.tsx            # SVG icon components (10013 bytes): 15+ icons
        │   ├── KeyboardShortcutsModal.tsx # Shortcuts cheatsheet modal (2346 bytes)
        │   ├── OnboardingModal.tsx   # First-launch onboarding (8754 bytes)
        │   ├── ProjectsManager.tsx  # Project CRUD manager (11078 bytes)
        │   ├── Sidebar.tsx          # Navigation sidebar (3922 bytes): route links
        │   ├── Titlebar.tsx         # Frameless titlebar (2328 bytes): drag, minimize/maximize/close
        │   └── ToastContext.tsx     # Toast notification system (2659 bytes): context provider
        ├── overlay/
        │   ├── OverlayApp.tsx       # Quick capture form (37232 bytes): 20+ state hooks, full capture UI
        │   ├── overlay.html         # Overlay HTML entry (876 bytes)
        │   └── overlayMain.tsx      # Overlay React mount (258 bytes)
        └── pages/
            ├── Dashboard.tsx        # Home dashboard (10954 bytes)
            ├── Timeline.tsx         # Chronological entry list (14841 bytes): pagination, filters
            ├── Calendar.tsx         # Monthly calendar view (13741 bytes): day grid, entry sidebar
            ├── Search.tsx           # Full-text search (9967 bytes): filters, results
            ├── ReportEditor.tsx     # Report generation & editing (28676 bytes): AI integration, export
            ├── Templates.tsx        # Template list & management (9255 bytes)
            ├── TemplateDesigner.tsx  # Visual template builder (23594 bytes): sections, fields, preview
            ├── Analytics.tsx        # Charts & metrics (11050 bytes): recharts integration
            ├── Settings.tsx         # App settings (16823 bytes): AI config, integrations, data management
            └── PlaceholderPage.tsx   # Placeholder component (1068 bytes)
```

---

## 4. Database Schema (SQLite — `better-sqlite3`)

**Database Location:** `app.getPath("userData")/worklogger-ai.db`
**Mode:** WAL (`journal_mode = WAL`), `synchronous = NORMAL`
**Schema Version:** 2 (tracked in `schema_version` table)

### Tables

#### `projects`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID via `crypto.randomUUID()` |
| `name` | TEXT | NOT NULL | User-visible project name |
| `color` | TEXT | NOT NULL DEFAULT '#6ee7b7' | Hex color for badges |
| `createdAt` | TEXT | NOT NULL | ISO 8601 timestamp |

Seeded with `general-default` project on first run.

#### `project_repos`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `projectId` | TEXT | NOT NULL, FK → projects(id) ON DELETE CASCADE | |
| `name` | TEXT | NOT NULL | Display name for the repo |
| `path` | TEXT | NOT NULL | Absolute filesystem path |
| `createdAt` | TEXT | NOT NULL | ISO 8601 |

#### `entries`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `projectId` | TEXT | NOT NULL, FK → projects(id) | |
| `date` | TEXT | NOT NULL | Start date (YYYY-MM-DD) |
| `startDate` | TEXT | | Same as date (migration compat) |
| `endDate` | TEXT | | Empty string = in progress |
| `status` | TEXT | DEFAULT 'completed' | `'in_progress'` or `'completed'` |
| `title` | TEXT | DEFAULT '' | Entry title |
| `description` | TEXT | DEFAULT '' | Full description |
| `commitMessage` | TEXT | DEFAULT '' | Git commit message |
| `mrDescription` | TEXT | DEFAULT '' | MR/PR description |
| `redmineTicket` | TEXT | DEFAULT '' | Ticket ID reference |
| `gitRepoId` | TEXT | DEFAULT '' | Linked repo UUID |
| `gitRepoName` | TEXT | DEFAULT '' | Linked repo display name |
| `gitRepoPath` | TEXT | DEFAULT '' | Linked repo filesystem path |
| `imagePaths` | TEXT | DEFAULT '[]' | JSON array of image file paths |
| `tags` | TEXT | DEFAULT '[]' | JSON array of tag strings |
| `dailyLogs` | TEXT | DEFAULT '[]' | JSON array of `{date, note, createdAt}` |
| `createdAt` | TEXT | NOT NULL | ISO 8601 |

**Indexes:** `idx_entries_date`, `idx_entries_startDate`, `idx_entries_endDate`, `idx_entries_status`, `idx_entries_projectId`

#### `templates`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID or prefixed like `tpl-*` |
| `name` | TEXT | NOT NULL | Template display name |
| `structure` | TEXT | NOT NULL DEFAULT '{}' | JSON: `{name, sections[], headerFields, style, importedText?, fields[]}` |
| `fields` | TEXT | NOT NULL DEFAULT '[]' | JSON array of `TemplateField` objects |

3 built-in templates seeded: `tpl-mkcl-standard`, `tpl-simple-table`, `tpl-gov-style`

**`TemplateField` shape:** `{ id: string, label: string, type: 'text'|'date'|'textarea', defaultValue: string, required?: boolean }`

**Template `structure.sections[]` shape:** `{ id: string, label: string, placeholder: string, type: 'paragraph'|'bullet_list'|'table'|'image_grid' }`

#### `reports`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | UUID |
| `month` | INTEGER | NOT NULL | 1-12 |
| `year` | INTEGER | NOT NULL | e.g. 2026 |
| `content` | TEXT | NOT NULL | Full report JSON string |
| `outputPath` | TEXT | DEFAULT '' | Last export file path |
| `createdAt` | TEXT | NOT NULL | ISO 8601 |

**Report `content` JSON shape:** `{ title, fields[], template: {id, name, style}, sections: [{id, label, type, content}] }`

#### `settings`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `key` | TEXT | PRIMARY KEY | Setting identifier |
| `value` | TEXT | NOT NULL | Setting value (encrypted if sensitive) |

**Known setting keys:**
- `ai_provider` — `'openai'` or `'ollama'`
- `openai_api_key` — Encrypted with `safeStorage` (prefixed `enc:`)
- `openai_model` — Default `'gpt-4o-mini'`
- `ollama_model` — Default `'llama3'`
- `ollama_host` — Default `'http://localhost:11434'`
- `redmine_api_key` — Encrypted with `safeStorage`
- `redmine_url` — Redmine server URL
- `git_repo_path` — Default git repository path
- `employee_name` / `user_name` — For report headers

#### `schema_version`
| Column | Type | Notes |
|---|---|---|
| `version` | INTEGER | PRIMARY KEY, migration number |
| `appliedAt` | TEXT | ISO 8601 |

---

## 5. IPC Channel Registry

All IPC communication flows through `ipcMain.handle()` ↔ `ipcRenderer.invoke()` via the preload bridge.

### Database Channels
| Channel | Handler | Parameters | Returns |
|---|---|---|---|
| `db:createEntry` | `db.createEntry()` | entry object | Entry (also broadcasts `entry-added` to all windows) |
| `db:getEntries` | `db.getEntries()` | — | Entry[] |
| `db:getEntriesByMonth` | `db.getEntriesByMonth()` | month, year | Entry[] |
| `db:getEntriesByDateRange` | `db.getEntriesByDateRange()` | startDate, endDate | Entry[] |
| `db:searchEntries` | `db.searchEntries()` | query, filters? | Entry[] |
| `db:updateEntry` | `db.updateEntry()` | id, updates | Entry \| null |
| `db:addDailyLog` | `db.addDailyLog()` | entryId, log | Entry (broadcasts `entry-added`) |
| `db:completeTask` | `db.completeTask()` | entryId, endDate | Entry (broadcasts `entry-added`) |
| `db:deleteEntry` | `db.deleteEntry()` | id | boolean |
| `db:getProjects` | `db.getProjects()` | — | Project[] (with repos) |
| `db:createProject` | `db.createProject()` | {name, color?} | Project |
| `db:deleteProject` | `db.deleteProject()` | id | boolean |
| `db:getProjectRepos` | `db.getProjectRepos()` | projectId? | ProjectRepo[] |
| `db:createProjectRepo` | `db.createProjectRepo()` | {projectId, name, path} | ProjectRepo |
| `db:updateProjectRepo` | `db.updateProjectRepo()` | id, updates | ProjectRepo \| null |
| `db:deleteProjectRepo` | `db.deleteProjectRepo()` | id | boolean |
| `db:getTemplates` | `db.getTemplates()` | — | Template[] |
| `db:saveTemplate` | `db.saveTemplate()` | template object | Template |
| `db:deleteTemplate` | `db.deleteTemplate()` | id | boolean |
| `db:getReports` | `db.getReports()` | — | Report[] |
| `db:saveReport` | `db.saveReport()` | report object | Report |
| `db:generateReport` | `db.generateReport()` | month, year, templateId, customPrompt?, fieldValues? | {id, month, year, content, sections, metadata} |
| `db:getAnalytics` | `db.getAnalytics()` | month, year | analytics object |
| `db:getSetting` | `db.getSetting()` | key | string \| null |
| `db:setSetting` | `db.setSetting()` | key, value | void |

### AI Channels
| Channel | Handler | Parameters | Returns |
|---|---|---|---|
| `ai:testConnection` | `aiService.testAIConnection()` | — | {success, message} |
| `ai:rewriteText` | `aiService.rewriteText()` | selectedText, instruction? | string |

### Export Channels
| Channel | Handler | Parameters | Returns |
|---|---|---|---|
| `export:docx` | `exportToDocx()` | reportTitle, sections, imagePaths?, metadata? | {success, filePath} (opens save dialog) |
| `export:pdf` | `exportToPdf()` | reportTitle, sections, metadata? | {success, filePath} (opens save dialog) |
| `export:markdown` | `exportToMarkdown()` | reportTitle, sections, metadata? | string (raw markdown) |

### Integration Channels
| Channel | Handler | Parameters | Returns |
|---|---|---|---|
| `git:fetchCommits` | `gitService.fetchRecentCommits()` | repoPath?, sinceDate? | GitCommit[] |
| `git:validate` | `gitService.validateGitRepo()` | repoPath? | {valid, currentBranch} |
| `git:analyzeCommit` | `gitService.analyzeCommit()` | commitRefOrMessage, repoPath? | GitCommitAnalysis |
| `redmine:fetchTicket` | `redmineService.fetchTicket()` | ticketId | ticket object |
| `redmine:fetchMyTickets` | `redmineService.fetchMyOpenTickets()` | — | ticket[] |
| `image:save` | `saveImageFile()` | sourcePathOrBase64 | saved file path |
| `template:importFile` | `importTemplateFile()` | — (opens file dialog) | ImportedTemplateResult \| null |

### Data Management Channels
| Channel | Handler | Parameters | Returns |
|---|---|---|---|
| `data:exportAll` | `db.exportAllData()` | — | full data object |
| `data:backup` | `db.backupData()` | — (opens save dialog) | boolean |
| `data:restore` | `db.restoreData()` | — (opens open dialog) | boolean |
| `shell:openDataFolder` | `shell.openPath()` | — | string |

### Window & System Channels
| Channel | Handler | Parameters | Returns |
|---|---|---|---|
| `toggle-overlay` | overlay toggle | — | void |
| `close-overlay` | overlay hide | — | void |
| `show-main-window` | show/focus main | — | void |
| `get-platform` | `process.platform` | — | string |
| `window-minimize` | `win.minimize()` | — | void |
| `window-maximize` | `win.maximize()` toggle | — | void |
| `window-close` | `win.close()` | — | void |
| `open-path` | `shell.openPath()` | filePath | string |
| `select-files` | open file dialog | filters? | string[] |
| `select-directory` | open directory dialog | — | string |

### Renderer Events (Main → Renderer push)
| Event | Payload | Trigger |
|---|---|---|
| `entry-added` | Entry object | After `createEntry`, `addDailyLog`, `completeTask` |

---

## 6. Preload API Contract (`window.api`)

The complete `WorkLoggerAPI` interface is defined in `src/preload.ts` and exposed via `contextBridge.exposeInMainWorld('api', api)`. The renderer accesses all main-process functionality exclusively through `window.api.*` calls.

**Type declaration:** `src/types/electron.d.ts` extends `Window` with `api: WorkLoggerAPI`.

**Event subscription pattern:** `window.api.onEntryAdded(callback)` returns an unsubscribe function for React cleanup.

---

## 7. Renderer Component Inventory

### Layout Components
| Component | File | Props/State | Notes |
|---|---|---|---|
| `App` | `renderer/App.tsx` | `showShortcutsModal` state | HashRouter root, ErrorBoundary, ToastProvider |
| `Titlebar` | `components/Titlebar.tsx` | none | Frameless: `-webkit-app-region: drag`, window controls |
| `Sidebar` | `components/Sidebar.tsx` | `onOpenShortcuts` callback | Route links with active state |

### Data Components
| Component | File | Key Props | Notes |
|---|---|---|---|
| `EntryCard` | `components/EntryCard.tsx` | `entry, project, onSelect, onEdit, onDelete` | Used in Timeline, Calendar, Dashboard lists |
| `EntryDetailModal` | `components/EntryDetailModal.tsx` | `entry, projects, isOpen, onClose, onSave, onDelete` | Full CRUD form with image upload, daily logs, git analysis |
| `ProjectsManager` | `components/ProjectsManager.tsx` | `projects, onProjectsChanged` | CRUD for projects and repo links |

### Utility Components
| Component | File | Notes |
|---|---|---|
| `ToastContext` / `ToastProvider` | `components/ToastContext.tsx` | Global context, `showToast(msg, type)` |
| `ErrorBoundary` | `components/ErrorBoundary.tsx` | Class component, catches render errors |
| `Icons` | `components/Icons.tsx` | ~15 SVG icon components (EditIcon, TrashIcon, etc.) |
| `OnboardingModal` | `components/OnboardingModal.tsx` | First-launch walkthrough |
| `KeyboardShortcutsModal` | `components/KeyboardShortcutsModal.tsx` | Shortcut cheatsheet |

### Page Components
| Page | Route | Data Source | Key Features |
|---|---|---|---|
| `Dashboard` | `/` | `getEntries`, `getProjects` | Recent entries, quick stats |
| `Timeline` | `/timeline` | `getEntries`, `getProjects` | Chronological list, pagination (`visibleCount`), filters |
| `Calendar` | `/calendar` | `getEntriesByMonth`, `getProjects` | Monthly grid, entry sidebar |
| `Search` | `/search` | `searchEntries` | Full-text search with project/tag/date/image filters |
| `ReportEditor` | `/reports` | `generateReport`, `getTemplates`, `getReports` | AI report generation, section editing, DOCX/PDF/MD export |
| `Templates` | `/templates` | `getTemplates` | Template list, import, delete |
| `TemplateDesigner` | `/templates/designer` | `saveTemplate` | Visual section/field builder |
| `Analytics` | `/analytics` | `getAnalytics` | recharts: bar, line, pie, heatmap |
| `Settings` | `/settings` | `getSetting`, `setSetting` | AI config, Git, Redmine, backup/restore |

### Overlay
| Component | File | Notes |
|---|---|---|
| `OverlayApp` | `overlay/OverlayApp.tsx` | 20+ useState hooks, full capture form, image paste/drop, git commit selection |

---

## 8. Main Process Architecture

### App Startup Sequence (`src/main/index.ts`)
1. `app.requestSingleInstanceLock()` — prevent multiple instances
2. `app.whenReady()` →
   a. Set CSP headers via `session.defaultSession.webRequest.onHeadersReceived`
   b. `registerIpcHandlers()` — register all 45+ IPC handlers
   c. `ipcMain.handle('show-main-window')` — renderer can request window show
   d. `createTray()` — system tray with context menu
   e. `createMainWindow()` — hidden BrowserWindow (`show: false`)
   f. `createOverlayWindow()` — pre-created singleton for instant overlay
   g. `registerOverlayShortcuts()` — global keyboard shortcuts

### Window Behavior
- **Main Window:** Frameless (`frame: false`), hides on close (minimize to tray), shows on `activate`/`second-instance`
- **Overlay Window:** Frameless, transparent, always-on-top, singleton pattern. Hides on blur/Escape. Pre-created for instant response.
- **Tray:** Always present. Double-click → show main window. Context menu: Quick Capture, Open, Settings, Start at Login, Quit.

### Global Shortcuts
- `CommandOrControl+Shift+Space` — Toggle overlay (primary)
- `Control+Shift+Space` (macOS only) — Toggle overlay
- `CommandOrControl+Option+Space` (macOS) / `CommandOrControl+Alt+Space` (Windows) — Toggle overlay
- `CommandOrControl+Shift+O` (macOS only) — Toggle overlay

### Renderer Keyboard Shortcuts (in `AppContent`)
- `Ctrl/Cmd+F` → Navigate to Search
- `Ctrl/Cmd+N` → Toggle overlay
- `Ctrl/Cmd+E` → Navigate to Reports
- `Ctrl/Cmd+,` → Navigate to Settings
- `?` (not in input/textarea) → Show shortcuts modal

---

## 9. Service Module Details

### AI Service (`src/main/ai/aiService.ts`)
- **Providers:** OpenAI (via `openai` SDK) and Ollama (via native `fetch`)
- **Configuration:** Read from SQLite settings on every call (no caching)
- **OpenAI client:** New instance created per-function call (not singleton)
- **Report generation pipeline:**
  1. Clean entries → remove empty fields
  2. Build context string with dates, projects, repos, commits, MRs, tickets, tags, daily logs
  3. Build system prompt with strict formatting rules (JSON response format)
  4. Call AI provider (OpenAI with `response_format: {type: 'json_object'}`, or Ollama with `format: 'json'`)
  5. Parse JSON response → map section IDs to content
  6. Fallback content for missing sections
- **Rewrite function:** Simple text rewriting with instruction (used in ReportEditor inline editing)

### Git Service (`src/main/services/gitService.ts`)
- Wraps local `git` binary via `child_process.execFile` (async, promisified)
- **Memory limits:** 4MB for git log, 2MB for name-status, 8MB for git show (patch)
- `resolveCommit()` searches last 80 commits by hash prefix or message substring match
- `analyzeCommit()` runs 3 parallel git commands: `--numstat`, `--name-status`, `--unified=20`
- Classifies files by area (UI, backend, data layer, report/export, config)
- Extracts notable added lines from patch (filters imports, comments, trivial lines)

### Redmine Service (`src/main/services/redmineService.ts`)
- Simple REST client using native `fetch`
- Reads URL and API key from SQLite settings
- Two endpoints: `fetchTicket(ticketId)` and `fetchMyOpenTickets()`

### Image Store (`src/main/services/imageStore.ts`)
- Saves images to `userData/WorkLoggerAI/images/YYYY-MM/`
- Accepts base64 data URIs or file paths
- Generates unique filenames: `img_{timestamp}_{random}.{ext}`
- **Note:** Uses synchronous fs operations (`writeFileSync`, `copyFileSync`)

### Template Importer (`src/main/services/templateImporter.ts`)
- Parses DOCX (via `mammoth.extractRawText`) and PDF (via `pdf-parse`) files
- Detects template fields from `{{placeholder}}` patterns and common labels
- Auto-generates sections from document headings or falls back to defaults
- **Note:** `pdf-parse` loaded at module level (eager), `mammoth` imported at top level

---

## 10. Export Module Details

### DOCX Exporter (`src/main/report/docxExporter.ts`)
- Builds complete `docx.Document` tree in memory
- Sections: title block, metadata fields, content sections (paragraph/bullet_list), attached images
- Images embedded via `fs.readFileSync` + `ImageRun`
- Final output via `Packer.toBuffer()` → `fs.writeFileSync()`

### PDF Exporter (`src/main/report/pdfExporter.ts`)
- Uses `pdf-lib.PDFDocument` with embedded Helvetica fonts
- Custom word-wrapping: iterates every word, measures width with `font.widthOfTextAtSize()`
- Handles automatic page breaks via `checkPageBreak()`
- Footer on all pages with generation date and page numbers
- Final output via `pdfDoc.save()` → `fs.writeFileSync()`

### Markdown Exporter (`src/main/report/markdownExporter.ts`)
- Pure string concatenation, returns raw markdown string (no file I/O)

---

## 11. Key Architectural Contracts & Rules

### 🔒 Electron Security Guidelines (STRICT)
1. **Sandboxing**: `webPreferences.sandbox` MUST remain `true` in both main window (`src/main/index.ts`) and overlay window (`src/main/overlay/overlayWindow.ts`).
2. **Context Isolation**: `contextIsolation: true` and `nodeIntegration: false` MUST be enforced.
3. **Window Open Handler**: All `window.open()` calls must return `{ action: "deny" }` and open external web links (`http(s)://`) using `shell.openExternal()`.
4. **Navigation Interception**: WebContents `will-navigate` must prevent unauthorized in-app navigation.
5. **Path Validation**: IPC handlers opening files/folders (`open-path`) MUST check `fs.existsSync()` and resolve canonical paths.

### 💾 Database & File Storage Contracts
1. **Database Path**: SQLite database MUST be placed strictly inside `app.getPath("userData")` (`worklogger-ai.db`). NEVER fall back to `process.cwd()` because Microsoft Store MSIX containers install to read-only `C:\Program Files\WindowsApps\...`.
2. **Image Storage**: Images MUST be saved inside `app.getPath("userData")/WorkLoggerAI/images/YYYY-MM/`.
3. **WAL Mode & Checkpointing**: SQLite runs in `WAL` mode. Before creating JSON data backups, execute `db.pragma("wal_checkpoint(FULL)")`.
4. **Integrity Checks**: Startup executes `PRAGMA integrity_check`.
5. **API Key Encryption**: Sensitive keys (`openai_api_key`, `redmine_api_key`) MUST be encrypted via Electron `safeStorage` before saving to SQLite `settings` table (prefixed with `enc:`).

### 📦 Packaging & Store Identity
1. **Target**: `electron-builder` targets `appx` (MSIX) for Windows dual architecture (`x64`, `arm64`).
2. **Store Identity**: Specified in `electron-builder.yml`:
   - `identityName: PrathmeshBondar.WorkLoggerAI`
   - `publisher: CN=ADD08F09-1233-4B53-A7CD-D6360531AF9D`
   - `publisherDisplayName: Prathmesh Bondar`
   - `applicationId: WorkLoggerAI`
3. **Cross-Compilation Note**: macOS cannot cross-compile Windows native C++ modules (`better-sqlite3`). Windows packages MUST be built on a Windows machine or via GitHub Actions (`.github/workflows/build-msix.yml`).

---

## 12. Development & Build Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite dev server & launch Electron in dev mode |
| `npm run build` | Build Vite renderer & compile main TS (`tsc -p tsconfig.main.json`) |
| `npm run build:main` | Compile only main process TypeScript |
| `npm run build:renderer` | Build only Vite renderer bundle |
| `npm run typecheck` | Run strict type check across renderer & main processes without emitting |
| `npm run package:win:msix` | Run full build & invoke `electron-builder --win appx` |
| `npm run lint` | Lint files using Oxlint |
| `npm run electron` | Run `electron .` directly (requires prior build) |

---

## 13. Data Flow Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     RENDERER PROCESS                         │
│  React 19 + Tailwind CSS v4 + HashRouter                    │
│                                                              │
│  Pages: Dashboard, Timeline, Calendar, Search, ReportEditor,│
│         Templates, TemplateDesigner, Analytics, Settings     │
│                                                              │
│  Components: EntryCard, EntryDetailModal, Sidebar, Titlebar,│
│              ToastContext, Icons, ProjectsManager             │
│                                                              │
│  All data access via: window.api.* (IPC invoke)             │
│  Real-time events via: window.api.onEntryAdded()            │
└────────────────────┬────────────────────────────────────────┘
                     │ contextBridge (preload.ts)
                     │ ipcRenderer.invoke() ↔ ipcMain.handle()
┌────────────────────┴────────────────────────────────────────┐
│                      MAIN PROCESS                            │
│  Electron 43+ (CommonJS)                                     │
│                                                              │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ Database  │  │ AI Service   │  │ Services             │  │
│  │ db.ts     │  │ aiService.ts │  │ gitService.ts        │  │
│  │ SQLite    │  │ OpenAI       │  │ redmineService.ts    │  │
│  │ better-   │  │ Ollama       │  │ imageStore.ts        │  │
│  │ sqlite3   │  │              │  │ templateImporter.ts  │  │
│  └──────────┘  └──────────────┘  └──────────────────────┘  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Exporters                                             │   │
│  │ docxExporter.ts (docx lib)                           │   │
│  │ pdfExporter.ts (pdf-lib)                             │   │
│  │ markdownExporter.ts (plain strings)                  │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Windows: mainWindow (hidden BrowserWindow)            │   │
│  │          overlayWindow (frameless, transparent)        │   │
│  │          tray (system tray, always visible)           │   │
│  └──────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

---

## 14. Guidelines for AI Code Modifications

### General Rules
- **Preserve Security Configuration**: Do not disable `sandbox`, `contextIsolation`, or process crash handlers.
- **Maintain Type Safety**: Always update both `src/preload.ts` (`WorkLoggerAPI` interface) and `src/main/ipc/handlers.ts` when adding new IPC channels. Also update `src/types/electron.d.ts` if the `Window` interface changes.
- **Strict Null Checks**: Main process uses `strict: true` in `tsconfig.main.json`. Ensure Electron dialog calls check window instance nullability (`window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options)`).
- **UI Styling**: Uses Tailwind CSS v4 in `src/index.css` / `src/renderer/index.css`. Keep frameless window controls (`Titlebar.tsx`) styled with `-webkit-app-region: drag` and `no-drag`.
- **CommonJS Main Process**: Main process files use CommonJS (`require`/`module.exports` patterns). TypeScript compiles to CommonJS via `tsconfig.main.json`.
- **ESNext Renderer**: Renderer uses ESModule imports. Vite handles bundling.

### Adding a New IPC Channel
1. Add handler in `src/main/ipc/handlers.ts` via `ipcMain.handle('channel-name', async (event, ...args) => { ... })`
2. Add method to `WorkLoggerAPI` interface in `src/preload.ts`
3. Add implementation to `api` object in `src/preload.ts`: `channelName: (...args) => ipcRenderer.invoke('channel-name', ...args)`
4. TypeScript will enforce the renderer can only call methods defined in `WorkLoggerAPI`

### Adding a New Page
1. Create component in `src/renderer/pages/NewPage.tsx`
2. Add route in `src/renderer/App.tsx` inside `<Routes>`
3. Add navigation link in `src/renderer/components/Sidebar.tsx`
4. Add keyboard shortcut if needed in `AppContent` useEffect

### Adding a New Database Table
1. Add `CREATE TABLE IF NOT EXISTS` in `initTables()` in `src/main/database/db.ts`
2. Add migration in `runMigrations()` if altering existing schema
3. Add CRUD functions as exported functions in `db.ts`
4. Add IPC handlers, preload methods (see "Adding a New IPC Channel")

### Entry Broadcast Pattern
When creating or modifying entries, broadcast to all windows:
```typescript
BrowserWindow.getAllWindows().forEach((win) => {
  if (!win.isDestroyed()) {
    win.webContents.send('entry-added', updatedEntry);
  }
});
```
Renderer subscribes in React: `window.api.onEntryAdded(callback)` returns cleanup function.

---

## 15. Known Patterns & Conventions

- **UUID Generation**: `crypto.randomUUID()` for all IDs
- **Date Format**: ISO 8601 strings (`YYYY-MM-DDTHH:mm:ss.sssZ` for timestamps, `YYYY-MM-DD` for dates)
- **JSON Storage in SQLite**: Arrays and objects stored as JSON strings in TEXT columns, parsed with `parseJsonArray()` helper
- **Entry Normalization**: All entry rows pass through `normalizeEntryRow()` which handles null fields and JSON parsing
- **Template Field Resolution**: `resolveTemplateFields()` merges default values with user-provided values; `applyTemplateFieldsToText()` replaces `{{placeholder}}` patterns
- **Error Handling**: `process.on('uncaughtException')` and `process.on('unhandledRejection')` catch all unhandled errors
- **Single Instance Lock**: `app.requestSingleInstanceLock()` prevents multiple app instances
- **Tray-First Architecture**: App starts hidden, lives in system tray, shows main window on demand

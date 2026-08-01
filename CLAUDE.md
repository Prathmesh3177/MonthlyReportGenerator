# CLAUDE.md — Project Guidelines & Architecture for WorkLogger AI

This project uses **AGENTS.md** as the central, authoritative reference for complete technical architecture. Read AGENTS.md first for the full picture. This file provides a condensed quick-reference for Claude Code / Claude Desktop.

---

## Quick Context Checklist

- **App Name:** WorkLogger AI (`PrathmeshBondar.WorkLoggerAI`)
- **Store ID:** `9PHLLDDN3RTL`
- **Main Entrypoint:** `src/main/index.ts` (Electron 43+, `sandbox: true`, `contextIsolation: true`, CommonJS)
- **Renderer Entrypoint:** `src/renderer/App.tsx` (React 19, HashRouter, Tailwind CSS v4, ESNext via Vite 8)
- **Database:** SQLite (`better-sqlite3`, WAL mode) at `app.getPath("userData")/worklogger-ai.db`
- **Preload API:** `src/preload.ts` — `WorkLoggerAPI` contract exposed to renderer as `window.api`
- **Type Declaration:** `src/types/electron.d.ts` extends `Window` with `api: WorkLoggerAPI`
- **Packaging:** `electron-builder` targeting Windows Store AppX/MSIX (`electron-builder.yml`)
- **AI Providers:** OpenAI SDK (`openai` package) + Ollama (native `fetch`) in `src/main/ai/aiService.ts`

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server (Vite + Electron concurrent) |
| `npm run build` | Production build (renderer + main) |
| `npm run typecheck` | Strict type check without emit |
| `npm run lint` | Lint via Oxlint |
| `npm run package:win:msix` | Build + package MSIX for Windows Store |

## Architecture Summary

```
Renderer (React 19 + Tailwind v4)
  → window.api.* (contextBridge)
  → ipcRenderer.invoke()
  ↕
Main Process (Electron 43, CommonJS)
  → ipc/handlers.ts (45+ handlers)
  → database/db.ts (SQLite, 1217 lines, 6 tables)
  → ai/aiService.ts (OpenAI + Ollama)
  → services/ (git, redmine, imageStore, templateImporter)
  → report/ (docxExporter, pdfExporter, markdownExporter)
```

## Database Tables (SQLite, WAL mode)

| Table | Purpose | Key Columns |
|---|---|---|
| `projects` | Project definitions | id, name, color, createdAt |
| `project_repos` | Git repo links per project | id, projectId (FK), name, path |
| `entries` | Work log entries | id, projectId (FK), date, startDate, endDate, status, title, description, commitMessage, mrDescription, redmineTicket, gitRepoId/Name/Path, imagePaths (JSON), tags (JSON), dailyLogs (JSON) |
| `templates` | Report templates | id, name, structure (JSON), fields (JSON) |
| `reports` | Generated reports | id, month, year, content (JSON), outputPath |
| `settings` | Key-value config | key (PK), value (encrypted for API keys via `safeStorage`) |
| `schema_version` | Migration tracking | version (PK), appliedAt |

**Schema version:** 2. Migrations in `runMigrations()` inside `db.ts`.

## Key Settings Keys

`ai_provider`, `openai_api_key` (encrypted), `openai_model`, `ollama_model`, `ollama_host`, `redmine_api_key` (encrypted), `redmine_url`, `git_repo_path`, `employee_name`, `user_name`

## Renderer Pages (HashRouter)

| Route | Page | Data Source |
|---|---|---|
| `/` | Dashboard | `getEntries`, `getProjects` |
| `/timeline` | Timeline | `getEntries`, `getProjects` (paginated) |
| `/calendar` | Calendar | `getEntriesByMonth`, `getProjects` |
| `/search` | Search | `searchEntries` with filters |
| `/reports` | ReportEditor | `generateReport`, `getTemplates`, `getReports` |
| `/templates` | Templates | `getTemplates` |
| `/templates/designer` | TemplateDesigner | `saveTemplate` |
| `/analytics` | Analytics | `getAnalytics` (recharts) |
| `/settings` | Settings | `getSetting`, `setSetting` |

## Key Components

- **EntryCard** — Rendered in lists (Timeline, Calendar, Dashboard). Props: `entry, project, onSelect, onEdit, onDelete`
- **EntryDetailModal** — Full CRUD form with image upload, daily logs, git commit analysis
- **OverlayApp** — Quick capture overlay (37KB, 20+ useState hooks). Frameless, transparent, always-on-top
- **Sidebar** — Navigation links with active route highlighting
- **Titlebar** — Frameless window controls (`-webkit-app-region: drag`)
- **ToastContext** — Global toast notification system via React Context

## Security Rules (NON-NEGOTIABLE)

1. `sandbox: true` — NEVER disable
2. `contextIsolation: true` — NEVER disable
3. `nodeIntegration: false` — NEVER enable
4. Database at `app.getPath("userData")` — NEVER use `process.cwd()`
5. API keys encrypted via `safeStorage` — NEVER store plaintext
6. `window.open()` → `{ action: "deny" }`, external links via `shell.openExternal()`

## Adding New IPC Channels (Checklist)

1. `src/main/ipc/handlers.ts` — Add `ipcMain.handle('channel-name', ...)`
2. `src/preload.ts` — Add method to `WorkLoggerAPI` interface AND `api` object
3. `src/types/electron.d.ts` — Update if `Window.api` shape changes
4. Renderer — Call via `window.api.newMethod()`

## Entry Broadcast Pattern

After entry mutations, broadcast to all windows:
```typescript
BrowserWindow.getAllWindows().forEach((win) => {
  if (!win.isDestroyed()) {
    win.webContents.send('entry-added', entry);
  }
});
```

## Key Conventions

- UUIDs via `crypto.randomUUID()`
- Dates: ISO 8601 (`YYYY-MM-DD` for dates, full ISO for timestamps)
- JSON arrays stored as TEXT in SQLite, parsed with `parseJsonArray()` helper
- All entry rows normalized through `normalizeEntryRow()` before returning
- CommonJS in main process, ESNext in renderer
- Single instance lock via `app.requestSingleInstanceLock()`
- Tray-first: app starts hidden, lives in system tray

For complete details, read [AGENTS.md](./AGENTS.md).

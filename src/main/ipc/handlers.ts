import { ipcMain, dialog, BrowserWindow, shell, app } from 'electron';
import path from 'path';
import fs from 'fs';
import * as db from '../database/db';
import * as aiService from '../ai/aiService';
import { exportToDocx } from '../report/docxExporter';
import { exportToPdf } from '../report/pdfExporter';
import { exportToMarkdown } from '../report/markdownExporter';
import * as gitService from '../services/gitService';
import * as redmineService from '../services/redmineService';
import { saveImageFile } from '../services/imageStore';
import { importTemplateFile } from '../services/templateImporter';

export function registerIpcHandlers(options?: {
  toggleOverlay?: () => void;
  closeOverlay?: () => void;
}) {
  // --- Database IPC Handlers ---
  ipcMain.handle('db:createEntry', async (_event, entry) => {
    const created = db.createEntry(entry);
    BrowserWindow.getAllWindows().forEach((win) => {
      if (!win.isDestroyed()) {
        win.webContents.send('entry-added', created);
      }
    });
    return created;
  });

  ipcMain.handle('db:getEntries', async () => {
    return db.getEntries();
  });

  ipcMain.handle('db:getEntriesByMonth', async (_event, month: number, year: number) => {
    return db.getEntriesByMonth(month, year);
  });

  ipcMain.handle('db:getEntriesByDateRange', async (_event, startDate: string, endDate: string) => {
    return db.getEntriesByDateRange(startDate, endDate);
  });

  ipcMain.handle('db:searchEntries', async (_event, query: string, filters?: db.SearchFilters) => {
    return db.searchEntries(query, filters);
  });

  ipcMain.handle('db:updateEntry', async (_event, id: string, updates: Partial<db.Entry>) => {
    return db.updateEntry(id, updates);
  });

  ipcMain.handle('db:addDailyLog', async (_event, entryId: string, log: { date: string; note: string }) => {
    const updated = db.addDailyLog(entryId, log);
    if (updated) {
      BrowserWindow.getAllWindows().forEach((win) => {
        if (!win.isDestroyed()) {
          win.webContents.send('entry-added', updated);
        }
      });
    }
    return updated;
  });

  ipcMain.handle('db:completeTask', async (_event, entryId: string, endDate: string) => {
    const updated = db.completeTask(entryId, endDate);
    if (updated) {
      BrowserWindow.getAllWindows().forEach((win) => {
        if (!win.isDestroyed()) {
          win.webContents.send('entry-added', updated);
        }
      });
    }
    return updated;
  });

  ipcMain.handle('db:deleteEntry', async (_event, id: string) => {
    return db.deleteEntry(id);
  });

  ipcMain.handle('db:getProjects', async () => {
    return db.getProjects();
  });

  ipcMain.handle('db:createProject', async (_event, project: { name: string; color?: string }) => {
    return db.createProject(project);
  });

  ipcMain.handle('db:deleteProject', async (_event, id: string) => {
    return db.deleteProject(id);
  });

  ipcMain.handle('db:getProjectRepos', async (_event, projectId?: string) => {
    return db.getProjectRepos(projectId);
  });

  ipcMain.handle('db:createProjectRepo', async (_event, repo: { projectId: string; name: string; path: string }) => {
    return db.createProjectRepo(repo);
  });

  ipcMain.handle('db:updateProjectRepo', async (_event, id: string, updates: { name?: string; path?: string }) => {
    return db.updateProjectRepo(id, updates);
  });

  ipcMain.handle('db:deleteProjectRepo', async (_event, id: string) => {
    return db.deleteProjectRepo(id);
  });

  ipcMain.handle('db:getTemplates', async () => {
    return db.getTemplates();
  });

  ipcMain.handle('db:saveTemplate', async (_event, template: { id?: string; name: string; structure: any; fields?: db.TemplateField[] }) => {
    return db.saveTemplate(template);
  });

  ipcMain.handle('db:deleteTemplate', async (_event, id: string) => {
    return db.deleteTemplate(id);
  });

  ipcMain.handle('db:getReports', async () => {
    return db.getReports();
  });

  ipcMain.handle('db:saveReport', async (_event, report: { id?: string; month: number; year: number; content: string; outputPath?: string }) => {
    return db.saveReport(report);
  });

  ipcMain.handle('db:generateReport', async (_event, month: number, year: number, templateId: string, customPrompt?: string, fieldValues?: Record<string, string>) => {
    return db.generateReport(month, year, templateId, customPrompt, fieldValues);
  });

  ipcMain.handle('template:importFile', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.OpenDialogOptions = {
      title: 'Import Report Template',
      properties: ['openFile'],
      filters: [
        { name: 'Report Templates', extensions: ['pdf', 'docx'] },
        { name: 'PDF', extensions: ['pdf'] },
        { name: 'Word Document', extensions: ['docx'] }
      ]
    };
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return importTemplateFile(result.filePaths[0]);
  });

  ipcMain.handle('db:getAnalytics', async (_event, month: number, year: number) => {
    return db.getAnalytics(month, year);
  });

  ipcMain.handle('db:getSetting', async (_event, key: string) => {
    return db.getSetting(key);
  });

  ipcMain.handle('db:setSetting', async (_event, key: string, value: string) => {
    return db.setSetting(key, value);
  });

  // --- AI Service Handlers ---
  ipcMain.handle('ai:testConnection', async () => {
    return aiService.testAIConnection();
  });

  ipcMain.handle('ai:rewriteText', async (_event, selectedText: string, instruction?: string) => {
    return aiService.rewriteText(selectedText, instruction);
  });

  // --- Exporters IPC Handlers ---
  ipcMain.handle('export:docx', async (event, reportTitle: string, sections: any[], imagePaths?: string[], metadata?: any) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.SaveDialogOptions = {
      title: 'Export Report as DOCX',
      defaultPath: `${reportTitle.replace(/\s+/g, '_')}.docx`,
      filters: [{ name: 'Word Document', extensions: ['docx'] }]
    };
    const result = window
      ? await dialog.showSaveDialog(window, options)
      : await dialog.showSaveDialog(options);

    if (result.canceled || !result.filePath) {
      return { success: false, filePath: '' };
    }

    await exportToDocx(reportTitle, sections, result.filePath, imagePaths || [], metadata);
    return { success: true, filePath: result.filePath };
  });

  ipcMain.handle('export:pdf', async (event, reportTitle: string, sections: any[], metadata?: any) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.SaveDialogOptions = {
      title: 'Export Report as PDF',
      defaultPath: `${reportTitle.replace(/\s+/g, '_')}.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
    };
    const result = window
      ? await dialog.showSaveDialog(window, options)
      : await dialog.showSaveDialog(options);

    if (result.canceled || !result.filePath) {
      return { success: false, filePath: '' };
    }

    await exportToPdf(reportTitle, sections, result.filePath, metadata);
    return { success: true, filePath: result.filePath };
  });

  ipcMain.handle('export:markdown', async (_event, reportTitle: string, sections: any[], metadata?: any) => {
    return exportToMarkdown(reportTitle, sections, metadata);
  });

  // --- Git Service Handlers ---
  ipcMain.handle('git:fetchCommits', async (_event, repoPath?: string, sinceDate?: string) => {
    const targetPath = repoPath || db.getSetting('git_repo_path') || '';
    return gitService.fetchRecentCommits(targetPath, sinceDate);
  });

  ipcMain.handle('git:validate', async (_event, repoPath?: string) => {
    const targetPath = repoPath || db.getSetting('git_repo_path') || '';
    return gitService.validateGitRepo(targetPath);
  });

  ipcMain.handle('git:analyzeCommit', async (_event, commitRefOrMessage: string, repoPath?: string) => {
    const targetPath = repoPath || db.getSetting('git_repo_path') || '';
    return gitService.analyzeCommit(targetPath, commitRefOrMessage);
  });

  // --- Redmine Service Handlers ---
  ipcMain.handle('redmine:fetchTicket', async (_event, ticketId: string) => {
    return redmineService.fetchTicket(ticketId);
  });

  ipcMain.handle('redmine:fetchMyTickets', async () => {
    return redmineService.fetchMyOpenTickets();
  });

  // --- Image Storage Handler ---
  ipcMain.handle('image:save', async (_event, sourcePathOrBase64: string) => {
    return saveImageFile(sourcePathOrBase64);
  });

  // --- Data & Backup Handlers ---
  ipcMain.handle('data:exportAll', async () => {
    return db.exportAllData();
  });

  ipcMain.handle('data:backup', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.SaveDialogOptions = {
      title: 'Backup WorkLogger AI Data Archive',
      defaultPath: `WorkLogger_AI_Backup_${new Date().toISOString().split('T')[0]}.json`,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }]
    };
    const result = window
      ? await dialog.showSaveDialog(window, options)
      : await dialog.showSaveDialog(options);

    if (result.canceled || !result.filePath) {
      return false;
    }

    return db.backupData(result.filePath);
  });

  ipcMain.handle('data:restore', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.OpenDialogOptions = {
      title: 'Restore WorkLogger AI Data Archive',
      properties: ['openFile'],
      filters: [{ name: 'JSON Backup', extensions: ['json'] }]
    };
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return false;
    }

    return db.restoreData(result.filePaths[0]);
  });

  ipcMain.handle('shell:openDataFolder', async () => {
    if (!app || typeof app.getPath !== 'function') return '';
    const userDataPath = app.getPath('userData');
    return shell.openPath(userDataPath);
  });

  // --- Window & Overlay Control IPC Handlers ---
  ipcMain.handle('toggle-overlay', async () => {
    if (options?.toggleOverlay) {
      options.toggleOverlay();
    }
  });

  ipcMain.handle('close-overlay', async () => {
    if (options?.closeOverlay) {
      options.closeOverlay();
    }
  });

  ipcMain.handle('get-platform', async () => {
    return process.platform;
  });

  ipcMain.handle('window-minimize', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    win?.minimize();
  });

  ipcMain.handle('window-maximize', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win?.isMaximized()) {
      win.unmaximize();
    } else {
      win?.maximize();
    }
  });

  ipcMain.handle('window-close', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    win?.close();
  });

  ipcMain.handle('open-path', async (_event, filePath: string) => {
    if (!filePath || typeof filePath !== 'string') return '';
    const resolvedPath = path.resolve(filePath);
    if (fs.existsSync(resolvedPath)) {
      return shell.openPath(resolvedPath);
    }
    return 'Path does not exist';
  });

  ipcMain.handle('select-files', async (event, filters?: Electron.FileFilter[]) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const dialogOptions: Electron.OpenDialogOptions = {
      properties: ['openFile', 'multiSelections'],
      filters: filters || [
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }
      ]
    };
    const result = window
      ? await dialog.showOpenDialog(window, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions);
    if (result.canceled) {
      return [];
    }
    return result.filePaths;
  });

  ipcMain.handle('select-directory', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const dialogOptions: Electron.OpenDialogOptions = {
      properties: ['openDirectory'],
      title: 'Select Git Repository Folder'
    };
    const result = window
      ? await dialog.showOpenDialog(window, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions);
    if (result.canceled || result.filePaths.length === 0) {
      return '';
    }
    return result.filePaths[0];
  });
}

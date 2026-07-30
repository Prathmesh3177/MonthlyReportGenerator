import { contextBridge, ipcRenderer } from 'electron';

export interface SearchFilters {
  projectId?: string;
  tag?: string;
  startDate?: string;
  endDate?: string;
  hasImage?: boolean;
}

export interface WorkLoggerAPI {
  // Database API
  createEntry: (entry: {
    projectId?: string;
    date?: string;
    title?: string;
    description?: string;
    commitMessage?: string;
    mrDescription?: string;
    redmineTicket?: string;
    imagePaths?: string[];
    tags?: string[];
  }) => Promise<any>;
  getEntries: () => Promise<any[]>;
  getEntriesByMonth: (month: number, year: number) => Promise<any[]>;
  getEntriesByDateRange: (startDate: string, endDate: string) => Promise<any[]>;
  searchEntries: (query: string, filters?: SearchFilters) => Promise<any[]>;
  updateEntry: (id: string, updates: any) => Promise<any>;
  deleteEntry: (id: string) => Promise<boolean>;
  getProjects: () => Promise<any[]>;
  createProject: (project: { name: string; color?: string }) => Promise<any>;
  deleteProject: (id: string) => Promise<boolean>;
  getTemplates: () => Promise<any[]>;
  saveTemplate: (template: { id?: string; name: string; structure: any }) => Promise<any>;
  deleteTemplate: (id: string) => Promise<boolean>;
  getReports: () => Promise<any[]>;
  saveReport: (report: { id?: string; month: number; year: number; content: string; outputPath?: string }) => Promise<any>;
  generateReport: (month: number, year: number, templateId: string, customPrompt?: string) => Promise<any>;
  getAnalytics: (month: number, year: number) => Promise<any>;
  getSetting: (key: string) => Promise<string | null>;
  setSetting: (key: string, value: string) => Promise<void>;

  // AI & Data API
  testAIConnection: () => Promise<{ success: boolean; message: string }>;
  rewriteText: (selectedText: string, instruction?: string) => Promise<string>;
  exportAllData: () => Promise<any>;
  backupData: () => Promise<boolean>;
  restoreData: () => Promise<boolean>;
  openDataFolder: () => Promise<string>;

  // Exporters API
  exportDocx: (reportTitle: string, sections: any[], imagePaths?: string[]) => Promise<{ success: boolean; filePath: string }>;
  exportPdf: (reportTitle: string, sections: any[]) => Promise<{ success: boolean; filePath: string }>;
  exportMarkdown: (reportTitle: string, sections: any[]) => Promise<string>;

  // Integrations API
  fetchGitCommits: (repoPath?: string, sinceDate?: string) => Promise<any[]>;
  validateGitRepo: (repoPath?: string) => Promise<{ valid: boolean; currentBranch: string }>;
  fetchRedmineTicket: (ticketId: string) => Promise<any>;
  fetchMyRedmineTickets: () => Promise<any[]>;
  saveImage: (sourcePathOrBase64: string) => Promise<string>;

  // App & Overlay Controls
  toggleOverlay: () => Promise<void>;
  closeOverlay: () => Promise<void>;
  getPlatform: () => Promise<string>;
  selectFiles: (filters?: { name: string; extensions: string[] }[]) => Promise<string[]>;
  openPath: (filePath: string) => Promise<string>;

  // Window Controls
  minimize: () => Promise<void>;
  maximize: () => Promise<void>;
  closeWindow: () => Promise<void>;

  // Event Listeners
  onEntryAdded: (callback: (entry: any) => void) => () => void;
}

const api: WorkLoggerAPI = {
  createEntry: (entry) => ipcRenderer.invoke('db:createEntry', entry),
  getEntries: () => ipcRenderer.invoke('db:getEntries'),
  getEntriesByMonth: (month, year) => ipcRenderer.invoke('db:getEntriesByMonth', month, year),
  getEntriesByDateRange: (startDate, endDate) => ipcRenderer.invoke('db:getEntriesByDateRange', startDate, endDate),
  searchEntries: (query, filters) => ipcRenderer.invoke('db:searchEntries', query, filters),
  updateEntry: (id, updates) => ipcRenderer.invoke('db:updateEntry', id, updates),
  deleteEntry: (id) => ipcRenderer.invoke('db:deleteEntry', id),
  getProjects: () => ipcRenderer.invoke('db:getProjects'),
  createProject: (project) => ipcRenderer.invoke('db:createProject', project),
  deleteProject: (id) => ipcRenderer.invoke('db:deleteProject', id),
  getTemplates: () => ipcRenderer.invoke('db:getTemplates'),
  saveTemplate: (template) => ipcRenderer.invoke('db:saveTemplate', template),
  deleteTemplate: (id) => ipcRenderer.invoke('db:deleteTemplate', id),
  getReports: () => ipcRenderer.invoke('db:getReports'),
  saveReport: (report) => ipcRenderer.invoke('db:saveReport', report),
  generateReport: (month, year, templateId, customPrompt) =>
    ipcRenderer.invoke('db:generateReport', month, year, templateId, customPrompt),
  getAnalytics: (month, year) => ipcRenderer.invoke('db:getAnalytics', month, year),
  getSetting: (key) => ipcRenderer.invoke('db:getSetting', key),
  setSetting: (key, value) => ipcRenderer.invoke('db:setSetting', key, value),

  testAIConnection: () => ipcRenderer.invoke('ai:testConnection'),
  rewriteText: (selectedText, instruction) => ipcRenderer.invoke('ai:rewriteText', selectedText, instruction),
  exportAllData: () => ipcRenderer.invoke('data:exportAll'),
  backupData: () => ipcRenderer.invoke('data:backup'),
  restoreData: () => ipcRenderer.invoke('data:restore'),
  openDataFolder: () => ipcRenderer.invoke('shell:openDataFolder'),

  exportDocx: (reportTitle, sections, imagePaths) => ipcRenderer.invoke('export:docx', reportTitle, sections, imagePaths),
  exportPdf: (reportTitle, sections) => ipcRenderer.invoke('export:pdf', reportTitle, sections),
  exportMarkdown: (reportTitle, sections) => ipcRenderer.invoke('export:markdown', reportTitle, sections),

  fetchGitCommits: (repoPath, sinceDate) => ipcRenderer.invoke('git:fetchCommits', repoPath, sinceDate),
  validateGitRepo: (repoPath) => ipcRenderer.invoke('git:validate', repoPath),
  fetchRedmineTicket: (ticketId) => ipcRenderer.invoke('redmine:fetchTicket', ticketId),
  fetchMyRedmineTickets: () => ipcRenderer.invoke('redmine:fetchMyTickets'),
  saveImage: (sourcePathOrBase64) => ipcRenderer.invoke('image:save', sourcePathOrBase64),

  toggleOverlay: () => ipcRenderer.invoke('toggle-overlay'),
  closeOverlay: () => ipcRenderer.invoke('close-overlay'),
  getPlatform: () => ipcRenderer.invoke('get-platform'),
  selectFiles: (filters) => ipcRenderer.invoke('select-files', filters),
  openPath: (filePath) => ipcRenderer.invoke('open-path', filePath),

  minimize: () => ipcRenderer.invoke('window-minimize'),
  maximize: () => ipcRenderer.invoke('window-maximize'),
  closeWindow: () => ipcRenderer.invoke('window-close'),

  onEntryAdded: (callback) => {
    const subscription = (_event: any, data: any) => callback(data);
    ipcRenderer.on('entry-added', subscription);
    return () => {
      ipcRenderer.removeListener('entry-added', subscription);
    };
  }
};

contextBridge.exposeInMainWorld('api', api);

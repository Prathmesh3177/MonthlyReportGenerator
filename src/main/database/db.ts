import Database from 'better-sqlite3';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { app, safeStorage } from 'electron';
import * as aiService from '../ai/aiService';

export interface Project {
  id: string;
  name: string;
  color: string;
  createdAt: string;
  repos?: ProjectRepo[];
}

export interface ProjectRepo {
  id: string;
  projectId: string;
  name: string;
  path: string;
  createdAt: string;
}

export interface Entry {
  id: string;
  projectId: string;
  date: string;
  startDate: string;
  endDate: string;
  status: 'in_progress' | 'completed';
  title: string;
  description: string;
  commitMessage: string;
  mrDescription: string;
  redmineTicket: string;
  gitRepoId: string;
  gitRepoName: string;
  gitRepoPath: string;
  imagePaths: string[];
  tags: string[];
  dailyLogs: { date: string; note: string; createdAt: string }[];
  createdAt: string;
}

export interface Template {
  id: string;
  name: string;
  structure: any;
  fields: TemplateField[];
}

export interface TemplateField {
  id: string;
  label: string;
  type: 'text' | 'date' | 'textarea';
  defaultValue: string;
  required?: boolean;
}

export interface ResolvedTemplateField extends TemplateField {
  value: string;
}

export interface Report {
  id: string;
  month: number;
  year: number;
  content: string;
  outputPath?: string;
  createdAt: string;
}

export interface SearchFilters {
  projectId?: string;
  tag?: string;
  startDate?: string;
  endDate?: string;
  hasImage?: boolean;
}

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!dbInstance) {
    let dbPath: string;
    if (app && typeof app.getPath === 'function') {
      const userData = app.getPath('userData');
      if (!fs.existsSync(userData)) {
        fs.mkdirSync(userData, { recursive: true });
      }
      dbPath = path.join(userData, 'worklogger-ai.db');
    } else {
      throw new Error('Electron app.getPath("userData") is unavailable.');
    }

    dbInstance = new Database(dbPath);
    dbInstance.pragma('journal_mode = WAL');
    dbInstance.pragma('synchronous = NORMAL');

    try {
      const check = dbInstance.pragma('integrity_check') as any[];
      if (check && check[0] && check[0].integrity_check !== 'ok') {
        console.error('[DB] Integrity check failed:', check);
      }
    } catch (err) {
      console.warn('[DB] Integrity check warning:', err);
    }

    initTables(dbInstance);
  }
  return dbInstance;
}

function initTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#6ee7b7',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_repos (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      date TEXT NOT NULL,
      startDate TEXT,
      endDate TEXT,
      status TEXT DEFAULT 'completed',
      title TEXT DEFAULT '',
      description TEXT DEFAULT '',
      commitMessage TEXT DEFAULT '',
      mrDescription TEXT DEFAULT '',
      redmineTicket TEXT DEFAULT '',
      gitRepoId TEXT DEFAULT '',
      gitRepoName TEXT DEFAULT '',
      gitRepoPath TEXT DEFAULT '',
      imagePaths TEXT DEFAULT '[]',
      tags TEXT DEFAULT '[]',
      dailyLogs TEXT DEFAULT '[]',
      createdAt TEXT NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      structure TEXT NOT NULL DEFAULT '{}',
      fields TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      content TEXT NOT NULL,
      outputPath TEXT DEFAULT '',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER PRIMARY KEY,
      appliedAt TEXT NOT NULL
    );

    -- SQLite Indexes for performance
    CREATE INDEX IF NOT EXISTS idx_entries_date ON entries(date);
    CREATE INDEX IF NOT EXISTS idx_entries_startDate ON entries(startDate);
    CREATE INDEX IF NOT EXISTS idx_entries_endDate ON entries(endDate);
    CREATE INDEX IF NOT EXISTS idx_entries_status ON entries(status);
    CREATE INDEX IF NOT EXISTS idx_entries_projectId ON entries(projectId);
    CREATE INDEX IF NOT EXISTS idx_project_repos_projectId ON project_repos(projectId);
  `);

  runMigrations(db);

  // Seed default project "General" if no projects exist
  const countStmt = db.prepare('SELECT COUNT(*) as count FROM projects');
  const result = countStmt.get() as { count: number };
  if (result.count === 0) {
    const seedStmt = db.prepare(
      'INSERT INTO projects (id, name, color, createdAt) VALUES (?, ?, ?, ?)'
    );
    seedStmt.run(
      'general-default',
      'General',
      '#6ee7b7',
      new Date().toISOString()
    );
  }

  // Seed 3 built-in templates if templates table is empty
  const tplCountStmt = db.prepare('SELECT COUNT(*) as count FROM templates');
  const tplResult = tplCountStmt.get() as { count: number };
  if (tplResult.count === 0) {
    const seedTpl = db.prepare(
      'INSERT INTO templates (id, name, structure, fields) VALUES (?, ?, ?, ?)'
    );

    seedTpl.run(
      'tpl-mkcl-standard',
      'MKCL Monthly Report',
      JSON.stringify({
        name: 'MKCL Monthly Report',
        sections: [
          { id: 'summary', label: 'Summary', placeholder: '{{AI_SUMMARY}}', type: 'paragraph' },
          { id: 'contributions', label: 'Major Contributions', placeholder: '{{AI_CONTRIBUTIONS}}', type: 'bullet_list' },
          { id: 'challenges', label: 'Challenges', placeholder: '{{AI_CHALLENGES}}', type: 'paragraph' },
          { id: 'achievements', label: 'Achievements', placeholder: '{{AI_ACHIEVEMENTS}}', type: 'bullet_list' },
          { id: 'conclusion', label: 'Conclusion', placeholder: '{{AI_CONCLUSION}}', type: 'paragraph' }
        ],
        headerFields: { title: 'Monthly Report', includeEmployee: true, includeMonth: true, includeLogo: false },
        style: 'professional'
      }),
      JSON.stringify(defaultTemplateFields())
    );

    seedTpl.run(
      'tpl-simple-table',
      'Simple Table Format',
      JSON.stringify({
        name: 'Simple Table Format',
        sections: [
          { id: 'overview', label: 'Overview', placeholder: '{{AI_SUMMARY}}', type: 'paragraph' },
          { id: 'task_table', label: 'Task Progress Table', placeholder: '{{AI_CONTRIBUTIONS}}', type: 'table' },
          { id: 'remarks', label: 'Remarks', placeholder: '{{AI_CONCLUSION}}', type: 'paragraph' }
        ],
        headerFields: { title: 'Task Report', includeEmployee: true, includeMonth: true, includeLogo: false },
        style: 'compact'
      }),
      JSON.stringify(defaultTemplateFields())
    );

    seedTpl.run(
      'tpl-gov-style',
      'Government Style',
      JSON.stringify({
        name: 'Government Style',
        sections: [
          { id: 'objectives', label: 'Objectives & Mandates', placeholder: '{{AI_SUMMARY}}', type: 'paragraph' },
          { id: 'progress', label: 'Progress Report', placeholder: '{{AI_CONTRIBUTIONS}}', type: 'bullet_list' },
          { id: 'photos', label: 'Site / Task Photos', placeholder: '{{AI_IMAGES}}', type: 'image_grid' },
          { id: 'remarks', label: 'Official Remarks', placeholder: '{{AI_CONCLUSION}}', type: 'paragraph' }
        ],
        headerFields: { title: 'Monthly Performance Report', includeEmployee: true, includeMonth: true, includeLogo: true },
        style: 'government'
      }),
      JSON.stringify(defaultTemplateFields())
    );
  }
}

function runMigrations(db: Database.Database): void {
  const hasColumn = (table: string, column: string) => {
    const rows = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    return rows.some((row) => row.name === column);
  };

  const migrationOneApplied = db.prepare('SELECT version FROM schema_version WHERE version = 1').get();
  if (!migrationOneApplied) {
    const tx = db.transaction(() => {
      if (!hasColumn('entries', 'startDate')) {
        db.exec('ALTER TABLE entries ADD COLUMN startDate TEXT');
      }
      if (!hasColumn('entries', 'endDate')) {
        db.exec('ALTER TABLE entries ADD COLUMN endDate TEXT');
      }
      if (!hasColumn('entries', 'status')) {
        db.exec("ALTER TABLE entries ADD COLUMN status TEXT DEFAULT 'completed'");
      }
      if (!hasColumn('entries', 'dailyLogs')) {
        db.exec("ALTER TABLE entries ADD COLUMN dailyLogs TEXT DEFAULT '[]'");
      }
      if (!hasColumn('templates', 'fields')) {
        db.exec("ALTER TABLE templates ADD COLUMN fields TEXT NOT NULL DEFAULT '[]'");
      }

      db.exec(`
        UPDATE entries
        SET
          startDate = COALESCE(startDate, date),
          endDate = COALESCE(endDate, date),
          status = COALESCE(status, 'completed'),
          dailyLogs = COALESCE(dailyLogs, '[]')
      `);

      db.prepare('INSERT OR IGNORE INTO schema_version (version, appliedAt) VALUES (?, ?)').run(1, new Date().toISOString());
    });
    tx();
  }

  const migrationTwoApplied = db.prepare('SELECT version FROM schema_version WHERE version = 2').get();
  if (!migrationTwoApplied) {
    const tx = db.transaction(() => {
      if (!hasColumn('entries', 'gitRepoId')) {
        db.exec("ALTER TABLE entries ADD COLUMN gitRepoId TEXT DEFAULT ''");
      }
      if (!hasColumn('entries', 'gitRepoName')) {
        db.exec("ALTER TABLE entries ADD COLUMN gitRepoName TEXT DEFAULT ''");
      }
      if (!hasColumn('entries', 'gitRepoPath')) {
        db.exec("ALTER TABLE entries ADD COLUMN gitRepoPath TEXT DEFAULT ''");
      }

      db.exec(`
        CREATE TABLE IF NOT EXISTS project_repos (
          id TEXT PRIMARY KEY,
          projectId TEXT NOT NULL,
          name TEXT NOT NULL,
          path TEXT NOT NULL,
          createdAt TEXT NOT NULL,
          FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_project_repos_projectId ON project_repos(projectId);
      `);

      db.prepare('INSERT OR IGNORE INTO schema_version (version, appliedAt) VALUES (?, ?)').run(2, new Date().toISOString());
    });
    tx();
  }
}

function defaultTemplateFields(): TemplateField[] {
  return [
    { id: 'employee_name', label: 'Employee Name', type: 'text', defaultValue: '', required: true },
    { id: 'appraiser_name', label: 'Appraiser Name', type: 'text', defaultValue: '', required: false },
    { id: 'date_from', label: 'Date From', type: 'date', defaultValue: '', required: true },
    { id: 'date_to', label: 'Date To', type: 'date', defaultValue: '', required: true }
  ];
}

// Helper to safely parse JSON
function parseJsonArray<T = string>(jsonStr: string | null | undefined): T[] {
  if (!jsonStr) return [];
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeEntryRow(row: any): Entry {
  const startDate = row.startDate || row.date;
  const endDate = row.endDate || (row.status === 'in_progress' ? '' : row.date);
  return {
    ...row,
    date: startDate,
    startDate,
    endDate,
    status: row.status === 'in_progress' ? 'in_progress' : 'completed',
    gitRepoId: row.gitRepoId || '',
    gitRepoName: row.gitRepoName || '',
    gitRepoPath: row.gitRepoPath || '',
    imagePaths: parseJsonArray<string>(row.imagePaths),
    tags: parseJsonArray<string>(row.tags),
    dailyLogs: parseJsonArray<{ date: string; note: string; createdAt: string }>(row.dailyLogs)
  };
}

function resolveTemplateFields(template: Template | undefined, fieldValues?: Record<string, string>): ResolvedTemplateField[] {
  const fields = template?.fields || template?.structure?.fields || [];
  return fields.map((field: TemplateField) => ({
    ...field,
    value: (fieldValues && fieldValues[field.id] !== undefined ? fieldValues[field.id] : field.defaultValue) || ''
  }));
}

function applyTemplateFieldsToText(text: string, fields: ResolvedTemplateField[]): string {
  let output = text || '';
  fields.forEach((field) => {
    const value = field.value || '';
    const labelPattern = field.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const idPattern = field.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    output = output
      .replace(new RegExp(`\\{\\{\\s*${labelPattern}\\s*\\}\\}`, 'gi'), value)
      .replace(new RegExp(`\\{\\{\\s*${idPattern}\\s*\\}\\}`, 'gi'), value)
      .replace(new RegExp(`\\[\\s*${labelPattern}\\s*\\]`, 'gi'), value);
  });
  return output;
}

// ---------------- DB CRUD FUNCTIONS ----------------

// Projects
export function getProjects(): Project[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM projects ORDER BY name ASC');
  const projects = stmt.all() as Project[];
  const repos = getProjectRepos();
  return projects.map((project) => ({
    ...project,
    repos: repos.filter((repo) => repo.projectId === project.id)
  }));
}

export function createProject(project: { name: string; color?: string }): Project {
  const db = getDb();
  const newProject: Project = {
    id: crypto.randomUUID(),
    name: project.name,
    color: project.color || '#6ee7b7',
    createdAt: new Date().toISOString()
  };
  const stmt = db.prepare(
    'INSERT INTO projects (id, name, color, createdAt) VALUES (?, ?, ?, ?)'
  );
  stmt.run(newProject.id, newProject.name, newProject.color, newProject.createdAt);
  return newProject;
}

export function deleteProject(id: string): boolean {
  const db = getDb();
  if (id === 'general-default') {
    const countStmt = db.prepare('SELECT COUNT(*) as count FROM projects');
    const result = countStmt.get() as { count: number };
    if (result.count <= 1) {
      return false;
    }
  }

  const otherProject = db.prepare('SELECT id FROM projects WHERE id != ? LIMIT 1').get(id) as { id: string } | undefined;
  const fallbackId = otherProject ? otherProject.id : 'general-default';

  const updateEntriesStmt = db.prepare('UPDATE entries SET projectId = ? WHERE projectId = ?');
  updateEntriesStmt.run(fallbackId, id);

  db.prepare('DELETE FROM project_repos WHERE projectId = ?').run(id);

  const deleteStmt = db.prepare('DELETE FROM projects WHERE id = ?');
  const res = deleteStmt.run(id);
  return res.changes > 0;
}

export function getProjectRepos(projectId?: string): ProjectRepo[] {
  const db = getDb();
  const stmt = projectId
    ? db.prepare('SELECT * FROM project_repos WHERE projectId = ? ORDER BY name ASC')
    : db.prepare('SELECT * FROM project_repos ORDER BY name ASC');
  return (projectId ? stmt.all(projectId) : stmt.all()) as ProjectRepo[];
}

export function createProjectRepo(repo: { projectId: string; name: string; path: string }): ProjectRepo {
  const db = getDb();
  const newRepo: ProjectRepo = {
    id: crypto.randomUUID(),
    projectId: repo.projectId,
    name: repo.name,
    path: repo.path,
    createdAt: new Date().toISOString()
  };
  const stmt = db.prepare(
    'INSERT INTO project_repos (id, projectId, name, path, createdAt) VALUES (?, ?, ?, ?, ?)'
  );
  stmt.run(newRepo.id, newRepo.projectId, newRepo.name, newRepo.path, newRepo.createdAt);
  return newRepo;
}

export function updateProjectRepo(id: string, updates: { name?: string; path?: string }): ProjectRepo | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM project_repos WHERE id = ?').get(id) as ProjectRepo | undefined;
  if (!existing) return null;
  const updated: ProjectRepo = {
    ...existing,
    name: updates.name !== undefined ? updates.name : existing.name,
    path: updates.path !== undefined ? updates.path : existing.path
  };
  db.prepare('UPDATE project_repos SET name = ?, path = ? WHERE id = ?').run(updated.name, updated.path, id);
  return updated;
}

export function deleteProjectRepo(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM project_repos WHERE id = ?').run(id);
  return result.changes > 0;
}

// Entries
export function createEntry(entry: {
  projectId?: string;
  date?: string;
  startDate?: string;
  endDate?: string;
  status?: 'in_progress' | 'completed';
  title?: string;
  description?: string;
  commitMessage?: string;
  mrDescription?: string;
  redmineTicket?: string;
  gitRepoId?: string;
  gitRepoName?: string;
  gitRepoPath?: string;
  imagePaths?: string[];
  tags?: string[];
  dailyLogs?: { date: string; note: string; createdAt: string }[];
}): Entry {
  const db = getDb();
  
  let targetProjectId = entry.projectId;
  if (!targetProjectId) {
    const projects = getProjects();
    targetProjectId = projects.length > 0 ? projects[0].id : 'general-default';
  }

  const startDate = entry.startDate || entry.date || new Date().toISOString().split('T')[0];
  const endDate = entry.endDate || '';
  const status = entry.status || (endDate ? 'completed' : 'in_progress');

  const newEntry: Entry = {
    id: crypto.randomUUID(),
    projectId: targetProjectId,
    date: startDate,
    startDate,
    endDate,
    status,
    title: entry.title || '',
    description: entry.description || '',
    commitMessage: entry.commitMessage || '',
    mrDescription: entry.mrDescription || '',
    redmineTicket: entry.redmineTicket || '',
    gitRepoId: entry.gitRepoId || '',
    gitRepoName: entry.gitRepoName || '',
    gitRepoPath: entry.gitRepoPath || '',
    imagePaths: entry.imagePaths || [],
    tags: entry.tags || [],
    dailyLogs: entry.dailyLogs || [],
    createdAt: new Date().toISOString()
  };

  const stmt = db.prepare(`
    INSERT INTO entries (
      id, projectId, date, startDate, endDate, status, title, description, commitMessage, mrDescription, redmineTicket, gitRepoId, gitRepoName, gitRepoPath, imagePaths, tags, dailyLogs, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    newEntry.id,
    newEntry.projectId,
    newEntry.date,
    newEntry.startDate,
    newEntry.endDate,
    newEntry.status,
    newEntry.title,
    newEntry.description,
    newEntry.commitMessage,
    newEntry.mrDescription,
    newEntry.redmineTicket,
    newEntry.gitRepoId,
    newEntry.gitRepoName,
    newEntry.gitRepoPath,
    JSON.stringify(newEntry.imagePaths),
    JSON.stringify(newEntry.tags),
    JSON.stringify(newEntry.dailyLogs),
    newEntry.createdAt
  );

  return newEntry;
}

export function getEntries(): Entry[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM entries ORDER BY COALESCE(startDate, date) DESC, createdAt DESC');
  const rows = stmt.all() as any[];
  return rows.map(normalizeEntryRow);
}

export function getEntriesByMonth(month: number, year: number): Entry[] {
  const db = getDb();
  const monthStr = month < 10 ? `0${month}` : `${month}`;
  const prefix = `${year}-${monthStr}`;
  
  const stmt = db.prepare(
    `SELECT * FROM entries
     WHERE COALESCE(startDate, date) LIKE ?
        OR (endDate IS NOT NULL AND endDate != '' AND endDate LIKE ?)
        OR (COALESCE(startDate, date) <= ? AND COALESCE(NULLIF(endDate, ''), '9999-12-31') >= ?)
     ORDER BY COALESCE(startDate, date) DESC, createdAt DESC`
  );
  const monthStart = `${prefix}-01`;
  const monthEnd = `${prefix}-${new Date(year, month, 0).getDate().toString().padStart(2, '0')}`;
  const rows = stmt.all(`${prefix}%`, `${prefix}%`, monthEnd, monthStart) as any[];
  return rows.map(normalizeEntryRow);
}

export function getEntriesByDateRange(startDate: string, endDate: string): Entry[] {
  const db = getDb();
  const stmt = db.prepare(
    `SELECT * FROM entries
     WHERE COALESCE(startDate, date) <= ?
       AND COALESCE(NULLIF(endDate, ''), '9999-12-31') >= ?
     ORDER BY COALESCE(startDate, date) DESC, createdAt DESC`
  );
  const rows = stmt.all(endDate, startDate) as any[];
  return rows.map(normalizeEntryRow);
}

export function searchEntries(query: string, filters?: SearchFilters): Entry[] {
  const db = getDb();
  let sql = 'SELECT * FROM entries WHERE 1=1';
  const params: any[] = [];

  if (query && query.trim()) {
    const term = `%${query.trim()}%`;
    sql += ` AND (
      title LIKE ? OR
      description LIKE ? OR
      commitMessage LIKE ? OR
      mrDescription LIKE ? OR
      redmineTicket LIKE ? OR
      tags LIKE ?
    )`;
    params.push(term, term, term, term, term, term);
  }

  if (filters?.projectId) {
    sql += ' AND projectId = ?';
    params.push(filters.projectId);
  }

  if (filters?.startDate) {
    sql += ' AND COALESCE(startDate, date) >= ?';
    params.push(filters.startDate);
  }

  if (filters?.endDate) {
    sql += ' AND COALESCE(NULLIF(endDate, \'\'), \'9999-12-31\') <= ?';
    params.push(filters.endDate);
  }

  sql += ' ORDER BY COALESCE(startDate, date) DESC, createdAt DESC';

  const stmt = db.prepare(sql);
  const rows = stmt.all(...params) as any[];
  
  let results: Entry[] = rows.map(normalizeEntryRow);

  if (filters?.tag) {
    const targetTag = filters.tag.toLowerCase();
    results = results.filter((e) =>
      e.tags.some((t) => t.toLowerCase() === targetTag)
    );
  }

  if (filters?.hasImage) {
    results = results.filter((e) => e.imagePaths && e.imagePaths.length > 0);
  }

  return results;
}

export function updateEntry(id: string, updates: Partial<Entry>): Entry | null {
  const db = getDb();
  const existingStmt = db.prepare('SELECT * FROM entries WHERE id = ?');
  const existing = existingStmt.get(id) as any;
  if (!existing) return null;

  const updatedEntry: Entry = {
    id,
    projectId: updates.projectId !== undefined ? updates.projectId : existing.projectId,
    date: updates.startDate !== undefined ? updates.startDate : (updates.date !== undefined ? updates.date : (existing.startDate || existing.date)),
    startDate: updates.startDate !== undefined ? updates.startDate : (updates.date !== undefined ? updates.date : (existing.startDate || existing.date)),
    endDate: updates.endDate !== undefined ? updates.endDate : (existing.endDate || ''),
    status: updates.status !== undefined ? updates.status : (existing.status || 'completed'),
    title: updates.title !== undefined ? updates.title : existing.title,
    description: updates.description !== undefined ? updates.description : existing.description,
    commitMessage: updates.commitMessage !== undefined ? updates.commitMessage : existing.commitMessage,
    mrDescription: updates.mrDescription !== undefined ? updates.mrDescription : existing.mrDescription,
    redmineTicket: updates.redmineTicket !== undefined ? updates.redmineTicket : existing.redmineTicket,
    gitRepoId: updates.gitRepoId !== undefined ? updates.gitRepoId : (existing.gitRepoId || ''),
    gitRepoName: updates.gitRepoName !== undefined ? updates.gitRepoName : (existing.gitRepoName || ''),
    gitRepoPath: updates.gitRepoPath !== undefined ? updates.gitRepoPath : (existing.gitRepoPath || ''),
    imagePaths: updates.imagePaths !== undefined ? updates.imagePaths : parseJsonArray(existing.imagePaths),
    tags: updates.tags !== undefined ? updates.tags : parseJsonArray(existing.tags),
    dailyLogs: updates.dailyLogs !== undefined ? updates.dailyLogs : parseJsonArray(existing.dailyLogs),
    createdAt: existing.createdAt
  };

  const stmt = db.prepare(`
    UPDATE entries SET
      projectId = ?,
      date = ?,
      startDate = ?,
      endDate = ?,
      status = ?,
      title = ?,
      description = ?,
      commitMessage = ?,
      mrDescription = ?,
      redmineTicket = ?,
      gitRepoId = ?,
      gitRepoName = ?,
      gitRepoPath = ?,
      imagePaths = ?,
      tags = ?,
      dailyLogs = ?
    WHERE id = ?
  `);

  stmt.run(
    updatedEntry.projectId,
    updatedEntry.date,
    updatedEntry.startDate,
    updatedEntry.endDate,
    updatedEntry.status,
    updatedEntry.title,
    updatedEntry.description,
    updatedEntry.commitMessage,
    updatedEntry.mrDescription,
    updatedEntry.redmineTicket,
    updatedEntry.gitRepoId,
    updatedEntry.gitRepoName,
    updatedEntry.gitRepoPath,
    JSON.stringify(updatedEntry.imagePaths),
    JSON.stringify(updatedEntry.tags),
    JSON.stringify(updatedEntry.dailyLogs),
    id
  );

  return updatedEntry;
}

export function addDailyLog(entryId: string, log: { date: string; note: string }): Entry | null {
  const existing = getDb().prepare('SELECT * FROM entries WHERE id = ?').get(entryId) as any;
  if (!existing) return null;
  const dailyLogs = parseJsonArray<{ date: string; note: string; createdAt: string }>(existing.dailyLogs);
  dailyLogs.push({
    date: log.date || new Date().toISOString().split('T')[0],
    note: log.note,
    createdAt: new Date().toISOString()
  });
  return updateEntry(entryId, {
    dailyLogs,
    status: 'in_progress',
    endDate: ''
  });
}

export function completeTask(entryId: string, endDate: string): Entry | null {
  return updateEntry(entryId, {
    endDate: endDate || new Date().toISOString().split('T')[0],
    status: 'completed'
  });
}

export function deleteEntry(id: string): boolean {
  const db = getDb();
  const stmt = db.prepare('DELETE FROM entries WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
}

// Templates
export function getTemplates(): Template[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM templates ORDER BY name ASC');
  const rows = stmt.all() as any[];
  return rows.map((row) => {
    const structure = row.structure ? JSON.parse(row.structure) : {};
    const fields = parseJsonArray<TemplateField>(row.fields);
    return {
      ...row,
      structure: {
        ...structure,
        fields: fields.length > 0 ? fields : (Array.isArray(structure.fields) ? structure.fields : [])
      },
      fields: fields.length > 0 ? fields : (Array.isArray(structure.fields) ? structure.fields : [])
    };
  });
}

export function saveTemplate(template: { id?: string; name: string; structure: any; fields?: TemplateField[] }): Template {
  const db = getDb();
  const id = template.id || crypto.randomUUID();
  const fields = template.fields || template.structure?.fields || [];
  const jsonStructure = JSON.stringify({ ...(template.structure || {}), fields });
  const jsonFields = JSON.stringify(fields);
  
  const stmt = db.prepare(`
    INSERT INTO templates (id, name, structure, fields)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      structure = excluded.structure,
      fields = excluded.fields
  `);
  stmt.run(id, template.name, jsonStructure, jsonFields);

  return { id, name: template.name, structure: { ...(template.structure || {}), fields }, fields };
}

export function deleteTemplate(id: string): boolean {
  const db = getDb();
  const stmt = db.prepare('DELETE FROM templates WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
}

// Reports
export function getReports(): Report[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM reports ORDER BY year DESC, month DESC, createdAt DESC');
  return stmt.all() as Report[];
}

export function saveReport(report: {
  id?: string;
  month: number;
  year: number;
  content: string;
  outputPath?: string;
}): Report {
  const db = getDb();
  const id = report.id || crypto.randomUUID();
  const newReport: Report = {
    id,
    month: report.month,
    year: report.year,
    content: report.content,
    outputPath: report.outputPath || '',
    createdAt: new Date().toISOString()
  };

  const stmt = db.prepare(`
    INSERT INTO reports (id, month, year, content, outputPath, createdAt)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      month = excluded.month,
      year = excluded.year,
      content = excluded.content,
      outputPath = excluded.outputPath
  `);
  stmt.run(
    newReport.id,
    newReport.month,
    newReport.year,
    newReport.content,
    newReport.outputPath,
    newReport.createdAt
  );

  return newReport;
}

export async function generateReport(
  month: number,
  year: number,
  templateId: string,
  customPrompt?: string,
  fieldValues?: Record<string, string>
): Promise<{ id: string; month: number; year: number; content: string; sections: any[]; metadata: any }> {
  const monthEntries = getEntriesByMonth(month, year);
  const templates = getTemplates();
  const tpl = templates.find((t) => t.id === templateId) || templates[0];
  const projects = getProjects();
  const projectMap = new Map(projects.map((project) => [project.id, project]));
  const enrichedEntries = monthEntries.map((entry) => ({
    ...entry,
    projectName: projectMap.get(entry.projectId)?.name || 'General'
  }));
  const resolvedFields = resolveTemplateFields(tpl, fieldValues);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthName = monthNames[month - 1] || `${month}`;

  const resolvedFieldValues = Object.fromEntries(resolvedFields.map((field) => [field.id, field.value]));
  const aiResult = await aiService.generateReportContent(enrichedEntries, tpl, customPrompt, resolvedFieldValues);
  const finalSections = aiResult.sections.map((section) => ({
    ...section,
    content: applyTemplateFieldsToText(section.content, resolvedFields)
  }));
  const title = applyTemplateFieldsToText(`${tpl?.structure?.headerFields?.title || 'Monthly Report'} - ${monthName} ${year}`, resolvedFields);

  const fullContentJSON = JSON.stringify({
    title,
    fields: resolvedFields,
    template: {
      id: tpl?.id,
      name: tpl?.name,
      style: tpl?.structure?.style || 'professional'
    },
    sections: finalSections
  });

  return {
    id: crypto.randomUUID(),
    month,
    year,
    content: fullContentJSON,
    sections: finalSections,
    metadata: {
      entryCount: monthEntries.length,
      dateRange: `${monthName} ${year}`,
      fields: resolvedFields,
      templateId: tpl?.id,
      templateName: tpl?.name,
      isAiGenerated: aiResult.isAiGenerated
    }
  };
}

// ---------------- ANALYTICS AGGREGATION ----------------
export function getAnalytics(month: number, year: number) {
  const entries = getEntriesByMonth(month, year);
  const projects = getProjects();
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  // 1. Tag Distribution
  const tagColors: { [key: string]: string } = {
    Backend: '#6ee7b7',
    Frontend: '#60a5fa',
    Bug: '#f87171',
    Feature: '#a78bfa',
    Meeting: '#fbbf24',
    Research: '#34d399'
  };

  const tagCounts: { [tag: string]: number } = {
    Backend: 0,
    Frontend: 0,
    Bug: 0,
    Feature: 0,
    Meeting: 0,
    Research: 0
  };

  entries.forEach((e) => {
    (e.tags || []).forEach((t) => {
      tagCounts[t] = (tagCounts[t] || 0) + 1;
    });
  });

  const tagDistribution = Object.keys(tagCounts).map((t) => ({
    name: t,
    count: tagCounts[t],
    fill: tagColors[t] || '#6ee7b7'
  }));

  // 2. Daily Activity Line Chart
  const daysInMonth = new Date(year, month, 0).getDate();
  const dailyCounts: { [day: number]: number } = {};
  for (let d = 1; d <= daysInMonth; d++) {
    dailyCounts[d] = 0;
  }

  entries.forEach((e) => {
    const dayNum = parseInt(e.date.split('-')[2], 10);
    if (dayNum && dailyCounts[dayNum] !== undefined) {
      dailyCounts[dayNum] += 1;
    }
  });

  const dailyActivity = Object.keys(dailyCounts).map((d) => ({
    day: `Day ${d}`,
    entries: dailyCounts[parseInt(d, 10)]
  }));

  // 3. Project Distribution
  const projCounts: { [projId: string]: number } = {};
  entries.forEach((e) => {
    projCounts[e.projectId] = (projCounts[e.projectId] || 0) + 1;
  });

  const projectDistribution = Object.keys(projCounts).map((pId) => {
    const proj = projectMap.get(pId);
    return {
      name: proj ? proj.name : 'Other',
      count: projCounts[pId],
      color: proj ? proj.color : '#6ee7b7'
    };
  });

  // 4. Heatmap Data (Last 90 Days)
  const allEntries = getEntries();
  const heatmapCounts: { [dateStr: string]: number } = {};
  allEntries.forEach((e) => {
    heatmapCounts[e.date] = (heatmapCounts[e.date] || 0) + 1;
  });

  // 5. Summary Metrics
  const totalEntriesThisMonth = entries.length;
  
  // Most active project
  let mostActiveProjectName = 'None';
  let maxProjCount = 0;
  Object.keys(projCounts).forEach((pId) => {
    if (projCounts[pId] > maxProjCount) {
      maxProjCount = projCounts[pId];
      const p = projectMap.get(pId);
      mostActiveProjectName = p ? p.name : 'General';
    }
  });

  // Most used tag
  let mostUsedTag = 'None';
  let maxTagCount = 0;
  Object.keys(tagCounts).forEach((t) => {
    if (tagCounts[t] > maxTagCount) {
      maxTagCount = tagCounts[t];
      mostUsedTag = t;
    }
  });

  // Working days count
  const activeDaysCount = Object.values(dailyCounts).filter((c) => c > 0).length;
  const avgPerWorkingDay = activeDaysCount > 0 ? (totalEntriesThisMonth / activeDaysCount).toFixed(1) : '0';

  return {
    tagDistribution,
    dailyActivity,
    projectDistribution,
    heatmapCounts,
    metrics: {
      totalEntriesThisMonth,
      mostActiveProjectName,
      mostUsedTag,
      activeDaysCount,
      avgPerWorkingDay
    }
  };
}

// Data Export & Backup/Restore
export function exportAllData() {
  const projects = getProjects();
  const entries = getEntries();
  const templates = getTemplates();
  const reports = getReports();
  
  const db = getDb();
  const settingsRows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  const settingsMap: { [key: string]: string } = {};
  settingsRows.forEach((r) => {
    if (r.key === 'openai_api_key' && r.value) {
      settingsMap[r.key] = '***MASKED_FOR_EXPORT***';
    } else {
      settingsMap[r.key] = r.value;
    }
  });

  return {
    projects,
    entries,
    templates,
    reports,
    settings: settingsMap
  };
}

export function backupData(targetZipOrJsonPath: string): boolean {
  try {
    const db = getDb();
    db.pragma('wal_checkpoint(FULL)');
    const fullBackup = exportAllData();
    fs.writeFileSync(targetZipOrJsonPath, JSON.stringify(fullBackup, null, 2));
    return true;
  } catch (err) {
    console.error('Backup error:', err);
    return false;
  }
}

export function restoreData(sourceJsonPath: string): boolean {
  try {
    if (!fs.existsSync(sourceJsonPath)) return false;
    const content = fs.readFileSync(sourceJsonPath, 'utf8');
    const backup = JSON.parse(content);

    const db = getDb();
    db.transaction(() => {
      if (backup.projects && Array.isArray(backup.projects)) {
        backup.projects.forEach((p: any) => {
          db.prepare(`
            INSERT INTO projects (id, name, color, createdAt) VALUES (?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET name = excluded.name, color = excluded.color
          `).run(p.id, p.name, p.color, p.createdAt || new Date().toISOString());

          if (Array.isArray(p.repos)) {
            p.repos.forEach((repo: any) => {
              db.prepare(`
                INSERT INTO project_repos (id, projectId, name, path, createdAt)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                  projectId = excluded.projectId,
                  name = excluded.name,
                  path = excluded.path
              `).run(
                repo.id || crypto.randomUUID(),
                p.id,
                repo.name || 'Repository',
                repo.path || '',
                repo.createdAt || new Date().toISOString()
              );
            });
          }
        });
      }

      if (backup.projectRepos && Array.isArray(backup.projectRepos)) {
        backup.projectRepos.forEach((repo: any) => {
          db.prepare(`
            INSERT INTO project_repos (id, projectId, name, path, createdAt)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              projectId = excluded.projectId,
              name = excluded.name,
              path = excluded.path
          `).run(
            repo.id || crypto.randomUUID(),
            repo.projectId,
            repo.name || 'Repository',
            repo.path || '',
            repo.createdAt || new Date().toISOString()
          );
        });
      }

      if (backup.entries && Array.isArray(backup.entries)) {
        backup.entries.forEach((e: any) => {
          db.prepare(`
            INSERT INTO entries (
              id, projectId, date, startDate, endDate, status, title, description,
              commitMessage, mrDescription, redmineTicket, gitRepoId, gitRepoName, gitRepoPath,
              imagePaths, tags, dailyLogs, createdAt
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET title = excluded.title, description = excluded.description
          `).run(
            e.id,
            e.projectId,
            e.startDate || e.date,
            e.startDate || e.date,
            e.endDate || e.date || '',
            e.status || 'completed',
            e.title || '',
            e.description || '',
            e.commitMessage || '',
            e.mrDescription || '',
            e.redmineTicket || '',
            e.gitRepoId || '',
            e.gitRepoName || '',
            e.gitRepoPath || '',
            JSON.stringify(e.imagePaths || []),
            JSON.stringify(e.tags || []),
            JSON.stringify(e.dailyLogs || []),
            e.createdAt || new Date().toISOString()
          );
        });
      }
    })();

    return true;
  } catch (err) {
    console.error('Restore error:', err);
    return false;
  }
}

// Settings with encryption support for sensitive keys
const SENSITIVE_KEYS = new Set(['openai_api_key', 'redmine_api_key']);

export function getSetting(key: string): string | null {
  const db = getDb();
  const stmt = db.prepare('SELECT value FROM settings WHERE key = ?');
  const row = stmt.get(key) as { value: string } | undefined;
  if (!row) return null;
  const raw = row.value;

  if (SENSITIVE_KEYS.has(key) && raw && raw.startsWith('enc:') && safeStorage && safeStorage.isEncryptionAvailable()) {
    try {
      const encryptedBuf = Buffer.from(raw.slice(4), 'base64');
      return safeStorage.decryptString(encryptedBuf);
    } catch (err) {
      console.error(`Failed to decrypt setting for key "${key}":`, err);
      return null;
    }
  }

  return raw;
}

export function setSetting(key: string, value: string): void {
  const db = getDb();
  let finalValue = value;

  if (SENSITIVE_KEYS.has(key) && value && safeStorage && safeStorage.isEncryptionAvailable()) {
    try {
      const encryptedBuf = safeStorage.encryptString(value);
      finalValue = `enc:${encryptedBuf.toString('base64')}`;
    } catch (err) {
      console.error(`Failed to encrypt setting for key "${key}":`, err);
    }
  }

  const stmt = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  stmt.run(key, finalValue);
}

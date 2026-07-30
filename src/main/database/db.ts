import Database from 'better-sqlite3';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { app } from 'electron';
import * as aiService from '../ai/aiService';

export interface Project {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Entry {
  id: string;
  projectId: string;
  date: string;
  title: string;
  description: string;
  commitMessage: string;
  mrDescription: string;
  redmineTicket: string;
  imagePaths: string[];
  tags: string[];
  createdAt: string;
}

export interface Template {
  id: string;
  name: string;
  structure: any;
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
    try {
      if (app && app.getPath) {
        dbPath = path.join(app.getPath('userData'), 'worklogger.db');
      } else {
        dbPath = path.join(process.cwd(), 'worklogger.db');
      }
    } catch {
      dbPath = path.join(process.cwd(), 'worklogger.db');
    }

    dbInstance = new Database(dbPath);
    dbInstance.pragma('journal_mode = WAL');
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

    CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      date TEXT NOT NULL,
      title TEXT DEFAULT '',
      description TEXT DEFAULT '',
      commitMessage TEXT DEFAULT '',
      mrDescription TEXT DEFAULT '',
      redmineTicket TEXT DEFAULT '',
      imagePaths TEXT DEFAULT '[]',
      tags TEXT DEFAULT '[]',
      createdAt TEXT NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      structure TEXT NOT NULL DEFAULT '{}'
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

    -- SQLite Indexes for performance
    CREATE INDEX IF NOT EXISTS idx_entries_date ON entries(date);
    CREATE INDEX IF NOT EXISTS idx_entries_projectId ON entries(projectId);
  `);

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
      'INSERT INTO templates (id, name, structure) VALUES (?, ?, ?)'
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
      })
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
      })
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
      })
    );
  }
}

// Helper to safely parse JSON
function parseJsonArray(jsonStr: string | null | undefined): string[] {
  if (!jsonStr) return [];
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ---------------- DB CRUD FUNCTIONS ----------------

// Projects
export function getProjects(): Project[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM projects ORDER BY name ASC');
  return stmt.all() as Project[];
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

  const deleteStmt = db.prepare('DELETE FROM projects WHERE id = ?');
  const res = deleteStmt.run(id);
  return res.changes > 0;
}

// Entries
export function createEntry(entry: {
  projectId?: string;
  date?: string;
  title?: string;
  description?: string;
  commitMessage?: string;
  mrDescription?: string;
  redmineTicket?: string;
  imagePaths?: string[];
  tags?: string[];
}): Entry {
  const db = getDb();
  
  let targetProjectId = entry.projectId;
  if (!targetProjectId) {
    const projects = getProjects();
    targetProjectId = projects.length > 0 ? projects[0].id : 'general-default';
  }

  const newEntry: Entry = {
    id: crypto.randomUUID(),
    projectId: targetProjectId,
    date: entry.date || new Date().toISOString().split('T')[0],
    title: entry.title || '',
    description: entry.description || '',
    commitMessage: entry.commitMessage || '',
    mrDescription: entry.mrDescription || '',
    redmineTicket: entry.redmineTicket || '',
    imagePaths: entry.imagePaths || [],
    tags: entry.tags || [],
    createdAt: new Date().toISOString()
  };

  const stmt = db.prepare(`
    INSERT INTO entries (
      id, projectId, date, title, description, commitMessage, mrDescription, redmineTicket, imagePaths, tags, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    newEntry.id,
    newEntry.projectId,
    newEntry.date,
    newEntry.title,
    newEntry.description,
    newEntry.commitMessage,
    newEntry.mrDescription,
    newEntry.redmineTicket,
    JSON.stringify(newEntry.imagePaths),
    JSON.stringify(newEntry.tags),
    newEntry.createdAt
  );

  return newEntry;
}

export function getEntries(): Entry[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM entries ORDER BY date DESC, createdAt DESC');
  const rows = stmt.all() as any[];
  return rows.map((row) => ({
    ...row,
    imagePaths: parseJsonArray(row.imagePaths),
    tags: parseJsonArray(row.tags)
  }));
}

export function getEntriesByMonth(month: number, year: number): Entry[] {
  const db = getDb();
  const monthStr = month < 10 ? `0${month}` : `${month}`;
  const prefix = `${year}-${monthStr}`;
  
  const stmt = db.prepare(
    'SELECT * FROM entries WHERE date LIKE ? ORDER BY date DESC, createdAt DESC'
  );
  const rows = stmt.all(`${prefix}%`) as any[];
  return rows.map((row) => ({
    ...row,
    imagePaths: parseJsonArray(row.imagePaths),
    tags: parseJsonArray(row.tags)
  }));
}

export function getEntriesByDateRange(startDate: string, endDate: string): Entry[] {
  const db = getDb();
  const stmt = db.prepare(
    'SELECT * FROM entries WHERE date >= ? AND date <= ? ORDER BY date DESC, createdAt DESC'
  );
  const rows = stmt.all(startDate, endDate) as any[];
  return rows.map((row) => ({
    ...row,
    imagePaths: parseJsonArray(row.imagePaths),
    tags: parseJsonArray(row.tags)
  }));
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
    sql += ' AND date >= ?';
    params.push(filters.startDate);
  }

  if (filters?.endDate) {
    sql += ' AND date <= ?';
    params.push(filters.endDate);
  }

  sql += ' ORDER BY date DESC, createdAt DESC';

  const stmt = db.prepare(sql);
  const rows = stmt.all(...params) as any[];
  
  let results: Entry[] = rows.map((row) => ({
    ...row,
    imagePaths: parseJsonArray(row.imagePaths),
    tags: parseJsonArray(row.tags)
  }));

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
    date: updates.date !== undefined ? updates.date : existing.date,
    title: updates.title !== undefined ? updates.title : existing.title,
    description: updates.description !== undefined ? updates.description : existing.description,
    commitMessage: updates.commitMessage !== undefined ? updates.commitMessage : existing.commitMessage,
    mrDescription: updates.mrDescription !== undefined ? updates.mrDescription : existing.mrDescription,
    redmineTicket: updates.redmineTicket !== undefined ? updates.redmineTicket : existing.redmineTicket,
    imagePaths: updates.imagePaths !== undefined ? updates.imagePaths : parseJsonArray(existing.imagePaths),
    tags: updates.tags !== undefined ? updates.tags : parseJsonArray(existing.tags),
    createdAt: existing.createdAt
  };

  const stmt = db.prepare(`
    UPDATE entries SET
      projectId = ?,
      date = ?,
      title = ?,
      description = ?,
      commitMessage = ?,
      mrDescription = ?,
      redmineTicket = ?,
      imagePaths = ?,
      tags = ?
    WHERE id = ?
  `);

  stmt.run(
    updatedEntry.projectId,
    updatedEntry.date,
    updatedEntry.title,
    updatedEntry.description,
    updatedEntry.commitMessage,
    updatedEntry.mrDescription,
    updatedEntry.redmineTicket,
    JSON.stringify(updatedEntry.imagePaths),
    JSON.stringify(updatedEntry.tags),
    id
  );

  return updatedEntry;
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
  return rows.map((row) => ({
    ...row,
    structure: row.structure ? JSON.parse(row.structure) : {}
  }));
}

export function saveTemplate(template: { id?: string; name: string; structure: any }): Template {
  const db = getDb();
  const id = template.id || crypto.randomUUID();
  const jsonStructure = JSON.stringify(template.structure || {});
  
  const stmt = db.prepare(`
    INSERT INTO templates (id, name, structure)
    VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      structure = excluded.structure
  `);
  stmt.run(id, template.name, jsonStructure);

  return { id, name: template.name, structure: template.structure };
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
  customPrompt?: string
): Promise<{ id: string; month: number; year: number; content: string; sections: any[]; metadata: any }> {
  const monthEntries = getEntriesByMonth(month, year);
  const templates = getTemplates();
  const tpl = templates.find((t) => t.id === templateId) || templates[0];

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthName = monthNames[month - 1] || `${month}`;

  const aiResult = await aiService.generateReportContent(monthEntries, tpl, customPrompt);

  const fullContentJSON = JSON.stringify({
    title: `${tpl?.structure?.headerFields?.title || 'Monthly Report'} - ${monthName} ${year}`,
    sections: aiResult.sections
  });

  return {
    id: crypto.randomUUID(),
    month,
    year,
    content: fullContentJSON,
    sections: aiResult.sections,
    metadata: {
      entryCount: monthEntries.length,
      dateRange: `${monthName} ${year}`,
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
        });
      }

      if (backup.entries && Array.isArray(backup.entries)) {
        backup.entries.forEach((e: any) => {
          db.prepare(`
            INSERT INTO entries (id, projectId, date, title, description, commitMessage, mrDescription, redmineTicket, imagePaths, tags, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET title = excluded.title, description = excluded.description
          `).run(
            e.id,
            e.projectId,
            e.date,
            e.title || '',
            e.description || '',
            e.commitMessage || '',
            e.mrDescription || '',
            e.redmineTicket || '',
            JSON.stringify(e.imagePaths || []),
            JSON.stringify(e.tags || []),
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

// Settings
export function getSetting(key: string): string | null {
  const db = getDb();
  const stmt = db.prepare('SELECT value FROM settings WHERE key = ?');
  const row = stmt.get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  stmt.run(key, value);
}
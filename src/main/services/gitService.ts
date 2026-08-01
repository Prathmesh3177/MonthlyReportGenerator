import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';

const execFileAsync = promisify(execFile);

export interface GitCommit {
  hash: string;
  fullHash?: string;
  message: string;
  author: string;
  date: string;
  branch: string;
}

export interface GitCommitAnalysis {
  found: boolean;
  commit?: GitCommit;
  note: string;
  files: {
    path: string;
    status: string;
    added: number;
    deleted: number;
  }[];
}

export async function validateGitRepo(repoPath: string): Promise<{ valid: boolean; currentBranch: string }> {
  if (!repoPath || !fs.existsSync(repoPath)) {
    return { valid: false, currentBranch: '' };
  }

  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd: repoPath
    });
    const currentBranch = stdout.trim();
    return { valid: true, currentBranch };
  } catch (err) {
    return { valid: false, currentBranch: '' };
  }
}

export async function getCurrentBranch(repoPath: string): Promise<string> {
  const status = await validateGitRepo(repoPath);
  return status.currentBranch;
}

export async function fetchRecentCommits(repoPath: string, sinceDate?: string): Promise<GitCommit[]> {
  const validation = await validateGitRepo(repoPath);
  if (!validation.valid) {
    return [];
  }

  try {
    // Format: SHORT_HASH%x1fFULL_HASH%x1fSUBJECT%x1fAUTHOR%x1fDATE
    const gitArgs = [
      'log',
      '-n',
      '20',
      '--pretty=format:%h%x1f%H%x1f%s%x1f%an%x1f%ad',
      '--date=short'
    ];

    if (sinceDate) {
      gitArgs.push(`--since=${sinceDate}`);
    }

    const { stdout } = await execFileAsync('git', gitArgs, { cwd: repoPath });
    if (!stdout || !stdout.trim()) {
      return [];
    }

    const lines = stdout.trim().split('\n');
    const commits: GitCommit[] = lines.map((line) => {
      const [hash, fullHash, message, author, date] = line.split('\x1f');
      return {
        hash: hash || '',
        fullHash: fullHash || hash || '',
        message: message || '',
        author: author || '',
        date: date || '',
        branch: validation.currentBranch
      };
    });

    return commits;
  } catch (err) {
    console.error('Failed to fetch Git commits:', err);
    return [];
  }
}

async function resolveCommit(repoPath: string, commitRefOrMessage: string): Promise<GitCommit | null> {
  const validation = await validateGitRepo(repoPath);
  if (!validation.valid || !commitRefOrMessage.trim()) {
    return null;
  }

  const query = commitRefOrMessage.trim();
  const logArgs = [
    'log',
    '-n',
    '80',
    '--pretty=format:%h%x1f%H%x1f%s%x1f%an%x1f%ad',
    '--date=short'
  ];
  const { stdout } = await execFileAsync('git', logArgs, { cwd: repoPath, maxBuffer: 1024 * 1024 * 4 });
  const commits = stdout.trim().split('\n').filter(Boolean).map((line) => {
    const [hash, fullHash, message, author, date] = line.split('\x1f');
    return {
      hash: hash || '',
      fullHash: fullHash || hash || '',
      message: message || '',
      author: author || '',
      date: date || '',
      branch: validation.currentBranch
    };
  });

  const lowerQuery = query.toLowerCase();
  return commits.find((commit) =>
    commit.hash.startsWith(query) ||
    (commit.fullHash || '').startsWith(query) ||
    commit.message.toLowerCase() === lowerQuery ||
    commit.message.toLowerCase().includes(lowerQuery) ||
    lowerQuery.includes(commit.message.toLowerCase())
  ) || null;
}

function humanizeStatus(status: string): string {
  if (status.startsWith('A')) return 'added';
  if (status.startsWith('D')) return 'deleted';
  if (status.startsWith('R')) return 'renamed';
  if (status.startsWith('C')) return 'copied';
  return 'modified';
}

function areaFromFile(filePath: string): string {
  const lower = filePath.replace(/\\/g, '/').toLowerCase();
  if (lower.includes('/renderer/') || lower.endsWith('.tsx') || lower.endsWith('.css')) return 'UI';
  if (lower.includes('/main/') || lower.includes('/services/') || lower.includes('/ipc/')) return 'desktop backend';
  if (lower.includes('/database/') || lower.includes('schema')) return 'data layer';
  if (lower.includes('/report/') || lower.includes('export')) return 'report/export';
  if (lower.includes('package') || lower.includes('config') || lower.endsWith('.yml')) return 'configuration';
  return 'application';
}

function extractUsefulAddedLines(patch: string): string[] {
  return patch
    .split('\n')
    .filter((line) =>
      line.startsWith('+') &&
      !line.startsWith('+++') &&
      !/^\+\s*$/.test(line) &&
      !/^\+\s*(import|export type|\/\/|\*|console\.log|[{}()[\],;])/.test(line)
    )
    .map((line) => line.slice(1).trim())
    .filter((line) => line.length >= 12 && line.length <= 180)
    .slice(0, 8);
}

export async function analyzeCommit(repoPath: string, commitRefOrMessage: string): Promise<GitCommitAnalysis> {
  const validation = await validateGitRepo(repoPath);
  if (!validation.valid) {
    return { found: false, note: 'Git analysis skipped because the configured repository path is not valid.', files: [] };
  }

  try {
    const commit = await resolveCommit(repoPath, commitRefOrMessage);
    if (!commit) {
      return {
        found: false,
        note: `Git analysis could not find a recent commit matching "${commitRefOrMessage}".`,
        files: []
      };
    }

    const commitRef = commit.fullHash || commit.hash;
    const [numstatResult, nameStatusResult, patchResult] = await Promise.all([
      execFileAsync('git', ['show', '--numstat', '--format=', commitRef], { cwd: repoPath, maxBuffer: 1024 * 1024 * 4 }),
      execFileAsync('git', ['show', '--name-status', '--format=', commitRef], { cwd: repoPath, maxBuffer: 1024 * 1024 * 2 }),
      execFileAsync('git', ['show', '--format=', '--unified=20', commitRef], { cwd: repoPath, maxBuffer: 1024 * 1024 * 8 })
    ]);

    const statusByPath = new Map<string, string>();
    nameStatusResult.stdout.split('\n').filter(Boolean).forEach((line) => {
      const parts = line.split('\t');
      const status = parts[0] || 'M';
      const filePath = parts[parts.length - 1] || '';
      if (filePath) statusByPath.set(filePath, humanizeStatus(status));
    });

    const files = numstatResult.stdout.split('\n').filter(Boolean).map((line) => {
      const [addedRaw, deletedRaw, filePath] = line.split('\t');
      return {
        path: filePath || '',
        status: statusByPath.get(filePath || '') || 'modified',
        added: Number(addedRaw) || 0,
        deleted: Number(deletedRaw) || 0
      };
    }).filter((file) => file.path);

    const areas = Array.from(new Set(files.map((file) => areaFromFile(file.path))));
    const addedTotal = files.reduce((sum, file) => sum + file.added, 0);
    const deletedTotal = files.reduce((sum, file) => sum + file.deleted, 0);
    const topFiles = files
      .sort((a, b) => (b.added + b.deleted) - (a.added + a.deleted))
      .slice(0, 6);
    const usefulAddedLines = extractUsefulAddedLines(patchResult.stdout);

    const noteLines = [
      `Git analysis for ${commit.hash}: ${commit.message}`,
      `Changed ${files.length} file${files.length === 1 ? '' : 's'} across ${areas.join(', ')} with ${addedTotal} additions and ${deletedTotal} deletions.`,
      topFiles.length > 0
        ? `Key files: ${topFiles.map((file) => `${file.status} ${file.path} (+${file.added}/-${file.deleted})`).join('; ')}.`
        : '',
      usefulAddedLines.length > 0
        ? `Notable implementation details: ${usefulAddedLines.join(' | ')}`
        : ''
    ].filter(Boolean);

    return {
      found: true,
      commit,
      note: noteLines.join('\n'),
      files
    };
  } catch (err: any) {
    console.error('Failed to analyze Git commit:', err);
    return {
      found: false,
      note: `Git analysis failed: ${err?.message || 'Unable to inspect commit changes.'}`,
      files: []
    };
  }
}

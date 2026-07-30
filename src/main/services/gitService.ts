import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';

const execFileAsync = promisify(execFile);

export interface GitCommit {
  hash: string;
  message: string;
  author: string;
  date: string;
  branch: string;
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
    // Format: HASH%x1fSUBJECT%x1fAUTHOR%x1fDATE
    const gitArgs = [
      'log',
      '-n',
      '20',
      '--pretty=format:%h%x1f%s%x1f%an%x1f%ad',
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
      const [hash, message, author, date] = line.split('\x1f');
      return {
        hash: hash || '',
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

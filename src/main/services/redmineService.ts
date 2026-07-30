import * as db from '../database/db';

export interface RedmineTicket {
  id: string;
  subject: string;
  description: string;
  status: string;
  assignee: string;
  project: string;
}

export function getRedmineConfig() {
  const url = db.getSetting('redmine_url') || '';
  const apiKey = db.getSetting('redmine_api_key') || '';
  const enabled = db.getSetting('redmine_enabled') === 'true';
  return { url: url.replace(/\/+$/, ''), apiKey, enabled };
}

export async function fetchTicket(ticketId: string): Promise<RedmineTicket | null> {
  const config = getRedmineConfig();
  if (!config.enabled || !config.url) {
    return null;
  }

  const cleanId = ticketId.replace(/#/g, '').trim();
  if (!cleanId) return null;

  try {
    const res = await fetch(`${config.url}/issues/${cleanId}.json`, {
      headers: {
        'X-Redmine-API-Key': config.apiKey,
        'Content-Type': 'application/json'
      }
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as any;
    const issue = data.issue;
    if (!issue) return null;

    return {
      id: `#${issue.id}`,
      subject: issue.subject || '',
      description: issue.description || '',
      status: issue.status?.name || '',
      assignee: issue.assigned_to?.name || '',
      project: issue.project?.name || ''
    };
  } catch (err) {
    console.error('Redmine fetchTicket error:', err);
    return null;
  }
}

export async function fetchMyOpenTickets(): Promise<RedmineTicket[]> {
  const config = getRedmineConfig();
  if (!config.enabled || !config.url) {
    return [];
  }

  try {
    const res = await fetch(`${config.url}/issues.json?assigned_to_id=me&status_id=open`, {
      headers: {
        'X-Redmine-API-Key': config.apiKey,
        'Content-Type': 'application/json'
      }
    });

    if (!res.ok) {
      return [];
    }

    const data = (await res.json()) as any;
    const issues = data.issues || [];

    return issues.map((issue: any) => ({
      id: `#${issue.id}`,
      subject: issue.subject || '',
      description: issue.description || '',
      status: issue.status?.name || '',
      assignee: issue.assigned_to?.name || '',
      project: issue.project?.name || ''
    }));
  } catch (err) {
    console.error('Redmine fetchMyOpenTickets error:', err);
    return [];
  }
}

import OpenAI from 'openai';
import * as db from '../database/db';

export interface AIProviderConfig {
  provider: 'openai' | 'ollama';
  openAiApiKey?: string;
  openAiModel?: string;
  ollamaModel?: string;
  ollamaHost?: string;
}

export function getAIConfig(): AIProviderConfig {
  const providerSetting = db.getSetting('ai_provider');
  const provider = providerSetting === 'ollama' ? 'ollama' : 'openai';
  const openAiApiKey = db.getSetting('openai_api_key') || '';
  const openAiModel = db.getSetting('openai_model') || 'gpt-4o-mini';
  const ollamaModel = db.getSetting('ollama_model') || 'llama3';
  const ollamaHost = db.getSetting('ollama_host') || 'http://localhost:11434';

  return {
    provider,
    openAiApiKey,
    openAiModel,
    ollamaModel,
    ollamaHost
  };
}

export async function testAIConnection(): Promise<{ success: boolean; message: string }> {
  const config = getAIConfig();

  if (config.provider === 'openai') {
    if (!config.openAiApiKey) {
      return { success: false, message: 'OpenAI API key is missing. Please save your API key in Settings.' };
    }
    try {
      const openai = new OpenAI({ apiKey: config.openAiApiKey });
      const response = await openai.chat.completions.create({
        model: config.openAiModel || 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'Ping' }],
        max_tokens: 5
      });
      if (response.choices && response.choices.length > 0) {
        return { success: true, message: `Connected to OpenAI (${config.openAiModel}) successfully!` };
      }
      return { success: false, message: 'Received empty response from OpenAI.' };
    } catch (err: any) {
      return { success: false, message: `OpenAI error: ${err?.message || 'Connection failed'}` };
    }
  } else {
    // Ollama Provider Test
    try {
      const host = config.ollamaHost || 'http://localhost:11434';
      const res = await fetch(`${host}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.ollamaModel || 'llama3',
          prompt: 'Ping',
          stream: false
        })
      });

      if (res.ok) {
        return { success: true, message: `Connected to local Ollama (${config.ollamaModel}) successfully!` };
      } else {
        return { success: false, message: `Ollama HTTP status ${res.status}. Is Ollama running?` };
      }
    } catch (err: any) {
      return { success: false, message: `Ollama connection error: ${err?.message || 'Host unreachable'}` };
    }
  }
}

export async function rewriteText(selectedText: string, instruction?: string): Promise<string> {
  const config = getAIConfig();
  const systemPrompt = `You are a professional technical editor. Rewrite the given text according to user instructions. Return ONLY the rewritten text without explanations or introductory notes.`;
  const userPrompt = `Instruction: ${instruction || 'Make formal and concise'}\n\nOriginal Text:\n${selectedText}`;

  if (config.provider === 'openai' && config.openAiApiKey) {
    try {
      const openai = new OpenAI({ apiKey: config.openAiApiKey });
      const response = await openai.chat.completions.create({
        model: config.openAiModel || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.3
      });
      return response.choices[0]?.message?.content?.trim() || selectedText;
    } catch (err) {
      console.error('OpenAI rewrite error:', err);
    }
  } else if (config.provider === 'ollama') {
    try {
      const host = config.ollamaHost || 'http://localhost:11434';
      const res = await fetch(`${host}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.ollamaModel || 'llama3',
          system: systemPrompt,
          prompt: userPrompt,
          stream: false
        })
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        return data.response?.trim() || selectedText;
      }
    } catch (err) {
      console.error('Ollama rewrite error:', err);
    }
  }

  // Fallback if AI unavailable
  return `[Polished] ${selectedText}`;
}

function parseReportJson(text: string): { [id: string]: string } {
  if (!text) return {};
  const candidates = [
    text,
    text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
  ];

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      // Try the next shape.
    }
  }
  return {};
}

export async function generateReportContent(
  entries: db.Entry[],
  template: db.Template,
  customPrompt?: string,
  fieldValues?: Record<string, string>
): Promise<{ sections: { id: string; label: string; type: string; content: string }[]; isAiGenerated: boolean }> {
  const config = getAIConfig();
  const templateStructure = template?.structure || {};
  const sectionsDef = templateStructure.sections || [
    { id: 'summary', label: 'Summary', type: 'paragraph' },
    { id: 'contributions', label: 'Major Contributions', type: 'bullet_list' },
    { id: 'conclusion', label: 'Conclusion', type: 'paragraph' }
  ];

  // Pipeline Step 1 & 2 & 3: Clean entries, group, and format context string
  const cleanedEntries = entries.map((e) => ({
    date: e.date,
    startDate: e.startDate || e.date,
    endDate: e.endDate || '',
    status: e.status || 'completed',
    project: (e as any).projectName || '',
    title: e.title || 'Task',
    description: e.description || '',
    commit: e.commitMessage || '',
    repo: e.gitRepoName || e.gitRepoPath || '',
    mr: e.mrDescription || '',
    ticket: e.redmineTicket || '',
    tags: (e.tags || []).join(', '),
    dailyLogs: (e.dailyLogs || []).map((log) => `${log.date}: ${log.note}`).join(' | ')
  }));

  const entriesContext = cleanedEntries.length > 0
    ? cleanedEntries.map((e) => `- [${e.startDate}${e.endDate ? ` to ${e.endDate}` : ' onward'}]${e.project ? ` Project: ${e.project}.` : ''} ${e.title} (${e.status})${e.repo ? ` Repo: ${e.repo}.` : ''}: ${e.description} ${e.dailyLogs ? `Daily logs: ${e.dailyLogs}.` : ''} ${e.commit ? `(Commit: ${e.commit})` : ''} ${e.mr ? `(MR: ${e.mr})` : ''} ${e.ticket ? `[Ticket: ${e.ticket}]` : ''} Tags: ${e.tags}`).join('\n')
    : 'No work entries logged for this period.';

  const fields = template?.fields || templateStructure.fields || [];
  const fieldContext = fields.length > 0
    ? fields.map((field: any) => `${field.label}: ${(fieldValues && fieldValues[field.id]) || field.defaultValue || ''}`).join('\n')
    : 'No fixed template fields were provided.';
  const importedTemplateReference = templateStructure.importedText
    ? String(templateStructure.importedText).slice(0, 6000)
    : '';

  const systemPrompt = `You are a professional technical report writer creating a formal monthly work report of 3-5 pages.

You will be given raw daily work log entries, template fields, and requested sections. Produce detailed, polished report sections that expand brief notes into professional accomplishments while staying faithful to the logged facts.

Rules:
- Target 1,500-2,400 words total unless there are very few entries.
- Each major narrative section should usually be 250-450 words.
- Include meaningful detail: context, actions taken, outcomes, quality checks, collaboration, challenges, resolutions, learning, and next steps.
- Preserve template field values exactly as supplied. Do not rewrite names, appraiser, date from, date to, department, designation, or any user-provided fixed field.
- Follow the requested template sections exactly: return every section ID, do not add new section IDs, and keep content appropriate to each section label/type.
- If an imported template reference is provided, mirror its report style, headings, and order as closely as possible within the requested section IDs.
- Use daily log sub-entries when explaining multi-day tasks.
- Use project and repo/module names when summarizing work so reports distinguish modules such as client, server, and proctoring repositories.
- Do not invent work, metrics, tools, people, or tickets that are not present. You may infer professional phrasing from the notes.
- Avoid repetition and generic filler.

Format your response strictly as a JSON object where keys correspond to the requested section IDs. Example format:
{
  "summary": "Polished text...",
  "contributions": "- Point 1\\n- Point 2"
}`;

  const sectionRequirements = sectionsDef.map((s: any) => `Section ID "${s.id}" (Label: "${s.label}", Type: "${s.type}") - provide enough detail for a multi-page report.`).join('\n');

  const userPrompt = `Custom Requirements: ${customPrompt || 'Generate a formal 3-5 page monthly status report.'}

Fixed Template Fields:
${fieldContext}

Imported Template Reference:
${importedTemplateReference || 'No imported template text reference.'}

Section IDs to produce:
${sectionRequirements}

Raw Work Log Entries:
${entriesContext}

Required report coverage:
- Executive summary with the reporting period and the supplied person/appraiser/date fields when available.
- Detailed daily work log or task chronology.
- Project-wise or theme-wise breakdown of accomplishments.
- Technical contribution details and implementation impact.
- Challenges, blockers, resolutions, and decisions.
- Collaboration, communication, reviews, or stakeholder coordination.
- Skill development, research, documentation, and quality checks.
- Next month goals and recommended follow-ups.`;

  let aiResponseText = '';

  if (config.provider === 'openai' && config.openAiApiKey) {
    try {
      const openai = new OpenAI({ apiKey: config.openAiApiKey });
      const response = await openai.chat.completions.create({
        model: config.openAiModel || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.3,
        max_tokens: 8000,
        response_format: { type: 'json_object' }
      });
      aiResponseText = response.choices[0]?.message?.content || '';
    } catch (err) {
      console.error('OpenAI report generation failed:', err);
    }
  } else if (config.provider === 'ollama') {
    try {
      const host = config.ollamaHost || 'http://localhost:11434';
      const res = await fetch(`${host}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.ollamaModel || 'llama3',
          system: systemPrompt,
          prompt: userPrompt,
          format: 'json',
          options: { num_predict: 8000 },
          stream: false
        })
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        aiResponseText = data.response || '';
      }
    } catch (err) {
      console.error('Ollama report generation failed:', err);
    }
  }

  // Pipeline Step 5: Parse AI JSON response or fallback mapping
  let parsedMap: { [id: string]: string } = {};
  parsedMap = parseReportJson(aiResponseText);

  const generatedSections = sectionsDef.map((sec: any) => {
    let content = parsedMap[sec.id] || '';

    if (!content) {
      if (sec.id === 'summary' || sec.id === 'overview' || sec.id === 'objectives') {
        content = `Completed ${entries.length} task entries across active project modules during this period. Significant progress was achieved in core application features and bug resolution.`;
      } else if (sec.id === 'contributions' || sec.id === 'progress') {
        content = entries.length > 0
          ? entries.map((e) => `- ${e.title || 'Task'}${e.mrDescription ? ` (MR: ${e.mrDescription})` : ''}${e.redmineTicket ? ` [Ticket ${e.redmineTicket}]` : ''}: ${e.description || 'Completed successfully.'}`).join('\n')
          : '- General maintenance and code review tasks completed.\n- Participated in weekly status syncs.';
      } else if (sec.id === 'challenges') {
        content = `Addressed minor integration dependencies and optimized execution workflows during this development cycle.`;
      } else if (sec.id === 'achievements') {
        const featured = entries.filter((e) => e.tags && e.tags.includes('Feature'));
        content = featured.length > 0
          ? featured.map((f) => `- Feature Delivered: ${f.title}`).join('\n')
          : `- Successfully delivered scheduled milestone deliverables.\n- Maintained system stability and test coverage.`;
      } else {
        content = `Completed assigned targets as per project deliverables.`;
      }
    }

    return {
      id: sec.id,
      label: sec.label,
      type: sec.type,
      content
    };
  });

  return {
    sections: generatedSections,
    isAiGenerated: !!aiResponseText
  };
}

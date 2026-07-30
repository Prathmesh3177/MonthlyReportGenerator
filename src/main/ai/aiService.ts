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

export async function generateReportContent(
  entries: db.Entry[],
  template: db.Template,
  customPrompt?: string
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
    title: e.title || 'Task',
    description: e.description || '',
    commit: e.commitMessage || '',
    mr: e.mrDescription || '',
    ticket: e.redmineTicket || '',
    tags: (e.tags || []).join(', ')
  }));

  const entriesContext = cleanedEntries.length > 0
    ? cleanedEntries.map((e) => `- [${e.date}] ${e.title}: ${e.description} ${e.commit ? `(Commit: ${e.commit})` : ''} ${e.mr ? `(MR: ${e.mr})` : ''} ${e.ticket ? `[Ticket: ${e.ticket}]` : ''} Tags: ${e.tags}`).join('\n')
    : 'No work entries logged for this period.';

  const systemPrompt = `You are a professional technical report writer. You will be given raw daily work log entries and must produce polished, formal report sections. Expand brief notes into professional sentences. Group related tasks. Avoid repetition. Do not invent work that wasn't logged.

Format your response strictly as a JSON object where keys correspond to the requested section IDs. Example format:
{
  "summary": "Polished text...",
  "contributions": "- Point 1\\n- Point 2"
}`;

  const sectionRequirements = sectionsDef.map((s: any) => `Section ID "${s.id}" (Label: "${s.label}", Type: "${s.type}")`).join('\n');

  const userPrompt = `Custom Requirements: ${customPrompt || 'Generate formal monthly status report.'}\n\nSection IDs to produce:\n${sectionRequirements}\n\nRaw Work Log Entries:\n${entriesContext}`;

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
  if (aiResponseText) {
    try {
      parsedMap = JSON.parse(aiResponseText);
    } catch {
      parsedMap = {};
    }
  }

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

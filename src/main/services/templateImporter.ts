import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import type { TemplateField } from '../database/db';

const pdfParse = require('pdf-parse') as (buffer: Buffer) => Promise<{ text: string }>;

export interface ImportedTemplateResult {
  name: string;
  fields: TemplateField[];
  structure: {
    name: string;
    sections: any[];
    headerFields: any;
    style: string;
    importedFrom: string;
    importedText: string;
    fields: TemplateField[];
  };
}

const COMMON_FIELD_LABELS = [
  'Employee Name',
  'Name',
  'Appraiser',
  'Appraiser Name',
  'Manager',
  'Department',
  'Designation',
  'Date From',
  'Date To',
  'From Date',
  'To Date',
  'Review Period',
  'Month',
  'Year'
];

function toFieldId(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || `field_${Date.now()}`;
}

function inferFieldType(label: string): TemplateField['type'] {
  return /date|month|year|period/i.test(label) ? 'date' : 'text';
}

function uniqueFields(fields: TemplateField[]): TemplateField[] {
  const seen = new Set<string>();
  return fields.filter((field) => {
    const key = field.id || toFieldId(field.label);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function detectFields(text: string): TemplateField[] {
  const fields: TemplateField[] = [];
  const placeholderRegex = /\{\{\s*([^}]+?)\s*\}\}/g;
  let match: RegExpExecArray | null;

  while ((match = placeholderRegex.exec(text)) !== null) {
    const label = match[1].trim();
    fields.push({
      id: toFieldId(label),
      label,
      type: inferFieldType(label),
      defaultValue: '',
      required: /name|date|from|to/i.test(label)
    });
  }

  COMMON_FIELD_LABELS.forEach((label) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`${escaped}\\s*[:\\-]?\\s*(?:_{3,}|\\[\\s*\\]|\\{\\{[^}]+\\}\\})`, 'i');
    if (pattern.test(text)) {
      fields.push({
        id: toFieldId(label),
        label,
        type: inferFieldType(label),
        defaultValue: '',
        required: /name|date|from|to/i.test(label)
      });
    }
  });

  if (fields.length === 0) {
    fields.push(
      { id: 'employee_name', label: 'Employee Name', type: 'text', defaultValue: '', required: true },
      { id: 'appraiser_name', label: 'Appraiser Name', type: 'text', defaultValue: '', required: false },
      { id: 'date_from', label: 'Date From', type: 'date', defaultValue: '', required: true },
      { id: 'date_to', label: 'Date To', type: 'date', defaultValue: '', required: true }
    );
  }

  return uniqueFields(fields);
}

function buildSections(text: string): any[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const headingLines = lines.filter((line) => line.length <= 80 && /^[A-Z0-9][A-Za-z0-9 &/().:-]+$/.test(line));
  const headings = headingLines.slice(0, 8);

  if (headings.length >= 3) {
    return headings.map((heading, index) => ({
      id: toFieldId(`section_${index + 1}_${heading}`),
      label: heading,
      placeholder: `{{AI_SECTION_${index + 1}}}`,
      type: index === 0 ? 'paragraph' : 'bullet_list'
    }));
  }

  return [
    { id: 'imported_overview', label: 'Imported Template Overview', placeholder: '{{AI_SUMMARY}}', type: 'paragraph' },
    { id: 'detailed_work', label: 'Detailed Work Summary', placeholder: '{{AI_CONTRIBUTIONS}}', type: 'bullet_list' },
    { id: 'daily_log', label: 'Daily Work Log', placeholder: '{{AI_DAILY_LOG}}', type: 'table' },
    { id: 'challenges', label: 'Challenges and Resolutions', placeholder: '{{AI_CHALLENGES}}', type: 'paragraph' },
    { id: 'next_steps', label: 'Next Period Goals', placeholder: '{{AI_CONCLUSION}}', type: 'paragraph' }
  ];
}

export async function importTemplateFile(filePath: string): Promise<ImportedTemplateResult> {
  const ext = path.extname(filePath).toLowerCase();
  const buffer = fs.readFileSync(filePath);
  let text = '';

  if (ext === '.pdf') {
    const parsed = await pdfParse(buffer);
    text = parsed.text || '';
  } else if (ext === '.docx') {
    const parsed = await mammoth.extractRawText({ buffer });
    text = parsed.value || '';
  } else {
    throw new Error('Only PDF and DOCX templates can be imported.');
  }

  const baseName = path.basename(filePath, ext);
  const fields = detectFields(text);
  const structure = {
    name: baseName,
    sections: buildSections(text),
    headerFields: {
      title: baseName,
      includeEmployee: fields.some((field) => /employee|name/i.test(field.label)),
      includeMonth: fields.some((field) => /date|month|year|period/i.test(field.label)),
      includeDepartment: fields.some((field) => /department/i.test(field.label))
    },
    style: 'professional',
    importedFrom: filePath,
    importedText: text.slice(0, 12000),
    fields
  };

  return {
    name: baseName,
    fields,
    structure
  };
}

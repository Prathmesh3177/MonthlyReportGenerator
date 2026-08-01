import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PlusIcon, TrashIcon, TemplatesIcon } from '../components/Icons';

export interface SectionDef {
  id: string;
  label: string;
  placeholder: string;
  type: 'paragraph' | 'bullet_list' | 'table' | 'image_grid';
}

interface TemplateFieldDef {
  id: string;
  label: string;
  type: 'text' | 'date' | 'textarea';
  defaultValue: string;
  required?: boolean;
}

const SECTION_TYPE_OPTIONS = [
  { value: 'paragraph', label: 'Paragraph Text' },
  { value: 'bullet_list', label: 'Bullet Points List' },
  { value: 'table', label: 'Structured Table' },
  { value: 'image_grid', label: 'Screenshot Grid' }
];

const FIELD_TYPE_OPTIONS = [
  { value: 'text', label: 'Text' },
  { value: 'date', label: 'Date' },
  { value: 'textarea', label: 'Long Text' }
];

export default function TemplateDesigner() {
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('id');
  const navigate = useNavigate();

  const [name, setName] = useState<string>('Custom Monthly Report');
  const [style, setStyle] = useState<'professional' | 'compact' | 'government'>('professional');
  const [includeEmployee, setIncludeEmployee] = useState<boolean>(true);
  const [includeMonth, setIncludeMonth] = useState<boolean>(true);
  const [includeDepartment, setIncludeDepartment] = useState<boolean>(false);
  const [templateFields, setTemplateFields] = useState<TemplateFieldDef[]>([
    { id: 'employee_name', label: 'Employee Name', type: 'text', defaultValue: '', required: true },
    { id: 'appraiser_name', label: 'Appraiser Name', type: 'text', defaultValue: '', required: false },
    { id: 'date_from', label: 'Date From', type: 'date', defaultValue: '', required: true },
    { id: 'date_to', label: 'Date To', type: 'date', defaultValue: '', required: true }
  ]);
  const [sections, setSections] = useState<SectionDef[]>([
    { id: 'summary', label: 'Summary', placeholder: '{{AI_SUMMARY}}', type: 'paragraph' },
    { id: 'contributions', label: 'Major Contributions', placeholder: '{{AI_CONTRIBUTIONS}}', type: 'bullet_list' },
    { id: 'challenges', label: 'Challenges', placeholder: '{{AI_CHALLENGES}}', type: 'paragraph' },
    { id: 'achievements', label: 'Achievements', placeholder: '{{AI_ACHIEVEMENTS}}', type: 'bullet_list' },
    { id: 'conclusion', label: 'Conclusion', placeholder: '{{AI_CONCLUSION}}', type: 'paragraph' }
  ]);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Load template if editing existing
  useEffect(() => {
    async function loadTemplateForEdit() {
      if (editId && window.api && window.api.getTemplates) {
        const templates = await window.api.getTemplates();
        const tpl = templates.find((t) => t.id === editId);
        if (tpl && tpl.structure) {
          setName(tpl.name || 'Custom Template');
          if (tpl.structure.sections) setSections(tpl.structure.sections);
          if (tpl.fields || tpl.structure.fields) setTemplateFields(tpl.fields || tpl.structure.fields);
          if (tpl.structure.style) setStyle(tpl.structure.style);
          if (tpl.structure.headerFields) {
            setIncludeEmployee(!!tpl.structure.headerFields.includeEmployee);
            setIncludeMonth(!!tpl.structure.headerFields.includeMonth);
            setIncludeDepartment(!!tpl.structure.headerFields.includeDepartment);
          }
        }
      }
    }
    loadTemplateForEdit();
  }, [editId]);

  const handleAddSection = () => {
    const newId = `sec_${Date.now()}`;
    setSections((prev) => [
      ...prev,
      {
        id: newId,
        label: 'New Section',
        placeholder: `{{AI_${newId.toUpperCase()}}}`,
        type: 'paragraph'
      }
    ]);
  };

  const handleRemoveSection = (index: number) => {
    setSections((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSectionChange = (index: number, key: keyof SectionDef, value: string) => {
    setSections((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [key]: value };
      return updated;
    });
  };

  const handleMoveSection = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === sections.length - 1) return;
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    setSections((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
  };

  const normalizeFieldId = (label: string) =>
    label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `field_${Date.now()}`;

  const handleAddField = () => {
    const label = 'Custom Field';
    setTemplateFields((prev) => [
      ...prev,
      { id: `${normalizeFieldId(label)}_${Date.now()}`, label, type: 'text', defaultValue: '', required: false }
    ]);
  };

  const handleRemoveField = (index: number) => {
    setTemplateFields((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFieldChange = (index: number, key: keyof TemplateFieldDef, value: string | boolean) => {
    setTemplateFields((prev) => {
      const updated = [...prev];
      const next = { ...updated[index], [key]: value };
      if (key === 'label') {
        next.id = normalizeFieldId(String(value));
      }
      updated[index] = next;
      return updated;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSaving) return;
    setIsSaving(true);

    try {
      const structure = {
        name,
        sections,
        fields: templateFields,
        headerFields: {
          title: name,
          includeEmployee,
          includeMonth,
          includeDepartment
        },
        style
      };

      if (window.api && window.api.saveTemplate) {
        await window.api.saveTemplate({
          id: editId || undefined,
          name: name.trim(),
          structure,
          fields: templateFields
        });
        navigate('/templates');
      }
    } catch (err) {
      console.error('Failed to save template:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 p-6 overflow-y-auto max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between bg-[#242424] p-5 rounded-2xl border border-[#333333]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6ee7b7]/10 text-[#6ee7b7] flex items-center justify-center border border-[#6ee7b7]/20">
            <TemplatesIcon size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#f8fafc]">
              {editId ? 'Edit Template' : 'Template Designer'}
            </h1>
            <p className="text-xs text-[#94a3b8]">Customize report section ordering, styles, and headers</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/templates')}
            className="px-4 py-2 text-xs font-medium bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#94a3b8] rounded-xl border border-[#333333]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="designer-form"
            disabled={isSaving || !name.trim()}
            className="px-5 py-2 text-xs font-bold bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save Template'}
          </button>
        </div>
      </div>

      {/* Main Designer Grid (2 columns: Form on Left, Preview on Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Config Form */}
        <form
          id="designer-form"
          onSubmit={handleSave}
          className="lg:col-span-7 space-y-6"
        >
          {/* Template Details */}
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#f8fafc] border-b border-[#333333] pb-2">
              Template Settings
            </h2>

            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1">
                Template Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3.5 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                placeholder="e.g. MKCL Monthly Status Report"
                required
              />
            </div>

            {/* Style Selector */}
            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Design Theme Style
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'professional', label: 'Professional' },
                  { id: 'compact', label: 'Compact Table' },
                  { id: 'government', label: 'Government Format' }
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setStyle(st.id as any)}
                    className={`p-2.5 rounded-xl border text-xs font-medium transition-all ${
                      style === st.id
                        ? 'bg-[#6ee7b7]/20 border-[#6ee7b7] text-[#6ee7b7] font-semibold'
                        : 'bg-[#1a1a1a] border-[#333333] text-[#94a3b8] hover:text-[#f8fafc]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Header Fields Toggles */}
            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-2">
                Header Field Options
              </label>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-[#cbd5e1]">
                  <input
                    type="checkbox"
                    checked={includeEmployee}
                    onChange={(e) => setIncludeEmployee(e.target.checked)}
                    className="accent-[#6ee7b7]"
                  />
                  <span>Employee Name</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-[#cbd5e1]">
                  <input
                    type="checkbox"
                    checked={includeMonth}
                    onChange={(e) => setIncludeMonth(e.target.checked)}
                    className="accent-[#6ee7b7]"
                  />
                  <span>Month / Year</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-[#cbd5e1]">
                  <input
                    type="checkbox"
                    checked={includeDepartment}
                    onChange={(e) => setIncludeDepartment(e.target.checked)}
                    className="accent-[#6ee7b7]"
                  />
                  <span>Department</span>
                </label>
              </div>
            </div>
          </div>

          {/* Fillable Fields */}
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#333333] pb-2">
              <h2 className="text-sm font-bold text-[#f8fafc]">
                Fillable Fields ({templateFields.length})
              </h2>
              <button
                type="button"
                onClick={handleAddField}
                className="flex items-center gap-1 text-xs font-semibold bg-[#6ee7b7]/10 hover:bg-[#6ee7b7]/20 text-[#6ee7b7] border border-[#6ee7b7]/30 px-3 py-1 rounded-lg transition-colors"
              >
                <PlusIcon size={14} />
                <span>Add Field</span>
              </button>
            </div>

            <div className="space-y-3">
              {templateFields.map((field, idx) => (
                <div key={`${field.id}-${idx}`} className="bg-[#1a1a1a] border border-[#333333] rounded-xl p-3.5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] text-[#94a3b8] mb-1">Field Label</label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => handleFieldChange(idx, 'label', e.target.value)}
                        className="w-full bg-[#242424] border border-[#3d3d3d] rounded-lg px-2.5 py-1 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#94a3b8] mb-1">Type</label>
                      <select
                        value={field.type}
                        onChange={(e) => handleFieldChange(idx, 'type', e.target.value)}
                        className="w-full bg-[#242424] border border-[#3d3d3d] rounded-lg px-2 py-1 text-xs text-[#f8fafc] outline-none"
                      >
                        {FIELD_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#94a3b8] mb-1">Fixed Default</label>
                      <input
                        type={field.type === 'date' ? 'date' : 'text'}
                        value={field.defaultValue}
                        onChange={(e) => handleFieldChange(idx, 'defaultValue', e.target.value)}
                        className="w-full bg-[#242424] border border-[#3d3d3d] rounded-lg px-2.5 py-1 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs text-[#cbd5e1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!field.required}
                        onChange={(e) => handleFieldChange(idx, 'required', e.target.checked)}
                        className="accent-[#6ee7b7]"
                      />
                      <span>Required when generating report</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRemoveField(idx)}
                      className="text-xs text-[#f87171] hover:text-white"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section Builder */}
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#333333] pb-2">
              <h2 className="text-sm font-bold text-[#f8fafc]">
                Sections Builder ({sections.length})
              </h2>
              <button
                type="button"
                onClick={handleAddSection}
                className="flex items-center gap-1 text-xs font-semibold bg-[#6ee7b7]/10 hover:bg-[#6ee7b7]/20 text-[#6ee7b7] border border-[#6ee7b7]/30 px-3 py-1 rounded-lg transition-colors"
              >
                <PlusIcon size={14} />
                <span>Add Section</span>
              </button>
            </div>

            <div className="space-y-3">
              {sections.map((sec, idx) => (
                <div
                  key={sec.id || idx}
                  className="bg-[#1a1a1a] border border-[#333333] rounded-xl p-3.5 space-y-3 relative group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1">
                      <span className="font-mono text-xs text-[#6ee7b7] font-bold">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={sec.label}
                        onChange={(e) => handleSectionChange(idx, 'label', e.target.value)}
                        className="bg-[#242424] border border-[#3d3d3d] rounded-lg px-2.5 py-1 text-xs font-semibold text-[#f8fafc] outline-none focus:border-[#6ee7b7] flex-1"
                        placeholder="Section Title Label"
                      />
                    </div>

                    {/* Move Up/Down Controls */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, 'up')}
                        disabled={idx === 0}
                        className="p-1 text-[#94a3b8] hover:text-[#f8fafc] disabled:opacity-30"
                        title="Move Up"
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, 'down')}
                        disabled={idx === sections.length - 1}
                        className="p-1 text-[#94a3b8] hover:text-[#f8fafc] disabled:opacity-30"
                        title="Move Down"
                      >
                        ▼
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(idx)}
                        className="p-1 text-[#94a3b8] hover:text-[#f87171] ml-1"
                        title="Delete Section"
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[10px] text-[#94a3b8] mb-1">
                        Content Format Type
                      </label>
                      <select
                        value={sec.type}
                        onChange={(e) => handleSectionChange(idx, 'type', e.target.value)}
                        className="w-full bg-[#242424] border border-[#3d3d3d] rounded-lg px-2 py-1 text-[#f8fafc] outline-none"
                      >
                        {SECTION_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-[#94a3b8] mb-1">
                        Placeholder Tag
                      </label>
                      <div className="font-mono text-[11px] bg-[#242424] text-[#6ee7b7] px-2 py-1 rounded-lg border border-[#333333] truncate">
                        {sec.placeholder || `{{AI_${sec.id.toUpperCase()}}}`}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Right Column: Live Structure Preview */}
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-xs font-bold text-[#94a3b8] uppercase tracking-wider">
            Live Template Preview
          </h2>

          <div className="bg-[#141414] border border-[#333333] rounded-2xl p-6 shadow-2xl space-y-5 text-xs">
            {/* Header Preview */}
            <div className="border-b border-[#2a2a2a] pb-4 text-center space-y-1">
              <h3 className="text-base font-bold text-[#f8fafc] tracking-tight">{name}</h3>
              <div className="text-[11px] text-[#94a3b8] flex flex-wrap items-center justify-center gap-3">
                {includeMonth && <span>Month: July 2026</span>}
                {includeEmployee && <span>Author: Staff Engineer</span>}
                {includeDepartment && <span>Dept: Engineering</span>}
              </div>
            </div>

            {/* Sections Preview */}
            <div className="space-y-4">
              {sections.map((sec) => (
                <div key={sec.id} className="space-y-1.5">
                  <div className="font-bold text-[#6ee7b7] text-xs font-mono flex items-center gap-1.5">
                    <span>■</span>
                    <span>{sec.label}</span>
                  </div>

                  {sec.type === 'paragraph' && (
                    <div className="text-[11px] text-[#94a3b8] bg-[#1e1e1e] p-2.5 rounded-lg border border-[#2a2a2a] leading-relaxed">
                      Paragraph placeholder for {sec.label}...
                    </div>
                  )}

                  {sec.type === 'bullet_list' && (
                    <div className="text-[11px] text-[#94a3b8] bg-[#1e1e1e] p-2.5 rounded-lg border border-[#2a2a2a] space-y-1">
                      <div>• First major bullet point item</div>
                      <div>• Second milestone deliverable item</div>
                    </div>
                  )}

                  {sec.type === 'table' && (
                    <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg p-2 text-[10px] text-[#94a3b8]">
                      <div className="grid grid-cols-3 font-bold border-b border-[#333] pb-1 mb-1 text-[#cbd5e1]">
                        <span>Task</span>
                        <span>Status</span>
                        <span>Remarks</span>
                      </div>
                      <div className="grid grid-cols-3">
                        <span>API Integration</span>
                        <span className="text-[#6ee7b7]">Done</span>
                        <span>Verified</span>
                      </div>
                    </div>
                  )}

                  {sec.type === 'image_grid' && (
                    <div className="grid grid-cols-2 gap-2 bg-[#1e1e1e] p-2 rounded-lg border border-[#2a2a2a]">
                      <div className="h-12 bg-[#000] rounded flex items-center justify-center text-[9px] text-[#6ee7b7] font-mono">
                        📷 Image 1
                      </div>
                      <div className="h-12 bg-[#000] rounded flex items-center justify-center text-[9px] text-[#6ee7b7] font-mono">
                        📷 Image 2
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

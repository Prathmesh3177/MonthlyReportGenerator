import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { TemplatesIcon, PlusIcon, EditIcon, TrashIcon } from '../components/Icons';

export interface TemplateItem {
  id: string;
  name: string;
  structure: {
    name?: string;
    sections?: any[];
    headerFields?: any;
    style?: string;
    fields?: any[];
  };
  fields?: any[];
}

export default function Templates() {
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const navigate = useNavigate();

  const loadTemplates = async () => {
    setIsLoading(true);
    try {
      if (window.api && window.api.getTemplates) {
        const fetched = await window.api.getTemplates();
        setTemplates(fetched || []);
      }
    } catch (err) {
      console.error('Failed to load templates:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const handleDuplicate = async (tpl: TemplateItem) => {
    try {
      if (window.api && window.api.saveTemplate) {
        const copyName = `${tpl.name} (Copy)`;
        const newStructure = { ...tpl.structure, name: copyName };
        await window.api.saveTemplate({ name: copyName, structure: newStructure });
        await loadTemplates();
      }
    } catch (err) {
      console.error('Failed to duplicate template:', err);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete template "${name}"?`)) {
      try {
        if (window.api && window.api.deleteTemplate) {
          await window.api.deleteTemplate(id);
          await loadTemplates();
        }
      } catch (err) {
        console.error('Failed to delete template:', err);
      }
    }
  };

  const handleImportTemplate = async () => {
    try {
      if (!window.api?.importTemplateFile || !window.api?.saveTemplate) return;
      const imported = await window.api.importTemplateFile();
      if (!imported) return;
      const saved = await window.api.saveTemplate({
        name: imported.name,
        structure: imported.structure,
        fields: imported.fields
      });
      await loadTemplates();
      navigate(`/templates/designer?id=${saved.id}`);
    } catch (err: any) {
      console.error('Failed to import template:', err);
      window.alert(err?.message || 'Could not import that template file.');
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#242424] p-5 rounded-2xl border border-[#333333]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6ee7b7]/10 text-[#6ee7b7] flex items-center justify-center border border-[#6ee7b7]/20">
            <TemplatesIcon size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#f8fafc]">Report Templates</h1>
            <p className="text-xs text-[#94a3b8]">Custom output structures for monthly status reporting</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleImportTemplate}
            className="flex items-center gap-2 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#6ee7b7] border border-[#6ee7b7]/30 font-bold px-4 py-2.5 rounded-xl transition-all shadow-md active:scale-95 shrink-0 text-sm"
          >
            <span>Import PDF/DOCX</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/templates/designer')}
            className="flex items-center gap-2 bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] font-bold px-4 py-2.5 rounded-xl transition-all shadow-md active:scale-95 shrink-0 text-sm"
          >
            <PlusIcon size={18} />
            <span>New Template</span>
          </button>
        </div>
      </div>

      {/* Templates Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-[#94a3b8]">
          <div className="w-6 h-6 border-2 border-[#6ee7b7] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span className="text-xs font-mono">Loading saved templates...</span>
        </div>
      ) : templates.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => {
            const sections = tpl.structure?.sections || [];
            const style = tpl.structure?.style || 'professional';
            const fields = tpl.fields || tpl.structure?.fields || [];

            return (
              <div
                key={tpl.id}
                className="bg-[#242424] hover:bg-[#2a2a2a] border border-[#333333] hover:border-[#6ee7b7]/40 rounded-2xl p-5 transition-all flex flex-col justify-between shadow-sm group"
              >
                <div>
                  {/* Top Bar: Style Badge & Actions */}
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1a1a1a] text-[#6ee7b7] border border-[#6ee7b7]/20 font-semibold">
                      {style}
                    </span>

                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => navigate(`/templates/designer?id=${tpl.id}`)}
                        className="p-1.5 text-[#94a3b8] hover:text-[#6ee7b7] hover:bg-[#1a1a1a] rounded transition-colors"
                        title="Edit Template"
                      >
                        <EditIcon size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(tpl)}
                        className="p-1.5 text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#1a1a1a] rounded transition-colors font-mono text-xs"
                        title="Duplicate Template"
                      >
                        📋
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tpl.id, tpl.name)}
                        className="p-1.5 text-[#94a3b8] hover:text-[#f87171] hover:bg-[#1a1a1a] rounded transition-colors"
                        title="Delete Template"
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="text-base font-bold text-[#f8fafc] mb-2 group-hover:text-[#6ee7b7] transition-colors">
                    {tpl.name}
                  </h3>

                  {/* Section List Summary */}
                  <div className="space-y-1 bg-[#1a1a1a] p-3 rounded-xl border border-[#333333] mb-4 text-xs font-mono">
                    <div className="text-[11px] text-[#94a3b8] mb-1 font-semibold font-sans">
                      {sections.length} Section{sections.length !== 1 ? 's' : ''} / {fields.length} Field{fields.length !== 1 ? 's' : ''}
                    </div>
                    {sections.slice(0, 4).map((sec: any) => (
                      <div key={sec.id || sec.label} className="text-[#cbd5e1] truncate flex items-center gap-1.5">
                        <span className="text-[#6ee7b7]">•</span>
                        <span>{sec.label}</span>
                        <span className="text-[9px] text-[#64748b]">({sec.type})</span>
                      </div>
                    ))}
                    {sections.length > 4 && (
                      <div className="text-[10px] text-[#64748b] pt-0.5">
                        + {sections.length - 4} more sections...
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Action */}
                <button
                  type="button"
                  onClick={() => navigate(`/reports?templateId=${tpl.id}`)}
                  className="w-full bg-[#1a1a1a] hover:bg-[#6ee7b7] hover:text-[#064e3b] text-[#6ee7b7] border border-[#6ee7b7]/30 font-bold py-2 rounded-xl text-xs transition-colors text-center"
                >
                  Use Template in Report Generator →
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#242424]/60 border border-dashed border-[#3d3d3d] rounded-2xl p-12 text-center text-[#94a3b8] space-y-3">
          <p className="text-sm font-semibold text-[#f8fafc]">No templates available</p>
          <button
            type="button"
            onClick={() => navigate('/templates/designer')}
            className="text-xs font-semibold text-[#6ee7b7] hover:underline"
          >
            + Create your first template
          </button>
        </div>
      )}
    </div>
  );
}

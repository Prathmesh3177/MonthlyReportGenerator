import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TemplateItem } from './Templates';
import { ReportsIcon, SparklesIcon } from '../components/Icons';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

interface ReportSection {
  id: string;
  label: string;
  type: string;
  content: string;
}

export default function ReportEditor() {
  const [searchParams] = useSearchParams();
  const initialTemplateId = searchParams.get('templateId');

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [customPrompt, setCustomPrompt] = useState<string>(
    'Generate a professional 3-5 page monthly report. Expand brief entries into detailed accomplishments, include daily progress, challenges, metrics, collaboration, and next-month goals. Keep template field values exactly as provided.'
  );

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [reportTitle, setReportTitle] = useState<string>('Monthly Work Report');
  const [reportSections, setReportSections] = useState<ReportSection[]>([]);
  const [reportMetadata, setReportMetadata] = useState<any>(null);
  const [entryImages, setEntryImages] = useState<string[]>([]);
  const [selectedExportImages, setSelectedExportImages] = useState<string[]>([]);
  const [showImageGrid, setShowImageGrid] = useState<boolean>(false);

  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  // AI Rewrite Modal State
  const [activeRewriteIdx, setActiveRewriteIdx] = useState<number | null>(null);
  const [rewriteInstruction, setRewriteInstruction] = useState<string>('Make more formal and expand details');
  const [isRewriting, setIsRewriting] = useState<boolean>(false);

  // Load Templates
  const loadTemplates = useCallback(async () => {
    try {
      if (window.api && window.api.getTemplates) {
        const fetched = await window.api.getTemplates();
        setTemplates(fetched || []);
        if (fetched && fetched.length > 0) {
          const defaultId = initialTemplateId && fetched.some((t) => t.id === initialTemplateId)
            ? initialTemplateId
            : fetched[0].id;
          setSelectedTemplateId(defaultId);
        }
      }
    } catch (err) {
      console.error('Failed to load templates:', err);
    }
  }, [initialTemplateId]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const selectedTemplate = useMemo(
    () => templates.find((tpl) => tpl.id === selectedTemplateId),
    [templates, selectedTemplateId]
  );

  const selectedTemplateFields = useMemo(
    () => selectedTemplate?.fields || selectedTemplate?.structure?.fields || [],
    [selectedTemplate]
  );

  const generatedFields = useMemo(
    () => (reportMetadata?.fields || []).filter((field: any) => field.value),
    [reportMetadata]
  );

  useEffect(() => {
    const nextValues: Record<string, string> = {};
    selectedTemplateFields.forEach((field: any) => {
      nextValues[field.id] = fieldValues[field.id] ?? field.defaultValue ?? '';
    });
    setFieldValues(nextValues);
  }, [selectedTemplateId, selectedTemplateFields.length]);

  // Load monthly images
  const loadMonthlyImages = useCallback(async () => {
    try {
      if (window.api && window.api.getEntriesByMonth) {
        const entries = await window.api.getEntriesByMonth(selectedMonth, selectedYear);
        const images: string[] = [];
        entries.forEach((e: any) => {
          if (e.imagePaths && Array.isArray(e.imagePaths)) {
            e.imagePaths.forEach((img: string) => {
              if (img && !images.includes(img)) {
                images.push(img);
              }
            });
          }
        });
        setEntryImages(images);
        setSelectedExportImages(images); // default select all
      }
    } catch (err) {
      console.error('Failed to load monthly entry images:', err);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    loadMonthlyImages();
  }, [loadMonthlyImages]);

  // Generate Report Action
  const handleGenerateReport = async () => {
    if (isGenerating || !selectedTemplateId) return;
    setIsGenerating(true);
    setStatusMessage('');

    try {
      if (window.api && window.api.generateReport) {
        const result = await window.api.generateReport(
          selectedMonth,
          selectedYear,
          selectedTemplateId,
          customPrompt,
          fieldValues
        );

        if (result && result.sections) {
          const generatedContent = result.content ? JSON.parse(result.content) : null;
          setReportTitle(generatedContent?.title || `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear} Monthly Report`);
          setReportSections(result.sections);
          setReportMetadata(result.metadata || generatedContent || null);
        }
      }
    } catch (err) {
      console.error('Failed to generate report:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Section content editor handler
  const handleSectionContentChange = (index: number, newContent: string) => {
    setReportSections((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], content: newContent };
      return updated;
    });
  };

  // Rich Text Formatting Helper Actions
  const applyFormat = (index: number, formatType: 'bold' | 'italic' | 'list' | 'heading') => {
    setReportSections((prev) => {
      const updated = [...prev];
      const current = updated[index].content;
      let nextContent = current;

      if (formatType === 'bold') {
        nextContent = `**${current || 'bold text'}**`;
      } else if (formatType === 'italic') {
        nextContent = `_${current || 'italic text'}_`;
      } else if (formatType === 'list') {
        nextContent = current
          .split('\n')
          .map((line) => (line.startsWith('- ') ? line : `- ${line}`))
          .join('\n');
      } else if (formatType === 'heading') {
        nextContent = `### ${current}`;
      }

      updated[index] = { ...updated[index], content: nextContent };
      return updated;
    });
  };

  // AI Rewrite Handler
  const handleExecuteRewrite = async () => {
    if (activeRewriteIdx === null || isRewriting) return;
    setIsRewriting(true);

    try {
      const targetSection = reportSections[activeRewriteIdx];
      if (window.api && window.api.rewriteText) {
        const rewritten = await window.api.rewriteText(
          targetSection.content,
          rewriteInstruction
        );
        handleSectionContentChange(activeRewriteIdx, rewritten);
      }
      setActiveRewriteIdx(null);
    } catch (err) {
      console.error('AI Rewrite failed:', err);
    } finally {
      setIsRewriting(false);
    }
  };

  // Toggle export image selection
  const toggleExportImage = (imgPath: string) => {
    setSelectedExportImages((prev) =>
      prev.includes(imgPath) ? prev.filter((p) => p !== imgPath) : [...prev, imgPath]
    );
  };

  // Word Count Calculation
  const totalWordCount = useMemo(() => {
    return reportSections.reduce((acc, sec) => {
      const words = sec.content ? sec.content.trim().split(/\s+/).filter(Boolean).length : 0;
      return acc + words;
    }, 0);
  }, [reportSections]);

  // Save Draft Report
  const handleSaveDraft = async () => {
    if (isSavingDraft) return;
    setIsSavingDraft(true);

    try {
      const fullContentJSON = JSON.stringify({
        title: reportTitle,
        sections: reportSections,
        metadata: reportMetadata
      });

      if (window.api && window.api.saveReport) {
        await window.api.saveReport({
          month: selectedMonth,
          year: selectedYear,
          content: fullContentJSON
        });
        setStatusMessage('Draft report saved successfully!');
        setTimeout(() => setStatusMessage(''), 3000);
      }
    } catch (err) {
      console.error('Failed to save report draft:', err);
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Export Handlers
  const handleExportDocx = async () => {
    try {
      if (window.api && window.api.exportDocx) {
        const res = await window.api.exportDocx(reportTitle, reportSections, selectedExportImages, reportMetadata);
        if (res && res.success) {
          setStatusMessage(`Exported DOCX to: ${res.filePath.split(/[/\\]/).pop()}`);
          setTimeout(() => setStatusMessage(''), 4000);
        }
      }
    } catch (err) {
      console.error('Failed to export DOCX:', err);
    }
  };

  const handleExportPdf = async () => {
    try {
      if (window.api && window.api.exportPdf) {
        const res = await window.api.exportPdf(reportTitle, reportSections, reportMetadata);
        if (res && res.success) {
          setStatusMessage(`Exported PDF to: ${res.filePath.split(/[/\\]/).pop()}`);
          setTimeout(() => setStatusMessage(''), 4000);
        }
      }
    } catch (err) {
      console.error('Failed to export PDF:', err);
    }
  };

  const handleExportMarkdown = async () => {
    try {
      if (window.api && window.api.exportMarkdown) {
        const mdText = await window.api.exportMarkdown(reportTitle, reportSections, reportMetadata);
        const blob = new Blob([mdText], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${reportTitle.replace(/\s+/g, '_')}.md`;
        a.click();
        URL.revokeObjectURL(url);
        setStatusMessage('Exported Markdown file!');
        setTimeout(() => setStatusMessage(''), 3000);
      }
    } catch (err) {
      console.error('Failed to export Markdown:', err);
    }
  };

  const handleCopyToClipboard = async () => {
    if (window.api && window.api.exportMarkdown) {
      const mdText = await window.api.exportMarkdown(reportTitle, reportSections, reportMetadata);
      navigator.clipboard.writeText(mdText);
      setStatusMessage('Report copied to clipboard!');
      setTimeout(() => setStatusMessage(''), 3000);
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#242424] p-5 rounded-2xl border border-[#333333]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6ee7b7]/10 text-[#6ee7b7] flex items-center justify-center border border-[#6ee7b7]/20">
            <ReportsIcon size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#f8fafc]">Monthly Report Editor</h1>
            <p className="text-xs text-[#94a3b8]">Generate, edit, and export formatted monthly work reports</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {statusMessage && (
            <span className="text-xs text-[#6ee7b7] font-mono animate-fadeIn">
              ✓ {statusMessage}
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={isSavingDraft || reportSections.length === 0}
            className="px-4 py-2 text-xs font-semibold bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#f8fafc] border border-[#333333] rounded-xl transition-colors disabled:opacity-40"
          >
            {isSavingDraft ? 'Saving...' : 'Save Draft'}
          </button>
        </div>
      </div>

      {/* Generation Configuration Controls Bar */}
      <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Month Selector */}
          <div>
            <label className="block text-xs font-medium text-[#94a3b8] mb-1">
              Select Month
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* Year Selector */}
          <div>
            <label className="block text-xs font-medium text-[#94a3b8] mb-1">
              Select Year
            </label>
            <input
              type="number"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
            />
          </div>

          {/* Template Selector */}
          <div>
            <label className="block text-xs font-medium text-[#94a3b8] mb-1">
              Output Template
            </label>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedTemplateFields.length > 0 && (
          <div className="border-t border-[#333333] pt-4">
            <div className="flex items-center justify-between mb-3">
              <label className="block text-xs font-bold text-[#f8fafc]">
                Template Fields
              </label>
              <span className="text-[10px] text-[#94a3b8] font-mono">
                Values are kept fixed in AI output
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {selectedTemplateFields.map((field: any) => (
                <div key={field.id}>
                  <label className="block text-[10px] font-medium text-[#94a3b8] mb-1">
                    {field.label}{field.required ? ' *' : ''}
                  </label>
                  {field.type === 'textarea' ? (
                    <textarea
                      rows={2}
                      value={fieldValues[field.id] || ''}
                      onChange={(e) => setFieldValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7] resize-none"
                    />
                  ) : (
                    <input
                      type={field.type === 'date' ? 'date' : 'text'}
                      value={fieldValues[field.id] || ''}
                      onChange={(e) => setFieldValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Custom Prompt Area */}
        <div>
          <label className="block text-xs font-medium text-[#94a3b8] mb-1">
            AI Prompt Customization
          </label>
          <textarea
            rows={2}
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7] resize-none"
          />
        </div>

        {/* Generate Button */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={isGenerating}
            className="flex items-center gap-2 bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] font-extrabold px-6 py-2.5 rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 text-xs"
          >
            {isGenerating ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-[#064e3b] border-t-transparent rounded-full animate-spin" />
                <span>Generating Report with AI...</span>
              </>
            ) : (
              <span>⚡ Generate Report with AI</span>
            )}
          </button>
        </div>
      </div>

      {/* Editor Content Area */}
      {reportSections.length > 0 ? (
        <div className="space-y-6">
          {/* Toolbar & Meta Header */}
          <div className="bg-[#242424] border border-[#333333] p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#f8fafc] font-mono text-sm">{reportTitle}</span>
              <span className="text-xs bg-[#6ee7b7]/15 text-[#6ee7b7] px-2.5 py-0.5 rounded-full font-mono font-semibold">
                {totalWordCount} words
              </span>
            </div>

            {/* Export Actions Buttons Group */}
            <div className="flex flex-wrap items-center gap-2">
              {entryImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowImageGrid(!showImageGrid)}
                  className="px-3 py-1.5 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#fbbf24] border border-[#fbbf24]/30 rounded-lg transition-colors font-mono"
                >
                  🖼️ Images ({selectedExportImages.length}/{entryImages.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyToClipboard}
                className="px-3 py-1.5 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#cbd5e1] border border-[#333333] rounded-lg transition-colors"
                title="Copy text to clipboard"
              >
                📋 Copy
              </button>
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="px-3 py-1.5 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-lg transition-colors font-mono"
              >
                .MD Export
              </button>
              <button
                type="button"
                onClick={handleExportDocx}
                className="px-3 py-1.5 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#60a5fa] border border-[#60a5fa]/30 rounded-lg transition-colors font-mono font-bold"
              >
                .DOCX Export
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="px-3 py-1.5 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#f472b6] border border-[#f472b6]/30 rounded-lg transition-colors font-mono font-bold"
              >
                .PDF Export
              </button>
            </div>
          </div>

          {generatedFields.length > 0 && (
            <div className="bg-[#242424] border border-[#333333] rounded-2xl p-4">
              <div className="text-[11px] text-[#94a3b8] uppercase tracking-wider font-semibold mb-3">
                Fixed Template Fields in This Report
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {generatedFields.map((field: any) => (
                  <div key={field.id} className="bg-[#1a1a1a] border border-[#333333] rounded-lg px-3 py-2">
                    <div className="text-[10px] text-[#94a3b8] truncate">{field.label}</div>
                    <div className="text-xs text-[#f8fafc] font-semibold truncate">{field.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Monthly Entry Image Selection Grid */}
          {showImageGrid && entryImages.length > 0 && (
            <div className="bg-[#242424] border border-[#fbbf24]/40 p-4 rounded-2xl space-y-3 animate-fadeIn">
              <div className="text-xs font-bold text-[#fbbf24]">
                Select Monthly Screenshots to Include in DOCX Export:
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {entryImages.map((imgPath, idx) => {
                  const isSelected = selectedExportImages.includes(imgPath);
                  const filename = imgPath.split(/[/\\]/).pop() || imgPath;
                  return (
                    <div
                      key={idx}
                      onClick={() => toggleExportImage(imgPath)}
                      className={`p-2 rounded-xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#fbbf24]/10 border-[#fbbf24]'
                          : 'bg-[#1a1a1a] border-[#333333] opacity-60 hover:opacity-100'
                      }`}
                    >
                      <div className="text-[10px] font-mono text-[#e2e8f0] truncate mb-1">
                        {isSelected ? '✓ ' : ''}{filename}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Separate Tiptap/Rich Section Editors */}
          <div className="space-y-4">
            {reportSections.map((sec, idx) => (
              <div
                key={sec.id || idx}
                className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-3"
              >
                {/* Section Header & Inline Formatting Toolbar */}
                <div className="flex items-center justify-between border-b border-[#333333] pb-2">
                  <h3 className="text-sm font-bold text-[#6ee7b7] font-mono flex items-center gap-2">
                    <span>■</span>
                    <span>{sec.label}</span>
                    <span className="text-[10px] text-[#94a3b8] font-normal font-sans">({sec.type})</span>
                  </h3>

                  {/* Formatting Tool Buttons & AI Rewrite Button */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveRewriteIdx(activeRewriteIdx === idx ? null : idx)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#6ee7b7]/15 hover:bg-[#6ee7b7]/25 text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-lg transition-colors"
                      title="Rewrite this section with AI"
                    >
                      <SparklesIcon size={14} />
                      <span>✨ AI Rewrite</span>
                    </button>

                    <div className="flex items-center gap-1 bg-[#1a1a1a] p-1 rounded-lg border border-[#333333]">
                      <button
                        type="button"
                        onClick={() => applyFormat(idx, 'bold')}
                        className="px-2 py-0.5 text-xs font-bold text-[#94a3b8] hover:text-[#f8fafc] rounded"
                        title="Bold"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormat(idx, 'italic')}
                        className="px-2 py-0.5 text-xs italic text-[#94a3b8] hover:text-[#f8fafc] rounded"
                        title="Italic"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormat(idx, 'list')}
                        className="px-2 py-0.5 text-xs text-[#94a3b8] hover:text-[#f8fafc] rounded"
                        title="Bullet List"
                      >
                        • List
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormat(idx, 'heading')}
                        className="px-2 py-0.5 text-xs font-mono text-[#94a3b8] hover:text-[#f8fafc] rounded"
                        title="Heading"
                      >
                        H3
                      </button>
                    </div>
                  </div>
                </div>

                {/* AI Rewrite Instructions Box */}
                {activeRewriteIdx === idx && (
                  <div className="bg-[#1a1a1a] border border-[#6ee7b7]/40 p-3 rounded-xl space-y-2 animate-fadeIn">
                    <div className="text-xs font-semibold text-[#6ee7b7] flex items-center gap-1.5">
                      <SparklesIcon size={14} />
                      <span>AI Rewrite Instruction</span>
                    </div>
                    <input
                      type="text"
                      value={rewriteInstruction}
                      onChange={(e) => setRewriteInstruction(e.target.value)}
                      placeholder="e.g. Make formal, summarize into 3 bullet points, or fix grammar"
                      className="w-full bg-[#242424] border border-[#3d3d3d] rounded-lg px-3 py-1.5 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveRewriteIdx(null)}
                        className="px-3 py-1 text-xs text-[#94a3b8] hover:text-[#f8fafc]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleExecuteRewrite}
                        disabled={isRewriting}
                        className="flex items-center gap-1.5 px-4 py-1 text-xs font-bold bg-[#6ee7b7] text-[#064e3b] rounded-lg hover:bg-[#34d399] transition-colors disabled:opacity-50"
                      >
                        {isRewriting ? (
                          <>
                            <div className="w-3 h-3 border-2 border-[#064e3b] border-t-transparent rounded-full animate-spin" />
                            <span>Rewriting...</span>
                          </>
                        ) : (
                          <span>Apply Rewrite</span>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Editable Textarea Content Zone */}
                <textarea
                  rows={4}
                  value={sec.content}
                  onChange={(e) => handleSectionContentChange(idx, e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-[#333333] rounded-xl p-3 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7] leading-relaxed font-sans"
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-[#242424]/60 border border-dashed border-[#3d3d3d] rounded-2xl p-12 text-center text-[#94a3b8] space-y-3">
          <div className="w-12 h-12 bg-[#1a1a1a] rounded-full flex items-center justify-center mx-auto text-[#6ee7b7]">
            <ReportsIcon size={24} />
          </div>
          <h3 className="text-sm font-semibold text-[#f8fafc]">No report content generated yet</h3>
          <p className="text-xs max-w-sm mx-auto">
            Select a month, year, and output template above, then click <strong className="text-[#6ee7b7]">"Generate Report with AI"</strong> to assemble your work entries into a report.
          </p>
        </div>
      )}
    </div>
  );
}

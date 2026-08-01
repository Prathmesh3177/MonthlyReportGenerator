import React, { useState, useEffect } from 'react';
import { Entry, Project } from './EntryCard';
import {
  CloseIcon,
  EditIcon,
  TrashIcon,
  ImageIcon,
  GitCommitIcon,
  GitPullRequestIcon,
  TicketIcon,
  ExternalLinkIcon
} from './Icons';

interface EntryDetailModalProps {
  entry: Entry | null;
  projects: Project[];
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (updatedEntry: Entry) => void;
  onDelete: (entryId: string) => void;
}

const AVAILABLE_TAGS = ['Backend', 'Frontend', 'Bug', 'Feature', 'Meeting', 'Research'];

export default function EntryDetailModal({
  entry,
  projects,
  isOpen,
  onClose,
  onUpdate,
  onDelete
}: EntryDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [date, setDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<'in_progress' | 'completed'>('completed');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mrDescription, setMrDescription] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [redmineTicket, setRedmineTicket] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [imagePaths, setImagePaths] = useState<string[]>([]);
  const [dailyLogDate, setDailyLogDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dailyLogNote, setDailyLogNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (entry) {
      setProjectId(entry.projectId || (projects[0]?.id ?? 'general-default'));
      setDate(entry.startDate || entry.date || '');
      setEndDate(entry.endDate || '');
      setStatus(entry.status || 'completed');
      setTitle(entry.title || '');
      setDescription(entry.description || '');
      setMrDescription(entry.mrDescription || '');
      setCommitMessage(entry.commitMessage || '');
      setRedmineTicket(entry.redmineTicket || '');
      setTags(entry.tags || []);
      setImagePaths(entry.imagePaths || []);
      setIsEditing(false);
    }
  }, [entry, projects]);

  if (!isOpen || !entry) return null;

  const currentProject = projects.find((p) => p.id === (isEditing ? projectId : entry.projectId));

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleOpenImage = (filePath: string) => {
    if (window.api && window.api.openPath) {
      window.api.openPath(filePath);
    }
  };

  const handleAttachMoreImages = async () => {
    if (window.api && window.api.selectFiles) {
      const files = await window.api.selectFiles([
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }
      ]);
      if (files && files.length > 0) {
        setImagePaths((prev) => [...prev, ...files]);
      }
    }
  };

  const removeImage = (index: number) => {
    setImagePaths((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);

    try {
      const updates = {
        projectId,
        date,
        startDate: date,
        endDate,
        status: endDate ? 'completed' : status,
        title: title.trim() || 'Work Entry',
        description,
        mrDescription,
        commitMessage,
        redmineTicket,
        tags,
        imagePaths
      };

      if (window.api && window.api.updateEntry) {
        const updated = await window.api.updateEntry(entry.id, updates);
        if (updated) {
          onUpdate(updated);
        }
      }
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update entry:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddDailyLog = async () => {
    if (!dailyLogNote.trim() || !window.api?.addDailyLog) return;
    const updated = await window.api.addDailyLog(entry.id, {
      date: dailyLogDate,
      note: dailyLogNote.trim()
    });
    if (updated) {
      onUpdate(updated);
      setDailyLogNote('');
      setStatus('in_progress');
      setEndDate('');
    }
  };

  const handleCompleteTask = async () => {
    if (!window.api?.completeTask) return;
    const completedOn = endDate || new Date().toISOString().split('T')[0];
    const updated = await window.api.completeTask(entry.id, completedOn);
    if (updated) {
      onUpdate(updated);
      setEndDate(completedOn);
      setStatus('completed');
    }
  };

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this work entry?')) {
      onDelete(entry.id);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
      <div className="w-full max-w-2xl bg-[#1e1e1e] border border-[#333333] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#141414] border-b border-[#2a2a2a]">
          <div className="flex items-center gap-3">
            {currentProject && (
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: `${currentProject.color}20`,
                  color: currentProject.color
                }}
              >
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: currentProject.color }}
                />
                {currentProject.name}
              </span>
            )}
            <span className="text-xs text-[#94a3b8] font-mono">
              {entry.startDate || entry.date}{entry.endDate ? ` to ${entry.endDate}` : ''}
            </span>
            {entry.status === 'in_progress' && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#fbbf24]/10 text-[#fbbf24] border border-[#fbbf24]/30 font-mono">
                In Progress
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isEditing ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2a2a2a] hover:bg-[#333333] text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-lg transition-colors"
                >
                  <EditIcon size={14} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2a2a2a] hover:bg-[#f87171]/20 text-[#f87171] border border-[#f87171]/30 rounded-lg transition-colors"
                >
                  <TrashIcon size={14} />
                  <span>Delete</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3 py-1.5 text-xs text-[#94a3b8] hover:text-[#f8fafc] bg-[#2a2a2a] rounded-lg"
              >
                Cancel Edit
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#2a2a2a] rounded-lg ml-2 transition-colors"
            >
              <CloseIcon size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {!isEditing ? (
            /* VIEW MODE */
            <>
              <div>
                <h2 className="text-xl font-bold text-[#f8fafc] mb-2">
                  {entry.title || 'Untitled Entry'}
                </h2>
                {entry.description && (
                  <p className="text-sm text-[#cbd5e1] whitespace-pre-wrap leading-relaxed bg-[#141414] p-4 rounded-xl border border-[#2a2a2a]">
                    {entry.description}
                  </p>
                )}
              </div>

              <div className="bg-[#141414] p-4 rounded-xl border border-[#2a2a2a] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-xs text-[#94a3b8] uppercase tracking-wider font-semibold">
                    Daily Sub-Entries
                  </h4>
                  {entry.status === 'in_progress' && (
                    <button
                      type="button"
                      onClick={handleCompleteTask}
                      className="px-3 py-1.5 text-xs font-bold bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] rounded-lg"
                    >
                      Mark Complete
                    </button>
                  )}
                </div>

                {entry.dailyLogs && entry.dailyLogs.length > 0 ? (
                  <div className="space-y-2">
                    {entry.dailyLogs.map((log, idx) => (
                      <div key={`${log.createdAt}-${idx}`} className="border-l-2 border-[#6ee7b7]/40 pl-3 py-1">
                        <div className="text-[11px] text-[#6ee7b7] font-mono">{log.date}</div>
                        <div className="text-xs text-[#cbd5e1] whitespace-pre-wrap">{log.note}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748b]">No daily progress has been added for this task yet.</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[#2a2a2a]">
                  <input
                    type="date"
                    value={dailyLogDate}
                    onChange={(e) => setDailyLogDate(e.target.value)}
                    className="bg-[#1e1e1e] border border-[#333333] rounded-lg px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                  />
                  <input
                    type="text"
                    value={dailyLogNote}
                    onChange={(e) => setDailyLogNote(e.target.value)}
                    placeholder="Progress note"
                    className="sm:col-span-2 bg-[#1e1e1e] border border-[#333333] rounded-lg px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDailyLog}
                    disabled={!dailyLogNote.trim()}
                    className="px-3 py-2 text-xs font-bold bg-[#2a2a2a] hover:bg-[#333333] text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-lg disabled:opacity-40"
                  >
                    Add Progress
                  </button>
                </div>
              </div>

              {/* Technical Metadata Chips */}
              {(entry.mrDescription || entry.commitMessage || entry.redmineTicket) && (
                <div className="bg-[#141414] p-4 rounded-xl border border-[#2a2a2a] space-y-2 font-mono text-xs">
                  {entry.mrDescription && (
                    <div className="flex items-center gap-2">
                      <GitPullRequestIcon size={14} className="text-[#34d399]" />
                      <span className="text-[#94a3b8] min-w-[110px]">MR Description:</span>
                      <span className="text-[#a7f3d0] font-semibold">{entry.mrDescription}</span>
                    </div>
                  )}
                  {entry.commitMessage && (
                    <div className="flex items-center gap-2">
                      <GitCommitIcon size={14} className="text-[#94a3b8]" />
                      <span className="text-[#94a3b8] min-w-[110px]">Commit:</span>
                      <span className="text-[#e2e8f0]">{entry.commitMessage}</span>
                    </div>
                  )}
                  {entry.redmineTicket && (
                    <div className="flex items-center gap-2">
                      <TicketIcon size={14} className="text-[#fbbf24]" />
                      <span className="text-[#94a3b8] min-w-[110px]">Redmine Ticket:</span>
                      <span className="text-[#fde68a] font-semibold">{entry.redmineTicket}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Tags */}
              {entry.tags && entry.tags.length > 0 && (
                <div>
                  <h4 className="text-xs text-[#94a3b8] uppercase tracking-wider mb-2 font-semibold">
                    Category Tags
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {entry.tags.map((t) => (
                      <span
                        key={t}
                        className="bg-[#6ee7b7]/15 text-[#6ee7b7] border border-[#6ee7b7]/30 px-2.5 py-1 rounded-md text-xs font-mono font-medium"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Attached Screenshots */}
              {entry.imagePaths && entry.imagePaths.length > 0 && (
                <div>
                  <h4 className="text-xs text-[#94a3b8] uppercase tracking-wider mb-2 font-semibold flex items-center gap-1.5">
                    <ImageIcon size={14} />
                    Attached Screenshots ({entry.imagePaths.length})
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {entry.imagePaths.map((imgPath, idx) => {
                      const fileName = imgPath.split(/[/\\]/).pop() || imgPath;
                      return (
                        <div
                          key={idx}
                          onClick={() => handleOpenImage(imgPath)}
                          className="group relative bg-[#141414] border border-[#2a2a2a] hover:border-[#6ee7b7] rounded-xl p-2 cursor-pointer transition-all text-center flex flex-col items-center"
                        >
                          <div className="w-full h-24 bg-[#000] rounded-lg flex items-center justify-center text-[#6ee7b7] mb-2 overflow-hidden">
                            <span className="text-xs font-mono">📷 Image {idx + 1}</span>
                          </div>
                          <span className="text-[11px] text-[#cbd5e1] truncate w-full font-mono">
                            {fileName}
                          </span>
                          <span className="text-[9px] text-[#6ee7b7] flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            Open <ExternalLinkIcon size={10} />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* EDIT MODE */
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94a3b8] mb-1">Project</label>
                  <select
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94a3b8] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94a3b8] mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setStatus(e.target.value ? 'completed' : 'in_progress');
                    }}
                    className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94a3b8] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'in_progress' | 'completed')}
                    className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                  >
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-1">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-1">Description / Notes</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94a3b8] mb-1">MR Description</label>
                  <input
                    type="text"
                    value={mrDescription}
                    onChange={(e) => setMrDescription(e.target.value)}
                    className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94a3b8] mb-1">Redmine Ticket</label>
                  <input
                    type="text"
                    value={redmineTicket}
                    onChange={(e) => setRedmineTicket(e.target.value)}
                    className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-1">Commit Message</label>
                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  className="w-full bg-[#141414] border border-[#333333] rounded-lg px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-2">Category Tags</label>
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_TAGS.map((t) => {
                    const isSelected = tags.includes(t);
                    return (
                      <button
                        type="button"
                        key={t}
                        onClick={() => toggleTag(t)}
                        className={`px-2.5 py-1 text-xs rounded-md border font-mono transition-colors ${
                          isSelected
                            ? 'bg-[#6ee7b7]/20 border-[#6ee7b7] text-[#6ee7b7]'
                            : 'bg-[#141414] border-[#333333] text-[#94a3b8]'
                        }`}
                      >
                        {isSelected ? `✓ ${t}` : t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-[#94a3b8]">
                    Screenshots ({imagePaths.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleAttachMoreImages}
                    className="text-xs text-[#6ee7b7] hover:underline"
                  >
                    + Attach File
                  </button>
                </div>
                {imagePaths.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {imagePaths.map((p, idx) => (
                      <span
                        key={idx}
                        className="bg-[#141414] border border-[#333333] text-[#cbd5e1] text-xs px-2.5 py-1 rounded flex items-center gap-2 font-mono"
                      >
                        📷 {p.split(/[/\\]/).pop()}
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="text-[#f87171] hover:text-white"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {isEditing && (
          <div className="p-4 bg-[#141414] border-t border-[#2a2a2a] flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 text-xs font-medium bg-[#2a2a2a] hover:bg-[#333333] text-[#94a3b8] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2 text-xs font-bold bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] rounded-lg transition-colors"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

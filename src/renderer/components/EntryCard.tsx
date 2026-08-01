import React, { useState } from 'react';
import {
  EditIcon,
  TrashIcon,
  ImageIcon,
  GitCommitIcon,
  GitPullRequestIcon,
  TicketIcon
} from './Icons';

export interface Entry {
  id: string;
  projectId: string;
  date: string;
  startDate?: string;
  endDate?: string;
  status?: 'in_progress' | 'completed';
  title: string;
  description: string;
  commitMessage: string;
  mrDescription: string;
  redmineTicket: string;
  gitRepoId?: string;
  gitRepoName?: string;
  gitRepoPath?: string;
  imagePaths: string[];
  tags: string[];
  dailyLogs?: { date: string; note: string; createdAt: string }[];
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  repos?: { id: string; projectId: string; name: string; path: string; createdAt: string }[];
}

interface EntryCardProps {
  entry: Entry;
  project?: Project;
  onSelect: (entry: Entry) => void;
  onEdit: (entry: Entry) => void;
  onDelete: (entryId: string) => void;
}

export default function EntryCard({
  entry,
  project,
  onSelect,
  onEdit,
  onDelete
}: EntryCardProps) {
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const formattedTime = entry.createdAt
    ? new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (showConfirmDelete) {
      onDelete(entry.id);
    } else {
      setShowConfirmDelete(true);
    }
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit(entry);
  };

  const projectColor = project?.color || '#6ee7b7';
  const projectName = project?.name || 'General';
  const startDate = entry.startDate || entry.date;
  const endDate = entry.endDate || '';
  const isInProgress = entry.status === 'in_progress';
  const dateLabel = endDate && endDate !== startDate ? `${startDate} to ${endDate}` : startDate;

  return (
    <div
      onClick={() => onSelect(entry)}
      className="group relative bg-[#242424] hover:bg-[#2a2a2a] border border-[#333333] hover:border-[#6ee7b7]/40 rounded-xl p-4 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md"
    >
      {/* Top Header Row: Project Badge, Time, and Actions */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {/* Project Color Pill */}
          <span
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-white/10"
            style={{
              backgroundColor: `${projectColor}15`,
              color: projectColor,
              borderColor: `${projectColor}30`
            }}
          >
            <span
              className="w-2 h-2 rounded-full inline-block"
              style={{ backgroundColor: projectColor }}
            />
            {projectName}
          </span>

          {/* Time Badge */}
          {formattedTime && (
            <span className="text-[11px] text-[#94a3b8] font-mono">
              {formattedTime}
            </span>
          )}
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono border ${
            isInProgress
              ? 'bg-[#fbbf24]/10 text-[#fbbf24] border-[#fbbf24]/30'
              : 'bg-[#1a1a1a] text-[#94a3b8] border-[#333333]'
          }`}>
            {isInProgress ? 'In Progress' : dateLabel}
          </span>
        </div>

        {/* Hover Actions: Edit & Delete */}
        <div
          className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={handleEditClick}
            className="p-1.5 text-[#94a3b8] hover:text-[#6ee7b7] hover:bg-[#333333] rounded transition-colors"
            title="Edit Entry"
          >
            <EditIcon size={14} />
          </button>
          <button
            type="button"
            onClick={handleDeleteClick}
            onMouseLeave={() => setShowConfirmDelete(false)}
            className={`px-2 py-1 text-xs rounded transition-colors flex items-center gap-1 ${
              showConfirmDelete
                ? 'bg-[#f87171] text-white font-semibold'
                : 'text-[#94a3b8] hover:text-[#f87171] hover:bg-[#333333]'
            }`}
            title={showConfirmDelete ? 'Click to confirm delete' : 'Delete Entry'}
          >
            <TrashIcon size={14} />
            {showConfirmDelete && <span className="text-[10px]">Confirm?</span>}
          </button>
        </div>
      </div>

      {/* Main Title / Description Preview */}
      <h3 className="text-sm font-semibold text-[#f8fafc] mb-1 line-clamp-1 group-hover:text-[#6ee7b7] transition-colors">
        {entry.title || 'Untitled Entry'}
      </h3>

      {entry.description && (
        <p className="text-xs text-[#94a3b8] line-clamp-2 mb-3 leading-relaxed">
          {entry.description}
        </p>
      )}

      {entry.dailyLogs && entry.dailyLogs.length > 0 && (
        <div className="bg-[#1a1a1a] border border-[#333333] rounded-lg p-2 mb-3 space-y-1">
          <div className="text-[10px] text-[#6ee7b7] font-mono font-semibold">
            Daily Logs ({entry.dailyLogs.length})
          </div>
          {entry.dailyLogs.slice(-2).map((log, idx) => (
            <div key={`${log.date}-${idx}`} className="text-[11px] text-[#cbd5e1] line-clamp-1">
              <span className="text-[#94a3b8] font-mono">{log.date}:</span> {log.note}
            </div>
          ))}
        </div>
      )}

      {/* Code Chips Row (MR, Commit, Redmine) */}
      {(entry.mrDescription || entry.commitMessage || entry.redmineTicket) && (
        <div className="flex flex-wrap items-center gap-1.5 mb-3 font-mono text-[11px]">
          {entry.mrDescription && (
            <span className="inline-flex items-center gap-1 bg-[#1a1a1a] text-[#a7f3d0] border border-[#059669]/30 px-2 py-0.5 rounded">
              <GitPullRequestIcon size={12} className="text-[#34d399]" />
              <span className="truncate max-w-[180px]">{entry.mrDescription}</span>
            </span>
          )}

          {entry.commitMessage && (
            <span className="inline-flex items-center gap-1 bg-[#1a1a1a] text-[#cbd5e1] border border-[#475569]/30 px-2 py-0.5 rounded">
              <GitCommitIcon size={12} className="text-[#94a3b8]" />
              <span className="truncate max-w-[180px]">{entry.commitMessage}</span>
            </span>
          )}

          {entry.redmineTicket && (
            <span className="inline-flex items-center gap-1 bg-[#1a1a1a] text-[#fde68a] border border-[#d97706]/30 px-2 py-0.5 rounded">
              <TicketIcon size={12} className="text-[#fbbf24]" />
              <span>{entry.redmineTicket}</span>
            </span>
          )}

          {(entry.gitRepoName || entry.gitRepoPath) && (
            <span className="inline-flex items-center gap-1 bg-[#1a1a1a] text-[#bfdbfe] border border-[#2563eb]/30 px-2 py-0.5 rounded">
              <GitCommitIcon size={12} className="text-[#60a5fa]" />
              <span className="truncate max-w-[180px]">{entry.gitRepoName || entry.gitRepoPath}</span>
            </span>
          )}
        </div>
      )}

      {/* Bottom Row: Tags & Screenshots Badge */}
      <div className="flex items-center justify-between pt-2 border-t border-[#333333]/50 text-xs">
        {/* Tags */}
        <div className="flex flex-wrap gap-1">
          {entry.tags && entry.tags.length > 0 ? (
            entry.tags.map((tag) => (
              <span
                key={tag}
                className="bg-[#1a1a1a] text-[#6ee7b7] border border-[#6ee7b7]/20 px-2 py-0.5 rounded text-[10px] font-medium"
              >
                {tag}
              </span>
            ))
          ) : (
            <span className="text-[10px] text-[#64748b] italic">No tags</span>
          )}
        </div>

        {/* Image Attachment Count */}
        {entry.imagePaths && entry.imagePaths.length > 0 && (
          <div className="inline-flex items-center gap-1 text-[11px] text-[#6ee7b7] bg-[#6ee7b7]/10 px-2 py-0.5 rounded border border-[#6ee7b7]/20 font-mono">
            <ImageIcon size={13} />
            <span>{entry.imagePaths.length} image{entry.imagePaths.length > 1 ? 's' : ''}</span>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Project } from './EntryCard';
import { PlusIcon, TrashIcon, FolderIcon } from './Icons';

interface ProjectsManagerProps {
  projects: Project[];
  onProjectCreated: (project: Project) => void;
  onProjectDeleted: (projectId: string) => void;
}

const PRESET_COLORS = [
  '#6ee7b7', // Mint Green
  '#60a5fa', // Blue
  '#a78bfa', // Purple
  '#f472b6', // Pink
  '#fbbf24', // Amber
  '#f87171', // Red
  '#34d399', // Emerald
  '#38bdf8'  // Sky
];

export default function ProjectsManager({
  projects,
  onProjectCreated,
  onProjectDeleted
}: ProjectsManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#6ee7b7');
  const [repoDrafts, setRepoDrafts] = useState<Record<string, { name: string; path: string }>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSubmitting) return;
    setIsSubmitting(true);

    try {
      if (window.api && window.api.createProject) {
        const created = await window.api.createProject({ name: name.trim(), color });
        onProjectCreated(created);
        setName('');
        setIsAdding(false);
      }
    } catch (err) {
      console.error('Failed to create project:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (projectId: string, projectName: string) => {
    if (projectId === 'general-default') {
      alert('The default General project cannot be deleted.');
      return;
    }

    if (
      window.confirm(
        `Are you sure you want to delete "${projectName}"? Entries in this project will automatically be moved to General.`
      )
    ) {
      try {
        if (window.api && window.api.deleteProject) {
          const success = await window.api.deleteProject(projectId);
          if (success) {
            onProjectDeleted(projectId);
          }
        }
      } catch (err) {
        console.error('Failed to delete project:', err);
      }
    }
  };

  const handleRepoDraftChange = (projectId: string, key: 'name' | 'path', value: string) => {
    setRepoDrafts((prev) => ({
      ...prev,
      [projectId]: {
        name: prev[projectId]?.name || '',
        path: prev[projectId]?.path || '',
        [key]: value
      }
    }));
  };

  const handleAddRepo = async (projectId: string) => {
    const draft = repoDrafts[projectId];
    if (!draft?.name.trim() || !draft?.path.trim() || !window.api?.createProjectRepo) return;
    const created = await window.api.createProjectRepo({
      projectId,
      name: draft.name.trim(),
      path: draft.path.trim()
    });
    const project = projects.find((p) => p.id === projectId);
    if (project) {
      onProjectCreated({
        ...project,
        repos: [...(project.repos || []), created]
      });
    }
    setRepoDrafts((prev) => ({ ...prev, [projectId]: { name: '', path: '' } }));
  };

  const handleBrowseRepoPath = async (projectId: string) => {
    if (!window.api?.selectDirectory) return;
    const selectedPath = await window.api.selectDirectory();
    if (selectedPath) {
      handleRepoDraftChange(projectId, 'path', selectedPath);
      const fallbackName = selectedPath.split(/[/\\]/).filter(Boolean).pop() || 'Repository';
      setRepoDrafts((prev) => ({
        ...prev,
        [projectId]: {
          name: prev[projectId]?.name || fallbackName,
          path: selectedPath
        }
      }));
    }
  };

  const handleDeleteRepo = async (projectId: string, repoId: string) => {
    if (!window.api?.deleteProjectRepo) return;
    const success = await window.api.deleteProjectRepo(repoId);
    if (success) {
      const project = projects.find((p) => p.id === projectId);
      if (project) {
        onProjectCreated({
          ...project,
          repos: (project.repos || []).filter((repo) => repo.id !== repoId)
        });
      }
    }
  };

  return (
    <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FolderIcon className="text-[#6ee7b7]" size={18} />
          <h2 className="text-sm font-bold text-[#f8fafc] tracking-wide">
            Projects ({projects.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1 text-xs font-semibold bg-[#6ee7b7]/10 hover:bg-[#6ee7b7]/20 text-[#6ee7b7] border border-[#6ee7b7]/30 px-3 py-1.5 rounded-lg transition-colors"
        >
          <PlusIcon size={14} />
          <span>New Project</span>
        </button>
      </div>

      {/* Add Project Form */}
      {isAdding && (
        <form onSubmit={handleCreate} className="mb-4 p-3 bg-[#1a1a1a] border border-[#333333] rounded-xl space-y-3">
          <div>
            <label className="block text-[11px] text-[#94a3b8] mb-1">Project Name</label>
            <input
              type="text"
              placeholder="e.g. Mobile App, Backend Refactor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#242424] border border-[#3d3d3d] rounded-lg px-3 py-1.5 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#94a3b8] mb-1.5">Color Accent</label>
            <div className="flex items-center gap-2 flex-wrap">
              {PRESET_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    color === c ? 'scale-125 ring-2 ring-white ring-offset-2 ring-offset-[#1a1a1a]' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1 text-xs text-[#94a3b8] hover:text-[#f8fafc]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="px-4 py-1 text-xs font-bold bg-[#6ee7b7] text-[#064e3b] rounded-lg hover:bg-[#34d399] transition-colors disabled:opacity-50"
            >
              Save Project
            </button>
          </div>
        </form>
      )}

      {/* Projects Grid List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {projects.map((p) => (
          <div
            key={p.id}
            className="group bg-[#1a1a1a] border border-[#333333] hover:border-[#444444] rounded-xl p-3.5 transition-all space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 truncate">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: p.color || '#6ee7b7' }}
                />
                <div className="truncate">
                  <span className="text-xs font-medium text-[#f8fafc] truncate block">
                    {p.name}
                  </span>
                  <span className="text-[10px] text-[#64748b]">
                    {(p.repos || []).length} repo{(p.repos || []).length === 1 ? '' : 's'}
                  </span>
                </div>
              </div>

              {p.id !== 'general-default' && (
                <button
                  type="button"
                  onClick={() => handleDelete(p.id, p.name)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-[#94a3b8] hover:text-[#f87171] hover:bg-[#242424] rounded transition-all"
                  title="Delete Project"
                >
                  <TrashIcon size={13} />
                </button>
              )}
            </div>

            {(p.repos || []).length > 0 && (
              <div className="space-y-1.5">
                {(p.repos || []).map((repo) => (
                  <div key={repo.id} className="flex items-center justify-between gap-2 bg-[#242424] border border-[#333333] rounded-lg px-2.5 py-1.5">
                    <div className="truncate">
                      <div className="text-[11px] text-[#bfdbfe] font-semibold truncate">{repo.name}</div>
                      <div className="text-[10px] text-[#64748b] font-mono truncate">{repo.path}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRepo(p.id, repo.id)}
                      className="text-[#94a3b8] hover:text-[#f87171] shrink-0"
                      title="Remove repo"
                    >
                      <TrashIcon size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
              <input
                type="text"
                placeholder="Repo name"
                value={repoDrafts[p.id]?.name || ''}
                onChange={(e) => handleRepoDraftChange(p.id, 'name', e.target.value)}
                className="sm:col-span-2 bg-[#242424] border border-[#3d3d3d] rounded-lg px-2.5 py-1.5 text-[11px] text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
              />
              <input
                type="text"
                placeholder="/path/to/repo"
                value={repoDrafts[p.id]?.path || ''}
                onChange={(e) => handleRepoDraftChange(p.id, 'path', e.target.value)}
                className="sm:col-span-2 bg-[#242424] border border-[#3d3d3d] rounded-lg px-2.5 py-1.5 text-[11px] text-[#f8fafc] outline-none focus:border-[#6ee7b7] font-mono"
              />
              <button
                type="button"
                onClick={() => handleBrowseRepoPath(p.id)}
                className="bg-[#242424] hover:bg-[#2a2a2a] text-[#bfdbfe] border border-[#2563eb]/30 rounded-lg text-[11px] font-bold"
              >
                Browse
              </button>
              <button
                type="button"
                onClick={() => handleAddRepo(p.id)}
                disabled={!repoDrafts[p.id]?.name?.trim() || !repoDrafts[p.id]?.path?.trim()}
                className="bg-[#6ee7b7]/10 hover:bg-[#6ee7b7]/20 text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-lg text-[11px] font-bold disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

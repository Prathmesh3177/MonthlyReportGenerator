import React, { useState, useEffect, useCallback } from 'react';
import EntryCard, { Entry, Project } from '../components/EntryCard';
import EntryDetailModal from '../components/EntryDetailModal';
import ProjectsManager from '../components/ProjectsManager';
import { CalendarIcon, PlusIcon, SparklesIcon } from '../components/Icons';

export default function Dashboard() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const shortcutLabel = navigator.platform.toLowerCase().includes('mac')
    ? 'Cmd+Shift+Space'
    : 'Ctrl+Shift+Space';

  // Fetch initial data
  const fetchData = useCallback(async () => {
    try {
      if (window.api) {
        const [fetchedEntries, fetchedProjects] = await Promise.all([
          window.api.getEntries(),
          window.api.getProjects()
        ]);
        setEntries(fetchedEntries || []);
        setProjects(fetchedProjects || []);
      }
    } catch (err) {
      console.error('Failed to load Dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    // Subscribe to IPC event when overlay saves a new entry
    if (window.api && window.api.onEntryAdded) {
      const unsubscribe = window.api.onEntryAdded((newEntry) => {
        setEntries((prev) => [newEntry, ...prev.filter((e) => e.id !== newEntry.id)]);
      });
      return () => unsubscribe();
    }
  }, [fetchData]);

  // Date Calculations
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const dateHeadline = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  // Filter Today's Entries
  const todayEntries = entries.filter((e) => (e.startDate || e.date) === todayStr);
  const inProgressEntries = entries.filter((e) => e.status === 'in_progress');

  // Stats Calculations
  const entriesThisMonth = entries.filter((e) => {
    const d = new Date(e.startDate || e.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  const entriesThisWeek = entries.filter((e) => {
    const d = new Date(e.startDate || e.date);
    const diffDays = Math.abs(now.getTime() - d.getTime()) / (1000 * 3600 * 24);
    return diffDays <= 7;
  }).length;

  const recentEntries = entries.slice(0, 5);

  const handleSelectEntry = (entry: Entry) => {
    setSelectedEntry(entry);
    setIsModalOpen(true);
  };

  const handleEditEntry = (entry: Entry) => {
    setSelectedEntry(entry);
    setIsModalOpen(true);
  };

  const handleDeleteEntry = async (entryId: string) => {
    try {
      if (window.api && window.api.deleteEntry) {
        const success = await window.api.deleteEntry(entryId);
        if (success) {
          setEntries((prev) => prev.filter((e) => e.id !== entryId));
        }
      }
    } catch (err) {
      console.error('Failed to delete entry:', err);
    }
  };

  const handleEntryUpdated = (updated: Entry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    setSelectedEntry(updated);
  };

  const handleProjectCreated = (newProject: Project) => {
    setProjects((prev) => {
      const exists = prev.some((project) => project.id === newProject.id);
      return exists
        ? prev.map((project) => (project.id === newProject.id ? newProject : project))
        : [...prev, newProject];
    });
  };

  const handleProjectDeleted = (deletedId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== deletedId));
    fetchData(); // Refresh entries as they may have been re-assigned to General
  };

  const handleTriggerQuickCapture = () => {
    if (window.api && window.api.toggleOverlay) {
      window.api.toggleOverlay();
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-[#94a3b8]">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-[#6ee7b7] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-mono">Loading WorkLogger Dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 space-y-7 overflow-y-auto max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#1c2925] to-[#1a1a1a] p-6 rounded-2xl border border-[#6ee7b7]/20 shadow-lg">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#6ee7b7] uppercase tracking-wider mb-1">
            <CalendarIcon size={14} />
            <span>{dateHeadline}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#f8fafc] tracking-tight">
            Work Summary & Quick Capture
          </h1>
        </div>

        <button
          type="button"
          onClick={handleTriggerQuickCapture}
          className="flex items-center gap-2 bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] font-bold px-4 py-2.5 rounded-xl transition-all shadow-md hover:shadow-lg active:scale-95 shrink-0 text-sm"
        >
          <PlusIcon size={18} />
          <span>Quick Capture ({shortcutLabel})</span>
        </button>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#242424] border border-[#333333] p-4 rounded-xl">
          <div className="text-[11px] text-[#94a3b8] uppercase tracking-wider font-semibold">Today's Entries</div>
          <div className="text-2xl font-bold text-[#6ee7b7] mt-1 font-mono">{todayEntries.length}</div>
        </div>

        <div className="bg-[#242424] border border-[#333333] p-4 rounded-xl">
          <div className="text-[11px] text-[#94a3b8] uppercase tracking-wider font-semibold">This Week</div>
          <div className="text-2xl font-bold text-[#f8fafc] mt-1 font-mono">{entriesThisWeek}</div>
        </div>

        <div className="bg-[#242424] border border-[#333333] p-4 rounded-xl">
          <div className="text-[11px] text-[#94a3b8] uppercase tracking-wider font-semibold">This Month</div>
          <div className="text-2xl font-bold text-[#f8fafc] mt-1 font-mono">{entriesThisMonth}</div>
        </div>

        <div className="bg-[#242424] border border-[#333333] p-4 rounded-xl">
          <div className="text-[11px] text-[#94a3b8] uppercase tracking-wider font-semibold">Active Projects</div>
          <div className="text-2xl font-bold text-[#6ee7b7] mt-1 font-mono">{projects.length}</div>
        </div>
      </div>

      {/* Today's Entries Section */}
      {inProgressEntries.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold text-[#f8fafc] flex items-center gap-2">
              <span>In Progress Tasks</span>
              <span className="text-xs bg-[#fbbf24]/15 text-[#fbbf24] px-2 py-0.5 rounded-full font-mono font-medium">
                {inProgressEntries.length}
              </span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {inProgressEntries.map((entry) => (
              <EntryCard
                key={`active-${entry.id}`}
                entry={entry}
                project={projects.find((p) => p.id === entry.projectId)}
                onSelect={handleSelectEntry}
                onEdit={handleEditEntry}
                onDelete={handleDeleteEntry}
              />
            ))}
          </div>
        </div>
      )}

      {/* Today's Entries Section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-[#f8fafc] flex items-center gap-2">
            <span>Today's Logged Tasks</span>
            <span className="text-xs bg-[#6ee7b7]/15 text-[#6ee7b7] px-2 py-0.5 rounded-full font-mono font-medium">
              {todayEntries.length}
            </span>
          </h2>
        </div>

        {todayEntries.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {todayEntries.map((entry) => (
              <EntryCard
                key={entry.id}
                entry={entry}
                project={projects.find((p) => p.id === entry.projectId)}
                onSelect={handleSelectEntry}
                onEdit={handleEditEntry}
                onDelete={handleDeleteEntry}
              />
            ))}
          </div>
        ) : (
          <div className="bg-[#242424]/60 border border-dashed border-[#3d3d3d] rounded-2xl p-8 text-center space-y-3">
            <div className="w-12 h-12 bg-[#1a1a1a] rounded-full flex items-center justify-center mx-auto text-[#6ee7b7]">
              <SparklesIcon size={22} />
            </div>
            <h3 className="text-sm font-semibold text-[#f8fafc]">No entries recorded today</h3>
            <p className="text-xs text-[#94a3b8] max-w-sm mx-auto">
              Press <kbd className="bg-[#1a1a1a] border border-[#444] text-[#6ee7b7] px-1.5 py-0.5 rounded font-mono">{shortcutLabel}</kbd> anytime to bring up the quick capture overlay.
            </p>
            <button
              type="button"
              onClick={handleTriggerQuickCapture}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6ee7b7] hover:underline pt-1"
            >
              + Capture Work Now
            </button>
          </div>
        )}
      </div>

      {/* Recent Activity Across All Days */}
      {recentEntries.length > 0 && (
        <div>
          <h2 className="text-lg font-bold text-[#f8fafc] mb-3">Recent Activity</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentEntries.map((entry) => (
              <EntryCard
                key={`recent-${entry.id}`}
                entry={entry}
                project={projects.find((p) => p.id === entry.projectId)}
                onSelect={handleSelectEntry}
                onEdit={handleEditEntry}
                onDelete={handleDeleteEntry}
              />
            ))}
          </div>
        </div>
      )}

      {/* Projects Manager Section */}
      <ProjectsManager
        projects={projects}
        onProjectCreated={handleProjectCreated}
        onProjectDeleted={handleProjectDeleted}
      />

      {/* Entry Detail & Edit Modal */}
      <EntryDetailModal
        entry={selectedEntry}
        projects={projects}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUpdate={handleEntryUpdated}
        onDelete={handleDeleteEntry}
      />
    </div>
  );
}

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import EntryCard, { Entry, Project } from '../components/EntryCard';
import EntryDetailModal from '../components/EntryDetailModal';
import { TimelineIcon, FilterIcon, SearchIcon } from '../components/Icons';

const AVAILABLE_TAGS = ['Backend', 'Frontend', 'Bug', 'Feature', 'Meeting', 'Research'];
const PAGE_SIZE = 10;

export default function Timeline() {
  const [rangeMode, setRangeMode] = useState<'week' | 'month' | 'custom'>('month');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchText, setSearchText] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Set default dates based on range mode
  useEffect(() => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    if (rangeMode === 'week') {
      const pastWeek = new Date(today);
      pastWeek.setDate(today.getDate() - 7);
      setStartDate(pastWeek.toISOString().split('T')[0]);
      setEndDate(todayStr);
    } else if (rangeMode === 'month') {
      const pastMonth = new Date(today);
      pastMonth.setDate(today.getDate() - 30);
      setStartDate(pastMonth.toISOString().split('T')[0]);
      setEndDate(todayStr);
    }
  }, [rangeMode]);

  // Fetch entries & projects
  const loadTimelineData = useCallback(async () => {
    setIsLoading(true);
    try {
      if (window.api) {
        const fetchedProjects = await window.api.getProjects();
        setProjects(fetchedProjects || []);

        let fetchedEntries: Entry[] = [];
        if (startDate && endDate && window.api.getEntriesByDateRange) {
          fetchedEntries = await window.api.getEntriesByDateRange(startDate, endDate);
        } else {
          fetchedEntries = await window.api.getEntries();
        }
        setEntries(fetchedEntries || []);
      }
    } catch (err) {
      console.error('Failed to load timeline data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadTimelineData();

    if (window.api && window.api.onEntryAdded) {
      const unsubscribe = window.api.onEntryAdded(() => {
        loadTimelineData();
      });
      return () => unsubscribe();
    }
  }, [loadTimelineData]);

  // Filter entries
  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      // Project filter
      if (selectedProjectId !== 'all' && entry.projectId !== selectedProjectId) {
        return false;
      }
      // Tags filter (must match at least one selected tag)
      if (selectedTags.length > 0) {
        const hasTag = entry.tags?.some((t) => selectedTags.includes(t));
        if (!hasTag) return false;
      }
      // Search text filter
      if (searchText.trim()) {
        const term = searchText.toLowerCase();
        const matchesTitle = entry.title?.toLowerCase().includes(term);
        const matchesDesc = entry.description?.toLowerCase().includes(term);
        const matchesMr = entry.mrDescription?.toLowerCase().includes(term);
        const matchesCommit = entry.commitMessage?.toLowerCase().includes(term);
        const matchesTicket = entry.redmineTicket?.toLowerCase().includes(term);
        if (!matchesTitle && !matchesDesc && !matchesMr && !matchesCommit && !matchesTicket) {
          return false;
        }
      }
      return true;
    });
  }, [entries, selectedProjectId, selectedTags, searchText]);

  // Group filtered entries by date
  const groupedEntries = useMemo(() => {
    const groups: { [date: string]: Entry[] } = {};
    filteredEntries.forEach((e) => {
      if (!groups[e.date]) {
        groups[e.date] = [];
      }
      groups[e.date].push(e);
    });
    return Object.keys(groups)
      .sort((a, b) => (a < b ? 1 : -1))
      .map((date) => ({
        date,
        items: groups[date]
      }));
  }, [filteredEntries]);

  // Paginated Groups
  const paginatedGroups = useMemo(() => {
    let count = 0;
    const result: { date: string; items: Entry[] }[] = [];
    for (const group of groupedEntries) {
      if (count >= visibleCount) break;
      result.push(group);
      count += group.items.length;
    }
    return result;
  }, [groupedEntries, visibleCount]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleEntryUpdate = (updated: Entry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    setSelectedEntry(updated);
  };

  const handleEntryDelete = async (entryId: string) => {
    if (window.api && window.api.deleteEntry) {
      await window.api.deleteEntry(entryId);
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    }
  };

  const formatHeaderDate = (dateStr: string) => {
    try {
      const [year, month, day] = dateStr.split('-').map(Number);
      const d = new Date(year, month - 1, day);
      return d.toLocaleDateString('en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto max-w-7xl mx-auto w-full">
      {/* Top Header & Range Mode Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#242424] p-5 rounded-2xl border border-[#333333]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6ee7b7]/10 text-[#6ee7b7] flex items-center justify-center border border-[#6ee7b7]/20">
            <TimelineIcon size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#f8fafc]">Work Timeline</h1>
            <p className="text-xs text-[#94a3b8]">Chronological view of all tasks and commits</p>
          </div>
        </div>

        {/* Date Range Selector Buttons */}
        <div className="flex items-center gap-2 bg-[#1a1a1a] p-1.5 rounded-xl border border-[#333333]">
          <button
            type="button"
            onClick={() => setRangeMode('week')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              rangeMode === 'week'
                ? 'bg-[#6ee7b7] text-[#064e3b]'
                : 'text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => setRangeMode('month')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              rangeMode === 'month'
                ? 'bg-[#6ee7b7] text-[#064e3b]'
                : 'text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => setRangeMode('custom')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              rangeMode === 'custom'
                ? 'bg-[#6ee7b7] text-[#064e3b]'
                : 'text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            Custom
          </button>
        </div>
      </div>

      {/* Custom Date Pickers (Shown if rangeMode === 'custom') */}
      {rangeMode === 'custom' && (
        <div className="flex flex-wrap items-center gap-4 bg-[#242424] p-4 rounded-xl border border-[#333333] text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#94a3b8]">Start Date:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-[#1a1a1a] border border-[#3d3d3d] rounded-lg px-2.5 py-1.5 text-[#f8fafc] outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#94a3b8]">End Date:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-[#1a1a1a] border border-[#3d3d3d] rounded-lg px-2.5 py-1.5 text-[#f8fafc] outline-none"
            />
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-[#242424] p-4 rounded-xl border border-[#333333] space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Search Text Input */}
          <div className="relative w-full sm:w-72">
            <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <input
              type="text"
              placeholder="Filter entries by text..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[#1a1a1a] border border-[#3d3d3d] rounded-lg text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
            />
          </div>

          {/* Project Dropdown Filter */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <FilterIcon size={14} className="text-[#94a3b8]" />
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="bg-[#1a1a1a] border border-[#3d3d3d] rounded-lg px-3 py-1.5 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Tags Multi-select Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#333333]/60">
          <span className="text-[11px] text-[#94a3b8] mr-1">Tags:</span>
          {AVAILABLE_TAGS.map((t) => {
            const isSelected = selectedTags.includes(t);
            return (
              <button
                type="button"
                key={t}
                onClick={() => toggleTag(t)}
                className={`px-2.5 py-1 text-[11px] rounded-md font-mono transition-colors border ${
                  isSelected
                    ? 'bg-[#6ee7b7]/20 border-[#6ee7b7] text-[#6ee7b7]'
                    : 'bg-[#1a1a1a] border-[#333333] text-[#94a3b8] hover:text-[#f8fafc]'
                }`}
              >
                {isSelected ? `✓ ${t}` : t}
              </button>
            );
          })}
        </div>
      </div>

      {/* Timeline Stream */}
      {isLoading ? (
        <div className="text-center py-12 text-[#94a3b8]">
          <div className="w-6 h-6 border-2 border-[#6ee7b7] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span className="text-xs font-mono">Loading timeline stream...</span>
        </div>
      ) : paginatedGroups.length > 0 ? (
        <div className="space-y-8 relative pl-3">
          {paginatedGroups.map((group) => (
            <div key={group.date} className="relative">
              {/* Day Header */}
              <div className="sticky top-0 z-20 bg-[#1a1a1a]/95 backdrop-blur py-2 flex items-center gap-3 border-b border-[#333333] mb-4">
                <div className="w-3 h-3 rounded-full bg-[#6ee7b7] ring-4 ring-[#1a1a1a] shrink-0" />
                <h2 className="text-sm font-bold text-[#f8fafc] font-mono">
                  {formatHeaderDate(group.date)}
                </h2>
                <span className="text-xs bg-[#6ee7b7]/15 text-[#6ee7b7] px-2 py-0.5 rounded-full font-mono font-semibold">
                  {group.items.length} {group.items.length === 1 ? 'task' : 'tasks'}
                </span>
              </div>

              {/* Day Entries List with Left Vertical Timeline Line */}
              <div className="pl-6 border-l-2 border-[#333333] ml-1.5 space-y-4 relative">
                {group.items.map((entry) => (
                  <div key={entry.id} className="relative">
                    {/* Time dot on connector */}
                    <div className="absolute -left-[31px] top-4 w-2.5 h-2.5 rounded-full bg-[#444444] border-2 border-[#1a1a1a]" />
                    <EntryCard
                      entry={entry}
                      project={projects.find((p) => p.id === entry.projectId)}
                      onSelect={(e) => {
                        setSelectedEntry(e);
                        setIsModalOpen(true);
                      }}
                      onEdit={(e) => {
                        setSelectedEntry(e);
                        setIsModalOpen(true);
                      }}
                      onDelete={handleEntryDelete}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Load More Button */}
          {filteredEntries.length > visibleCount && (
            <div className="text-center pt-4">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-5 py-2 text-xs font-semibold bg-[#242424] hover:bg-[#333333] text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-xl transition-colors"
              >
                Load Older Entries ({filteredEntries.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[#242424]/60 border border-dashed border-[#3d3d3d] rounded-2xl p-12 text-center text-[#94a3b8] space-y-2">
          <p className="text-sm font-semibold text-[#f8fafc]">No entries found in this timeframe or filter</p>
          <p className="text-xs">Try adjusting your date range, clearing filters, or logging a task.</p>
        </div>
      )}

      {/* Entry Detail & Edit Modal */}
      <EntryDetailModal
        entry={selectedEntry}
        projects={projects}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUpdate={handleEntryUpdate}
        onDelete={handleEntryDelete}
      />
    </div>
  );
}

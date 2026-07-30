import React, { useState, useEffect, useCallback, useRef } from 'react';
import EntryCard, { Entry, Project } from '../components/EntryCard';
import EntryDetailModal from '../components/EntryDetailModal';
import { SearchIcon, FilterIcon, ImageIcon, TagIcon } from '../components/Icons';

const AVAILABLE_TAGS = ['Backend', 'Frontend', 'Bug', 'Feature', 'Meeting', 'Research'];

export default function Search() {
  const [query, setQuery] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [hasImageOnly, setHasImageOnly] = useState<boolean>(false);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const [results, setResults] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
    async function loadProjects() {
      if (window.api && window.api.getProjects) {
        const fetched = await window.api.getProjects();
        setProjects(fetched || []);
      }
    }
    loadProjects();
  }, []);

  // Perform search with debounce
  const executeSearch = useCallback(async () => {
    setIsSearching(true);
    try {
      if (window.api && window.api.searchEntries) {
        const filters: any = {};
        if (selectedProjectId !== 'all') filters.projectId = selectedProjectId;
        if (selectedTag !== 'all') filters.tag = selectedTag;
        if (hasImageOnly) filters.hasImage = true;
        if (startDate) filters.startDate = startDate;
        if (endDate) filters.endDate = endDate;

        const fetched = await window.api.searchEntries(query, filters);
        setResults(fetched || []);
      }
    } catch (err) {
      console.error('Failed to execute search:', err);
    } finally {
      setIsSearching(false);
    }
  }, [query, selectedProjectId, selectedTag, hasImageOnly, startDate, endDate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      executeSearch();
    }, 300);

    return () => clearTimeout(timer);
  }, [executeSearch]);

  const handleEntryUpdate = (updated: Entry) => {
    setResults((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    setSelectedEntry(updated);
  };

  const handleEntryDelete = async (entryId: string) => {
    if (window.api && window.api.deleteEntry) {
      await window.api.deleteEntry(entryId);
      setResults((prev) => prev.filter((e) => e.id !== entryId));
    }
  };

  const handleClearFilters = () => {
    setQuery('');
    setSelectedProjectId('all');
    setSelectedTag('all');
    setHasImageOnly(false);
    setStartDate('');
    setEndDate('');
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto max-w-7xl mx-auto w-full">
      {/* Header & Large Search Input Bar */}
      <div className="bg-[#242424] p-6 rounded-2xl border border-[#333333] shadow-lg space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6ee7b7]/10 text-[#6ee7b7] flex items-center justify-center border border-[#6ee7b7]/20">
            <SearchIcon size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#f8fafc]">Global Search</h1>
            <p className="text-xs text-[#94a3b8]">Search across titles, MRs, commits, tickets, and notes</p>
          </div>
        </div>

        {/* Search Input Box */}
        <div className="relative">
          <SearchIcon size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6ee7b7]" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search entries, commits, tickets, notes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-12 pr-10 py-3.5 bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl text-sm text-[#f8fafc] placeholder-[#64748b] outline-none focus:border-[#6ee7b7] font-mono shadow-inner transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-[#94a3b8] hover:text-[#f8fafc]"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter Chips Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
          {/* Project Dropdown */}
          <div className="flex items-center gap-1.5 bg-[#1a1a1a] px-3 py-1.5 rounded-lg border border-[#3d3d3d]">
            <FilterIcon size={14} className="text-[#94a3b8]" />
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="bg-transparent text-[#f8fafc] outline-none cursor-pointer"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Tag Dropdown */}
          <div className="flex items-center gap-1.5 bg-[#1a1a1a] px-3 py-1.5 rounded-lg border border-[#3d3d3d]">
            <TagIcon size={14} className="text-[#94a3b8]" />
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="bg-transparent text-[#f8fafc] outline-none cursor-pointer"
            >
              <option value="all">All Tags</option>
              {AVAILABLE_TAGS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Has Image Toggle Button */}
          <button
            type="button"
            onClick={() => setHasImageOnly(!hasImageOnly)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
              hasImageOnly
                ? 'bg-[#6ee7b7]/20 border-[#6ee7b7] text-[#6ee7b7] font-semibold'
                : 'bg-[#1a1a1a] border-[#3d3d3d] text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            <ImageIcon size={14} />
            <span>Has Screenshot</span>
          </button>

          {/* Date Pickers */}
          <div className="flex items-center gap-1.5 bg-[#1a1a1a] px-3 py-1 rounded-lg border border-[#3d3d3d]">
            <span className="text-[#64748b]">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent text-[#f8fafc] outline-none"
            />
            <span className="text-[#64748b]">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent text-[#f8fafc] outline-none"
            />
          </div>

          {/* Clear Filters Button */}
          {(query || selectedProjectId !== 'all' || selectedTag !== 'all' || hasImageOnly || startDate || endDate) && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs text-[#f87171] hover:underline ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[#94a3b8] uppercase tracking-wider flex items-center gap-2">
          <span>Search Results</span>
          {isSearching && (
            <div className="w-3.5 h-3.5 border-2 border-[#6ee7b7] border-t-transparent rounded-full animate-spin" />
          )}
        </h2>
        <span className="text-xs font-mono bg-[#242424] text-[#6ee7b7] border border-[#333333] px-2.5 py-1 rounded-full">
          {results.length} result{results.length !== 1 ? 's' : ''} {query ? `for "${query}"` : ''}
        </span>
      </div>

      {/* Results Grid */}
      {results.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results.map((entry) => (
            <EntryCard
              key={entry.id}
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
          ))}
        </div>
      ) : (
        <div className="bg-[#242424]/60 border border-dashed border-[#3d3d3d] rounded-2xl p-12 text-center text-[#94a3b8] space-y-3">
          <p className="text-sm font-semibold text-[#f8fafc]">No matching entries found</p>
          <p className="text-xs max-w-md mx-auto">
            Try searching for terms like <span className="text-[#6ee7b7] font-mono">"refactor"</span>, <span className="text-[#6ee7b7] font-mono">"#123"</span>, or clearing your active filters.
          </p>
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

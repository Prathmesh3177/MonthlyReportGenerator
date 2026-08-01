import React, { useState, useEffect, useCallback, useRef } from 'react';

interface Project {
  id: string;
  name: string;
  color: string;
  repos?: ProjectRepo[];
}

interface ProjectRepo {
  id: string;
  projectId: string;
  name: string;
  path: string;
  createdAt: string;
}

interface Entry {
  id: string;
  title: string;
  description: string;
  projectId: string;
  startDate?: string;
  endDate?: string;
  date: string;
  status?: 'in_progress' | 'completed';
}

interface GitCommit {
  hash: string;
  message: string;
  author: string;
  date: string;
  branch: string;
}

interface RedmineTicket {
  id: string;
  subject: string;
  description: string;
  status: string;
  assignee: string;
  project: string;
}

const AVAILABLE_TAGS = ['Backend', 'Frontend', 'Bug', 'Feature', 'Meeting', 'Research'];

export default function OverlayApp() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [captureMode, setCaptureMode] = useState<'new' | 'progress'>('new');
  const [selectedEntryId, setSelectedEntryId] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedRepoId, setSelectedRepoId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState<string>('');
  const [progressDate, setProgressDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [progressNote, setProgressNote] = useState<string>('');
  const [mrDescription, setMrDescription] = useState<string>('');
  const [commitMessage, setCommitMessage] = useState<string>('');
  const [redmineTicket, setRedmineTicket] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [imagePaths, setImagePaths] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  // Integration Settings & States
  const [gitEnabled, setGitEnabled] = useState<boolean>(false);
  const [gitCommits, setGitCommits] = useState<GitCommit[]>([]);
  const [showGitModal, setShowGitModal] = useState<boolean>(false);
  const [isAnalyzingGit, setIsAnalyzingGit] = useState<boolean>(false);
  const lastAnalyzedCommitRef = useRef<string>('');

  const [redmineEnabled, setRedmineEnabled] = useState<boolean>(false);
  const [fetchedRedmineTicket, setFetchedRedmineTicket] = useState<RedmineTicket | null>(null);
  const [redmineOpenTickets, setRedmineOpenTickets] = useState<RedmineTicket[]>([]);
  const [showRedmineModal, setShowRedmineModal] = useState<boolean>(false);

  // Fetch projects and integration settings on load
  const loadInitialData = useCallback(async () => {
    try {
      if (window.api) {
        if (window.api.getProjects) {
          const fetched = await window.api.getProjects();
          setProjects(fetched);
          if (fetched.length > 0 && !selectedProjectId) {
            setSelectedProjectId(fetched[0].id);
            setSelectedRepoId(fetched[0].repos?.[0]?.id || '');
          }
        }
        if (window.api.getEntries) {
          const fetchedEntries = await window.api.getEntries();
          const activeEntries = (fetchedEntries || []).filter((entry: Entry) =>
            entry.status === 'in_progress' || !entry.endDate
          );
          setEntries(activeEntries);
          if (activeEntries.length > 0 && !selectedEntryId) {
            setSelectedEntryId(activeEntries[0].id);
          } else if (activeEntries.length === 0 && selectedEntryId) {
            setSelectedEntryId('');
          }
        }
        if (window.api.getSetting) {
          const gitOn = await window.api.getSetting('git_enabled');
          setGitEnabled(gitOn === 'true');

          const rmOn = await window.api.getSetting('redmine_enabled');
          setRedmineEnabled(rmOn === 'true');
        }
      }
    } catch (err) {
      console.error('Failed to fetch initial data:', err);
    }
  }, [selectedProjectId, selectedEntryId]);

  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const projectRepos = selectedProject?.repos || [];
  const selectedRepo = projectRepos.find((repo) => repo.id === selectedRepoId);
  const canUseGit = gitEnabled || !!selectedRepo;

  useEffect(() => {
    if (!selectedRepoId || !projectRepos.some((repo) => repo.id === selectedRepoId)) {
      setSelectedRepoId(projectRepos[0]?.id || '');
    }
  }, [selectedProjectId, projectRepos.length]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Handle Escape key to close overlay
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (window.api && window.api.closeOverlay) {
          window.api.closeOverlay();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  // Handle image saving
  const saveAndAddImage = async (rawPathOrBase64: string) => {
    try {
      if (window.api && window.api.saveImage) {
        const storedPath = await window.api.saveImage(rawPathOrBase64);
        setImagePaths((prev) => [...prev, storedPath]);
      } else {
        setImagePaths((prev) => [...prev, rawPathOrBase64]);
      }
    } catch (err) {
      console.error('Failed to save image:', err);
    }
  };

  // Handle Ctrl+V image/file paste
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!e.clipboardData) return;

      for (let i = 0; i < e.clipboardData.files.length; i++) {
        const file = e.clipboardData.files[i];
        if (file.type.startsWith('image/')) {
          const filePath = (file as any).path;
          if (filePath) {
            await saveAndAddImage(filePath);
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  // Git Integration Handlers
  const handleOpenGitModal = async () => {
    try {
      if (window.api && window.api.fetchGitCommits) {
        const commits = await window.api.fetchGitCommits(selectedRepo?.path);
        setGitCommits(commits || []);
        setShowGitModal(true);
      }
    } catch (err) {
      console.error('Failed to fetch git commits:', err);
    }
  };

  const applyGitAnalysis = async (commitText: string) => {
    const normalizedCommitText = commitText.trim();
    if (!canUseGit || !normalizedCommitText || !window.api?.analyzeGitCommit) return;
    if (lastAnalyzedCommitRef.current === normalizedCommitText || isAnalyzingGit) return;
    lastAnalyzedCommitRef.current = normalizedCommitText;
    setIsAnalyzingGit(true);
    try {
      const result = await window.api.analyzeGitCommit(normalizedCommitText, selectedRepo?.path);
      if (result?.note) {
        setNotes((prev) => {
          if (!prev.trim()) return result.note;
          if (prev.includes(result.note)) return prev;
          return `${prev.trim()}\n\n${result.note}`;
        });
      }
    } catch (err) {
      console.error('Failed to analyze git commit:', err);
    } finally {
      setIsAnalyzingGit(false);
    }
  };

  const handleSelectGitCommit = async (commit: GitCommit) => {
    setCommitMessage(commit.message);
    if (!notes.trim()) {
      setNotes(commit.message);
    }
    setShowGitModal(false);
    await applyGitAnalysis(commit.hash || commit.message);
  };

  // Redmine Integration Handlers
  const handleRedmineTicketBlur = async () => {
    if (!redmineEnabled || !redmineTicket.trim()) return;
    try {
      if (window.api && window.api.fetchRedmineTicket) {
        const ticket = await window.api.fetchRedmineTicket(redmineTicket);
        setFetchedRedmineTicket(ticket);
      }
    } catch (err) {
      console.error('Failed to lookup Redmine ticket:', err);
    }
  };

  const handleOpenRedmineModal = async () => {
    try {
      if (window.api && window.api.fetchMyRedmineTickets) {
        const tickets = await window.api.fetchMyRedmineTickets();
        setRedmineOpenTickets(tickets || []);
        setShowRedmineModal(true);
      }
    } catch (err) {
      console.error('Failed to fetch Redmine tickets:', err);
    }
  };

  const handleSelectRedmineTicket = (ticket: RedmineTicket) => {
    setRedmineTicket(ticket.id);
    setFetchedRedmineTicket(ticket);
    if (!notes.trim()) {
      setNotes(ticket.subject);
    }
    setShowRedmineModal(false);
  };

  // Toggle Category Tag
  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  // Attach screenshot via File Picker
  const handleAttachFiles = async () => {
    try {
      if (window.api && window.api.selectFiles) {
        const files = await window.api.selectFiles([
          { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }
        ]);
        if (files && files.length > 0) {
          for (const f of files) {
            await saveAndAddImage(f);
          }
        }
      }
    } catch (err) {
      console.error('File selection error:', err);
    }
  };

  // Drag and Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files) {
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const file = e.dataTransfer.files[i];
        const path = (file as any).path;
        if (path) {
          await saveAndAddImage(path);
        }
      }
    }
  };

  const removeImagePath = (index: number) => {
    setImagePaths((prev) => prev.filter((_, i) => i !== index));
  };

  // Save Entry
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);

    try {
      if (captureMode === 'progress') {
        if (window.api?.addDailyLog && selectedEntryId && progressNote.trim()) {
          await window.api.addDailyLog(selectedEntryId, {
            date: progressDate,
            note: progressNote.trim()
          });
        }
        setProgressNote('');
        if (window.api && window.api.closeOverlay) {
          await window.api.closeOverlay();
        }
        return;
      }

      const entryPayload = {
        projectId: selectedProjectId || (projects.length > 0 ? projects[0].id : 'general-default'),
        date: startDate,
        startDate,
        endDate,
        status: endDate ? 'completed' as const : 'in_progress' as const,
        title: notes.trim() || mrDescription.trim() || commitMessage.trim() || 'Quick Capture',
        description: notes,
        commitMessage,
        mrDescription,
        redmineTicket,
        gitRepoId: selectedRepo?.id || '',
        gitRepoName: selectedRepo?.name || '',
        gitRepoPath: selectedRepo?.path || '',
        imagePaths,
        tags: selectedTags
      };

      if (window.api && window.api.createEntry) {
        await window.api.createEntry(entryPayload);
      }

      // Reset form
      setMrDescription('');
      setCommitMessage('');
      setRedmineTicket('');
      setNotes('');
      setSelectedTags([]);
      setImagePaths([]);
      setFetchedRedmineTicket(null);
      setEndDate('');

      // Close overlay
      if (window.api && window.api.closeOverlay) {
        await window.api.closeOverlay();
      }
    } catch (err) {
      console.error('Failed to save entry:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = async () => {
    if (window.api && window.api.closeOverlay) {
      await window.api.closeOverlay();
    }
  };

  const handleCloseMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: '#1a1a1a',
        color: '#e5e7eb',
        borderRadius: '12px',
        border: isDragOver ? '2px dashed #6ee7b7' : '1px solid #333333',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.7), 0 10px 10px -5px rgba(0, 0, 0, 0.5)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        animation: 'fadeIn 0.25s ease-out',
        fontFamily: "'Consolas', 'JetBrains Mono', 'Fira Code', monospace"
      }}
    >
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.98); }
          to { opacity: 1; transform: scale(1); }
        }
        input, select, textarea, button {
          font-family: inherit;
        }
        ::-webkit-scrollbar {
          width: 6px;
        }
        ::-webkit-scrollbar-track {
          background: #1a1a1a;
        }
        ::-webkit-scrollbar-thumb {
          background: #333;
          border-radius: 3px;
        }
      `}</style>

      {/* Header Bar - Draggable */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          backgroundColor: '#141414',
          borderBottom: '1px solid #2a2a2a',
          WebkitAppRegion: 'drag'
        } as React.CSSProperties}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: '#6ee7b7'
            }}
          />
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#6ee7b7', letterSpacing: '0.5px' }}>
            WorkLogger // Quick Capture
          </span>
        </div>
        <button
          type="button"
          onMouseDown={handleCloseMouseDown}
          onClick={handleClose}
          style={{
            background: 'none',
            border: 'none',
            color: '#9ca3af',
            fontSize: '16px',
            cursor: 'pointer',
            WebkitAppRegion: 'no-drag',
            lineHeight: 1,
            padding: '2px 6px',
            borderRadius: '4px'
          } as React.CSSProperties}
          title="Close (Esc)"
        >
          ✕
        </button>
      </div>

      {/* Form Content */}
      <form
        onSubmit={handleSave}
        style={{
          flex: 1,
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          overflowY: 'auto'
        }}
      >
        {/* Project & Date Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setCaptureMode('new')}
            style={{
              backgroundColor: captureMode === 'new' ? 'rgba(110, 231, 183, 0.16)' : '#262626',
              color: captureMode === 'new' ? '#6ee7b7' : '#9ca3af',
              border: captureMode === 'new' ? '1px solid #6ee7b7' : '1px solid #3d3d3d',
              borderRadius: '6px',
              padding: '7px',
              fontSize: '11px',
              cursor: 'pointer'
            }}
          >
            New Task
          </button>
          <button
            type="button"
            onClick={() => setCaptureMode('progress')}
            style={{
              backgroundColor: captureMode === 'progress' ? 'rgba(110, 231, 183, 0.16)' : '#262626',
              color: captureMode === 'progress' ? '#6ee7b7' : '#9ca3af',
              border: captureMode === 'progress' ? '1px solid #6ee7b7' : '1px solid #3d3d3d',
              borderRadius: '6px',
              padding: '7px',
              fontSize: '11px',
              cursor: 'pointer'
            }}
          >
            Add Daily Progress
          </button>
        </div>

        {captureMode === 'progress' ? (
          <>
            {entries.length === 0 ? (
              <div
                style={{
                  backgroundColor: '#141414',
                  border: '1px dashed #3d3d3d',
                  borderRadius: '8px',
                  padding: '14px',
                  color: '#9ca3af',
                  fontSize: '12px',
                  lineHeight: 1.5
                }}
              >
                No open multi-day task found. Create a new task without an end date, then daily progress can be added here.
                <button
                  type="button"
                  onClick={() => setCaptureMode('new')}
                  style={{
                    display: 'block',
                    marginTop: '10px',
                    backgroundColor: '#6ee7b7',
                    border: 'none',
                    borderRadius: '6px',
                    color: '#064e3b',
                    padding: '7px 10px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Create Open Task
                </button>
              </div>
            ) : (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
                    Open Task
                  </label>
                  <select
                    value={selectedEntryId}
                    onChange={(e) => setSelectedEntryId(e.target.value)}
                    style={{
                      width: '100%',
                      backgroundColor: '#262626',
                      border: '1px solid #3d3d3d',
                      borderRadius: '6px',
                      color: '#f3f4f6',
                      padding: '6px 8px',
                      fontSize: '12px',
                      outline: 'none'
                    }}
                  >
                    {entries.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.title || entry.description || 'Open task'}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '8px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
                  Log Date
                </label>
                <input
                  type="date"
                  value={progressDate}
                  onChange={(e) => setProgressDate(e.target.value)}
                  style={{
                    width: '100%',
                    backgroundColor: '#262626',
                    border: '1px solid #3d3d3d',
                    borderRadius: '6px',
                    color: '#f3f4f6',
                    padding: '5px 8px',
                    fontSize: '12px',
                    outline: 'none'
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
                  Progress Note
                </label>
                <input
                  type="text"
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  placeholder="What changed today?"
                  style={{
                    width: '100%',
                    backgroundColor: '#262626',
                    border: '1px solid #3d3d3d',
                    borderRadius: '6px',
                    color: '#f3f4f6',
                    padding: '6px 8px',
                    fontSize: '12px',
                    outline: 'none'
                  }}
                />
              </div>
                </div>
              </>
            )}
            <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '6px' }}>
              <button
                type="button"
                onClick={handleClose}
                style={{
                  flex: 1,
                  backgroundColor: '#262626',
                  border: '1px solid #3d3d3d',
                  borderRadius: '6px',
                  color: '#9ca3af',
                  padding: '8px',
                  fontSize: '12px',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || !selectedEntryId || !progressNote.trim()}
                style={{
                  flex: 2,
                  backgroundColor: '#6ee7b7',
                  border: 'none',
                  borderRadius: '6px',
                  color: '#064e3b',
                  padding: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: isSaving ? 'not-allowed' : 'pointer',
                  opacity: isSaving || !selectedEntryId || !progressNote.trim() ? 0.7 : 1
                }}
              >
                {isSaving ? 'Saving...' : 'Save Progress'}
              </button>
            </div>
          </>
        ) : (
          <>
        {/* Project & Date Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1.1fr 0.9fr 0.9fr', gap: '8px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
              Project
            </label>
            <select
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value);
                const nextProject = projects.find((proj) => proj.id === e.target.value);
                setSelectedRepoId(nextProject?.repos?.[0]?.id || '');
              }}
              style={{
                width: '100%',
                backgroundColor: '#262626',
                border: '1px solid #3d3d3d',
                borderRadius: '6px',
                color: '#f3f4f6',
                padding: '6px 8px',
                fontSize: '12px',
                outline: 'none'
              }}
            >
              {projects.map((proj) => (
                <option key={proj.id} value={proj.id}>
                  {proj.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
              Repo
            </label>
            <select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              disabled={projectRepos.length === 0}
              style={{
                width: '100%',
                backgroundColor: '#262626',
                border: '1px solid #3d3d3d',
                borderRadius: '6px',
                color: projectRepos.length === 0 ? '#64748b' : '#f3f4f6',
                padding: '6px 8px',
                fontSize: '12px',
                outline: 'none'
              }}
            >
              {projectRepos.length === 0 ? (
                <option value="">Global Git repo</option>
              ) : (
                projectRepos.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    {repo.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
              Start
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{
                width: '100%',
                backgroundColor: '#262626',
                border: '1px solid #3d3d3d',
                borderRadius: '6px',
                color: '#f3f4f6',
                padding: '5px 8px',
                fontSize: '12px',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
              End
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{
                width: '100%',
                backgroundColor: '#262626',
                border: '1px solid #3d3d3d',
                borderRadius: '6px',
                color: '#f3f4f6',
                padding: '5px 8px',
                fontSize: '12px',
                outline: 'none'
              }}
            />
          </div>
        </div>

        {/* Category Tags (Multi-select) */}
        <div>
          <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
            Category Tags
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {AVAILABLE_TAGS.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <button
                  type="button"
                  key={tag}
                  onClick={() => toggleTag(tag)}
                  style={{
                    backgroundColor: isSelected ? 'rgba(110, 231, 183, 0.15)' : '#262626',
                    color: isSelected ? '#6ee7b7' : '#9ca3af',
                    border: isSelected ? '1px solid #6ee7b7' : '1px solid #3d3d3d',
                    borderRadius: '4px',
                    padding: '3px 8px',
                    fontSize: '11px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {isSelected ? `✓ ${tag}` : tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* MR Description & Redmine Ticket Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '8px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
              MR Description
            </label>
            <input
              type="text"
              placeholder="e.g. Add export to PDF feature"
              value={mrDescription}
              onChange={(e) => setMrDescription(e.target.value)}
              style={{
                width: '100%',
                backgroundColor: '#262626',
                border: '1px solid #3d3d3d',
                borderRadius: '6px',
                color: '#f3f4f6',
                padding: '6px 8px',
                fontSize: '12px',
                outline: 'none'
              }}
            />
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label style={{ fontSize: '11px', color: '#9ca3af' }}>Redmine Ticket</label>
              {redmineEnabled && (
                <button
                  type="button"
                  onClick={handleOpenRedmineModal}
                  style={{ background: 'none', border: 'none', color: '#6ee7b7', fontSize: '10px', cursor: 'pointer' }}
                >
                  Browse
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="#12345"
              value={redmineTicket}
              onBlur={handleRedmineTicketBlur}
              onChange={(e) => setRedmineTicket(e.target.value)}
              style={{
                width: '100%',
                backgroundColor: '#262626',
                border: '1px solid #3d3d3d',
                borderRadius: '6px',
                color: '#f3f4f6',
                padding: '6px 8px',
                fontSize: '12px',
                outline: 'none'
              }}
            />
          </div>
        </div>

        {/* Redmine Ticket Confirmation Chip */}
        {fetchedRedmineTicket && (
          <div style={{ backgroundColor: 'rgba(110, 231, 183, 0.1)', border: '1px solid #6ee7b7', borderRadius: '6px', padding: '4px 8px', fontSize: '10px', color: '#6ee7b7' }}>
            ✓ {fetchedRedmineTicket.id}: {fetchedRedmineTicket.subject} ({fetchedRedmineTicket.status})
          </div>
        )}

        {/* Commit Message with Git Import Action */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <label style={{ fontSize: '11px', color: '#9ca3af' }}>Commit Message</label>
            {canUseGit && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => applyGitAnalysis(commitMessage)}
                  disabled={isAnalyzingGit || !commitMessage.trim()}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: isAnalyzingGit || !commitMessage.trim() ? '#4b5563' : '#6ee7b7',
                    fontSize: '10px',
                    cursor: isAnalyzingGit || !commitMessage.trim() ? 'not-allowed' : 'pointer'
                  }}
                >
                  {isAnalyzingGit ? 'Analyzing...' : 'Analyze'}
                </button>
                <button
                  type="button"
                  onClick={handleOpenGitModal}
                  style={{ background: 'none', border: 'none', color: '#6ee7b7', fontSize: '10px', cursor: 'pointer' }}
                >
                  + Import
                </button>
              </div>
            )}
          </div>
          <input
            type="text"
            placeholder="feat(core): implement export handler"
            value={commitMessage}
            onBlur={() => applyGitAnalysis(commitMessage)}
            onChange={(e) => setCommitMessage(e.target.value)}
            style={{
              width: '100%',
              backgroundColor: '#262626',
              border: '1px solid #3d3d3d',
              borderRadius: '6px',
              color: '#f3f4f6',
              padding: '6px 8px',
              fontSize: '12px',
              outline: 'none'
            }}
          />
        </div>

        {/* Git Modal */}
        {showGitModal && (
          <div style={{ backgroundColor: '#141414', border: '1px solid #333', borderRadius: '8px', padding: '10px', maxHeight: '120px', overflowY: 'auto' }}>
            <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#6ee7b7', marginBottom: '6px' }}>Select Recent Git Commit</div>
            {gitCommits.length > 0 ? (
              gitCommits.map((c) => (
                <div
                  key={c.hash}
                  onClick={() => handleSelectGitCommit(c)}
                  style={{ fontSize: '10px', color: '#d1d5db', padding: '4px', cursor: 'pointer', borderBottom: '1px solid #242424' }}
                >
                  <strong style={{ color: '#6ee7b7' }}>{c.hash}</strong> {c.message} ({c.date})
                </div>
              ))
            ) : (
              <div style={{ fontSize: '10px', color: '#9ca3af' }}>No recent commits found in repository.</div>
            )}
          </div>
        )}

        {/* Redmine Modal */}
        {showRedmineModal && (
          <div style={{ backgroundColor: '#141414', border: '1px solid #333', borderRadius: '8px', padding: '10px', maxHeight: '120px', overflowY: 'auto' }}>
            <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#6ee7b7', marginBottom: '6px' }}>My Assigned Redmine Tickets</div>
            {redmineOpenTickets.length > 0 ? (
              redmineOpenTickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => handleSelectRedmineTicket(t)}
                  style={{ fontSize: '10px', color: '#d1d5db', padding: '4px', cursor: 'pointer', borderBottom: '1px solid #242424' }}
                >
                  <strong style={{ color: '#6ee7b7' }}>{t.id}</strong> {t.subject}
                </div>
              ))
            ) : (
              <div style={{ fontSize: '10px', color: '#9ca3af' }}>No open tickets found.</div>
            )}
          </div>
        )}

        {/* Notes / Description */}
        <div>
          <label style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginBottom: '4px' }}>
            Notes / Details
          </label>
          <textarea
            rows={2}
            placeholder="Quick summary of completed work..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{
              width: '100%',
              backgroundColor: '#262626',
              border: '1px solid #3d3d3d',
              borderRadius: '6px',
              color: '#f3f4f6',
              padding: '6px 8px',
              fontSize: '12px',
              outline: 'none',
              resize: 'none'
            }}
          />
        </div>

        {/* Attachments Section */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <label style={{ fontSize: '11px', color: '#9ca3af' }}>
              Screenshots ({imagePaths.length})
            </label>
            <button
              type="button"
              onClick={handleAttachFiles}
              style={{
                backgroundColor: 'transparent',
                border: '1px dashed #4b5563',
                borderRadius: '4px',
                color: '#6ee7b7',
                fontSize: '11px',
                padding: '2px 8px',
                cursor: 'pointer'
              }}
            >
              + Attach (Ctrl+V / Drop)
            </button>
          </div>

          {imagePaths.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxHeight: '50px', overflowY: 'auto' }}>
              {imagePaths.map((p, idx) => {
                const fileName = p.split(/[/\\]/).pop() || p;
                return (
                  <span
                    key={idx}
                    style={{
                      backgroundColor: '#2a2a2a',
                      color: '#d1d5db',
                      border: '1px solid #3a3a3a',
                      borderRadius: '4px',
                      padding: '2px 6px',
                      fontSize: '10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    📷 {fileName}
                    <button
                      type="button"
                      onClick={() => removeImagePath(idx)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ef4444',
                        cursor: 'pointer',
                        fontSize: '10px'
                      }}
                    >
                      ✕
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '6px' }}>
          <button
            type="button"
            onClick={handleClose}
            style={{
              flex: 1,
              backgroundColor: '#262626',
              border: '1px solid #3d3d3d',
              borderRadius: '6px',
              color: '#9ca3af',
              padding: '8px',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            style={{
              flex: 2,
              backgroundColor: '#6ee7b7',
              border: 'none',
              borderRadius: '6px',
              color: '#064e3b',
              padding: '8px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: isSaving ? 'not-allowed' : 'pointer',
              opacity: isSaving ? 0.7 : 1,
              transition: 'opacity 0.2s ease'
            }}
          >
            {isSaving ? 'Saving...' : 'Save Entry (Enter)'}
          </button>
        </div>
          </>
        )}
      </form>
    </div>
  );
}

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import EntryCard, { Entry, Project } from '../components/EntryCard';
import EntryDetailModal from '../components/EntryDetailModal';
import { CalendarIcon, CloseIcon } from '../components/Icons';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Calendar() {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [entries, setEntries] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1; // 1-indexed

  // Fetch month data
  const loadMonthData = useCallback(async () => {
    setIsLoading(true);
    try {
      if (window.api) {
        const [fetchedEntries, fetchedProjects] = await Promise.all([
          window.api.getEntriesByMonth(month, year),
          window.api.getProjects()
        ]);
        setEntries(fetchedEntries || []);
        setProjects(fetchedProjects || []);
      }
    } catch (err) {
      console.error('Failed to load month calendar data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    loadMonthData();

    if (window.api && window.api.onEntryAdded) {
      const unsubscribe = window.api.onEntryAdded(() => {
        loadMonthData();
      });
      return () => unsubscribe();
    }
  }, [loadMonthData]);

  // Calendar Grid Calculation
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month - 1, 1);
    const lastDayOfMonth = new Date(year, month, 0);
    
    const startDayOfWeek = firstDayOfMonth.getDay();
    const daysInMonth = lastDayOfMonth.getDate();

    const days: Array<{
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isWeekend: boolean;
      isToday: boolean;
    }> = [];

    // Previous month padding days
    const prevMonthLastDay = new Date(year, month - 1, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const pDay = prevMonthLastDay - i;
      const pMonth = month - 1 === 0 ? 12 : month - 1;
      const pYear = month - 1 === 0 ? year - 1 : year;
      const mStr = pMonth < 10 ? `0${pMonth}` : `${pMonth}`;
      const dStr = pDay < 10 ? `0${pDay}` : `${pDay}`;
      days.push({
        dateStr: `${pYear}-${mStr}-${dStr}`,
        dayNumber: pDay,
        isCurrentMonth: false,
        isWeekend: false,
        isToday: false
      });
    }

    // Current month days
    const todayStr = new Date().toISOString().split('T')[0];
    for (let day = 1; day <= daysInMonth; day++) {
      const mStr = month < 10 ? `0${month}` : `${month}`;
      const dStr = day < 10 ? `0${day}` : `${day}`;
      const dateStr = `${year}-${mStr}-${dStr}`;
      const dayOfWeek = new Date(year, month - 1, day).getDay();
      days.push({
        dateStr,
        dayNumber: day,
        isCurrentMonth: true,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
        isToday: dateStr === todayStr
      });
    }

    // Next month padding days to complete 42 grid slots
    const remainingSlots = 42 - days.length;
    for (let i = 1; i <= remainingSlots; i++) {
      const nMonth = month + 1 === 13 ? 1 : month + 1;
      const nYear = month + 1 === 13 ? year + 1 : year;
      const mStr = nMonth < 10 ? `0${nMonth}` : `${nMonth}`;
      const dStr = i < 10 ? `0${i}` : `${i}`;
      days.push({
        dateStr: `${nYear}-${mStr}-${dStr}`,
        dayNumber: i,
        isCurrentMonth: false,
        isWeekend: false,
        isToday: false
      });
    }

    return days;
  }, [year, month]);

  // Group entries by date
  const entriesByDateMap = useMemo(() => {
    const map: { [dateStr: string]: Entry[] } = {};
    entries.forEach((e) => {
      if (!map[e.date]) {
        map[e.date] = [];
      }
      map[e.date].push(e);
    });
    return map;
  }, [entries]);

  // Navigation handlers
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, currentDate.getMonth() - 1, 1));
    setSelectedDateStr(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, currentDate.getMonth() + 1, 1));
    setSelectedDateStr(null);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
    setSelectedDateStr(new Date().toISOString().split('T')[0]);
  };

  const selectedDayEntries = selectedDateStr ? entriesByDateMap[selectedDateStr] || [] : [];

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

  const monthYearLabel = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="flex-1 flex overflow-hidden relative">
      {/* Main Calendar View */}
      <div className="flex-1 p-6 space-y-5 overflow-y-auto max-w-7xl mx-auto w-full">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#242424] p-5 rounded-2xl border border-[#333333]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#6ee7b7]/10 text-[#6ee7b7] flex items-center justify-center border border-[#6ee7b7]/20">
              <CalendarIcon size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#f8fafc] font-mono">{monthYearLabel}</h1>
              <p className="text-xs text-[#94a3b8]">Monthly activity density and day-by-day logs</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToday}
              className="px-3 py-1.5 text-xs font-semibold bg-[#6ee7b7]/15 hover:bg-[#6ee7b7]/25 text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-xl transition-colors"
            >
              Today
            </button>
            <div className="flex items-center bg-[#1a1a1a] rounded-xl border border-[#333333] p-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="px-3 py-1 text-xs text-[#94a3b8] hover:text-[#f8fafc] rounded-lg transition-colors font-mono"
              >
                ◀ Prev
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="px-3 py-1 text-xs text-[#94a3b8] hover:text-[#f8fafc] rounded-lg transition-colors font-mono"
              >
                Next ▶
              </button>
            </div>
          </div>
        </div>

        {/* Calendar Grid Container */}
        {isLoading ? (
          <div className="text-center py-12 text-[#94a3b8]">
            <div className="w-6 h-6 border-2 border-[#6ee7b7] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <span className="text-xs font-mono">Loading month data...</span>
          </div>
        ) : (
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-4 shadow-sm">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 text-center font-mono text-xs text-[#94a3b8] font-bold pb-3 border-b border-[#333333]">
              {WEEKDAYS.map((wd, i) => (
                <div key={wd} className={i === 0 || i === 6 ? 'text-[#64748b]' : ''}>
                  {wd}
                </div>
              ))}
            </div>

            {/* Day Slots Grid */}
            <div className="grid grid-cols-7 gap-1.5 pt-2">
              {calendarDays.map((cell) => {
                const dayEntries = entriesByDateMap[cell.dateStr] || [];
                const count = dayEntries.length;
                const isSelected = selectedDateStr === cell.dateStr;

                // Density Styling: 0 = empty, 1-2 = light mint, 3+ = full mint
                let badgeStyle = '';
                if (count === 0) {
                  badgeStyle = 'hidden';
                } else if (count <= 2) {
                  badgeStyle = 'bg-[#6ee7b7]/20 text-[#6ee7b7] border border-[#6ee7b7]/40';
                } else {
                  badgeStyle = 'bg-[#6ee7b7] text-[#064e3b] font-bold';
                }

                return (
                  <div
                    key={cell.dateStr}
                    onClick={() => setSelectedDateStr(cell.dateStr)}
                    className={`min-h-[85px] p-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-between relative group ${
                      !cell.isCurrentMonth
                        ? 'opacity-25 bg-[#141414] border-transparent'
                        : cell.isWeekend
                        ? 'bg-[#1c1c1c]/60 border-[#2a2a2a] hover:border-[#444444]'
                        : 'bg-[#1a1a1a] border-[#333333] hover:border-[#6ee7b7]/50'
                    } ${
                      cell.isToday
                        ? 'ring-2 ring-[#6ee7b7] border-transparent font-bold bg-[#6ee7b7]/5'
                        : ''
                    } ${
                      isSelected
                        ? 'bg-[#6ee7b7]/10 border-[#6ee7b7] shadow-md'
                        : ''
                    }`}
                  >
                    {/* Day Number */}
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-mono ${
                          cell.isToday
                            ? 'text-[#6ee7b7]'
                            : cell.isCurrentMonth
                            ? 'text-[#f8fafc]'
                            : 'text-[#64748b]'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>

                      {/* Underline / Dot indicator */}
                      {count > 0 && (
                        <div className="w-1.5 h-1.5 rounded-full bg-[#6ee7b7]" />
                      )}
                    </div>

                    {/* Entry Density Badge */}
                    {count > 0 && (
                      <div className="mt-auto">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full inline-block font-mono ${badgeStyle}`}
                        >
                          {count} {count === 1 ? 'task' : 'tasks'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right Slide-in Panel for Selected Day Entries */}
      {selectedDateStr && (
        <div className="w-96 bg-[#1a1a1a] border-l border-[#333333] flex flex-col h-full z-30 shadow-2xl animate-fadeIn shrink-0">
          {/* Panel Header */}
          <div className="p-4 bg-[#141414] border-b border-[#2a2a2a] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#f8fafc] font-mono">
                {selectedDateStr}
              </h3>
              <p className="text-xs text-[#94a3b8]">
                {selectedDayEntries.length} logged item{selectedDayEntries.length !== 1 ? 's' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDateStr(null)}
              className="p-1.5 text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#2a2a2a] rounded-lg transition-colors"
            >
              <CloseIcon size={18} />
            </button>
          </div>

          {/* Panel Content Stream */}
          <div className="p-4 flex-1 overflow-y-auto space-y-3">
            {selectedDayEntries.length > 0 ? (
              selectedDayEntries.map((entry) => (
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
              ))
            ) : (
              <div className="text-center py-12 text-[#94a3b8] space-y-2">
                <p className="text-xs">No tasks logged on this day.</p>
                <button
                  type="button"
                  onClick={() => window.api?.toggleOverlay()}
                  className="text-xs font-semibold text-[#6ee7b7] hover:underline"
                >
                  + Log Task Now
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Entry Detail Modal */}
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

import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  DashboardIcon,
  TimelineIcon,
  CalendarIcon,
  ReportsIcon,
  TemplatesIcon,
  AnalyticsIcon,
  SearchIcon,
  SettingsIcon
} from './Icons';

interface Props {
  onOpenShortcuts?: () => void;
}

export default function Sidebar({ onOpenShortcuts }: Props) {
  const shortcutLabel = navigator.platform.toLowerCase().includes('mac')
    ? 'Cmd+Shift+Space'
    : 'Ctrl+Shift+Space';

  const navItems = [
    { path: '/', label: 'Dashboard', icon: <DashboardIcon size={18} /> },
    { path: '/timeline', label: 'Timeline', icon: <TimelineIcon size={18} /> },
    { path: '/calendar', label: 'Calendar', icon: <CalendarIcon size={18} /> },
    { path: '/reports', label: 'Reports', icon: <ReportsIcon size={18} /> },
    { path: '/templates', label: 'Templates', icon: <TemplatesIcon size={18} /> },
    { path: '/analytics', label: 'Analytics', icon: <AnalyticsIcon size={18} /> },
    { path: '/search', label: 'Search', icon: <SearchIcon size={18} /> },
    { path: '/settings', label: 'Settings', icon: <SettingsIcon size={18} /> }
  ];

  return (
    <aside className="w-[220px] h-full bg-[#111111] border-r border-[#262626] flex flex-col justify-between select-none z-10 shrink-0">
      <div>
        {/* Top Logo & App Header */}
        <div className="h-14 flex items-center gap-2.5 px-5 border-b border-[#262626]/60">
          <div className="w-7 h-7 rounded-lg bg-[#6ee7b7]/15 border border-[#6ee7b7]/30 flex items-center justify-center text-[#6ee7b7] font-mono font-bold text-xs">
            WLAI
          </div>
          <div className="flex flex-col">
            <span className="font-mono font-extrabold text-sm tracking-wide text-[#f8fafc]">
              WorkLogger AI
            </span>
            <span className="text-[10px] text-[#6ee7b7] font-mono font-semibold tracking-wider">
              PRO EDITION
            </span>
          </div>
        </div>

        {/* Navigation Item List */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all group ${
                  isActive
                    ? 'bg-[#1a1a1a] text-[#6ee7b7] border-l-4 border-[#6ee7b7] pl-2.5 shadow-sm'
                    : 'text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#181818]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`transition-colors ${
                      isActive ? 'text-[#6ee7b7]' : 'text-[#64748b] group-hover:text-[#94a3b8]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Footer Info & Shortcuts Banner */}
      <div className="p-4 border-t border-[#262626]/60 space-y-2">
        <div
          onClick={onOpenShortcuts}
          className="bg-[#1a1a1a] border border-[#2e2e2e] hover:border-[#6ee7b7]/40 rounded-xl p-2.5 flex items-center justify-between cursor-pointer transition-all"
        >
          <div className="flex items-center gap-2">
            <span className="text-xs">⌨️</span>
            <span className="text-[11px] font-medium text-[#94a3b8]">Shortcuts</span>
          </div>
          <kbd className="px-1.5 py-0.5 bg-[#242424] border border-[#383838] rounded text-[#6ee7b7] font-mono text-[10px]">
            ?
          </kbd>
        </div>

        <div className="text-[10px] font-mono text-[#64748b] text-center">
          {shortcutLabel} {'->'} Capture
        </div>
      </div>
    </aside>
  );
}

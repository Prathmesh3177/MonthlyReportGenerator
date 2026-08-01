import React from 'react';
import { MinimizeIcon, MaximizeIcon, CloseIcon } from './Icons';

export default function Titlebar() {
  const handleMinimize = () => {
    if (window.api && window.api.minimize) {
      window.api.minimize();
    }
  };

  const handleMaximize = () => {
    if (window.api && window.api.maximize) {
      window.api.maximize();
    }
  };

  const handleClose = () => {
    if (window.api && window.api.closeWindow) {
      window.api.closeWindow();
    }
  };

  return (
    <div
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      className="h-9 bg-[#111111] border-b border-[#242424] flex items-center justify-between px-3 text-xs select-none z-50"
    >
      {/* Title / Brand */}
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-[#6ee7b7]" />
        <span className="font-mono font-bold tracking-wider text-[#6ee7b7] text-xs">
          WorkLogger AI
        </span>
        <span className="text-[#64748b] text-[10px] uppercase tracking-widest ml-1 hidden sm:inline">
          v1.0.0
        </span>
      </div>

      {/* Window Controls */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties} className="flex items-center gap-1">
        <button
          type="button"
          onClick={handleMinimize}
          className="w-7 h-7 flex items-center justify-center text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#242424] rounded transition-colors"
          title="Minimize"
          aria-label="Minimize Window"
        >
          <MinimizeIcon size={14} />
        </button>
        <button
          type="button"
          onClick={handleMaximize}
          className="w-7 h-7 flex items-center justify-center text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#242424] rounded transition-colors"
          title="Maximize"
          aria-label="Maximize Window"
        >
          <MaximizeIcon size={13} />
        </button>
        <button
          type="button"
          onClick={handleClose}
          className="w-7 h-7 flex items-center justify-center text-[#94a3b8] hover:text-white hover:bg-[#ef4444] rounded transition-colors ml-1"
          title="Close"
          aria-label="Close Window"
        >
          <CloseIcon size={14} />
        </button>
      </div>
    </div>
  );
}

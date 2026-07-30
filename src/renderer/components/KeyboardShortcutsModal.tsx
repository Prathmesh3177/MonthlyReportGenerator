import React from 'react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function KeyboardShortcutsModal({ isOpen, onClose }: Props) {
  if (!isOpen) return null;

  const mod = navigator.platform.toLowerCase().includes('mac') ? 'Cmd' : 'Ctrl';

  const shortcuts = [
    { key: `${mod} + Shift + Space`, desc: 'Global Quick Capture Overlay' },
    { key: `${mod} + F`, desc: 'Jump to Work Search' },
    { key: `${mod} + N`, desc: 'Open Overlay Capture Window' },
    { key: `${mod} + E`, desc: 'Open Monthly Report Editor' },
    { key: `${mod} + ,`, desc: 'Open Application Settings' },
    { key: 'Esc', desc: 'Close Overlay or Modals' }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-[#242424] border border-[#333333] rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl relative">
        <div className="flex items-center justify-between border-b border-[#333333] pb-3">
          <div className="flex items-center gap-2">
            <span className="text-base">⌨️</span>
            <h2 className="text-sm font-bold text-[#f8fafc]">Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94a3b8] hover:text-[#f8fafc] text-sm"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2.5">
          {shortcuts.map((s, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2.5 rounded-xl bg-[#1a1a1a] border border-[#333333]"
            >
              <span className="text-xs text-[#94a3b8]">{s.desc}</span>
              <kbd className="px-2 py-1 bg-[#242424] border border-[#3d3d3d] rounded-lg text-[#6ee7b7] font-mono text-[11px] font-bold">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#f8fafc] border border-[#333333] rounded-xl text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

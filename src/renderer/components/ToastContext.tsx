import React, { createContext, useContext, useState, useCallback } from 'react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Floating Bottom-Right Toast Stack */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none max-w-sm w-full">
        {toasts.map((toast) => {
          let bgColors = 'bg-[#1e293b] border-[#334155] text-[#f8fafc]';
          let icon = 'ℹ️';

          if (toast.type === 'success') {
            bgColors = 'bg-[#064e3b] border-[#6ee7b7] text-[#6ee7b7]';
            icon = '✓';
          } else if (toast.type === 'error') {
            bgColors = 'bg-[#7f1d1d] border-[#f87171] text-[#f87171]';
            icon = '✕';
          } else if (toast.type === 'warning') {
            bgColors = 'bg-[#78350f] border-[#fbbf24] text-[#fbbf24]';
            icon = '⚠️';
          }

          return (
            <div
              key={toast.id}
              onClick={() => removeToast(toast.id)}
              className={`pointer-events-auto p-3.5 rounded-xl border shadow-xl flex items-center justify-between gap-3 text-xs font-semibold animate-fadeIn cursor-pointer transition-all ${bgColors}`}
            >
              <div className="flex items-center gap-2">
                <span className="font-bold">{icon}</span>
                <span>{toast.message}</span>
              </div>
              <span className="text-[10px] opacity-60">✕</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextType {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

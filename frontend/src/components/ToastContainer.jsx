import React from 'react';
import { useApp } from '../context/AppContext';

export default function ToastContainer() {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map(toast => {
        let borderClass = 'border-[#1F2432] text-slate-200';
        if (toast.type === 'success') borderClass = 'border-emerald-500/40 text-emerald-300';
        if (toast.type === 'warning') borderClass = 'border-amber-500/40 text-amber-300';

        return (
          <div
            key={toast.id}
            className={`p-3 rounded-xl bg-[#11141D] border ${borderClass} shadow-xl text-xs font-mono pointer-events-auto flex items-center justify-between gap-3 transition-all duration-300 min-w-[280px] max-w-sm`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' && (
                <svg className="w-4 h-4 text-emerald-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              )}
              {toast.type === 'warning' && (
                <svg className="w-4 h-4 text-amber-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="12"></line>
                  <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
              )}
              <span>{toast.message}</span>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-[#94A3B8] hover:text-white shrink-0 p-0.5"
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}

import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function ToastContainer() {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-24 right-5 z-[60] flex flex-col gap-2.5 pointer-events-none">
      {toasts.map((toast) => {
        let styleClass = 'border-[#E5E7EB] text-[#16191C]';
        if (toast.type === 'success') {
          styleClass = 'border-emerald-200 text-[#16191C]';
        } else if (toast.type === 'warning') {
          styleClass = 'border-amber-200 text-[#16191C]';
        }

        return (
          <div
            key={toast.id}
            role="status"
            className={`px-3.5 py-3 rounded-xl bg-white border ${styleClass} forge-elevated-shadow text-xs font-medium pointer-events-auto flex items-center justify-between gap-3 transition-all duration-200 min-w-[280px] max-w-sm`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              {toast.type === 'warning' && (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              {toast.type !== 'success' && toast.type !== 'warning' && (
                <Info className="w-4 h-4 text-[#2C89FC] shrink-0" />
              )}
              <span className="leading-snug">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#6B7280] hover:text-[#16191C] shrink-0 p-1 rounded-md hover:bg-[#F7F7F7] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

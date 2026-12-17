import React from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0 || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed top-safe-toast sm:top-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-sm z-[90] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 p-3.5 rounded-2xl shadow-xl border backdrop-blur-md ${
            t.closing ? 'animate-toast-out' : 'animate-toast-in'
          } ${
            t.type === 'success'
              ? 'bg-emerald-500/95 text-white border-emerald-400'
              : t.type === 'error'
              ? 'bg-rose-500/95 text-white border-rose-400'
              : 'bg-stone-900/95 text-stone-100 border-stone-700 dark:bg-stone-800/95'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            {t.type === 'success' && <CheckCircle2 size={16} className="shrink-0" />}
            {t.type === 'error' && <AlertCircle size={16} className="shrink-0" />}
            {t.type === 'info' && <Info size={16} className="shrink-0" />}
            <span>{t.text}</span>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="p-1 rounded-lg hover:bg-white/20 active:scale-90 transition-transform shrink-0"
            aria-label="بستن اعلان"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}

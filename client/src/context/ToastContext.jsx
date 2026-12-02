import { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const STYLES = {
  success: {
    container:
      'border-emerald-200 bg-white/95 text-slate-900 dark:border-emerald-800/70 dark:bg-slate-900/95 dark:text-slate-100',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    bar: 'bg-emerald-500',
  },
  error: {
    container:
      'border-red-200 bg-white/95 text-slate-900 dark:border-red-800/70 dark:bg-slate-900/95 dark:text-slate-100',
    icon: XCircle,
    iconColor: 'text-red-600 dark:text-red-400',
    bar: 'bg-red-500',
  },
  warning: {
    container:
      'border-amber-200 bg-white/95 text-slate-900 dark:border-amber-800/70 dark:bg-slate-900/95 dark:text-slate-100',
    icon: AlertTriangle,
    iconColor: 'text-amber-600 dark:text-amber-400',
    bar: 'bg-amber-500',
  },
  info: {
    container:
      'border-indigo-200 bg-white/95 text-slate-900 dark:border-indigo-800/70 dark:bg-slate-900/95 dark:text-slate-100',
    icon: Info,
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    bar: 'bg-indigo-500',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    ({ title, message, type = 'info', duration = 4200 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, type }]);
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        {toasts.map((t) => {
          const style = STYLES[t.type] || STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto relative overflow-hidden rounded-2xl border p-4 shadow-xl backdrop-blur-md animate-fadeSlideUp ${style.container}`}
            >
              <div className="flex items-start gap-3">
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`} />
                <div className="min-w-0 flex-1">
                  {t.title && <p className="text-sm font-bold leading-tight">{t.title}</p>}
                  {t.message && (
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {t.message}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className={`absolute bottom-0 left-0 h-0.5 w-full opacity-75 ${style.bar}`} />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

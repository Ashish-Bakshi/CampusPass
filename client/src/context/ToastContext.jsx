import { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const STYLES = {
  success: {
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
    accent: 'border-l-emerald-600',
  },
  error: {
    icon: XCircle,
    iconColor: 'text-red-600',
    accent: 'border-l-red-600',
  },
  warning: {
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
    accent: 'border-l-amber-600',
  },
  info: {
    icon: Info,
    iconColor: 'text-[#2563EB]',
    accent: 'border-l-[#2563EB]',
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
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((t) => {
          const style = STYLES[t.type] || STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-lg border border-[#E4E4E7] border-l-4 bg-white p-4 animate-fadeIn ${style.accent}`}
            >
              <div className="flex items-start gap-3">
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
                <div className="min-w-0 flex-1">
                  {t.title && <p className="text-sm font-semibold text-[#18181B]">{t.title}</p>}
                  {t.message && <p className="mt-0.5 text-xs text-[#52525B]">{t.message}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="rounded-md p-1 text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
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

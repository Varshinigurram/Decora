import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    container: 'border-[#2D4F3E]/30 bg-[#FAF7F2] text-[#222222]',
    icon: <CheckCircle2 className="h-4 w-4 text-[#2D4F3E] shrink-0" />,
    accent: 'bg-[#2D4F3E]',
  },
  error: {
    container: 'border-[#991B1B]/30 bg-[#FEF2F2] text-[#7F1D1D]',
    icon: <AlertCircle className="h-4 w-4 text-[#991B1B] shrink-0" />,
    accent: 'bg-[#991B1B]',
  },
  info: {
    container: 'border-[#8C7A6B]/30 bg-[#FAF7F2] text-[#222222]',
    icon: <Info className="h-4 w-4 text-[#8C7A6B] shrink-0" />,
    accent: 'bg-[#8C7A6B]',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ type = 'info', message, duration = 4000 }) => {
      if (!message) return null;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const normalizedType = TOAST_STYLES[type] ? type : 'info';

      setToasts((prev) => [...prev.slice(-3), { id, type: normalizedType, message }]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    []
  );

  const value = useMemo(
    () => ({
      showToast,
      dismissToast,
    }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border px-4 py-3 shadow-lg transition-all ${style.container}`}
            >
              <span className={`absolute inset-y-0 left-0 w-1 ${style.accent}`} />
              <div className="mt-0.5 pl-1">{style.icon}</div>
              <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 opacity-60 transition hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => null,
      dismissToast: () => {},
    };
  }
  return ctx;
}

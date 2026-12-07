import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Badge, type BadgeTone } from './Badge';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: BadgeTone;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  toasts: readonly ToastItem[];
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast, dismissToast, toasts }}>
      {children}
      <div className="jt-toast-viewport" aria-live="polite" aria-label="Notifications">
        {toasts.map((t) => (
          <div key={t.id} className="jt-card" style={{ padding: 12, boxShadow: 'var(--shadow-md)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <Badge tone={t.tone}>{t.title}</Badge>
              <button
                type="button"
                aria-label="Dismiss notification"
                className="jt-btn jt-btn-ghost jt-btn-sm"
                onClick={() => dismissToast(t.id)}
              >
                <X size={14} />
              </button>
            </div>
            {t.description && (
              <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {t.description}
              </p>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

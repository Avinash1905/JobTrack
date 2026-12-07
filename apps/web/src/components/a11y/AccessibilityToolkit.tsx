import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, X } from 'lucide-react';
import { useRouter } from '../../lib/router';

export function useAutoSaveDraft<T>(storageKey: string, initialValue: T, delayMs = 500) {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined' || typeof window.localStorage?.getItem !== 'function') {
      return initialValue;
    }
    try {
      const saved = window.localStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });
  const [lastSavedIso, setLastSavedIso] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.localStorage?.setItem !== 'function') {
      return;
    }
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(value));
        setLastSavedIso(new Date().toISOString());
      } catch {
        // Ignore storage quota issues cleanly
      }
    }, delayMs);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [storageKey, value, delayMs]);

  const clearDraft = () => {
    if (typeof window !== 'undefined' && typeof window.localStorage?.removeItem === 'function') {
      window.localStorage.removeItem(storageKey);
    }
    setValue(initialValue);
    setLastSavedIso(null);
  };

  return { value, setValue, clearDraft, lastSavedIso };
}

const SHORTCUT_ITEMS = [
  { keys: 'Ctrl/Cmd + K', action: 'Open global command palette' },
  { keys: 'G then J', action: 'Navigate to Job Discovery' },
  { keys: 'G then P', action: 'Navigate to Pipeline Kanban' },
  { keys: 'G then R', action: 'Navigate to Resume Builder' },
  { keys: 'G then A', action: 'Navigate to Analytics Dashboard' },
  { keys: '?', action: 'Toggle keyboard shortcuts guide' },
];

export const KeyboardShortcutsManager: React.FC = () => {
  const { navigate } = useRouter();
  const [helpOpen, setHelpOpen] = useState(false);
  const pendingChordRef = useRef<string | null>(null);
  const chordTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditing) return;

      if (e.key === '?') {
        e.preventDefault();
        setHelpOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape' && helpOpen) {
        setHelpOpen(false);
        return;
      }

      const lower = e.key.toLowerCase();
      if (pendingChordRef.current === 'g') {
        pendingChordRef.current = null;
        if (lower === 'j') navigate('/jobs');
        else if (lower === 'p') navigate('/pipeline');
        else if (lower === 'r') navigate('/resumes');
        else if (lower === 'a') navigate('/analytics');
        return;
      }

      if (lower === 'g' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        pendingChordRef.current = 'g';
        if (chordTimerRef.current) window.clearTimeout(chordTimerRef.current);
        chordTimerRef.current = window.setTimeout(() => {
          pendingChordRef.current = null;
        }, 900);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen, navigate]);

  return (
    <>
      <button
        type="button"
        onClick={() => setHelpOpen(true)}
        aria-label="Keyboard shortcuts help"
        title="Keyboard shortcuts (?)"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          borderRadius: 8,
          border: '1px solid var(--jt-border, #cbd5e1)',
          background: 'transparent',
          cursor: 'pointer',
          fontSize: 12,
        }}
      >
        <Keyboard size={14} />
        <span>?</span>
      </button>

      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts reference"
          onClick={() => setHelpOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1050,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              background: 'var(--jt-surface, #ffffff)',
              borderRadius: 12,
              padding: 20,
              border: '1px solid var(--jt-border, #e2e8f0)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.22)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Keyboard Shortcuts</h3>
              <button
                type="button"
                aria-label="Close shortcuts dialog"
                onClick={() => setHelpOpen(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {SHORTCUT_ITEMS.map((item) => (
                <div
                  key={item.keys}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingBottom: 8,
                    borderBottom: '1px solid var(--jt-border, #e2e8f0)',
                    fontSize: 13,
                  }}
                >
                  <span>{item.action}</span>
                  <kbd
                    style={{
                      padding: '2px 8px',
                      borderRadius: 6,
                      border: '1px solid var(--jt-border, #cbd5e1)',
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

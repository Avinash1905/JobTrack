import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Command, Search, Sparkles } from 'lucide-react';
import { useRouter } from '../lib/router';

export interface CommandItem {
  id: string;
  label: string;
  category: 'Navigate' | 'Action' | 'Tools';
  keywords: string;
  path?: string;
  shortcut?: string;
  onSelect?: () => void;
}

const DEFAULT_COMMANDS: CommandItem[] = [
  { id: 'nav-home', label: 'Workspace Dashboard', category: 'Navigate', keywords: 'home overview summary', path: '/' },
  { id: 'nav-jobs', label: 'Job Discovery & Search', category: 'Navigate', keywords: 'jobs search listings', path: '/jobs', shortcut: 'G J' },
  { id: 'nav-offers', label: 'Offer & Salary Comparison', category: 'Navigate', keywords: 'salary equity compare cola', path: '/jobs/compare' },
  { id: 'nav-apps', label: 'Applications Tracker', category: 'Navigate', keywords: 'applications status list', path: '/applications' },
  { id: 'nav-pipe', label: 'Kanban Pipeline Board', category: 'Navigate', keywords: 'kanban board stages pipeline', path: '/pipeline', shortcut: 'G P' },
  { id: 'nav-resumes', label: 'Resume Builder & Versions', category: 'Navigate', keywords: 'resume cv versions diff', path: '/resumes', shortcut: 'G R' },
  { id: 'nav-cover', label: 'Cover Letter Studio', category: 'Navigate', keywords: 'cover letter template', path: '/resumes/cover-letters' },
  { id: 'nav-profile', label: 'Profile & Public Portfolio', category: 'Navigate', keywords: 'portfolio bio projects handle', path: '/profile' },
  { id: 'nav-int', label: 'Interviews & STAR Prep', category: 'Navigate', keywords: 'interview ics star calendar', path: '/interviews' },
  { id: 'nav-road', label: 'Skills & Career Roadmap', category: 'Navigate', keywords: 'skills roadmap milestones xp', path: '/roadmap' },
  { id: 'nav-comp', label: 'Companies & Recruiter CRM', category: 'Navigate', keywords: 'companies contacts outreach', path: '/companies' },
  { id: 'nav-rec', label: 'Recruiter Hiring Portal', category: 'Navigate', keywords: 'recruiter scorecards candidates', path: '/recruiter' },
  { id: 'nav-place', label: 'Campus Placement Cell', category: 'Navigate', keywords: 'placement drives students cgpa', path: '/placement' },
  { id: 'nav-match', label: 'AI Resume & JD Matcher', category: 'Tools', keywords: 'ai match ats keywords', path: '/matching' },
  { id: 'nav-analytics', label: 'Analytics & Funnel Reports', category: 'Navigate', keywords: 'analytics funnel charts kpi', path: '/analytics', shortcut: 'G A' },
  { id: 'nav-notif', label: 'Notifications & Reminders', category: 'Navigate', keywords: 'notifications alerts reminders', path: '/notifications' },
  { id: 'nav-billing', label: 'Subscription & Billing', category: 'Navigate', keywords: 'billing invoices plans', path: '/billing' },
  { id: 'nav-intg', label: 'CSV Import, Export & Webhooks', category: 'Tools', keywords: 'csv import export webhooks', path: '/integrations' },
  { id: 'nav-sec', label: 'Security, MFA & API Keys', category: 'Tools', keywords: 'security mfa password keys', path: '/settings/security' },
  { id: 'nav-admin', label: 'Admin Console & Audit Logs', category: 'Tools', keywords: 'admin users audit logs', path: '/admin' },
];

export const CommandPalette: React.FC<{ extraCommands?: CommandItem[] }> = ({ extraCommands = [] }) => {
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const allCommands = useMemo(() => [...DEFAULT_COMMANDS, ...extraCommands], [extraCommands]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allCommands.slice(0, 12);
    return allCommands
      .filter(
        (cmd) =>
          cmd.label.toLowerCase().includes(q) ||
          cmd.keywords.toLowerCase().includes(q) ||
          cmd.category.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [allCommands, query]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
        setQuery('');
        setActiveIndex(0);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);

  const execute = (item: CommandItem) => {
    setOpen(false);
    setQuery('');
    if (item.onSelect) {
      item.onSelect();
    } else if (item.path) {
      navigate(item.path);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open command palette"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 12px',
          borderRadius: 8,
          border: '1px solid var(--jt-border, #cbd5e1)',
          background: 'var(--jt-surface, #ffffff)',
          color: 'var(--jt-muted, #64748b)',
          fontSize: 13,
          cursor: 'pointer',
        }}
      >
        <Command size={14} />
        <span>Quick Jump...</span>
        <kbd style={{ fontSize: 11, opacity: 0.75 }}>Ctrl+K</kbd>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={() => setOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '10vh',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 580,
          background: 'var(--jt-surface, #ffffff)',
          borderRadius: 12,
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.28)',
          border: '1px solid var(--jt-border, #e2e8f0)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 16px',
            borderBottom: '1px solid var(--jt-border, #e2e8f0)',
          }}
        >
          <Search size={18} />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((idx) => (filtered.length ? (idx + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((idx) => (filtered.length ? (idx - 1 + filtered.length) % filtered.length : 0));
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault();
                execute(filtered[activeIndex]!);
              }
            }}
            placeholder="Jump to module, tool, or workflow..."
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: 15,
              color: 'inherit',
            }}
          />
          <kbd style={{ fontSize: 11, opacity: 0.65 }}>ESC</kbd>
        </div>
        <div style={{ maxHeight: 360, overflowY: 'auto', padding: 8 }}>
          {filtered.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', opacity: 0.7, fontSize: 14 }}>
              No matching commands found.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => execute(item)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    border: 'none',
                    borderRadius: 8,
                    background: selected ? 'var(--jt-primary-soft, #eff6ff)' : 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Sparkles size={14} opacity={0.65} />
                    <span style={{ fontWeight: 500, fontSize: 14 }}>{item.label}</span>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, opacity: 0.65 }}>
                    <span>{item.category}</span>
                    {item.shortcut ? <kbd>{item.shortcut}</kbd> : <ArrowRight size={13} />}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

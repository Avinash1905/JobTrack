import React from 'react';
import { Briefcase, FileText, Home, Kanban, Sparkles } from 'lucide-react';
import { useRouter } from '../../lib/router';

interface MobileTabItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

const MOBILE_TABS: MobileTabItem[] = [
  { path: '/', label: 'Home', icon: <Home size={18} /> },
  { path: '/jobs', label: 'Jobs', icon: <Briefcase size={18} /> },
  { path: '/pipeline', label: 'Pipeline', icon: <Kanban size={18} /> },
  { path: '/resumes', label: 'Resume', icon: <FileText size={18} /> },
  { path: '/matching', label: 'Match', icon: <Sparkles size={18} /> },
];

export const MobileNavigationBar: React.FC = () => {
  const { path, navigate } = useRouter();

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="jt-mobile-bottom-nav"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        borderTop: '1px solid var(--jt-border, #e2e8f0)',
        background: 'var(--jt-surface, #ffffff)',
        padding: '6px 4px',
      }}
    >
      {MOBILE_TABS.map((tab) => {
        const active = path === tab.path;
        return (
          <button
            key={tab.path}
            type="button"
            onClick={() => navigate(tab.path)}
            aria-current={active ? 'page' : undefined}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              padding: '6px 2px',
              border: 'none',
              background: 'transparent',
              color: active ? '#2563eb' : 'var(--jt-muted, #64748b)',
              fontWeight: active ? 700 : 500,
              fontSize: 11,
              cursor: 'pointer',
            }}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

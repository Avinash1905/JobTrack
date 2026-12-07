import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  FileText,
  GraduationCap,
  Kanban,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { Link, useRouter } from '../../lib/router';
import { useTheme } from '../../lib/theme';
import { Button } from '../ui/Button';

export interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
}

export const PRIMARY_NAV: NavEntry[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
  { to: '/jobs', label: 'Job Discovery', icon: <Search size={17} /> },
  { to: '/applications', label: 'Applications', icon: <Briefcase size={17} /> },
  { to: '/pipeline', label: 'Pipeline Kanban', icon: <Kanban size={17} /> },
  { to: '/resumes', label: 'Resumes & ATS', icon: <FileText size={17} /> },
  { to: '/interviews', label: 'Interviews', icon: <Calendar size={17} /> },
  { to: '/roadmap', label: 'Skills & Roadmap', icon: <Target size={17} /> },
  { to: '/companies', label: 'Companies & CRM', icon: <Building2 size={17} /> },
  { to: '/placement', label: 'Placement Cell', icon: <GraduationCap size={17} /> },
  { to: '/analytics', label: 'Analytics', icon: <BarChart3 size={17} /> },
  { to: '/admin', label: 'Admin Console', icon: <Shield size={17} /> },
  { to: '/settings', label: 'Settings', icon: <Settings size={17} /> },
];

export function AppShell({
  title,
  headerActions,
  children,
}: {
  title: string;
  headerActions?: ReactNode;
  children: ReactNode;
}) {
  const { path } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="jt-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <aside className={`jt-sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: 'var(--brand-500)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
              }}
            >
              JT
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>JobTrack</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Career &amp; Placement</div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="jt-mobile-toggle"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
          >
            <X size={16} />
          </Button>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {PRIMARY_NAV.map((item) => {
            const active = item.to === '/' ? path === '/' : path.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`jt-nav-item ${active ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="jt-main">
        <header className="jt-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Button
              variant="ghost"
              size="sm"
              className="jt-mobile-toggle"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} />
            </Button>
            <h1 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>{title}</h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {headerActions}
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              onClick={toggleTheme}
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </Button>
          </div>
        </header>

        <main id="main-content" className="jt-content">
          {children}
        </main>
      </div>
    </div>
  );
}

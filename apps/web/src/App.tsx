import { Briefcase, Calendar, FileCheck2, Target } from 'lucide-react';
import { SYSTEM_MODULES } from '@jobtrack/shared';
import { AppShell } from './components/layout/AppShell';
import { Card, CardBody, CardHeader, StatCard } from './components/ui/Card';
import { StatusPill } from './components/ui/Badge';
import { RouterProvider, useRouter } from './lib/router';
import { ThemeProvider } from './lib/theme';
import { ToastProvider } from './components/ui/Toast';

function WorkspaceHome() {
  const { path } = useRouter();
  return (
    <AppShell title={path === '/' ? 'Command Center' : `JobTrack — ${path}`}>
      <div className="jt-grid-stats">
        <StatCard
          label="Core Platform Modules"
          value={SYSTEM_MODULES.length}
          delta="Modular architecture active"
          icon={<Target size={18} />}
        />
        <StatCard
          label="Active Applications"
          value={0}
          delta="Connect API to sync pipeline"
          icon={<Briefcase size={18} />}
        />
        <StatCard
          label="Upcoming Interviews"
          value={0}
          delta="Calendar ICS sync ready"
          icon={<Calendar size={18} />}
        />
        <StatCard
          label="Resume Versions"
          value={0}
          delta="ATS scorer initialized"
          icon={<FileCheck2 size={18} />}
        />
      </div>

      <div style={{ marginTop: 20 }}>
        <Card>
          <CardHeader
            title="Platform Module Readiness"
            subtitle="JobTrack workspace capabilities initialized across backend and frontend"
            actions={<StatusPill status="active" />}
          />
          <CardBody>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SYSTEM_MODULES.map((mod) => (
                <span key={mod} className="jt-badge jt-badge-neutral">
                  {mod}
                </span>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <RouterProvider>
          <WorkspaceHome />
        </RouterProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

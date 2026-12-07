import { useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  CheckCircle2,
  Compass,
  Grid,
  LayoutDashboard,
  Pin,
  Plus,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type CockpitTabId = 'cockpit' | 'catalog' | 'actions_pins' | 'telemetry';

type WidgetTypeId =
  | 'pipeline_funnel'
  | 'weekly_velocity_spark'
  | 'upcoming_interviews'
  | 'offer_comp_radar'
  | 'career_readiness_gauge'
  | 'action_inbox'
  | 'streak_xp_ring';

interface PlacedWidgetItem {
  id: string;
  widgetType: WidgetTypeId;
  title: string;
  gridW: number;
  isPinned: boolean;
  isVisible: boolean;
  clicks: number;
  avgRenderMs: number;
}

interface ActionFeedEntry {
  id: string;
  category: 'offer_deadline' | 'interview_prep' | 'follow_up' | 'skill_gap';
  title: string;
  dueLabel: string;
  urgency: number;
  status: 'open' | 'completed' | 'snoozed';
}

interface PinnedShortcutItem {
  id: string;
  entityType: string;
  label: string;
  subtitle: string;
}

const WORKSPACE_TEMPLATES: Record<string, { label: string; widgets: PlacedWidgetItem[] }> = {
  active_job_seeker: {
    label: 'Active Search Command',
    widgets: [
      { id: 'wg_1', widgetType: 'pipeline_funnel', title: 'Application Stage Funnel', gridW: 6, isPinned: true, isVisible: true, clicks: 48, avgRenderMs: 14 },
      { id: 'wg_2', widgetType: 'action_inbox', title: 'Next Best Actions', gridW: 6, isPinned: true, isVisible: true, clicks: 63, avgRenderMs: 11 },
      { id: 'wg_3', widgetType: 'weekly_velocity_spark', title: 'Weekly Application Velocity', gridW: 4, isPinned: false, isVisible: true, clicks: 27, avgRenderMs: 9 },
      { id: 'wg_4', widgetType: 'career_readiness_gauge', title: 'Role Readiness Score', gridW: 4, isPinned: false, isVisible: true, clicks: 31, avgRenderMs: 12 },
      { id: 'wg_5', widgetType: 'streak_xp_ring', title: 'Prep Streak & XP Level', gridW: 4, isPinned: false, isVisible: true, clicks: 22, avgRenderMs: 8 },
    ],
  },
  interview_sprint_war_room: {
    label: 'Interview Sprint War Room',
    widgets: [
      { id: 'wg_11', widgetType: 'upcoming_interviews', title: 'Upcoming Interview Loops', gridW: 6, isPinned: true, isVisible: true, clicks: 54, avgRenderMs: 13 },
      { id: 'wg_12', widgetType: 'action_inbox', title: 'Prep & Follow-up Checklist', gridW: 6, isPinned: true, isVisible: true, clicks: 41, avgRenderMs: 10 },
      { id: 'wg_13', widgetType: 'offer_comp_radar', title: 'Compensation & Offer Benchmarks', gridW: 6, isPinned: false, isVisible: true, clicks: 29, avgRenderMs: 15 },
      { id: 'wg_14', widgetType: 'career_readiness_gauge', title: 'System Design Readiness', gridW: 6, isPinned: false, isVisible: true, clicks: 33, avgRenderMs: 12 },
    ],
  },
};

const WIDGET_CATALOG: Array<{ type: WidgetTypeId; name: string; description: string; defaultW: number }> = [
  { type: 'pipeline_funnel', name: 'Application Stage Funnel', description: 'Live conversion counts from applied to offer.', defaultW: 6 },
  { type: 'action_inbox', name: 'Next Best Actions', description: 'Urgency-ranked prep, follow-ups, and deadlines.', defaultW: 6 },
  { type: 'weekly_velocity_spark', name: 'Weekly Velocity Sparkline', description: '6-week application cadence vs weekly target.', defaultW: 4 },
  { type: 'upcoming_interviews', name: 'Upcoming Interview Loops', description: 'Scheduled rounds with countdown badges.', defaultW: 6 },
  { type: 'offer_comp_radar', name: 'Compensation & Offer Bands', description: 'Active offer TC vs market target percentiles.', defaultW: 6 },
  { type: 'career_readiness_gauge', name: 'Role Readiness Gauge', description: 'Weighted readiness across skills and milestones.', defaultW: 4 },
  { type: 'streak_xp_ring', name: 'Prep Streak & XP Ring', description: 'Current streak multiplier and level progress.', defaultW: 4 },
];

const INITIAL_ACTIONS: ActionFeedEntry[] = [
  { id: 'act_1', category: 'offer_deadline', title: 'Review Linear Staff Engineer offer equity vesting schedule', dueLabel: 'Due in 18h', urgency: 96, status: 'open' },
  { id: 'act_2', category: 'interview_prep', title: 'Complete distributed caching dry-run for Stripe onsite', dueLabel: 'Due in 2d', urgency: 87, status: 'open' },
  { id: 'act_3', category: 'follow_up', title: 'Send thank-you & architecture follow-up to Figma EM', dueLabel: 'Due in 3d', urgency: 72, status: 'open' },
  { id: 'act_4', category: 'skill_gap', title: 'Log 45m behavioral STAR drill to maintain 14-day streak', dueLabel: 'Today', urgency: 65, status: 'open' },
];

const INITIAL_PINS: PinnedShortcutItem[] = [
  { id: 'pin_1', entityType: 'application', label: 'Linear — Staff Product Engineer', subtitle: 'Stage: Final Offer Review' },
  { id: 'pin_2', entityType: 'company', label: 'Stripe Scorecard (4.2 ★)', subtitle: 'Median TC $265,000' },
  { id: 'pin_3', entityType: 'report', label: 'Executive Funnel Audit (W48)', subtitle: 'Response rate 57.1%' },
  { id: 'pin_4', entityType: 'career_track', label: 'L6 Staff Readiness Track', subtitle: '81.4% Ready · Lv. 7' },
];

const SPARK_SERIES = [14, 19, 17, 24, 22, 28];

export function UnifiedDashboardExperiencePage() {
  const [activeTab, setActiveTab] = useState<CockpitTabId>('cockpit');
  const [activeTemplate, setActiveTemplate] = useState<string>('active_job_seeker');
  const [widgets, setWidgets] = useState<PlacedWidgetItem[]>(WORKSPACE_TEMPLATES.active_job_seeker!.widgets);
  const [actions, setActions] = useState<ActionFeedEntry[]>(INITIAL_ACTIONS);
  const [pins, setPins] = useState<PinnedShortcutItem[]>(INITIAL_PINS);
  const [density, setDensity] = useState<'compact' | 'comfortable' | 'spacious'>('comfortable');
  const [viewport, setViewport] = useState<'desktop_12' | 'tablet_6' | 'mobile_4'>('desktop_12');
  const [newPinLabel, setNewPinLabel] = useState('');
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [workspaceList, setWorkspaceList] = useState<Array<{ key: string; label: string }>>([
    { key: 'active_job_seeker', label: 'Active Search Command' },
    { key: 'interview_sprint_war_room', label: 'Interview Sprint War Room' },
  ]);

  const visibleWidgets = useMemo(() => widgets.filter((w) => w.isVisible), [widgets]);
  const openActions = useMemo(() => actions.filter((a) => a.status === 'open').sort((a, b) => b.urgency - a.urgency), [actions]);
  const smartRecommendations = useMemo(() => {
    const present = new Set(visibleWidgets.map((w) => w.widgetType));
    return WIDGET_CATALOG.filter((spec) => !present.has(spec.type)).slice(0, 3);
  }, [visibleWidgets]);

  const gridColumnsCount = viewport === 'desktop_12' ? 12 : viewport === 'tablet_6' ? 6 : 4;

  function handleSwitchTemplate(key: string) {
    const tpl = WORKSPACE_TEMPLATES[key];
    if (!tpl) return;
    setActiveTemplate(key);
    setWidgets(tpl.widgets);
  }

  function handleAddWidget(spec: (typeof WIDGET_CATALOG)[number]) {
    setWidgets((prev) => [
      ...prev,
      {
        id: `wg_${Date.now()}`,
        widgetType: spec.type,
        title: spec.name,
        gridW: spec.defaultW,
        isPinned: false,
        isVisible: true,
        clicks: 1,
        avgRenderMs: 11,
      },
    ]);
    setActiveTab('cockpit');
  }

  function handleToggleWidth(id: string) {
    setWidgets((prev) =>
      prev.map((w) => (w.id === id ? { ...w, gridW: w.gridW === 12 ? 4 : w.gridW === 6 ? 12 : 6 } : w))
    );
  }

  function handleRemoveWidget(id: string) {
    setWidgets((prev) => prev.filter((w) => w.id !== id));
  }

  function handleCompleteAction(id: string) {
    setActions((prev) => prev.map((a) => (a.id === id ? { ...a, status: 'completed' } : a)));
  }

  function handleAddPin() {
    if (!newPinLabel.trim()) return;
    setPins((prev) => [
      {
        id: `pin_${Date.now()}`,
        entityType: 'job',
        label: newPinLabel.trim(),
        subtitle: 'Pinned shortcut',
      },
      ...prev,
    ]);
    setNewPinLabel('');
  }

  const telemetryColumns: TableColumn<PlacedWidgetItem>[] = [
    { key: 'title', header: 'Widget', render: (row) => <span style={{ fontWeight: 600 }}>{row.title}</span> },
    { key: 'type', header: 'Type', render: (row) => <Badge tone="info">{row.widgetType}</Badge> },
    { key: 'span', header: 'Grid Span', render: (row) => `${row.gridW} / 12 cols` },
    { key: 'clicks', header: 'Interactions', render: (row) => row.clicks },
    { key: 'render', header: 'Avg Render', render: (row) => `${row.avgRenderMs} ms` },
    { key: 'status', header: 'State', render: (row) => <StatusPill status={row.isVisible ? 'active' : 'paused'} /> },
  ];

  function renderWidgetBody(widget: PlacedWidgetItem) {
    if (widget.widgetType === 'pipeline_funnel') {
      const stages = [
        { label: 'Applied', count: 42, color: '#94A3B8' },
        { label: 'Recruiter Screen', count: 21, color: '#6366F1' },
        { label: 'Technical Onsite', count: 11, color: '#4338CA' },
        { label: 'Final Offer', count: 3, color: '#047857' },
      ];
      return (
        <div style={{ display: 'grid', gap: 8 }}>
          {stages.map((s) => (
            <div key={s.label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 3 }}>
                <span style={{ fontWeight: 600 }}>{s.label}</span>
                <span>{s.count}</span>
              </div>
              <div style={{ height: 8, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ width: `${Math.round((s.count / 42) * 100)}%`, height: '100%', background: s.color }} />
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (widget.widgetType === 'action_inbox') {
      return (
        <div style={{ display: 'grid', gap: 8 }}>
          {openActions.slice(0, 3).map((act) => (
            <div
              key={act.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                padding: 8,
                borderRadius: 8,
                background: '#F8FAFC',
                border: '1px solid #e2e8f0',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 12.5 }}>{act.title}</div>
                <div style={{ fontSize: 11.5, color: '#64748b' }}>
                  {act.dueLabel} · Urgency {act.urgency}
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => handleCompleteAction(act.id)}>
                Done
              </Button>
            </div>
          ))}
          {openActions.length === 0 && <div style={{ fontSize: 12.5, color: '#047857' }}>All priority actions cleared!</div>}
        </div>
      );
    }

    if (widget.widgetType === 'weekly_velocity_spark') {
      const pts = SPARK_SERIES.map((v, i) => `${14 + i * 44},${72 - (v / 32) * 56}`).join(' ');
      return (
        <div>
          <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>28 apps / wk</div>
          <svg width="100%" viewBox="0 0 250 82" aria-label="Weekly velocity sparkline">
            <polyline fill="none" stroke="#4338CA" strokeWidth="2.8" points={pts} />
            {SPARK_SERIES.map((v, i) => (
              <circle key={i} cx={14 + i * 44} cy={72 - (v / 32) * 56} r="3.5" fill="#4338CA" />
            ))}
          </svg>
        </div>
      );
    }

    if (widget.widgetType === 'career_readiness_gauge' || widget.widgetType === 'streak_xp_ring') {
      const pct = widget.widgetType === 'career_readiness_gauge' ? 81 : 74;
      const label = widget.widgetType === 'career_readiness_gauge' ? '81% Ready' : '14d Streak';
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <svg width="88" height="88" viewBox="0 0 88 88">
            <circle cx="44" cy="44" r="34" fill="none" stroke="#e2e8f0" strokeWidth="9" />
            <circle
              cx="44"
              cy="44"
              r="34"
              fill="none"
              stroke={widget.widgetType === 'career_readiness_gauge' ? '#047857' : '#4338CA'}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${Math.round((pct / 100) * 213.6)} 214`}
              transform="rotate(-90 44 44)"
            />
            <text x="44" y="48" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f172a">
              {pct}%
            </text>
          </svg>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{label}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              {widget.widgetType === 'career_readiness_gauge' ? 'Staff L6 Target Track' : '1.28x XP multiplier active'}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
        <div style={{ fontWeight: 600 }}>Stripe Staff Infra Onsite — Thu 10:00 AM</div>
        <div style={{ color: '#64748b', fontSize: 12 }}>Median Target Comp Band: $254,000 TC</div>
        <Badge tone="success">Prep Checklist Ready</Badge>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 20, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Unified Dashboard Experience</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Modular 12-column career command cockpit with live pipeline widgets, urgency-scored actions, pinned shortcuts, and widget telemetry.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value={activeTemplate}
            onChange={(e) => handleSwitchTemplate(e.target.value)}
            style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
          >
            {Object.entries(WORKSPACE_TEMPLATES).map(([key, tpl]) => (
              <option key={key} value={key}>
                Workspace: {tpl.label}
              </option>
            ))}
          </select>
          <select
            value={density}
            onChange={(e) => setDensity(e.target.value as typeof density)}
            style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
          >
            <option value="compact">Compact Grid</option>
            <option value="comfortable">Comfortable Grid</option>
            <option value="spacious">Spacious Grid</option>
          </select>
          <select
            value={viewport}
            onChange={(e) => setViewport(e.target.value as typeof viewport)}
            style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
          >
            <option value="desktop_12">Desktop (12 cols)</option>
            <option value="tablet_6">Tablet (6 cols)</option>
            <option value="mobile_4">Mobile (4 cols)</option>
          </select>
        </div>
      </div>

      {smartRecommendations.length > 0 && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: '#EEF2FF',
            border: '1px solid #C7D2FE',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, color: '#3730A3' }}>
            <strong>Smart Cockpit Suggestions:</strong> Add {smartRecommendations.map((r) => r.name).join(', ')} to surface live prep & offer benchmarks.
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {smartRecommendations.map((rec) => (
              <Button key={rec.type} size="sm" variant="secondary" leftIcon={<Plus size={12} />} onClick={() => handleAddWidget(rec)}>
                {rec.name}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <StatCard label="Active Cockpit Widgets" value={visibleWidgets.length} delta={`12-col responsive · ${density}`} icon={<LayoutDashboard size={18} />} />
        <StatCard label="Open Priority Actions" value={openActions.length} delta={openActions[0] ? `Top urgency: ${openActions[0].urgency}/100` : 'All clear'} icon={<Zap size={18} />} />
        <StatCard label="Pinned Shortcuts" value={pins.length} delta="Instant 1-click navigation" icon={<Pin size={18} />} />
        <StatCard label="Avg Widget Render" value="11.4 ms" delta="99.8% hydration SLA" icon={<Activity size={18} />} />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0', paddingBottom: 10 }}>
        {[
          { id: 'cockpit', label: 'Command Cockpit', icon: <LayoutDashboard size={14} /> },
          { id: 'catalog', label: 'Widget Catalog', icon: <Grid size={14} /> },
          { id: 'actions_pins', label: 'Actions & Pinned Rail', icon: <Bookmark size={14} /> },
          { id: 'telemetry', label: 'Widget Telemetry', icon: <Sparkles size={14} /> },
        ].map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={activeTab === tab.id ? 'primary' : 'secondary'}
            leftIcon={tab.icon}
            onClick={() => setActiveTab(tab.id as CockpitTabId)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'cockpit' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${gridColumnsCount}, minmax(0, 1fr))`,
            gap: density === 'compact' ? 10 : density === 'spacious' ? 20 : 14,
          }}
        >
          {visibleWidgets.map((widget) => {
            const effectiveSpan =
              viewport === 'mobile_4'
                ? 4
                : viewport === 'tablet_6'
                  ? Math.min(6, Math.max(3, Math.ceil(widget.gridW / 2)))
                  : widget.gridW;
            return (
              <div key={widget.id} style={{ gridColumn: `span ${effectiveSpan} / span ${effectiveSpan}` }}>
                <Card>
                  <CardHeader
                    title={widget.title}
                    subtitle={`${effectiveSpan}/${gridColumnsCount} cols · ${widget.avgRenderMs}ms`}
                    actions={
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button size="sm" variant="ghost" onClick={() => handleToggleWidth(widget.id)}>
                          Resize
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleRemoveWidget(widget.id)}>
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    }
                  />
                  <CardBody>{renderWidgetBody(widget)}</CardBody>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'catalog' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="Save Custom Cockpit Preset" subtitle="Create a named workspace preset from your active widgets" />
            <CardBody>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  placeholder="Workspace name (e.g. Offer Negotiation Week)"
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                  style={{ flex: 1, minWidth: 220, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <Button
                  size="sm"
                  onClick={() => {
                    if (!newWorkspaceName.trim()) return;
                    const key = `custom_${Date.now()}`;
                    WORKSPACE_TEMPLATES[key] = { label: newWorkspaceName.trim(), widgets: [...widgets] };
                    setWorkspaceList((prev) => [...prev, { key, label: newWorkspaceName.trim() }]);
                    setActiveTemplate(key);
                    setNewWorkspaceName('');
                  }}
                >
                  Save Workspace ({workspaceList.length})
                </Button>
              </div>
            </CardBody>
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            {WIDGET_CATALOG.map((spec) => (
              <Card key={spec.type}>
                <CardBody>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: 14.5 }}>{spec.name}</span>
                    <Badge tone="info">{spec.defaultW} cols</Badge>
                  </div>
                  <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: '8px 0 12px' }}>{spec.description}</p>
                  <Button size="sm" variant="primary" leftIcon={<Plus size={14} />} onClick={() => handleAddWidget(spec)}>
                    Add to Cockpit
                  </Button>
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'actions_pins' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title="Prioritized Action Feed" subtitle="Urgency-scored tasks factoring deadline proximity and stage impact" />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {actions.map((act) => (
                  <div
                    key={act.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      opacity: act.status === 'completed' ? 0.6 : 1,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <Badge tone={act.urgency >= 85 ? 'danger' : 'warning'}>{act.urgency}</Badge>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{act.title}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 3 }}>
                        {act.category.replace(/_/g, ' ')} · {act.dueLabel}
                      </div>
                    </div>
                    {act.status === 'open' ? (
                      <Button size="sm" variant="secondary" leftIcon={<CheckCircle2 size={13} />} onClick={() => handleCompleteAction(act.id)}>
                        Complete
                      </Button>
                    ) : (
                      <Badge tone="success">Completed</Badge>
                    )}
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Pinned Quick-Access Shortcuts" subtitle="Bookmark priority jobs, companies, reports, and career tracks" />
            <CardBody>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <input
                  placeholder="Pin label (e.g. Anthropic Staff Role)"
                  value={newPinLabel}
                  onChange={(e) => setNewPinLabel(e.target.value)}
                  style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
                <Button size="sm" leftIcon={<Compass size={13} />} onClick={handleAddPin}>
                  Pin
                </Button>
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                {pins.map((pin) => (
                  <div
                    key={pin.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 8,
                      background: '#F8FAFC',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{pin.label}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {pin.entityType} · {pin.subtitle}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setPins((prev) => prev.filter((p) => p.id !== pin.id))}
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'telemetry' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader
              title="Widget Visibility & Grid Inspector"
              subtitle="Toggle widget visibility, pin critical cards, or auto-pack layout density"
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setWidgets((prev) => prev.map((w) => ({ ...w, isVisible: true })))}
                >
                  Restore All Hidden
                </Button>
              }
            />
            <CardBody>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
                {widgets.map((w) => (
                  <div
                    key={w.id}
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{w.title}</div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {w.gridW}/12 cols · {w.clicks} clicks
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button
                        size="sm"
                        variant={w.isPinned ? 'primary' : 'ghost'}
                        onClick={() =>
                          setWidgets((prev) =>
                            prev.map((row) => (row.id === w.id ? { ...row, isPinned: !row.isPinned } : row))
                          )
                        }
                      >
                        {w.isPinned ? 'Pinned' : 'Pin'}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setWidgets((prev) =>
                            prev.map((row) => (row.id === w.id ? { ...row, isVisible: !row.isVisible } : row))
                          )
                        }
                      >
                        {w.isVisible ? 'Hide' : 'Show'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Widget Engagement & Hydration Latency" subtitle="Tracks interaction counts and render timings per placed widget" />
            <CardBody>
              <DataTable columns={telemetryColumns} rows={widgets} rowKey={(r) => r.id} />
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}

export default UnifiedDashboardExperiencePage;

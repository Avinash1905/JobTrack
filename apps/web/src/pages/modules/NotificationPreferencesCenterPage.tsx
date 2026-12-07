import { useMemo, useState } from 'react';
import {
  Bell,
  Clock,
  Download,
  Mail,
  MessageSquare,
  Play,
  Plus,
  ShieldCheck,
  Sliders,
  Smartphone,
  Trash2,
  Zap,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type PrefsTab = 'matrix' | 'endpoints' | 'quiet' | 'routing' | 'simulator';
type DeliveryMode = 'realtime' | 'digest_hourly' | 'digest_daily' | 'digest_weekly' | 'muted';
type Priority = 'low' | 'normal' | 'high' | 'urgent';

interface EndpointItem {
  id: string;
  channelType: 'in_app' | 'email' | 'sms' | 'slack' | 'discord' | 'webhook' | 'mobile_push';
  label: string;
  destination: string;
  verified: boolean;
  enabled: boolean;
  maxPerHour: number;
  delivered24h: number;
  avgLatencyMs: number;
}

interface CategoryPrefItem {
  categoryKey: string;
  title: string;
  group: string;
  inApp: boolean;
  email: boolean;
  sms: boolean;
  slack: boolean;
  push: boolean;
  mode: DeliveryMode;
  minPriority: Priority;
  bypassQuiet: boolean;
}

interface QuietScheduleItem {
  id: string;
  name: string;
  timezone: string;
  startHhmm: string;
  endHhmm: string;
  days: string;
  allowUrgentBypass: boolean;
  holdStrategy: 'queue_until_end' | 'roll_into_digest' | 'drop_low_priority';
  enabled: boolean;
}

interface RoutingRuleItem {
  id: string;
  ruleName: string;
  priorityOrder: number;
  pattern: string;
  keyword: string;
  overrideMode: 'inherit' | 'force_realtime' | 'force_digest' | 'suppress';
  channels: string[];
  enabled: boolean;
}

const INITIAL_ENDPOINTS: EndpointItem[] = [
  {
    id: 'ep_1',
    channelType: 'in_app',
    label: 'JobTrack Web Inbox',
    destination: 'ws://inbox/primary',
    verified: true,
    enabled: true,
    maxPerHour: 200,
    delivered24h: 34,
    avgLatencyMs: 22,
  },
  {
    id: 'ep_2',
    channelType: 'email',
    label: 'Primary Career Gmail',
    destination: 'alex.rivera@example.com',
    verified: true,
    enabled: true,
    maxPerHour: 30,
    delivered24h: 11,
    avgLatencyMs: 590,
  },
  {
    id: 'ep_3',
    channelType: 'slack',
    label: 'Personal #job-hunt Slack',
    destination: 'https://hooks.slack.com/services/T00/B00/XXXX',
    verified: true,
    enabled: true,
    maxPerHour: 40,
    delivered24h: 9,
    avgLatencyMs: 310,
  },
  {
    id: 'ep_4',
    channelType: 'sms',
    label: 'Urgent Interview SMS',
    destination: '+1-415-555-0184',
    verified: true,
    enabled: true,
    maxPerHour: 6,
    delivered24h: 2,
    avgLatencyMs: 840,
  },
  {
    id: 'ep_5',
    channelType: 'mobile_push',
    label: 'iOS Companion Push',
    destination: 'apns://device-9932',
    verified: false,
    enabled: false,
    maxPerHour: 25,
    delivered24h: 0,
    avgLatencyMs: 180,
  },
];

const INITIAL_MATRIX: CategoryPrefItem[] = [
  {
    categoryKey: 'interview_starting_soon',
    title: 'Interview T-30 Minute Reminder',
    group: 'interviews',
    inApp: true,
    email: true,
    sms: true,
    slack: true,
    push: true,
    mode: 'realtime',
    minPriority: 'urgent',
    bypassQuiet: true,
  },
  {
    categoryKey: 'interview_scheduled',
    title: 'Interview Scheduled / Updated',
    group: 'interviews',
    inApp: true,
    email: true,
    sms: false,
    slack: true,
    push: true,
    mode: 'realtime',
    minPriority: 'high',
    bypassQuiet: true,
  },
  {
    categoryKey: 'offer_extended',
    title: 'Offer Letter & Package Logged',
    group: 'applications',
    inApp: true,
    email: true,
    sms: true,
    slack: true,
    push: true,
    mode: 'realtime',
    minPriority: 'urgent',
    bypassQuiet: true,
  },
  {
    categoryKey: 'application_deadline_approaching',
    title: 'Application Deadline Guard',
    group: 'applications',
    inApp: true,
    email: true,
    sms: false,
    slack: false,
    push: true,
    mode: 'realtime',
    minPriority: 'high',
    bypassQuiet: false,
  },
  {
    categoryKey: 'application_sla_overdue',
    title: 'Pipeline Stage SLA Overdue',
    group: 'applications',
    inApp: true,
    email: false,
    sms: false,
    slack: false,
    push: false,
    mode: 'digest_daily',
    minPriority: 'normal',
    bypassQuiet: false,
  },
  {
    categoryKey: 'job_alert_instant_match',
    title: 'High-Score Job Alert Match',
    group: 'alerts',
    inApp: true,
    email: false,
    sms: false,
    slack: true,
    push: false,
    mode: 'realtime',
    minPriority: 'high',
    bypassQuiet: false,
  },
  {
    categoryKey: 'job_alert_digest_bundle',
    title: 'Job Alert Digest Batch',
    group: 'alerts',
    inApp: false,
    email: true,
    sms: false,
    slack: false,
    push: false,
    mode: 'digest_daily',
    minPriority: 'low',
    bypassQuiet: false,
  },
  {
    categoryKey: 'recruiter_reply_received',
    title: 'Recruiter / Referral Reply',
    group: 'outreach',
    inApp: true,
    email: true,
    sms: false,
    slack: true,
    push: false,
    mode: 'realtime',
    minPriority: 'high',
    bypassQuiet: false,
  },
  {
    categoryKey: 'placement_slot_assigned',
    title: 'Placement Interview Slot Assigned',
    group: 'placement',
    inApp: true,
    email: true,
    sms: true,
    slack: false,
    push: true,
    mode: 'realtime',
    minPriority: 'urgent',
    bypassQuiet: true,
  },
  {
    categoryKey: 'security_new_session',
    title: 'New Sign-In & API Key Created',
    group: 'security',
    inApp: true,
    email: true,
    sms: false,
    slack: false,
    push: false,
    mode: 'realtime',
    minPriority: 'urgent',
    bypassQuiet: true,
  },
];

const INITIAL_QUIET: QuietScheduleItem[] = [
  {
    id: 'qs_1',
    name: 'Weeknight Sleep Window',
    timezone: 'America/Los_Angeles',
    startHhmm: '22:00',
    endHhmm: '07:30',
    days: 'Mon–Fri',
    allowUrgentBypass: true,
    holdStrategy: 'queue_until_end',
    enabled: true,
  },
  {
    id: 'qs_2',
    name: 'Deep Focus Coding Block',
    timezone: 'America/Los_Angeles',
    startHhmm: '09:30',
    endHhmm: '12:00',
    days: 'Tue, Thu',
    allowUrgentBypass: true,
    holdStrategy: 'roll_into_digest',
    enabled: true,
  },
];

const INITIAL_RULES: RoutingRuleItem[] = [
  {
    id: 'rr_1',
    ruleName: 'FAANG / Staff Loop Escalation',
    priorityOrder: 10,
    pattern: 'interview_*',
    keyword: 'Staff',
    overrideMode: 'force_realtime',
    channels: ['in_app', 'sms', 'slack'],
    enabled: true,
  },
  {
    id: 'rr_2',
    ruleName: 'Mute Low-Fit Alert Noise',
    priorityOrder: 20,
    pattern: 'job_alert_*',
    keyword: 'Junior',
    overrideMode: 'suppress',
    channels: ['in_app'],
    enabled: true,
  },
];

const DELIVERY_TELEMETRY = [
  { day: 'Mon', delivered: 18, digest: 9, quietQueued: 4, suppressed: 3 },
  { day: 'Tue', delivered: 22, digest: 11, quietQueued: 3, suppressed: 5 },
  { day: 'Wed', delivered: 15, digest: 8, quietQueued: 5, suppressed: 2 },
  { day: 'Thu', delivered: 24, digest: 12, quietQueued: 4, suppressed: 4 },
  { day: 'Fri', delivered: 19, digest: 10, quietQueued: 2, suppressed: 3 },
];

export function NotificationPreferencesCenterPage() {
  const [activeTab, setActiveTab] = useState<PrefsTab>('matrix');
  const [endpoints, setEndpoints] = useState<EndpointItem[]>(INITIAL_ENDPOINTS);
  const [matrix, setMatrix] = useState<CategoryPrefItem[]>(INITIAL_MATRIX);
  const [quietSchedules, setQuietSchedules] = useState<QuietScheduleItem[]>(INITIAL_QUIET);
  const [routingRules, setRoutingRules] = useState<RoutingRuleItem[]>(INITIAL_RULES);
  const [groupFilter, setGroupFilter] = useState<string>('all');

  const [newEpLabel, setNewEpLabel] = useState('');
  const [newEpDest, setNewEpDest] = useState('');
  const [newEpType, setNewEpType] = useState<EndpointItem['channelType']>('webhook');

  const [simCategory, setSimCategory] = useState('interview_scheduled');
  const [simPriority, setSimPriority] = useState<Priority>('high');
  const [simHour, setSimHour] = useState('23:15');
  const [simTitle, setSimTitle] = useState('Staff Systems Interview Confirmation');

  const filteredMatrix = useMemo(
    () => (groupFilter === 'all' ? matrix : matrix.filter((m) => m.group === groupFilter)),
    [matrix, groupFilter]
  );

  const fatigueStats = useMemo(() => {
    const activeChannels = endpoints.filter((e) => e.enabled).length;
    const total24h = endpoints.reduce((acc, e) => acc + e.delivered24h, 0);
    const mutedCount = matrix.filter((m) => m.mode === 'muted').length;
    const digestCount = matrix.filter((m) => m.mode.startsWith('digest_')).length;
    const fatigueScore = Math.max(0, Math.min(100, 92 - Math.round(total24h * 0.35) + digestCount * 2));
    return { activeChannels, total24h, mutedCount, digestCount, fatigueScore };
  }, [endpoints, matrix]);

  const simulationOutcome = useMemo(() => {
    const row = matrix.find((m) => m.categoryKey === simCategory) ?? matrix[0];
    const hourNum = Number(simHour.split(':')[0] ?? 12);
    const inNightQuiet = quietSchedules.some((q) => q.enabled && (hourNum >= 22 || hourNum < 7));
    const matchedRule = routingRules.find(
      (r) => r.enabled && (r.pattern === '*' || simCategory.startsWith(r.pattern.replace('*', '')))
    );

    const channels: Array<{ ch: string; status: string; tone: 'success' | 'warning' | 'info' | 'danger' }> = [];
    if (row) {
      const pairs: Array<[string, boolean]> = [
        ['in_app', row.inApp],
        ['email', row.email],
        ['sms', row.sms],
        ['slack', row.slack],
        ['mobile_push', row.push],
      ];
      for (const [ch, on] of pairs) {
        if (!on) continue;
        if (matchedRule?.overrideMode === 'suppress') {
          channels.push({ ch, status: `suppressed (${matchedRule.ruleName})`, tone: 'danger' });
        } else if (inNightQuiet && !row.bypassQuiet && simPriority !== 'urgent') {
          channels.push({ ch, status: 'queued_quiet_hours', tone: 'warning' });
        } else if (row.mode.startsWith('digest_')) {
          channels.push({ ch, status: `batched_${row.mode}`, tone: 'info' });
        } else {
          channels.push({ ch, status: 'delivered_realtime', tone: 'success' });
        }
      }
    }
    return { inNightQuiet, matchedRule: matchedRule?.ruleName ?? 'None', channels };
  }, [matrix, quietSchedules, routingRules, simCategory, simPriority, simHour]);

  const toggleMatrixChannel = (
    categoryKey: string,
    field: 'inApp' | 'email' | 'sms' | 'slack' | 'push' | 'bypassQuiet'
  ) => {
    setMatrix((prev) =>
      prev.map((m) => (m.categoryKey === categoryKey ? { ...m, [field]: !m[field] } : m))
    );
  };

  const changeMatrixMode = (categoryKey: string, mode: DeliveryMode) => {
    setMatrix((prev) => prev.map((m) => (m.categoryKey === categoryKey ? { ...m, mode } : m)));
  };

  const handleAddEndpoint = () => {
    if (!newEpLabel.trim() || !newEpDest.trim()) return;
    setEndpoints((prev) => [
      ...prev,
      {
        id: `ep_${Date.now()}`,
        channelType: newEpType,
        label: newEpLabel.trim(),
        destination: newEpDest.trim(),
        verified: false,
        enabled: true,
        maxPerHour: 30,
        delivered24h: 0,
        avgLatencyMs: 250,
      },
    ]);
    setNewEpLabel('');
    setNewEpDest('');
  };

  const handleExportBundle = () => {
    const blob = new Blob([JSON.stringify({ endpoints, matrix, quietSchedules, routingRules }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'notification-preferences-v2.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const endpointColumns: TableColumn<EndpointItem>[] = [
    {
      key: 'label',
      header: 'Endpoint',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.label}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.destination}</div>
        </div>
      ),
    },
    {
      key: 'channelType',
      header: 'Channel',
      render: (r) => <Badge tone="info">{r.channelType}</Badge>,
    },
    {
      key: 'verified',
      header: 'Verification',
      render: (r) => (
        <Badge tone={r.verified ? 'success' : 'warning'}>{r.verified ? 'verified' : 'pending verification'}</Badge>
      ),
    },
    {
      key: 'delivered24h',
      header: '24h Volume / Cap',
      render: (r) => (
        <span>
          {r.delivered24h} / {r.maxPerHour}/hr ({r.avgLatencyMs}ms)
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'State',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <Button
            size="sm"
            variant={r.enabled ? 'secondary' : 'primary'}
            onClick={() =>
              setEndpoints((prev) => prev.map((e) => (e.id === r.id ? { ...e, enabled: !e.enabled } : e)))
            }
          >
            {r.enabled ? 'Disable' : 'Enable'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setEndpoints((prev) => prev.filter((e) => e.id !== r.id))}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Notification Preferences & Routing Center</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Granular category-by-channel matrix, timezone-aware quiet schedules, priority routing, and dispatch simulator.
          </p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<Download size={14} />} onClick={handleExportBundle}>
          Export Policy Bundle
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard
          label="Active Channel Endpoints"
          value={fatigueStats.activeChannels}
          delta={`${endpoints.length} configured`}
          icon={<Smartphone size={18} />}
        />
        <StatCard
          label="24h Dispatched Alerts"
          value={fatigueStats.total24h}
          delta="99.4% delivery rate"
          icon={<Bell size={18} />}
        />
        <StatCard
          label="Digest-Batched Categories"
          value={fatigueStats.digestCount}
          delta={`${fatigueStats.mutedCount} muted`}
          icon={<Mail size={18} />}
        />
        <StatCard
          label="Alert Hygiene Score"
          value={`${fatigueStats.fatigueScore}/100`}
          delta="Low notification fatigue"
          icon={<ShieldCheck size={18} />}
        />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(
          [
            ['matrix', 'Category × Channel Matrix'],
            ['endpoints', 'Channel Endpoints'],
            ['quiet', 'Quiet Hours & Focus Blocks'],
            ['routing', 'Routing & Escalation Rules'],
            ['simulator', 'Live Dispatch Simulator & Telemetry'],
          ] as Array<[PrefsTab, string]>
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={activeTab === key ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === 'matrix' && (
        <Card>
          <CardHeader
            title="Granular Category × Channel Matrix"
            subtitle="Configure delivery cadence, minimum priority floor, and quiet-hours override per event type."
            actions={
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                aria-label="Filter category group"
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-default)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                }}
              >
                <option value="all">All Groups</option>
                <option value="interviews">Interviews</option>
                <option value="applications">Applications</option>
                <option value="alerts">Job Alerts</option>
                <option value="outreach">Outreach</option>
                <option value="placement">Placement</option>
                <option value="security">Security</option>
              </select>
            }
          />
          <CardBody>
            <div className="jt-table-wrap">
              <table className="jt-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Mode</th>
                    <th>In-App</th>
                    <th>Email</th>
                    <th>SMS</th>
                    <th>Slack</th>
                    <th>Push</th>
                    <th>Bypass Quiet</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMatrix.map((row) => (
                    <tr key={row.categoryKey}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{row.title}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {row.group} · min {row.minPriority}
                        </div>
                      </td>
                      <td>
                        <select
                          value={row.mode}
                          onChange={(e) => changeMatrixMode(row.categoryKey, e.target.value as DeliveryMode)}
                          style={{
                            padding: '4px 8px',
                            borderRadius: 6,
                            border: '1px solid var(--border-default)',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                            fontSize: 12.5,
                          }}
                        >
                          <option value="realtime">Realtime</option>
                          <option value="digest_hourly">Hourly Digest</option>
                          <option value="digest_daily">Daily Digest</option>
                          <option value="digest_weekly">Weekly Digest</option>
                          <option value="muted">Muted</option>
                        </select>
                      </td>
                      {(['inApp', 'email', 'sms', 'slack', 'push', 'bypassQuiet'] as const).map((field) => (
                        <td key={field} style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={row[field]}
                            onChange={() => toggleMatrixChannel(row.categoryKey, field)}
                            aria-label={`${row.title} ${field}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'endpoints' && (
        <Card>
          <CardHeader
            title="Delivery Channel Endpoints & Rate Caps"
            subtitle="Manage verified destinations, hourly burst quotas, and circuit-breaker health."
          />
          <CardBody>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 10,
                marginBottom: 16,
                padding: 12,
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              <select
                value={newEpType}
                onChange={(e) => setNewEpType(e.target.value as EndpointItem['channelType'])}
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              >
                <option value="webhook">Signed Webhook</option>
                <option value="slack">Slack Webhook</option>
                <option value="discord">Discord Webhook</option>
                <option value="email">Email</option>
                <option value="sms">SMS</option>
              </select>
              <input
                value={newEpLabel}
                onChange={(e) => setNewEpLabel(e.target.value)}
                placeholder="Endpoint label"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <input
                value={newEpDest}
                onChange={(e) => setNewEpDest(e.target.value)}
                placeholder="Destination URL, email, or E.164"
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
              />
              <Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={handleAddEndpoint}>
                Add Endpoint
              </Button>
            </div>
            <DataTable columns={endpointColumns} rows={endpoints} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'quiet' && (
        <Card>
          <CardHeader
            title="Quiet Hours & 24-Hour Coverage Timeline"
            subtitle="Suppress non-urgent pings during sleep or deep-focus blocks."
          />
          <CardBody>
            <svg viewBox="0 0 760 95" style={{ width: '100%', height: 'auto', marginBottom: 16 }}>
              <rect x="20" y="25" width="720" height="28" rx="6" fill="var(--bg-subtle)" />
              <rect x="20" y="25" width="225" height="28" rx="6" fill="rgba(79, 70, 229, 0.35)" />
              <rect x="680" y="25" width="60" height="28" rx="6" fill="rgba(79, 70, 229, 0.35)" />
              <rect x="305" y="25" width="75" height="28" rx="4" fill="rgba(245, 158, 11, 0.35)" />
              {[0, 4, 8, 12, 16, 20, 24].map((hr) => (
                <text key={hr} x={20 + (hr / 24) * 720 - 6} y="74" fontSize="11" fill="var(--text-muted)">
                  {String(hr).padStart(2, '0')}:00
                </text>
              ))}
            </svg>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
              {quietSchedules.map((qs) => (
                <div
                  key={qs.id}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{qs.name}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {qs.startHhmm}–{qs.endHhmm} ({qs.timezone}) · {qs.days}
                    </div>
                    <div style={{ marginTop: 6, display: 'flex', gap: 6 }}>
                      <Badge tone="info">{qs.holdStrategy}</Badge>
                      {qs.allowUrgentBypass && <Badge tone="warning">urgent bypass</Badge>}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={qs.enabled ? 'secondary' : 'primary'}
                    onClick={() =>
                      setQuietSchedules((prev) =>
                        prev.map((item) => (item.id === qs.id ? { ...item, enabled: !item.enabled } : item))
                      )
                    }
                  >
                    {qs.enabled ? 'Pause' : 'Enable'}
                  </Button>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'routing' && (
        <Card>
          <CardHeader
            title="Priority Routing & Escalation Rules"
            subtitle="Wildcard and keyword overrides evaluated before channel fan-out."
          />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {routingRules.map((rule) => (
                <div
                  key={rule.id}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      #{rule.priorityOrder} · {rule.ruleName}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      Pattern: <code>{rule.pattern}</code> · Keyword: "{rule.keyword}" · Channels:{' '}
                      {rule.channels.join(', ')}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Badge tone={rule.overrideMode === 'suppress' ? 'danger' : 'info'}>{rule.overrideMode}</Badge>
                    <StatusPill status={rule.enabled ? 'active' : 'cancelled'} />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setRoutingRules((prev) =>
                          prev.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r))
                        )
                      }
                    >
                      Toggle
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'simulator' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader
              title="Live Dispatch Decision Simulator"
              subtitle="Test how quiet schedules, priority floors, and routing rules evaluate a sample event."
            />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <select
                  value={simCategory}
                  onChange={(e) => setSimCategory(e.target.value)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                >
                  {matrix.map((m) => (
                    <option key={m.categoryKey} value={m.categoryKey}>
                      {m.title}
                    </option>
                  ))}
                </select>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    value={simPriority}
                    onChange={(e) => setSimPriority(e.target.value as Priority)}
                    style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                  >
                    <option value="low">low</option>
                    <option value="normal">normal</option>
                    <option value="high">high</option>
                    <option value="urgent">urgent</option>
                  </select>
                  <input
                    value={simHour}
                    onChange={(e) => setSimHour(e.target.value)}
                    placeholder="HH:MM"
                    style={{ width: 110, padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                  />
                </div>
                <input
                  value={simTitle}
                  onChange={(e) => setSimTitle(e.target.value)}
                  placeholder="Event headline"
                  style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                />
                <div style={{ padding: 12, borderRadius: 8, background: 'var(--bg-subtle)', fontSize: 13 }}>
                  <div>
                    <strong>Quiet Hours Active:</strong> {simulationOutcome.inNightQuiet ? 'Yes (22:00–07:30)' : 'No'}
                  </div>
                  <div>
                    <strong>Matched Routing Rule:</strong> {simulationOutcome.matchedRule}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {simulationOutcome.channels.map((c) => (
                      <Badge key={c.ch} tone={c.tone}>
                        {c.ch}: {c.status}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="5-Day Delivery Telemetry Breakdown"
              subtitle="Realtime deliveries vs digest batches, quiet-hour holds, and suppressed noise."
            />
            <CardBody>
              <svg viewBox="0 0 420 200" style={{ width: '100%', height: 'auto' }}>
                {DELIVERY_TELEMETRY.map((d, i) => {
                  const x = 35 + i * 76;
                  const hDel = d.delivered * 3.5;
                  const hDig = d.digest * 3.5;
                  const hQui = d.quietQueued * 3.5;
                  return (
                    <g key={d.day}>
                      <rect x={x} y={165 - hDel} width="32" height={hDel} fill="var(--brand-500)" rx="2" />
                      <rect x={x} y={165 - hDel - hDig} width="32" height={hDig} fill="#10b981" rx="2" />
                      <rect x={x} y={165 - hDel - hDig - hQui} width="32" height={hQui} fill="#f59e0b" rx="2" />
                      <text x={x + 6} y="185" fontSize="11.5" fill="var(--text-muted)">
                        {d.day}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}

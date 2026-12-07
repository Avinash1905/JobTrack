import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Download,
  Eye,
  Globe,
  History,
  Lock,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type SettingsTabId = 'workspace' | 'notifications' | 'accessibility' | 'privacy' | 'presets_audit';

interface NotificationPolicyState {
  category: string;
  label: string;
  description: string;
  inApp: boolean;
  email: boolean;
  push: boolean;
  slack: boolean;
  sms: boolean;
  cadence: 'immediate' | 'hourly_batch' | 'daily_digest' | 'weekly_digest' | 'muted';
  quietStartMin: number;
  quietEndMin: number;
  quietEnabled: boolean;
  locked: boolean;
}

interface ConsentRecordState {
  key: string;
  title: string;
  legalBasis: 'contract' | 'legitimate_interest' | 'consent';
  required: boolean;
  granted: boolean;
  policyVersion: string;
  updatedAt: string;
}

interface PresetOption {
  id: string;
  name: string;
  type: string;
  description: string;
  appliedCount: number;
  active: boolean;
}

interface AuditLogEntry {
  id: string;
  section: string;
  action: string;
  changedKeys: string[];
  reason: string;
  timestamp: string;
}

interface ConnectedChannelItem {
  id: string;
  type: string;
  label: string;
  masked: string;
  verified: boolean;
  status: string;
}

const LOCALE_OPTIONS = [
  { code: 'en-US', label: 'English (United States)', currency: 'USD', dateFormat: 'MM/DD/YYYY' },
  { code: 'en-GB', label: 'English (United Kingdom)', currency: 'GBP', dateFormat: 'DD/MM/YYYY' },
  { code: 'de-DE', label: 'Deutsch (Germany)', currency: 'EUR', dateFormat: 'DD/MM/YYYY' },
  { code: 'fr-FR', label: 'Français (France)', currency: 'EUR', dateFormat: 'DD/MM/YYYY' },
  { code: 'ja-JP', label: '日本語 (Japan)', currency: 'JPY', dateFormat: 'YYYY-MM-DD' },
  { code: 'en-IN', label: 'English (India)', currency: 'INR', dateFormat: 'DD/MM/YYYY' },
] as const;

const ACCENT_OPTIONS = [
  { id: 'indigo', label: 'Indigo Focus', hex: '#4338CA' },
  { id: 'emerald', label: 'Emerald Growth', hex: '#047857' },
  { id: 'amber', label: 'Amber Signal', hex: '#B45309' },
  { id: 'rose', label: 'Rose Pulse', hex: '#BE123C' },
  { id: 'slate', label: 'Slate Precision', hex: '#334155' },
  { id: 'cyan', label: 'Cyan Horizon', hex: '#0E7490' },
] as const;

const INITIAL_POLICIES: NotificationPolicyState[] = [
  {
    category: 'application_updates',
    label: 'Application Stage Updates',
    description: 'Status transitions, recruiter views, and ATS acknowledgements.',
    inApp: true,
    email: true,
    push: false,
    slack: false,
    sms: false,
    cadence: 'immediate',
    quietStartMin: 1320,
    quietEndMin: 420,
    quietEnabled: true,
    locked: false,
  },
  {
    category: 'interview_reminders',
    label: 'Interview & Prep Reminders',
    description: 'Upcoming interview countdowns, prep nudges, and reschedule alerts.',
    inApp: true,
    email: true,
    push: true,
    slack: true,
    sms: false,
    cadence: 'immediate',
    quietStartMin: 1320,
    quietEndMin: 420,
    quietEnabled: true,
    locked: false,
  },
  {
    category: 'offer_alerts',
    label: 'Offer & Deadline Alerts',
    description: 'Compensation offers, counter-offer updates, and expiration deadlines.',
    inApp: true,
    email: true,
    push: true,
    slack: false,
    sms: true,
    cadence: 'immediate',
    quietStartMin: 1380,
    quietEndMin: 390,
    quietEnabled: false,
    locked: false,
  },
  {
    category: 'job_match_digests',
    label: 'Curated Job Match Digests',
    description: 'High-fit role matches ranked against your skills and target comp.',
    inApp: true,
    email: true,
    push: false,
    slack: false,
    sms: false,
    cadence: 'daily_digest',
    quietStartMin: 1320,
    quietEndMin: 480,
    quietEnabled: true,
    locked: false,
  },
  {
    category: 'recruiter_messages',
    label: 'Recruiter & Mentor Messages',
    description: 'Direct inbound outreach, referral responses, and mentor feedback.',
    inApp: true,
    email: true,
    push: false,
    slack: false,
    sms: false,
    cadence: 'hourly_batch',
    quietStartMin: 1320,
    quietEndMin: 420,
    quietEnabled: true,
    locked: false,
  },
  {
    category: 'career_milestones',
    label: 'Career Goals & Streaks',
    description: 'Weekly XP milestones, skill completions, and readiness crossings.',
    inApp: true,
    email: false,
    push: false,
    slack: false,
    sms: false,
    cadence: 'weekly_digest',
    quietStartMin: 1320,
    quietEndMin: 420,
    quietEnabled: true,
    locked: false,
  },
  {
    category: 'security_alerts',
    label: 'Security & Sign-In Alerts',
    description: 'New device logins, MFA changes, API keys, and export requests.',
    inApp: true,
    email: true,
    push: true,
    slack: false,
    sms: false,
    cadence: 'immediate',
    quietStartMin: 0,
    quietEndMin: 0,
    quietEnabled: false,
    locked: true,
  },
];

const INITIAL_CONSENTS: ConsentRecordState[] = [
  {
    key: 'essential_operations',
    title: 'Essential Platform Operations',
    legalBasis: 'contract',
    required: true,
    granted: true,
    policyVersion: '2026.1',
    updatedAt: '2026-11-18T09:10:00Z',
  },
  {
    key: 'product_analytics',
    title: 'Product Telemetry & Diagnostics',
    legalBasis: 'legitimate_interest',
    required: false,
    granted: true,
    policyVersion: '2026.1',
    updatedAt: '2026-11-18T09:10:00Z',
  },
  {
    key: 'ai_resume_training',
    title: 'AI Copilot Personalization',
    legalBasis: 'consent',
    required: false,
    granted: false,
    policyVersion: '2026.1',
    updatedAt: '2026-11-22T14:25:00Z',
  },
  {
    key: 'recruiter_network_sharing',
    title: 'Verified Recruiter Network Visibility',
    legalBasis: 'consent',
    required: false,
    granted: true,
    policyVersion: '2026.1',
    updatedAt: '2026-11-25T16:40:00Z',
  },
  {
    key: 'benchmark_aggregation',
    title: 'Aggregated Salary & Funnel Benchmarks',
    legalBasis: 'consent',
    required: false,
    granted: true,
    policyVersion: '2026.1',
    updatedAt: '2026-11-18T09:10:00Z',
  },
  {
    key: 'marketing_communications',
    title: 'Career Playbooks & Product Updates',
    legalBasis: 'consent',
    required: false,
    granted: false,
    policyVersion: '2026.1',
    updatedAt: '2026-11-18T09:10:00Z',
  },
];

const INITIAL_PRESETS: PresetOption[] = [
  {
    id: 'active_hunt',
    name: 'Active Search Command',
    type: 'active_hunt',
    description: 'Immediate alerts for interviews & offers, verified employer visibility, and assist copilot.',
    appliedCount: 3,
    active: true,
  },
  {
    id: 'focus_sprint',
    name: 'Deep Focus Job Sprint',
    type: 'focus_sprint',
    description: 'Batches non-urgent notifications into daily digests and enables proactive AI tailoring.',
    appliedCount: 2,
    active: false,
  },
  {
    id: 'privacy_lockdown',
    name: 'Maximum Privacy Lockdown',
    type: 'privacy_lockdown',
    description: 'Hides profile & salary, enforces 60m timeout, MFA exports, and strict opt-outs.',
    appliedCount: 1,
    active: false,
  },
  {
    id: 'accessibility_boost',
    name: 'High-Clarity Accessibility Mode',
    type: 'accessibility_boost',
    description: 'High contrast theme, 115% font scale, reduced motion, and 4px keyboard focus rings.',
    appliedCount: 0,
    active: false,
  },
];

const INITIAL_CHANNELS: ConnectedChannelItem[] = [
  {
    id: 'ch_primary_slack',
    type: 'slack_dm',
    label: 'Personal Workspace Slack',
    masked: 'https://***...x9Q2mP',
    verified: true,
    status: 'healthy',
  },
  {
    id: 'ch_backup_email',
    type: 'email_secondary',
    label: 'Backup Recovery Inbox',
    masked: 'al***@proton.me',
    verified: true,
    status: 'healthy',
  },
];

const INITIAL_AUDIT: AuditLogEntry[] = [
  {
    id: 'aud_01',
    section: 'profile',
    action: 'updated',
    changedKeys: ['salaryVisibility', 'accentPalette'],
    reason: 'Switched salary display to masked before sharing screen',
    timestamp: '2026-12-06T18:22:00Z',
  },
  {
    id: 'aud_02',
    section: 'notifications',
    action: 'updated',
    changedKeys: ['job_match_digests', 'quiet_hours'],
    reason: 'Set daily digest at 09:00 UTC',
    timestamp: '2026-12-05T11:04:00Z',
  },
  {
    id: 'aud_03',
    section: 'presets',
    action: 'preset_applied',
    changedKeys: ['active_hunt'],
    reason: 'Activated sprint mode for December onsite loops',
    timestamp: '2026-12-02T09:15:00Z',
  },
];

function formatMinuteClock(min: number): string {
  const safe = ((Math.trunc(min) % 1440) + 1440) % 1440;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function UserSettingsWorkspacePage() {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('workspace');
  const [locale, setLocale] = useState('en-US');
  const [timezone, setTimezone] = useState('America/New_York');
  const [currency, setCurrency] = useState('USD');
  const [dateFormat, setDateFormat] = useState('YYYY-MM-DD');
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>('24h');
  const [themeMode, setThemeMode] = useState<'light' | 'dark' | 'system' | 'high_contrast'>('system');
  const [accentPalette, setAccentPalette] = useState<string>('indigo');
  const [densityMode, setDensityMode] = useState<'compact' | 'comfortable' | 'spacious'>('comfortable');
  const [jobSearchStatus, setJobSearchStatus] = useState('actively_looking');
  const [salaryVisibility, setSalaryVisibility] = useState<'public' | 'recruiters_only' | 'masked' | 'private'>('masked');
  const [profileDiscoverability, setProfileDiscoverability] = useState<'public' | 'verified_employers' | 'connections_only' | 'hidden'>('verified_employers');
  const [aiCopilotEnabled, setAiCopilotEnabled] = useState(true);
  const [aiAutoTailorMode, setAiAutoTailorMode] = useState<'off' | 'assist' | 'proactive'>('assist');
  const [requireMfaForExports, setRequireMfaForExports] = useState(true);
  const [sessionTimeoutMin, setSessionTimeoutMin] = useState(240);
  const [retentionDays, setRetentionDays] = useState(365);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [highContrastBorders, setHighContrastBorders] = useState(false);
  const [fontScalePct, setFontScalePct] = useState(100);
  const [lineHeightScale, setLineHeightScale] = useState(1.5);
  const [focusRingPx, setFocusRingPx] = useState(2);
  const [screenReaderHints, setScreenReaderHints] = useState(true);
  const [dyslexiaFont, setDyslexiaFont] = useState(false);
  const [colorBlindFilter, setColorBlindFilter] = useState('none');

  const [policies, setPolicies] = useState<NotificationPolicyState[]>(INITIAL_POLICIES);
  const [consents, setConsents] = useState<ConsentRecordState[]>(INITIAL_CONSENTS);
  const [presets, setPresets] = useState<PresetOption[]>(INITIAL_PRESETS);
  const [channels, setChannels] = useState<ConnectedChannelItem[]>(INITIAL_CHANNELS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT);
  const [simCategory, setSimCategory] = useState('interview_reminders');
  const [simHourUtc, setSimHourUtc] = useState(23);
  const [simPriority, setSimPriority] = useState<'low' | 'normal' | 'high' | 'critical'>('normal');
  const [newChannelLabel, setNewChannelLabel] = useState('');
  const [newChannelDest, setNewChannelDest] = useState('');
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const posture = useMemo(() => {
    let privacy = 55;
    if (salaryVisibility === 'private' || salaryVisibility === 'masked') privacy += 20;
    else if (salaryVisibility === 'recruiters_only') privacy += 10;
    if (profileDiscoverability === 'hidden' || profileDiscoverability === 'connections_only') privacy += 15;
    else if (profileDiscoverability === 'verified_employers') privacy += 10;
    if (retentionDays <= 730) privacy += 10;

    let security = 50;
    if (requireMfaForExports) security += 25;
    if (sessionTimeoutMin <= 120) security += 25;
    else if (sessionTimeoutMin <= 480) security += 15;

    let a11y = 65;
    if (fontScalePct >= 100) a11y += 10;
    if (focusRingPx >= 2) a11y += 10;
    if (screenReaderHints) a11y += 10;
    if (reducedMotion || highContrastBorders || themeMode === 'high_contrast') a11y += 5;

    const overall = Math.round(privacy * 0.35 + security * 0.4 + a11y * 0.25);
    const grade = overall >= 88 ? 'A' : overall >= 75 ? 'B' : overall >= 60 ? 'C' : 'D';
    return {
      privacy: Math.min(100, privacy),
      security: Math.min(100, security),
      a11y: Math.min(100, a11y),
      overall: Math.min(100, overall),
      grade,
    };
  }, [
    salaryVisibility,
    profileDiscoverability,
    retentionDays,
    requireMfaForExports,
    sessionTimeoutMin,
    fontScalePct,
    focusRingPx,
    screenReaderHints,
    reducedMotion,
    highContrastBorders,
    themeMode,
  ]);

  const simulationOutcome = useMemo(() => {
    const policy = policies.find((p) => p.category === simCategory) ?? policies[0];
    if (!policy) {
      return { deliverNow: false, reason: 'No policy found', channels: [] as string[] };
    }
    const minute = simHourUtc * 60;
    const inQuiet =
      policy.quietEnabled &&
      simPriority !== 'critical' &&
      !policy.locked &&
      (policy.quietStartMin < policy.quietEndMin
        ? minute >= policy.quietStartMin && minute < policy.quietEndMin
        : minute >= policy.quietStartMin || minute < policy.quietEndMin);
    const channelsActive: string[] = [];
    if (policy.inApp) channelsActive.push('in_app');
    if (policy.email) channelsActive.push('email');
    if (policy.push) channelsActive.push('push');
    if (policy.slack) channelsActive.push('slack');
    if (policy.sms) channelsActive.push('sms');

    if (policy.cadence === 'muted' && !policy.locked) {
      return { deliverNow: false, reason: 'Suppressed: category muted', channels: channelsActive };
    }
    if (inQuiet) {
      return {
        deliverNow: false,
        reason: `Deferred until quiet hours end at ${formatMinuteClock(policy.quietEndMin)} UTC`,
        channels: channelsActive,
      };
    }
    if (policy.cadence !== 'immediate') {
      return {
        deliverNow: false,
        reason: `Queued for ${policy.cadence.replace('_', ' ')} batch`,
        channels: channelsActive,
      };
    }
    return {
      deliverNow: channelsActive.length > 0,
      reason: 'Immediate delivery across active channels',
      channels: channelsActive,
    };
  }, [policies, simCategory, simHourUtc, simPriority]);

  function pushAudit(section: string, action: string, changedKeys: string[], reason: string) {
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        section,
        action,
        changedKeys,
        reason,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  }

  function handleSaveWorkspace() {
    pushAudit('profile', 'updated', ['locale', 'themeMode', 'salaryVisibility', 'sessionTimeout'], 'Saved workspace configuration');
    setBannerNotice('Workspace settings saved and posture recalculated.');
  }

  function handleApplyPreset(presetId: string) {
    if (presetId === 'focus_sprint') {
      setDensityMode('compact');
      setAiAutoTailorMode('proactive');
      setReducedMotion(true);
    } else if (presetId === 'privacy_lockdown') {
      setSalaryVisibility('private');
      setProfileDiscoverability('hidden');
      setSessionTimeoutMin(60);
      setRequireMfaForExports(true);
      setAiAutoTailorMode('off');
    } else if (presetId === 'accessibility_boost') {
      setThemeMode('high_contrast');
      setDensityMode('spacious');
      setFontScalePct(115);
      setFocusRingPx(4);
      setHighContrastBorders(true);
      setReducedMotion(true);
    } else if (presetId === 'active_hunt') {
      setJobSearchStatus('actively_looking');
      setProfileDiscoverability('verified_employers');
      setSalaryVisibility('recruiters_only');
      setAiAutoTailorMode('assist');
    }
    setPresets((prev) =>
      prev.map((p) =>
        p.id === presetId
          ? { ...p, active: true, appliedCount: p.appliedCount + 1 }
          : { ...p, active: false }
      )
    );
    pushAudit('presets', 'preset_applied', [presetId], `Applied preset ${presetId}`);
    setBannerNotice(`Applied preset '${presetId}'.`);
  }

  function handleToggleConsent(key: string) {
    setConsents((prev) =>
      prev.map((c) => {
        if (c.key !== key || c.required) return c;
        return { ...c, granted: !c.granted, updatedAt: new Date().toISOString() };
      })
    );
    pushAudit('privacy', 'consent_changed', [key], `Toggled consent ${key}`);
  }

  function handleAddChannel() {
    if (!newChannelLabel.trim() || !newChannelDest.trim()) return;
    const masked =
      newChannelDest.includes('@')
        ? `${newChannelDest.slice(0, 2)}***@${newChannelDest.split('@')[1] ?? 'mail'}`
        : `${newChannelDest.slice(0, 4)}***${newChannelDest.slice(-4)}`;
    setChannels((prev) => [
      {
        id: `ch_${Date.now()}`,
        type: 'slack_dm',
        label: newChannelLabel.trim(),
        masked,
        verified: false,
        status: 'pending',
      },
      ...prev,
    ]);
    setNewChannelLabel('');
    setNewChannelDest('');
    setBannerNotice('Notification channel added; click Verify to test delivery.');
  }

  function handleExportBundle() {
    const payload = {
      exportedAt: new Date().toISOString(),
      locale,
      timezone,
      currency,
      themeMode,
      accentPalette,
      posture,
      accessibility: { fontScalePct, lineHeightScale, focusRingPx, reducedMotion, highContrastBorders },
      policies,
      consents,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobtrack-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushAudit('import_export', 'exported', ['full_bundle'], 'Downloaded portable JSON settings bundle');
  }

  const auditColumns: TableColumn<AuditLogEntry>[] = [
    {
      key: 'section',
      header: 'Section',
      render: (row) => <Badge tone="info">{row.section}</Badge>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => <StatusPill status={row.action === 'updated' ? 'active' : 'completed'} />,
    },
    {
      key: 'changedKeys',
      header: 'Changed Keys',
      render: (row) => <span style={{ fontSize: 12.5 }}>{row.changedKeys.join(', ')}</span>,
    },
    {
      key: 'reason',
      header: 'Context',
      render: (row) => <span style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>{row.reason}</span>,
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{row.timestamp.slice(0, 19).replace('T', ' ')}</span>,
    },
  ];

  const activeAccentHex = ACCENT_OPTIONS.find((a) => a.id === accentPalette)?.hex ?? '#4338CA';
  const activePoliciesCount = policies.filter((p) => p.cadence !== 'muted').length;
  const grantedConsentsCount = consents.filter((c) => c.granted).length;

  return (
    <div style={{ display: 'grid', gap: 20, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>User Settings & Preferences Control Center</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Manage localization, accessibility compliance, quiet-hour notification routing, GDPR consents, and configuration presets.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" leftIcon={<Download size={15} />} onClick={handleExportBundle}>
            Export JSON
          </Button>
          <Button variant="primary" leftIcon={<CheckCircle2 size={15} />} onClick={handleSaveWorkspace}>
            Save Preferences
          </Button>
        </div>
      </div>

      {bannerNotice && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            background: '#ECFDF5',
            border: '1px solid #A7F3D0',
            color: '#065F46',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 13,
          }}
        >
          <span>{bannerNotice}</span>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 600, color: '#065F46' }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <StatCard
          label="Governance Posture Score"
          value={`${posture.overall}% (${posture.grade})`}
          delta={`Privacy ${posture.privacy}% · Security ${posture.security}%`}
          icon={<ShieldCheck size={18} />}
        />
        <StatCard
          label="Active Notification Rules"
          value={`${activePoliciesCount} / ${policies.length}`}
          delta={`Quiet hours: ${policies.filter((p) => p.quietEnabled).length} protected`}
          icon={<Bell size={18} />}
        />
        <StatCard
          label="Accessibility Readability"
          value={`${((16 * fontScalePct) / 100).toFixed(1)}px`}
          delta={`Scale ${fontScalePct}% · Focus ring ${focusRingPx}px`}
          icon={<Eye size={18} />}
        />
        <StatCard
          label="Privacy Consents Granted"
          value={`${grantedConsentsCount} / ${consents.length}`}
          delta={`Retention ${retentionDays} days · MFA exports ${requireMfaForExports ? 'On' : 'Off'}`}
          icon={<Lock size={18} />}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid var(--border-subtle, #e2e8f0)', paddingBottom: 10 }}>
        {[
          { id: 'workspace', label: 'Workspace & Locale', icon: <Globe size={14} /> },
          { id: 'notifications', label: 'Notification Matrix', icon: <Bell size={14} /> },
          { id: 'accessibility', label: 'Accessibility & WCAG', icon: <Eye size={14} /> },
          { id: 'privacy', label: 'Privacy & Consents', icon: <Lock size={14} /> },
          { id: 'presets_audit', label: 'Presets & Audit Trail', icon: <History size={14} /> },
        ].map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? 'primary' : 'secondary'}
            size="sm"
            leftIcon={tab.icon}
            onClick={() => setActiveTab(tab.id as SettingsTabId)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'workspace' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title="Localization & Regional Formatting" subtitle="Controls currency conversion, date rendering, and calendar boundaries" />
            <CardBody>
              <div style={{ display: 'grid', gap: 12 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Interface Locale</span>
                  <select
                    value={locale}
                    onChange={(e) => {
                      const next = e.target.value;
                      setLocale(next);
                      const found = LOCALE_OPTIONS.find((l) => l.code === next);
                      if (found) {
                        setCurrency(found.currency);
                        setDateFormat(found.dateFormat);
                      }
                    }}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    {LOCALE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label} ({opt.code})
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>IANA Timezone</span>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="America/New_York">America/New_York (EST/EDT)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
                    <option value="Europe/London">Europe/London (GMT/BST)</option>
                    <option value="Europe/Berlin">Europe/Berlin (CET/CEST)</option>
                    <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Display Currency</span>
                    <input
                      value={currency}
                      maxLength={3}
                      onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Clock Format</span>
                    <select
                      value={timeFormat}
                      onChange={(e) => setTimeFormat(e.target.value as '12h' | '24h')}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    >
                      <option value="24h">24-hour (14:30)</option>
                      <option value="12h">12-hour (2:30 PM)</option>
                    </select>
                  </label>
                </div>

                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Date Format</span>
                  <select
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-07)</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY (12/07/2026)</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY (07/12/2026)</option>
                    <option value="DD MMM YYYY">DD MMM YYYY (07 Dec 2026)</option>
                  </select>
                </label>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Theme, Density & AI Copilot" subtitle="Personalize visual hierarchy and career assistant automation" />
            <CardBody>
              <div style={{ display: 'grid', gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Color Theme</span>
                    <select
                      value={themeMode}
                      onChange={(e) => setThemeMode(e.target.value as typeof themeMode)}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    >
                      <option value="system">System Adaptive</option>
                      <option value="light">Light Workspace</option>
                      <option value="dark">Dark Slate</option>
                      <option value="high_contrast">WCAG High Contrast</option>
                    </select>
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Table Density</span>
                    <select
                      value={densityMode}
                      onChange={(e) => setDensityMode(e.target.value as typeof densityMode)}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    >
                      <option value="compact">Compact (High Density)</option>
                      <option value="comfortable">Comfortable (Default)</option>
                      <option value="spacious">Spacious (Touch Friendly)</option>
                    </select>
                  </label>
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Accent Palette</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {ACCENT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAccentPalette(opt.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 10px',
                          borderRadius: 8,
                          border: accentPalette === opt.id ? `2px solid ${opt.hex}` : '1px solid #cbd5e1',
                          background: accentPalette === opt.id ? '#f8fafc' : '#fff',
                          cursor: 'pointer',
                          fontSize: 12.5,
                        }}
                      >
                        <span style={{ width: 12, height: 12, borderRadius: '50%', background: opt.hex }} />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
                      <Sparkles size={15} color={activeAccentHex} />
                      <span>AI Career Copilot</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={aiCopilotEnabled}
                      onChange={(e) => setAiCopilotEnabled(e.target.checked)}
                    />
                  </div>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12.5 }}>
                    <span>Auto-Tailor Assistance Mode</span>
                    <select
                      value={aiAutoTailorMode}
                      disabled={!aiCopilotEnabled}
                      onChange={(e) => setAiAutoTailorMode(e.target.value as typeof aiAutoTailorMode)}
                      style={{ padding: 7, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    >
                      <option value="off">Off (Manual triggers only)</option>
                      <option value="assist">Assist (Suggest improvements inline)</option>
                      <option value="proactive">Proactive (Pre-score every saved job)</option>
                    </select>
                  </label>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Posture Radar & Breakdown" subtitle="Live weighted evaluation across Privacy, Security, and Accessibility" />
            <CardBody>
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
                <svg width="180" height="180" viewBox="0 0 180 180" aria-label="Settings posture gauge">
                  <circle cx="90" cy="90" r="70" fill="none" stroke="#e2e8f0" strokeWidth="14" />
                  <circle
                    cx="90"
                    cy="90"
                    r="70"
                    fill="none"
                    stroke={activeAccentHex}
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray={`${Math.round((posture.overall / 100) * 439.8)} 440`}
                    transform="rotate(-90 90 90)"
                  />
                  <text x="90" y="84" textAnchor="middle" fontSize="28" fontWeight="700" fill="#0f172a">
                    {posture.overall}%
                  </text>
                  <text x="90" y="106" textAnchor="middle" fontSize="13" fill="#64748b">
                    Grade {posture.grade}
                  </text>
                </svg>

                <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 10 }}>
                  {[
                    { label: 'Privacy Hygiene', val: posture.privacy, color: '#047857' },
                    { label: 'Account Security', val: posture.security, color: activeAccentHex },
                    { label: 'WCAG Readiness', val: posture.a11y, color: '#0E7490' },
                  ].map((bar) => (
                    <div key={bar.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                        <span style={{ fontWeight: 600 }}>{bar.label}</span>
                        <span>{bar.val}%</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                        <div style={{ width: `${bar.val}%`, height: '100%', background: bar.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="Channel & Cadence Policy Matrix" subtitle="Configure delivery channels, digest batching, and quiet-hour suppression per category" />
            <CardBody>
              <div style={{ overflowX: 'auto' }}>
                <table className="jt-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>In-App</th>
                      <th>Email</th>
                      <th>Push</th>
                      <th>Slack</th>
                      <th>SMS</th>
                      <th>Cadence</th>
                      <th>Quiet Hours (UTC)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policies.map((p) => (
                      <tr key={p.category}>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{p.label}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.description}</div>
                        </td>
                        {(['inApp', 'email', 'push', 'slack', 'sms'] as const).map((field) => (
                          <td key={field}>
                            <input
                              type="checkbox"
                              checked={p[field]}
                              disabled={p.locked && field === 'inApp'}
                              onChange={() =>
                                setPolicies((prev) =>
                                  prev.map((row) =>
                                    row.category === p.category ? { ...row, [field]: !row[field] } : row
                                  )
                                )
                              }
                            />
                          </td>
                        ))}
                        <td>
                          <select
                            value={p.cadence}
                            disabled={p.locked}
                            onChange={(e) =>
                              setPolicies((prev) =>
                                prev.map((row) =>
                                  row.category === p.category
                                    ? { ...row, cadence: e.target.value as NotificationPolicyState['cadence'] }
                                    : row
                                )
                              )
                            }
                            style={{ padding: 5, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                          >
                            <option value="immediate">Immediate</option>
                            <option value="hourly_batch">Hourly Batch</option>
                            <option value="daily_digest">Daily Digest</option>
                            <option value="weekly_digest">Weekly Digest</option>
                            <option value="muted">Muted</option>
                          </select>
                        </td>
                        <td>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                            <input
                              type="checkbox"
                              checked={p.quietEnabled}
                              disabled={p.locked}
                              onChange={() =>
                                setPolicies((prev) =>
                                  prev.map((row) =>
                                    row.category === p.category ? { ...row, quietEnabled: !row.quietEnabled } : row
                                  )
                                )
                              }
                            />
                            <span>
                              {p.locked
                                ? 'Always bypass'
                                : `${formatMinuteClock(p.quietStartMin)}–${formatMinuteClock(p.quietEndMin)}`}
                            </span>
                          </label>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <Card>
              <CardHeader title="Quiet Hours Dispatch Simulator" subtitle="Test whether an event delivers immediately or queues for later" />
              <CardBody>
                <div style={{ display: 'grid', gap: 10 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Event Category</span>
                    <select
                      value={simCategory}
                      onChange={(e) => setSimCategory(e.target.value)}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    >
                      {policies.map((p) => (
                        <option key={p.category} value={p.category}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                      <span style={{ fontWeight: 600 }}>UTC Hour ({simHourUtc}:00)</span>
                      <input
                        type="range"
                        min={0}
                        max={23}
                        value={simHourUtc}
                        onChange={(e) => setSimHourUtc(Number(e.target.value))}
                      />
                    </label>
                    <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                      <span style={{ fontWeight: 600 }}>Priority</span>
                      <select
                        value={simPriority}
                        onChange={(e) => setSimPriority(e.target.value as typeof simPriority)}
                        style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                      >
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </label>
                  </div>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      background: simulationOutcome.deliverNow ? '#ECFDF5' : '#FFFBEB',
                      border: `1px solid ${simulationOutcome.deliverNow ? '#A7F3D0' : '#FDE68A'}`,
                      fontSize: 13,
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>
                      {simulationOutcome.deliverNow ? 'Dispatches Immediately' : 'Deferred / Suppressed'}
                    </div>
                    <div style={{ marginTop: 4 }}>{simulationOutcome.reason}</div>
                    <div style={{ marginTop: 6, fontSize: 12, color: '#475569' }}>
                      Active channels: {simulationOutcome.channels.join(', ') || 'none'}
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Connected Delivery Endpoints" subtitle="Verified external webhooks and secondary recovery addresses" />
              <CardBody>
                <div style={{ display: 'grid', gap: 10 }}>
                  {channels.map((ch) => (
                    <div
                      key={ch.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 10,
                        border: '1px solid #e2e8f0',
                        borderRadius: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{ch.label}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {ch.type} · {ch.masked}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <Badge tone={ch.verified ? 'success' : 'warning'}>{ch.verified ? 'verified' : 'pending'}</Badge>
                        {!ch.verified && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setChannels((prev) =>
                                prev.map((row) =>
                                  row.id === ch.id ? { ...row, verified: true, status: 'healthy' } : row
                                )
                              )
                            }
                          >
                            Verify
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <input
                      placeholder="Label (e.g. Discord Alerts)"
                      value={newChannelLabel}
                      onChange={(e) => setNewChannelLabel(e.target.value)}
                      style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                    />
                    <input
                      placeholder="Webhook URL or email"
                      value={newChannelDest}
                      onChange={(e) => setNewChannelDest(e.target.value)}
                      style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                    />
                    <Button size="sm" onClick={handleAddChannel}>
                      Add
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'accessibility' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title="Typography, Contrast & Motion Controls" subtitle="Tune WCAG AA/AAA readability across all JobTrack tables and forms" />
            <CardBody>
              <div style={{ display: 'grid', gap: 14 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Font Scale ({fontScalePct}% · {((16 * fontScalePct) / 100).toFixed(1)}px base)</span>
                  <input
                    type="range"
                    min={85}
                    max={150}
                    step={5}
                    value={fontScalePct}
                    onChange={(e) => setFontScalePct(Number(e.target.value))}
                  />
                </label>

                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Line Height Ratio ({lineHeightScale.toFixed(2)})</span>
                  <input
                    type="range"
                    min={1.2}
                    max={2.0}
                    step={0.05}
                    value={lineHeightScale}
                    onChange={(e) => setLineHeightScale(Number(e.target.value))}
                  />
                </label>

                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Keyboard Focus Ring Thickness ({focusRingPx}px)</span>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    value={focusRingPx}
                    onChange={(e) => setFocusRingPx(Number(e.target.value))}
                  />
                </label>

                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Color Vision Deficiency Filter</span>
                  <select
                    value={colorBlindFilter}
                    onChange={(e) => setColorBlindFilter(e.target.value)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="none">None (Standard sRGB)</option>
                    <option value="protanopia">Protanopia Assist</option>
                    <option value="deuteranopia">Deuteranopia Assist</option>
                    <option value="tritanopia">Tritanopia Assist</option>
                    <option value="achromatopsia">Achromatopsia Monochrome</option>
                  </select>
                </label>

                <div style={{ display: 'grid', gap: 8 }}>
                  {[
                    { label: 'Reduce UI animations and chart transitions', checked: reducedMotion, set: setReducedMotion },
                    { label: 'High-contrast card and input borders', checked: highContrastBorders, set: setHighContrastBorders },
                    { label: 'Dyslexia-friendly letter spacing & font fallback', checked: dyslexiaFont, set: setDyslexiaFont },
                    { label: 'ARIA live region announcements for table updates', checked: screenReaderHints, set: setScreenReaderHints },
                  ].map((item) => (
                    <label key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <input type="checkbox" checked={item.checked} onChange={(e) => item.set(e.target.checked)} />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Live Typography & Focus Preview" subtitle="Instant rendering preview matching your selected accessibility settings" />
            <CardBody>
              <div
                style={{
                  padding: 16,
                  borderRadius: 10,
                  border: highContrastBorders ? '2px solid #0f172a' : '1px solid #cbd5e1',
                  fontSize: `${((16 * fontScalePct) / 100).toFixed(1)}px`,
                  lineHeight: lineHeightScale,
                  letterSpacing: dyslexiaFont ? '0.04em' : 'normal',
                  background: themeMode === 'high_contrast' ? '#0f172a' : '#ffffff',
                  color: themeMode === 'high_contrast' ? '#f8fafc' : '#0f172a',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Staff Platform Engineer · Remote (US/EU)</div>
                <p style={{ margin: '0 0 12px', opacity: 0.9 }}>
                  Application status moved to Technical Onsite Loop. Prepare system design notes and review compensation benchmarks before Friday.
                </p>
                <button
                  type="button"
                  style={{
                    padding: '8px 14px',
                    borderRadius: 6,
                    border: 'none',
                    background: activeAccentHex,
                    color: '#fff',
                    fontWeight: 600,
                    outline: `${focusRingPx}px solid ${activeAccentHex}`,
                    outlineOffset: 2,
                  }}
                >
                  Focused Action Preview
                </button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'privacy' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <Card>
            <CardHeader title="Discoverability & Security Controls" subtitle="Manage confidential job search visibility, session timeouts, and export gates" />
            <CardBody>
              <div style={{ display: 'grid', gap: 12 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Job Search Status</span>
                  <select
                    value={jobSearchStatus}
                    onChange={(e) => setJobSearchStatus(e.target.value)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="actively_looking">Actively Looking</option>
                    <option value="open_to_offers">Open to Select Offers</option>
                    <option value="casual_browsing">Casual Browsing</option>
                    <option value="paused">Paused</option>
                    <option value="not_looking">Not Looking</option>
                  </select>
                </label>

                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Profile Discoverability</span>
                  <select
                    value={profileDiscoverability}
                    onChange={(e) => setProfileDiscoverability(e.target.value as typeof profileDiscoverability)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="hidden">Hidden (Private Workspace Only)</option>
                    <option value="connections_only">Connections & Mentors Only</option>
                    <option value="verified_employers">Verified Employers</option>
                    <option value="public">Public Directory</option>
                  </select>
                </label>

                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Salary Expectation Visibility</span>
                  <select
                    value={salaryVisibility}
                    onChange={(e) => setSalaryVisibility(e.target.value as typeof salaryVisibility)}
                    style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="private">Private (Never Shared)</option>
                    <option value="masked">Masked Band Only</option>
                    <option value="recruiters_only">Verified Recruiters Only</option>
                    <option value="public">Public</option>
                  </select>
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Session Timeout (mins)</span>
                    <input
                      type="number"
                      min={15}
                      max={10080}
                      value={sessionTimeoutMin}
                      onChange={(e) => setSessionTimeoutMin(Math.max(15, Number(e.target.value) || 60))}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>Data Retention (days)</span>
                    <input
                      type="number"
                      min={30}
                      max={3650}
                      value={retentionDays}
                      onChange={(e) => setRetentionDays(Math.max(30, Number(e.target.value) || 365))}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
                    />
                  </label>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={requireMfaForExports}
                    onChange={(e) => setRequireMfaForExports(e.target.checked)}
                  />
                  <span>Require step-up MFA verification before downloading GDPR/CSV archives</span>
                </label>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="GDPR & Data Processing Consents" subtitle="Granular legal-basis consent ledger (Policy v2026.1)" />
            <CardBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {consents.map((c) => (
                  <div
                    key={c.key}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{c.title}</span>
                        <Badge tone={c.required ? 'info' : 'neutral'}>{c.legalBasis}</Badge>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        Updated {c.updatedAt.slice(0, 10)} · v{c.policyVersion}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={c.granted}
                      disabled={c.required}
                      onChange={() => handleToggleConsent(c.key)}
                    />
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'presets_audit' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader title="One-Click Configuration Presets" subtitle="Switch rapidly between search intensity, privacy lockdown, and accessibility modes" />
            <CardBody>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 12 }}>
                {presets.map((preset) => (
                  <div
                    key={preset.id}
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      border: preset.active ? `2px solid ${activeAccentHex}` : '1px solid #e2e8f0',
                      display: 'grid',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{preset.name}</span>
                      {preset.active && <Badge tone="success">Active</Badge>}
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>{preset.description}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                      <span style={{ fontSize: 11.5, color: '#64748b' }}>Applied {preset.appliedCount}x</span>
                      <Button
                        size="sm"
                        variant={preset.active ? 'secondary' : 'primary'}
                        leftIcon={<RefreshCw size={13} />}
                        onClick={() => handleApplyPreset(preset.id)}
                      >
                        {preset.active ? 'Re-apply' : 'Apply Preset'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Preference Change Audit Trail"
              subtitle="Immutable chronological log of setting mutations, preset applications, and consent toggles"
              actions={
                <Badge tone="neutral">
                  <Sliders size={12} /> {auditLogs.length} events
                </Badge>
              }
            />
            <CardBody>
              <DataTable columns={auditColumns} rows={auditLogs} rowKey={(r) => r.id} />
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}

export default UserSettingsWorkspacePage;

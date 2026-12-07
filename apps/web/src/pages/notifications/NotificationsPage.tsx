import { useState, type FormEvent } from 'react';
import { Bell, CheckCheck, Clock, Plus } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  readAt: string | null;
  createdAt: string;
}

export interface ReminderRuleItem {
  id: string;
  name: string;
  triggerType: string;
  leadHours: number;
  enabled: boolean;
}

export function NotificationsPage({
  initialNotifications = [
    {
      id: 'ntf_1',
      type: 'interview_upcoming',
      title: 'Upcoming Interview: Stripe',
      body: 'System Design round starts in 18 hours.',
      priority: 'high',
      readAt: null,
      createdAt: '2026-12-07T08:00:00Z',
    },
    {
      id: 'ntf_2',
      type: 'application_deadline',
      title: 'Deadline Alert: Linear',
      body: 'Application closes tomorrow at 11:59 PM UTC.',
      priority: 'normal',
      readAt: null,
      createdAt: '2026-12-07T07:00:00Z',
    },
  ],
  initialRules = [
    {
      id: 'rem_1',
      name: '24h Interview Reminder',
      triggerType: 'interview_upcoming',
      leadHours: 24,
      enabled: true,
    },
  ],
}: {
  initialNotifications?: NotificationItem[];
  initialRules?: ReminderRuleItem[];
}) {
  const { pushToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>(initialNotifications);
  const [rules, setRules] = useState<ReminderRuleItem[]>(initialRules);
  const [ruleName, setRuleName] = useState('');
  const [triggerType, setTriggerType] = useState('application_deadline');
  const [leadHours, setLeadHours] = useState('24');

  const unreadCount = items.filter((n) => !n.readAt).length;

  function markAllRead() {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? now })));
    pushToast({ title: 'All notifications marked read', tone: 'success' });
  }

  function addRule(e: FormEvent) {
    e.preventDefault();
    if (!ruleName.trim()) return;
    setRules((prev) => [
      {
        id: `rem_${Date.now()}`,
        name: ruleName.trim(),
        triggerType,
        leadHours: Number(leadHours) || 24,
        enabled: true,
      },
      ...prev,
    ]);
    setRuleName('');
    pushToast({ title: 'Reminder rule created', tone: 'success' });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Notification Center"
          subtitle={`${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`}
          actions={
            <Button size="sm" variant="secondary" leftIcon={<CheckCheck size={14} />} onClick={markAllRead}>
              Mark All Read
            </Button>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--border-default)',
                  background: n.readAt ? 'transparent' : 'var(--brand-50)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Bell size={14} />
                    <strong>{n.title}</strong>
                    <Badge tone={n.priority === 'high' ? 'warning' : 'info'}>{n.priority}</Badge>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>{n.body}</div>
                </div>
                {!n.readAt && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x))
                      )
                    }
                  >
                    Mark Read
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Automated Reminder Rules" actions={<Clock size={17} />} />
        <CardBody>
          <form onSubmit={addRule} style={{ display: 'flex', gap: 10, marginBottom: 14, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Input label="Rule Name" value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="48h Deadline Alert" />
            </div>
            <Select
              label="Trigger"
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value)}
              options={[
                { label: 'Application Deadline', value: 'application_deadline' },
                { label: 'Upcoming Interview', value: 'interview_upcoming' },
                { label: 'Follow-up Due', value: 'follow_up_due' },
                { label: 'SLA Overdue', value: 'stage_sla_overdue' },
              ]}
            />
            <div style={{ width: 110 }}>
              <Input label="Lead Hours" type="number" value={leadHours} onChange={(e) => setLeadHours(e.target.value)} />
            </div>
            <Button type="submit" leftIcon={<Plus size={14} />}>
              Add Rule
            </Button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rules.map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: 10,
                  borderRadius: 6,
                  background: 'var(--bg-subtle)',
                }}
              >
                <span>
                  <strong>{r.name}</strong> ({r.triggerType} • {r.leadHours}h lead)
                </span>
                <Badge tone={r.enabled ? 'success' : 'neutral'}>{r.enabled ? 'Active' : 'Paused'}</Badge>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

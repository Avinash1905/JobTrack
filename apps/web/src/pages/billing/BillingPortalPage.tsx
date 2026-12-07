import { useState } from 'react';
import { CreditCard, Receipt, Zap } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export interface BillingPlanView {
  tier: string;
  name: string;
  monthlyPriceUsd: number;
  quotasLabel: string;
  features: string[];
}

const PLANS: BillingPlanView[] = [
  {
    tier: 'free',
    name: 'Starter Free',
    monthlyPriceUsd: 0,
    quotasLabel: '2 Resumes • 50 Applications • 15 AI Matches/mo',
    features: ['Kanban Pipeline', 'Job Search', 'Basic Resume Builder'],
  },
  {
    tier: 'pro',
    name: 'JobTrack Pro',
    monthlyPriceUsd: 19,
    quotasLabel: '25 Resumes • 1,000 Applications • 300 AI Matches/mo',
    features: ['ATS Analyzer', 'Version Diffing', 'PDF Export', 'Webhooks'],
  },
  {
    tier: 'placement_campus',
    name: 'Placement Cell Campus',
    monthlyPriceUsd: 299,
    quotasLabel: 'Unlimited Cohorts • Eligibility Rules • Analytics',
    features: ['Campus Drives', 'Mock Test Tracking', 'Cohort Reports'],
  },
];

export function BillingPortalPage() {
  const { pushToast } = useToast();
  const [activeTier, setActiveTier] = useState('pro');
  const [coupon, setCoupon] = useState('');
  const [invoices] = useState([
    { id: 'INV-202612-001', plan: 'JobTrack Pro (Monthly)', total: '$19.00', status: 'paid', issuedAt: '2026-12-01' },
  ]);

  function selectPlan(tier: string) {
    setActiveTier(tier);
    pushToast({
      title: `Switched subscription to ${tier}${coupon ? ` with coupon ${coupon.toUpperCase()}` : ''}`,
      tone: 'success',
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Subscription Plans & Usage Quotas"
          subtitle={`Current plan: ${activeTier.toUpperCase()}`}
          actions={<CreditCard size={18} />}
        />
        <CardBody>
          <div style={{ maxWidth: 280, marginBottom: 16 }}>
            <Input
              label="Promo / Institutional Coupon"
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
              placeholder="STUDENT50"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 14 }}>
            {PLANS.map((plan) => {
              const isCurrent = activeTier === plan.tier;
              return (
                <div
                  key={plan.tier}
                  style={{
                    padding: 16,
                    borderRadius: 10,
                    border: isCurrent ? '2px solid var(--brand-500)' : '1px solid var(--border-default)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{plan.name}</strong>
                    {isCurrent && <Badge tone="success">Active</Badge>}
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700 }}>${plan.monthlyPriceUsd}/mo</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{plan.quotasLabel}</div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                    {plan.features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    variant={isCurrent ? 'secondary' : 'primary'}
                    disabled={isCurrent}
                    leftIcon={<Zap size={13} />}
                    onClick={() => selectPlan(plan.tier)}
                  >
                    {isCurrent ? 'Current Plan' : 'Select Plan'}
                  </Button>
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Billing Invoices" actions={<Receipt size={17} />} />
        <CardBody>
          <DataTable
            columns={[
              { key: 'id', header: 'Invoice #', render: (i) => <code>{i.id}</code> },
              { key: 'plan', header: 'Description', render: (i) => i.plan },
              { key: 'total', header: 'Total', render: (i) => i.total },
              { key: 'status', header: 'Status', render: (i) => <Badge tone="success">{i.status}</Badge> },
              { key: 'issued', header: 'Date', render: (i) => i.issuedAt },
            ]}
            rows={invoices}
            rowKey={(i) => i.id}
          />
        </CardBody>
      </Card>
    </div>
  );
}

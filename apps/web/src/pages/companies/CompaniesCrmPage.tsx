import { useState, type FormEvent } from 'react';
import { Building2, Mail, Plus, Star } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export interface CompanyDirectoryItem {
  id: string;
  name: string;
  industry: string;
  sizeBand: string;
  priorityTier: 'tier_1' | 'tier_2' | 'tier_3';
  isWatchlisted: boolean;
  avgRating: number;
  techStack: string[];
}

export interface RecruiterCrmItem {
  id: string;
  fullName: string;
  companyName: string;
  title: string;
  relationshipStrength: 'cold' | 'warm' | 'strong';
  lastOutreachSubject?: string;
}

export function CompaniesCrmPage({
  initialCompanies = [
    {
      id: 'cmp_1',
      name: 'Stripe',
      industry: 'Fintech',
      sizeBand: 'enterprise',
      priorityTier: 'tier_1',
      isWatchlisted: true,
      avgRating: 4.6,
      techStack: ['Go', 'Ruby', 'TypeScript'],
    },
    {
      id: 'cmp_2',
      name: 'Linear',
      industry: 'Developer Tools',
      sizeBand: 'small',
      priorityTier: 'tier_1',
      isWatchlisted: true,
      avgRating: 4.8,
      techStack: ['TypeScript', 'React', 'GraphQL'],
    },
  ],
  initialRecruiters = [
    {
      id: 'rec_1',
      fullName: 'Neha Verma',
      companyName: 'Stripe',
      title: 'Technical Recruiter',
      relationshipStrength: 'warm',
      lastOutreachSubject: 'Backend SWE Portfolio Follow-up',
    },
  ],
}: {
  initialCompanies?: CompanyDirectoryItem[];
  initialRecruiters?: RecruiterCrmItem[];
}) {
  const { pushToast } = useToast();
  const [companies, setCompanies] = useState<CompanyDirectoryItem[]>(initialCompanies);
  const [recruiters, setRecruiters] = useState<RecruiterCrmItem[]>(initialRecruiters);
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [tier, setTier] = useState<'tier_1' | 'tier_2' | 'tier_3'>('tier_1');
  const [outreachRecruiter, setOutreachRecruiter] = useState<RecruiterCrmItem | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  function addCompany(e: FormEvent) {
    e.preventDefault();
    if (!companyName.trim()) return;
    setCompanies((prev) => [
      {
        id: `cmp_${Date.now()}`,
        name: companyName.trim(),
        industry,
        sizeBand: 'mid',
        priorityTier: tier,
        isWatchlisted: true,
        avgRating: 0,
        techStack: ['TypeScript'],
      },
      ...prev,
    ]);
    setCompanyName('');
    pushToast({ title: 'Company added to watchlist', tone: 'success' });
  }

  function sendOutreach(e: FormEvent) {
    e.preventDefault();
    if (!outreachRecruiter || !subject.trim()) return;
    setRecruiters((prev) =>
      prev.map((r) =>
        r.id === outreachRecruiter.id ? { ...r, lastOutreachSubject: subject.trim() } : r
      )
    );
    setOutreachRecruiter(null);
    setSubject('');
    setBody('');
    pushToast({ title: 'Outreach logged', tone: 'success' });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Target Companies & Culture Research"
          subtitle="Track target employers, engineering stacks, and ratings."
          actions={<Building2 size={18} />}
        />
        <CardBody>
          <form onSubmit={addCompany} style={{ display: 'flex', gap: 10, marginBottom: 16, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Input label="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Databricks" />
            </div>
            <Input label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
            <Select
              label="Tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as typeof tier)}
              options={[
                { label: 'Tier 1', value: 'tier_1' },
                { label: 'Tier 2', value: 'tier_2' },
                { label: 'Tier 3', value: 'tier_3' },
              ]}
            />
            <Button type="submit" leftIcon={<Plus size={14} />}>
              Add Company
            </Button>
          </form>

          <DataTable
            columns={[
              { key: 'name', header: 'Company', render: (c) => <strong>{c.name}</strong> },
              { key: 'industry', header: 'Industry', render: (c) => c.industry },
              { key: 'tier', header: 'Priority', render: (c) => <Badge tone="info">{c.priorityTier}</Badge> },
              {
                key: 'rating',
                header: 'Rating',
                render: (c) => (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Star size={13} /> {c.avgRating || 'N/A'}
                  </span>
                ),
              },
              { key: 'stack', header: 'Stack', render: (c) => c.techStack.join(', ') },
            ]}
            rows={companies}
            rowKey={(c) => c.id}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Recruiter CRM & Outreach Cadence" />
        <CardBody>
          <DataTable
            columns={[
              { key: 'name', header: 'Recruiter', render: (r) => <strong>{r.fullName}</strong> },
              { key: 'company', header: 'Company', render: (r) => r.companyName },
              { key: 'title', header: 'Role', render: (r) => r.title },
              {
                key: 'strength',
                header: 'Strength',
                render: (r) => (
                  <Badge tone={r.relationshipStrength === 'strong' ? 'success' : 'info'}>
                    {r.relationshipStrength}
                  </Badge>
                ),
              },
              { key: 'last', header: 'Last Outreach', render: (r) => r.lastOutreachSubject ?? '—' },
              {
                key: 'action',
                header: 'Action',
                render: (r) => (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Mail size={13} />}
                    onClick={() => setOutreachRecruiter(r)}
                  >
                    Log Outreach
                  </Button>
                ),
              },
            ]}
            rows={recruiters}
            rowKey={(r) => r.id}
          />
        </CardBody>
      </Card>

      <Modal
        open={Boolean(outreachRecruiter)}
        title={`Compose Outreach — ${outreachRecruiter?.fullName ?? ''}`}
        onClose={() => setOutreachRecruiter(null)}
      >
        <form onSubmit={sendOutreach} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input label="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} />
          <Textarea label="Message" rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
          <Button type="submit">Log Communication</Button>
        </form>
      </Modal>
    </div>
  );
}

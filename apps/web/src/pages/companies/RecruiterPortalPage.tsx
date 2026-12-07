import { useState } from 'react';
import { CheckCircle, UserCheck, XCircle } from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export interface RecruiterApplicantRow {
  id: string;
  candidateName: string;
  jobTitle: string;
  matchScore: number;
  stage: 'new' | 'shortlisted' | 'technical_review' | 'interview_invited' | 'offer_extended' | 'rejected';
  rating: number;
}

export function RecruiterPortalPage({
  initialApplicants = [
    {
      id: 'cand_1',
      candidateName: 'Avinash',
      jobTitle: 'Senior Backend Engineer',
      matchScore: 94,
      stage: 'shortlisted',
      rating: 5,
    },
    {
      id: 'cand_2',
      candidateName: 'Priya Nair',
      jobTitle: 'Full-Stack Engineer',
      matchScore: 87,
      stage: 'new',
      rating: 4,
    },
  ],
}: {
  initialApplicants?: RecruiterApplicantRow[];
}) {
  const { pushToast } = useToast();
  const [applicants, setApplicants] = useState<RecruiterApplicantRow[]>(initialApplicants);

  function updateStage(id: string, stage: RecruiterApplicantRow['stage']) {
    setApplicants((prev) => prev.map((a) => (a.id === id ? { ...a, stage } : a)));
    pushToast({ title: `Updated candidate stage to ${stage.replace(/_/g, ' ')}`, tone: 'info' });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="jt-grid-stats">
        <StatCard label="Active Candidates" value={applicants.length} icon={<UserCheck size={18} />} />
        <StatCard
          label="Shortlisted / Interviewing"
          value={applicants.filter((a) => a.stage === 'shortlisted' || a.stage === 'interview_invited').length}
          icon={<CheckCircle size={18} />}
        />
      </div>

      <Card>
        <CardHeader
          title="Recruiter Candidate Pipeline"
          subtitle="Shortlist applicants, assign ratings, and trigger interview invitations."
        />
        <CardBody>
          <DataTable
            columns={[
              { key: 'name', header: 'Candidate', render: (c) => <strong>{c.candidateName}</strong> },
              { key: 'role', header: 'Applied Role', render: (c) => c.jobTitle },
              { key: 'match', header: 'ATS Match', render: (c) => <Badge tone="success">{c.matchScore}%</Badge> },
              { key: 'stage', header: 'Pipeline Stage', render: (c) => <StatusPill status={c.stage} /> },
              {
                key: 'actions',
                header: 'Decisions',
                render: (c) => (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Button size="sm" variant="secondary" onClick={() => updateStage(c.id, 'interview_invited')}>
                      Invite
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`Reject ${c.candidateName}`} onClick={() => updateStage(c.id, 'rejected')}>
                      <XCircle size={14} />
                    </Button>
                  </div>
                ),
              },
            ]}
            rows={applicants}
            rowKey={(c) => c.id}
          />
        </CardBody>
      </Card>
    </div>
  );
}

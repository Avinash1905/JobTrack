import React, { useMemo, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

interface CampusDriveListing {
  id: string;
  company: string;
  role: string;
  ctcLpa: number;
  tier: 'standard' | 'dream' | 'super_dream';
  minCgpa: number;
  branches: string[];
  maxBacklogs: number;
  deadline: string;
}

const SAMPLE_DRIVES: CampusDriveListing[] = [
  { id: 'd1', company: 'Atlassian', role: 'SDE-1', ctcLpa: 42, tier: 'super_dream', minCgpa: 7.5, branches: ['CSE', 'ECE', 'IT'], maxBacklogs: 0, deadline: '2026-12-14' },
  { id: 'd2', company: 'Razorpay', role: 'Backend Engineer', ctcLpa: 26, tier: 'dream', minCgpa: 7.0, branches: ['CSE', 'ECE'], maxBacklogs: 0, deadline: '2026-12-16' },
  { id: 'd3', company: 'Infosys SP', role: 'Specialist Programmer', ctcLpa: 9.5, tier: 'standard', minCgpa: 6.5, branches: ['CSE', 'ECE', 'EEE', 'ME'], maxBacklogs: 1, deadline: '2026-12-20' },
];

export const StudentEligibilityPortalPage: React.FC = () => {
  const [branch, setBranch] = useState('CSE');
  const [cgpa, setCgpa] = useState(8.4);
  const [backlogs, setBacklogs] = useState(0);
  const [registeredIds, setRegisteredIds] = useState<string[]>([]);

  const evaluated = useMemo(() => {
    return SAMPLE_DRIVES.map((drive) => {
      const reasons: string[] = [];
      if (cgpa < drive.minCgpa) reasons.push(`Min CGPA ${drive.minCgpa}`);
      if (backlogs > drive.maxBacklogs) reasons.push(`Max backlogs ${drive.maxBacklogs}`);
      if (!drive.branches.includes(branch)) reasons.push(`Branches: ${drive.branches.join(', ')}`);
      return { drive, eligible: reasons.length === 0, reasons };
    });
  }, [branch, cgpa, backlogs]);

  return (
    <Card>
      <CardHeader
        title="Student Placement Eligibility Checker"
        subtitle="Instantly validate CGPA, branch, and backlog rules across active campus placement drives"
      />
      <CardBody>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 18, fontSize: 13 }}>
          <label>
            Branch
            <select value={branch} onChange={(e) => setBranch(e.target.value)} style={{ marginLeft: 8, padding: 6 }}>
              {['CSE', 'ECE', 'IT', 'EEE', 'ME'].map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </label>
          <label>
            CGPA (0-10)
            <input
              type="number"
              step={0.1}
              min={0}
              max={10}
              value={cgpa}
              onChange={(e) => setCgpa(Number(e.target.value))}
              style={{ marginLeft: 8, padding: 6, width: 80 }}
            />
          </label>
          <label>
            Active Backlogs
            <input
              type="number"
              min={0}
              max={10}
              value={backlogs}
              onChange={(e) => setBacklogs(Number(e.target.value))}
              style={{ marginLeft: 8, padding: 6, width: 70 }}
            />
          </label>
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          {evaluated.map(({ drive, eligible, reasons }) => {
            const registered = registeredIds.includes(drive.id);
            return (
              <div
                key={drive.id}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: '1px solid var(--jt-border, #e2e8f0)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    {drive.company} — {drive.role} ({drive.ctcLpa} LPA)
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.75 }}>
                    Tier: {drive.tier.replace('_', ' ')} &bull; Deadline: {drive.deadline} &bull; Branches: {drive.branches.join(', ')}
                  </div>
                  {!eligible && (
                    <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4 }}>
                      Blocked by: {reasons.join(' | ')}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {eligible ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#059669', fontSize: 12, fontWeight: 700 }}>
                      <CheckCircle2 size={14} /> Eligible
                    </span>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#b91c1c', fontSize: 12, fontWeight: 700 }}>
                      <XCircle size={14} /> Ineligible
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!eligible || registered}
                    onClick={() => setRegisteredIds((prev) => [...prev, drive.id])}
                    style={{ padding: '7px 14px', cursor: eligible && !registered ? 'pointer' : 'not-allowed' }}
                  >
                    {registered ? 'Registered' : 'Apply Drive'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </CardBody>
    </Card>
  );
};

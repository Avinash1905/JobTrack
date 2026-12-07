import { useState, type FormEvent } from 'react';
import { Award, GraduationCap, Plus, ShieldCheck } from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export interface PlacementDriveItem {
  id: string;
  companyName: string;
  roleTitle: string;
  packageAnnual: number;
  currency: string;
  minCgpa: number;
  maxBacklogs: number;
  allowedBranches: string[];
  driveDate: string;
  status: string;
}

export function PlacementConsolePage({
  initialDrives = [
    {
      id: 'drv_1',
      companyName: 'Atlassian',
      roleTitle: 'SDE-1',
      packageAnnual: 3600000,
      currency: 'INR',
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: ['CSE', 'IT'],
      driveDate: '2026-12-28',
      status: 'open',
    },
  ],
}: {
  initialDrives?: PlacementDriveItem[];
}) {
  const { pushToast } = useToast();
  const [drives, setDrives] = useState<PlacementDriveItem[]>(initialDrives);
  const [modalOpen, setModalOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('SDE-1');
  const [pkg, setPkg] = useState('2400000');
  const [minCgpa, setMinCgpa] = useState('7.0');
  const [studentCgpa, setStudentCgpa] = useState(8.4);

  function createDrive(e: FormEvent) {
    e.preventDefault();
    if (!companyName.trim()) return;
    setDrives((prev) => [
      {
        id: `drv_${Date.now()}`,
        companyName: companyName.trim(),
        roleTitle,
        packageAnnual: Number(pkg) || 0,
        currency: 'INR',
        minCgpa: Number(minCgpa) || 0,
        maxBacklogs: 0,
        allowedBranches: ['CSE', 'ECE', 'IT'],
        driveDate: '2027-01-10',
        status: 'open',
      },
      ...prev,
    ]);
    setModalOpen(false);
    setCompanyName('');
    pushToast({ title: 'Campus placement drive published', tone: 'success' });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="jt-grid-stats">
        <StatCard label="Active Campus Drives" value={drives.length} icon={<GraduationCap size={18} />} />
        <StatCard label="Cohort Placement Rate" value="84.5%" delta="Target: 85.0%" icon={<Award size={18} />} />
        <StatCard label="Student Readiness Avg" value="81 / 100" icon={<ShieldCheck size={18} />} />
      </div>

      <Card>
        <CardHeader
          title="Placement Cell Drive & Eligibility Console"
          subtitle="Configure CGPA/backlog rules and manage campus recruitment schedules."
          actions={
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <label style={{ fontSize: 12.5 }}>
                Preview CGPA:{' '}
                <input
                  type="number"
                  step="0.1"
                  value={studentCgpa}
                  onChange={(e) => setStudentCgpa(Number(e.target.value))}
                  style={{ width: 64, padding: '4px 6px' }}
                />
              </label>
              <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setModalOpen(true)}>
                New Drive
              </Button>
            </div>
          }
        />
        <CardBody>
          <DataTable
            columns={[
              { key: 'company', header: 'Company', render: (d) => <strong>{d.companyName}</strong> },
              { key: 'role', header: 'Role', render: (d) => d.roleTitle },
              {
                key: 'pkg',
                header: 'CTC',
                render: (d) => `${d.currency} ${d.packageAnnual.toLocaleString()}`,
              },
              { key: 'cgpa', header: 'Min CGPA', render: (d) => d.minCgpa },
              { key: 'branches', header: 'Branches', render: (d) => d.allowedBranches.join(', ') },
              {
                key: 'elig',
                header: 'Eligibility Preview',
                render: (d) =>
                  studentCgpa >= d.minCgpa ? (
                    <Badge tone="success">Eligible</Badge>
                  ) : (
                    <Badge tone="danger">Below CGPA</Badge>
                  ),
              },
              { key: 'status', header: 'Status', render: (d) => <StatusPill status={d.status} /> },
            ]}
            rows={drives}
            rowKey={(d) => d.id}
          />
        </CardBody>
      </Card>

      <Modal open={modalOpen} title="Publish Campus Placement Drive" onClose={() => setModalOpen(false)}>
        <form onSubmit={createDrive} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input label="Company Name" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Input label="Role Title" required value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
          <Input label="Annual Package" type="number" value={pkg} onChange={(e) => setPkg(e.target.value)} />
          <Input label="Minimum CGPA" type="number" step="0.1" value={minCgpa} onChange={(e) => setMinCgpa(e.target.value)} />
          <Button type="submit">Publish Drive</Button>
        </form>
      </Modal>
    </div>
  );
}

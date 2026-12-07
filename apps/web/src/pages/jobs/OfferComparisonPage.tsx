import { useState } from 'react';
import { Scale } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { DataTable } from '../../components/ui/Table';

export interface OfferDraft {
  id: string;
  companyName: string;
  roleTitle: string;
  baseSalary: number;
  annualBonus: number;
  annualEquity: number;
  signingBonus: number;
  costOfLivingIndex: number;
}

export function computeOfferMetrics(offer: OfferDraft) {
  const totalAnnual = offer.baseSalary + offer.annualBonus + offer.annualEquity + offer.signingBonus;
  const colaAdjusted = Math.round((totalAnnual * 100) / Math.max(20, offer.costOfLivingIndex));
  return { totalAnnual, colaAdjusted };
}

export function OfferComparisonPage({
  initialOffers = [
    {
      id: 'off_1',
      companyName: 'CloudScale',
      roleTitle: 'Senior Engineer',
      baseSalary: 175000,
      annualBonus: 20000,
      annualEquity: 35000,
      signingBonus: 15000,
      costOfLivingIndex: 150,
    },
    {
      id: 'off_2',
      companyName: 'RemoteFlow',
      roleTitle: 'Staff Engineer',
      baseSalary: 165000,
      annualBonus: 15000,
      annualEquity: 25000,
      signingBonus: 10000,
      costOfLivingIndex: 105,
    },
  ],
}: {
  initialOffers?: OfferDraft[];
}) {
  const [offers, setOffers] = useState<OfferDraft[]>(initialOffers);
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [baseSalary, setBaseSalary] = useState('150000');
  const [cola, setCola] = useState('100');

  function addOffer() {
    if (!companyName.trim() || !roleTitle.trim()) return;
    setOffers((prev) => [
      ...prev,
      {
        id: `off_${Date.now()}`,
        companyName: companyName.trim(),
        roleTitle: roleTitle.trim(),
        baseSalary: Number(baseSalary) || 0,
        annualBonus: 0,
        annualEquity: 0,
        signingBonus: 0,
        costOfLivingIndex: Number(cola) || 100,
      },
    ]);
    setCompanyName('');
    setRoleTitle('');
  }

  const ranked = [...offers]
    .map((o) => ({ ...o, ...computeOfferMetrics(o) }))
    .sort((a, b) => b.colaAdjusted - a.colaAdjusted);

  return (
    <Card>
      <CardHeader
        title="Salary & Offer Comparison"
        subtitle="Evaluate total annual compensation adjusted by Cost-of-Living Index (COLA)."
        actions={<Scale size={18} />}
      />
      <CardBody>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 140px 120px auto',
            gap: 10,
            alignItems: 'end',
            marginBottom: 18,
          }}
        >
          <Input label="Company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Input label="Role" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
          <Input label="Base Salary" type="number" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} />
          <Input label="COLA Index" type="number" value={cola} onChange={(e) => setCola(e.target.value)} />
          <Button onClick={addOffer}>Add Offer</Button>
        </div>

        <DataTable
          columns={[
            { key: 'company', header: 'Company', render: (o) => <strong>{o.companyName}</strong> },
            { key: 'role', header: 'Role', render: (o) => o.roleTitle },
            { key: 'total', header: 'Total Annual Comp', render: (o) => `$${o.totalAnnual.toLocaleString()}` },
            { key: 'cola', header: 'COLA Index', render: (o) => o.costOfLivingIndex },
            {
              key: 'ppp',
              header: 'Purchasing Power Comp',
              render: (o) => <Badge tone="success">${o.colaAdjusted.toLocaleString()}</Badge>,
            },
          ]}
          rows={ranked}
          rowKey={(o) => o.id}
        />
      </CardBody>
    </Card>
  );
}

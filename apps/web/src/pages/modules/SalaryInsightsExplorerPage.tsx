import { useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  DollarSign,
  Download,
  MapPin,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type SalaryTab = 'benchmarks' | 'offers' | 'equity' | 'negotiation';

interface OfferItem {
  id: string;
  companyName: string;
  roleTitle: string;
  seniority: string;
  locationCity: string;
  currency: string;
  baseSalary: number;
  annualBonus: number;
  signOnBonus: number;
  equityGrantTotal: number;
  equityType: 'rsu' | 'iso' | 'nso';
  status: 'evaluating' | 'negotiating' | 'accepted';
}

interface GeoInfo {
  city: string;
  payMult: number;
  cola: number;
  taxPct: number;
}

const GEO_INDEX: Record<string, GeoInfo> = {
  'San Francisco': { city: 'San Francisco', payMult: 1.08, cola: 152, taxPct: 34.5 },
  'New York': { city: 'New York', payMult: 1.06, cola: 148, taxPct: 35.0 },
  Seattle: { city: 'Seattle', payMult: 1.02, cola: 131, taxPct: 26.5 },
  Austin: { city: 'Austin', payMult: 0.92, cola: 109, taxPct: 25.0 },
  Remote: { city: 'Remote', payMult: 0.94, cola: 100, taxPct: 28.0 },
  London: { city: 'London', payMult: 0.78, cola: 128, taxPct: 33.0 },
  Singapore: { city: 'Singapore', payMult: 0.81, cola: 132, taxPct: 14.5 },
};

const ROLE_BASELINES: Record<string, { p25: number; p50: number; p75: number; p90: number; eqRatio: number }> = {
  'engineering::mid': { p25: 140000, p50: 162000, p75: 184000, p90: 205000, eqRatio: 0.28 },
  'engineering::senior': { p25: 174000, p50: 196000, p75: 220000, p90: 245000, eqRatio: 0.48 },
  'engineering::staff': { p25: 208000, p50: 235000, p75: 265000, p90: 295000, eqRatio: 0.85 },
  'data_ml::senior': { p25: 188000, p50: 215000, p75: 244000, p90: 276000, eqRatio: 0.56 },
  'product::senior': { p25: 172000, p50: 194000, p75: 218000, p90: 242000, eqRatio: 0.44 },
};

const SKILL_PREMIUMS: Array<{ code: string; label: string; pct: number }> = [
  { code: 'llm_inference', label: 'LLM Inference & CUDA', pct: 12.5 },
  { code: 'distributed_systems', label: 'Distributed Systems', pct: 8.5 },
  { code: 'security_appsec', label: 'AppSec & Cryptography', pct: 8.0 },
  { code: 'rust', label: 'Rust Systems', pct: 7.5 },
  { code: 'kubernetes', label: 'Kubernetes & Infra', pct: 6.0 },
];

const INITIAL_OFFERS: OfferItem[] = [
  {
    id: 'off_1',
    companyName: 'Stripe',
    roleTitle: 'Senior Backend Engineer',
    seniority: 'senior',
    locationCity: 'Seattle',
    currency: 'USD',
    baseSalary: 208000,
    annualBonus: 31200,
    signOnBonus: 40000,
    equityGrantTotal: 360000,
    equityType: 'rsu',
    status: 'negotiating',
  },
  {
    id: 'off_2',
    companyName: 'Databricks',
    roleTitle: 'Senior Systems Engineer',
    seniority: 'senior',
    locationCity: 'San Francisco',
    currency: 'USD',
    baseSalary: 218000,
    annualBonus: 26000,
    signOnBonus: 30000,
    equityGrantTotal: 440000,
    equityType: 'rsu',
    status: 'evaluating',
  },
  {
    id: 'off_3',
    companyName: 'Linear',
    roleTitle: 'Senior Product Engineer',
    seniority: 'senior',
    locationCity: 'Remote',
    currency: 'USD',
    baseSalary: 195000,
    annualBonus: 15000,
    signOnBonus: 20000,
    equityGrantTotal: 280000,
    equityType: 'iso',
    status: 'evaluating',
  },
];

export function SalaryInsightsExplorerPage() {
  const [tab, setTab] = useState<SalaryTab>('benchmarks');
  const [roleKey, setRoleKey] = useState('engineering::senior');
  const [city, setCity] = useState('San Francisco');
  const [yearsExp, setYearsExp] = useState(6);
  const [selectedSkills, setSelectedSkills] = useState<string[]>(['distributed_systems']);
  const [offers, setOffers] = useState<OfferItem[]>(INITIAL_OFFERS);
  const [selectedOfferId, setSelectedOfferId] = useState<string>('off_1');

  const [exitMultiple, setExitMultiple] = useState(1.5);
  const [dilutionPct, setDilutionPct] = useState(4.0);
  const [taxRatePct, setTaxRatePct] = useState(32);
  const [discountRatePct, setDiscountRatePct] = useState(7);

  const [competingCount, setCompetingCount] = useState(2);
  const [newCo, setNewCo] = useState('');
  const [newBase, setNewBase] = useState('205000');
  const [newBonus, setNewBonus] = useState('25000');
  const [newEquity, setNewEquity] = useState('320000');
  const [newCity, setNewCity] = useState('Remote');

  const benchmark = useMemo(() => {
    const baseSpec = ROLE_BASELINES[roleKey] ?? ROLE_BASELINES['engineering::senior']!;
    const geo = GEO_INDEX[city] ?? GEO_INDEX['Remote']!;
    const skillPct = selectedSkills.reduce((s, code) => {
      const found = SKILL_PREMIUMS.find((p) => p.code === code);
      return s + (found?.pct ?? 0);
    }, 0);
    const boundedSkillMult = 1 + Math.min(28, skillPct) / 100;
    const expMult = 1 + Math.min(0.18, Math.max(0, yearsExp - 3) * 0.015);
    const uplift = geo.payMult * boundedSkillMult * expMult;
    const tcFactor = 1 + baseSpec.eqRatio + 0.12;

    const base = {
      p25: Math.round(baseSpec.p25 * uplift),
      p50: Math.round(baseSpec.p50 * uplift),
      p75: Math.round(baseSpec.p75 * uplift),
      p90: Math.round(baseSpec.p90 * uplift),
    };
    const tc = {
      p25: Math.round(base.p25 * tcFactor * 0.94),
      p50: Math.round(base.p50 * tcFactor),
      p75: Math.round(base.p75 * tcFactor * 1.07),
      p90: Math.round(base.p90 * tcFactor * 1.14),
    };
    const realPurchasingPower = Math.round(tc.p50 * (1 - geo.taxPct / 100) * (100 / geo.cola));
    return { base, tc, geo, skillPct: Math.min(28, skillPct), realPurchasingPower };
  }, [roleKey, city, yearsExp, selectedSkills]);

  const enrichedOffers = useMemo(() => {
    return offers.map((o) => {
      const geo = GEO_INDEX[o.locationCity] ?? GEO_INDEX['Remote']!;
      const yr1 = Math.round(o.baseSalary + o.annualBonus + o.signOnBonus + o.equityGrantTotal * 0.25);
      const recurring = Math.round(o.baseSalary + o.annualBonus + o.equityGrantTotal * 0.25);
      const fourYear = Math.round(o.baseSalary * 4 + o.annualBonus * 4 + o.signOnBonus + o.equityGrantTotal);
      const colaReal = Math.round(recurring * (1 - geo.taxPct / 100) * (100 / geo.cola));
      return { ...o, yr1, recurring, fourYear, colaReal };
    }).sort((a, b) => b.colaReal - a.colaReal);
  }, [offers]);

  const selectedOffer = useMemo(
    () => enrichedOffers.find((o) => o.id === selectedOfferId) ?? enrichedOffers[0],
    [enrichedOffers, selectedOfferId]
  );

  const equityProjection = useMemo(() => {
    if (!selectedOffer) return { years: [], npvTotal: 0, netEquity: 0 };
    const dilution = Math.pow(1 - dilutionPct / 100, 4);
    const grossEqTotal = selectedOffer.equityGrantTotal * exitMultiple * dilution;
    const eqTax = selectedOffer.equityType === 'iso' ? (taxRatePct * 0.65) / 100 : taxRatePct / 100;
    const cashTax = taxRatePct / 100;
    const r = discountRatePct / 100;

    let npvTotal = 0;
    const years = [1, 2, 3, 4].map((yr) => {
      const eqYr = grossEqTotal * 0.25;
      const signOnYr = yr === 1 ? selectedOffer.signOnBonus : 0;
      const netCash = (selectedOffer.baseSalary + selectedOffer.annualBonus + signOnYr) * (1 - cashTax);
      const netEq = eqYr * (1 - eqTax);
      const netTotal = Math.round(netCash + netEq);
      npvTotal += netTotal / Math.pow(1 + r, yr);
      return { yr, grossTotal: Math.round(selectedOffer.baseSalary + selectedOffer.annualBonus + signOnYr + eqYr), netTotal };
    });

    return { years, npvTotal: Math.round(npvTotal), netEquity: Math.round(grossEqTotal * (1 - eqTax)) };
  }, [selectedOffer, exitMultiple, dilutionPct, taxRatePct, discountRatePct]);

  const negotiationPlan = useMemo(() => {
    if (!selectedOffer) return null;
    const leverage = Math.min(100, Math.round(38 + competingCount * 16 + yearsExp * 2));
    const targetBase = Math.round((selectedOffer.baseSalary * (leverage >= 75 ? 1.09 : 1.06)) / 500) * 500;
    const targetEquity = Math.round((selectedOffer.equityGrantTotal * (leverage >= 75 ? 1.24 : 1.15)) / 1000) * 1000;
    const targetSignOn = Math.max(Math.round(selectedOffer.signOnBonus * 1.35), 35000);
    const script = [
      `Hi [Recruiter Name],`,
      '',
      `I'm thrilled about the ${selectedOffer.roleTitle} offer at ${selectedOffer.companyName}. Given ${yearsExp} years of domain impact${competingCount > 0 ? ` and ${competingCount} competing active loops` : ''}, if we can align base at $${targetBase.toLocaleString()}, 4-yr equity at $${targetEquity.toLocaleString()}, and $${targetSignOn.toLocaleString()} sign-on, I am ready to sign immediately.`,
    ].join('\n');
    return { leverage, targetBase, targetEquity, targetSignOn, script };
  }, [selectedOffer, competingCount, yearsExp]);

  function toggleSkill(code: string) {
    setSelectedSkills((prev) => (prev.includes(code) ? prev.filter((s) => s !== code) : [...prev, code]));
  }

  function handleAddOffer(e: FormEvent) {
    e.preventDefault();
    if (!newCo.trim()) return;
    const created: OfferItem = {
      id: `off_${Date.now()}`,
      companyName: newCo.trim(),
      roleTitle: 'Senior Engineer',
      seniority: 'senior',
      locationCity: newCity,
      currency: 'USD',
      baseSalary: Number(newBase) || 190000,
      annualBonus: Number(newBonus) || 20000,
      signOnBonus: 25000,
      equityGrantTotal: Number(newEquity) || 250000,
      equityType: 'rsu',
      status: 'evaluating',
    };
    setOffers((prev) => [created, ...prev]);
    setSelectedOfferId(created.id);
    setNewCo('');
  }

  function exportOffersCsv() {
    const header = 'company,role,city,base,bonus,sign_on,equity_4yr,year1_tc,recurring_tc,cola_adjusted_usd';
    const lines = enrichedOffers.map((o) =>
      [o.companyName, o.roleTitle, o.locationCity, o.baseSalary, o.annualBonus, o.signOnBonus, o.equityGrantTotal, o.yr1, o.recurring, o.colaReal].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'salary-offers-comparison.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const offerColumns: TableColumn<(typeof enrichedOffers)[number]>[] = [
    {
      key: 'company',
      header: 'Company & Hub',
      render: (o) => (
        <div>
          <div style={{ fontWeight: 700 }}>{o.companyName}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            {o.locationCity} · {o.equityType.toUpperCase()}
          </div>
        </div>
      ),
    },
    { key: 'base', header: 'Base', render: (o) => `$${o.baseSalary.toLocaleString()}` },
    { key: 'yr1', header: 'Year 1 TC', render: (o) => <strong>${o.yr1.toLocaleString()}</strong> },
    { key: 'recurring', header: 'Recurring TC', render: (o) => `$${o.recurring.toLocaleString()}` },
    { key: 'fourYear', header: '4-Yr Value', render: (o) => `$${o.fourYear.toLocaleString()}` },
    {
      key: 'colaReal',
      header: 'COLA Real USD',
      render: (o) => <Badge tone="success">${o.colaReal.toLocaleString()}/yr</Badge>,
    },
    { key: 'status', header: 'Status', render: (o) => <StatusPill status={o.status === 'negotiating' ? 'interviewing' : 'active'} /> },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Salary Insights, COLA Normalizer & Offer Negotiation Lab"
          subtitle="Explore percentile pay bands, compare 4-year total comp schedules, stress-test equity exits, and draft counter-offers"
          actions={
            <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportOffersCsv}>
              Export Offers CSV
            </Button>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'benchmarks', label: 'Market Benchmarks', icon: <DollarSign size={14} /> },
                { id: 'offers', label: 'Offer Comparator', icon: <Building2 size={14} /> },
                { id: 'equity', label: 'Equity Exit Simulator', icon: <TrendingUp size={14} /> },
                { id: 'negotiation', label: 'Negotiation Playbook', icon: <Sparkles size={14} /> },
              ] as const
            ).map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={tab === item.id ? 'primary' : 'secondary'}
                leftIcon={item.icon}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </CardBody>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <StatCard label="Median Base (P50)" value={`$${benchmark.base.p50.toLocaleString()}`} delta={`${city} · +${benchmark.skillPct}% skill premium`} />
        <StatCard label="Median Total Comp (P50)" value={`$${benchmark.tc.p50.toLocaleString()}`} delta={`P75: $${benchmark.tc.p75.toLocaleString()}`} />
        <StatCard label="COLA-Adjusted Real Net" value={`$${benchmark.realPurchasingPower.toLocaleString()}`} delta={`COLA ${benchmark.geo.cola} · Tax ${benchmark.geo.taxPct}%`} />
        <StatCard label="Top Tracked Offer (Real)" value={enrichedOffers[0] ? `$${enrichedOffers[0].colaReal.toLocaleString()}` : '$0'} delta={enrichedOffers[0]?.companyName ?? 'No offers'} />
      </div>

      {tab === 'benchmarks' && (
        <Card>
          <CardHeader title="Interactive Market Percentile Band Explorer" subtitle="Adjust role, metro hub, experience, and scarcity skills" />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 16 }}>
              <div>
                <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Role & Level</label>
                <select value={roleKey} onChange={(e) => setRoleKey(e.target.value)} style={{ width: '100%', padding: 7 }}>
                  <option value="engineering::mid">Mid Software Engineer</option>
                  <option value="engineering::senior">Senior Software Engineer</option>
                  <option value="engineering::staff">Staff Software Engineer</option>
                  <option value="data_ml::senior">Senior ML Engineer</option>
                  <option value="product::senior">Senior Product Manager</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Metro Hub</label>
                <select value={city} onChange={(e) => setCity(e.target.value)} style={{ width: '100%', padding: 7 }}>
                  {Object.keys(GEO_INDEX).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Years Experience ({yearsExp}y)</label>
                <input type="range" min={0} max={20} value={yearsExp} onChange={(e) => setYearsExp(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
              {SKILL_PREMIUMS.map((sk) => {
                const active = selectedSkills.includes(sk.code);
                return (
                  <Button key={sk.code} size="sm" variant={active ? 'primary' : 'secondary'} onClick={() => toggleSkill(sk.code)}>
                    {sk.label} (+{sk.pct}%)
                  </Button>
                );
              })}
            </div>

            <svg viewBox="0 0 640 160" style={{ width: '100%', height: 160 }} role="img" aria-label="Compensation distribution whisker chart">
              {(() => {
                const maxVal = Math.max(1, benchmark.tc.p90 * 1.1);
                const xOf = (v: number) => 110 + (v / maxVal) * 490;
                return (
                  <>
                    <text x={12} y={54} fontSize={12} fontWeight={600} fill="currentColor">Base Salary</text>
                    <line x1={xOf(benchmark.base.p25)} y1={50} x2={xOf(benchmark.base.p90)} y2={50} stroke="#64748b" strokeWidth={2} />
                    <rect x={xOf(benchmark.base.p25)} y={36} width={Math.max(12, xOf(benchmark.base.p75) - xOf(benchmark.base.p25))} height={28} rx={5} fill="#4f46e5" opacity={0.8} />
                    <circle cx={xOf(benchmark.base.p50)} cy={50} r={5} fill="#ffffff" stroke="#1e1b4b" strokeWidth={2} />
                    <text x={xOf(benchmark.base.p50)} y={28} fontSize={11} textAnchor="middle" fill="currentColor">${Math.round(benchmark.base.p50 / 1000)}k</text>

                    <text x={12} y={114} fontSize={12} fontWeight={600} fill="currentColor">Total Comp</text>
                    <line x1={xOf(benchmark.tc.p25)} y1={110} x2={xOf(benchmark.tc.p90)} y2={110} stroke="#64748b" strokeWidth={2} />
                    <rect x={xOf(benchmark.tc.p25)} y={96} width={Math.max(12, xOf(benchmark.tc.p75) - xOf(benchmark.tc.p25))} height={28} rx={5} fill="#10b981" opacity={0.85} />
                    <circle cx={xOf(benchmark.tc.p50)} cy={110} r={5} fill="#ffffff" stroke="#064e3b" strokeWidth={2} />
                    <text x={xOf(benchmark.tc.p50)} y={88} fontSize={11} textAnchor="middle" fill="currentColor">${Math.round(benchmark.tc.p50 / 1000)}k</text>
                    <text x={xOf(benchmark.tc.p90)} y={88} fontSize={11} textAnchor="middle" fill="var(--text-muted)">P90: ${Math.round(benchmark.tc.p90 / 1000)}k</text>
                  </>
                );
              })()}
            </svg>
          </CardBody>
        </Card>
      )}

      {tab === 'offers' && (
        <Card>
          <CardHeader title="Multi-Offer 4-Year Total Comp & Purchasing Power Comparator" subtitle="Add competing offers to compare Year-1, recurring TC, and COLA-adjusted take-home value" />
          <CardBody>
            <form onSubmit={handleAddOffer} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16, alignItems: 'end' }}>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Company</label>
                <input value={newCo} onChange={(e) => setNewCo(e.target.value)} placeholder="e.g. Figma" style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>City</label>
                <select value={newCity} onChange={(e) => setNewCity(e.target.value)} style={{ width: '100%', padding: 7 }}>
                  {Object.keys(GEO_INDEX).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Base ($)</label>
                <input type="number" value={newBase} onChange={(e) => setNewBase(e.target.value)} style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>Bonus ($)</label>
                <input type="number" value={newBonus} onChange={(e) => setNewBonus(e.target.value)} style={{ width: '100%', padding: 7 }} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, display: 'block', marginBottom: 4 }}>4-Yr Equity ($)</label>
                <input type="number" value={newEquity} onChange={(e) => setNewEquity(e.target.value)} style={{ width: '100%', padding: 7 }} />
              </div>
              <Button type="submit" size="sm" leftIcon={<Plus size={14} />}>Add Offer</Button>
            </form>
            <DataTable columns={offerColumns} rows={enrichedOffers} rowKey={(o) => o.id} />
          </CardBody>
        </Card>
      )}

      {tab === 'equity' && selectedOffer && (
        <Card>
          <CardHeader
            title={`Equity Exit & 4-Year NPV Simulator: ${selectedOffer.companyName}`}
            subtitle="Stress-test valuation multiples, annual dilution, effective tax drag, and discount rate"
            actions={
              <select value={selectedOffer.id} onChange={(e) => setSelectedOfferId(e.target.value)} style={{ padding: '6px 10px' }}>
                {enrichedOffers.map((o) => <option key={o.id} value={o.id}>{o.companyName}</option>)}
              </select>
            }
          />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 16 }}>
              <div>
                <label style={{ fontSize: 12 }}>Exit Multiple ({exitMultiple.toFixed(1)}x)</label>
                <input type="range" min={0.4} max={5.0} step={0.1} value={exitMultiple} onChange={(e) => setExitMultiple(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ fontSize: 12 }}>Annual Dilution ({dilutionPct.toFixed(1)}%)</label>
                <input type="range" min={0} max={15} step={0.5} value={dilutionPct} onChange={(e) => setDilutionPct(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ fontSize: 12 }}>Effective Tax ({taxRatePct}%)</label>
                <input type="range" min={10} max={55} value={taxRatePct} onChange={(e) => setTaxRatePct(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ fontSize: 12 }}>Discount Rate ({discountRatePct}%)</label>
                <input type="range" min={2} max={15} value={discountRatePct} onChange={(e) => setDiscountRatePct(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
              <Badge tone="info">4-Yr Net NPV: ${equityProjection.npvTotal.toLocaleString()}</Badge>
              <Badge tone="success">Net After-Tax Equity: ${equityProjection.netEquity.toLocaleString()}</Badge>
            </div>

            <svg viewBox="0 0 560 200" style={{ width: '100%', height: 200 }} role="img" aria-label="4-year gross vs net schedule">
              {equityProjection.years.map((y, idx) => {
                const maxG = Math.max(1, ...equityProjection.years.map((x) => x.grossTotal));
                const x = 60 + idx * 125;
                const hGross = (y.grossTotal / maxG) * 140;
                const hNet = (y.netTotal / maxG) * 140;
                return (
                  <g key={y.yr}>
                    <rect x={x} y={165 - hGross} width={34} height={hGross} rx={4} fill="#4f46e5" opacity={0.85} />
                    <rect x={x + 38} y={165 - hNet} width={34} height={hNet} rx={4} fill="#10b981" opacity={0.9} />
                    <text x={x + 18} y={184} fontSize={11.5} fill="currentColor">Year {y.yr}</text>
                    <text x={x} y={158 - hGross} fontSize={10.5} fill="currentColor">${Math.round(y.grossTotal / 1000)}k</text>
                  </g>
                );
              })}
            </svg>
          </CardBody>
        </Card>
      )}

      {tab === 'negotiation' && selectedOffer && negotiationPlan && (
        <Card>
          <CardHeader
            title={`Negotiation Playbook & Counter-Offer Script: ${selectedOffer.companyName}`}
            subtitle="Compute BATNA leverage score and generate calibrated base/equity/sign-on counter targets"
            actions={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={14} />
                <span style={{ fontSize: 12.5 }}>Competing Offers:</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={competingCount}
                  onChange={(e) => setCompetingCount(Number(e.target.value))}
                  style={{ width: 60, padding: 5 }}
                />
              </div>
            }
          />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
              <StatCard label="Leverage Score" value={`${negotiationPlan.leverage} / 100`} />
              <StatCard label="Target Base Ask" value={`$${negotiationPlan.targetBase.toLocaleString()}`} />
              <StatCard label="Target 4-Yr Equity" value={`$${negotiationPlan.targetEquity.toLocaleString()}`} />
              <StatCard label="Target Sign-On" value={`$${negotiationPlan.targetSignOn.toLocaleString()}`} />
            </div>
            <textarea
              readOnly
              rows={6}
              value={negotiationPlan.script}
              style={{ width: '100%', padding: 12, fontFamily: 'var(--font-mono)', fontSize: 12.5, borderRadius: 8 }}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}

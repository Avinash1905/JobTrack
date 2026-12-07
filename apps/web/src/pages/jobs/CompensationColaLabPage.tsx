import React, { useMemo, useState } from 'react';
import {
  compareCityPurchasingPower,
  computeTotalCompBreakdown,
  CURRENCY_TABLE,
  formatCurrencyAmount,
  TECH_HUB_DIRECTORY,
} from '@jobtrack/shared';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

interface OfferScenario {
  label: string;
  city: string;
  currency: string;
  baseSalary: number;
  targetBonusPct: number;
  totalEquityGrant: number;
  signOnBonus: number;
  vestingYears: number;
}

const INITIAL_SCENARIOS: [OfferScenario, OfferScenario] = [
  {
    label: 'Offer A — Bay Area',
    city: 'San Francisco',
    currency: 'USD',
    baseSalary: 175000,
    targetBonusPct: 15,
    totalEquityGrant: 240000,
    signOnBonus: 25000,
    vestingYears: 4,
  },
  {
    label: 'Offer B — Austin Hub',
    city: 'Austin',
    currency: 'USD',
    baseSalary: 155000,
    targetBonusPct: 12,
    totalEquityGrant: 180000,
    signOnBonus: 20000,
    vestingYears: 4,
  },
];

export const CompensationColaLabPage: React.FC = () => {
  const [offers, setOffers] = useState<[OfferScenario, OfferScenario]>(INITIAL_SCENARIOS);
  const [equityGrowthPct, setEquityGrowthPct] = useState(10);

  const computed = useMemo(() => {
    const multiplier = 1 + equityGrowthPct / 100;
    const breakdowns = offers.map((offer) =>
      computeTotalCompBreakdown({
        baseSalary: offer.baseSalary,
        currency: offer.currency,
        targetBonusPct: offer.targetBonusPct,
        totalEquityGrant: Math.round(offer.totalEquityGrant * multiplier),
        vestingYears: offer.vestingYears,
        signOnBonus: offer.signOnBonus,
      }),
    );

    const colaComparison = compareCityPurchasingPower(
      breakdowns[0]!.usdEquivalentRecurring,
      offers[0].city,
      offers[1].city,
    );

    return { breakdowns, colaComparison };
  }, [offers, equityGrowthPct]);

  const updateOffer = (idx: 0 | 1, patch: Partial<OfferScenario>) => {
    setOffers((prev) => {
      const next: [OfferScenario, OfferScenario] = [{ ...prev[0] }, { ...prev[1] }];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <Card>
        <CardHeader
          title="Total Compensation, Equity & COLA Lab"
          subtitle="Model 4-year RSU vesting, sign-on bridges, FX parity, and city cost-of-living index"
          actions={
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <span>Stock Growth Scenario: {equityGrowthPct}%</span>
              <input
                type="range"
                min={-30}
                max={60}
                step={5}
                value={equityGrowthPct}
                onChange={(e) => setEquityGrowthPct(Number(e.target.value))}
              />
            </label>
          }
        />
        <CardBody>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 16 }}>
            {offers.map((offer, idx) => {
              const bd = computed.breakdowns[idx]!;
              return (
                <div
                  key={offer.label}
                  style={{
                    padding: 16,
                    borderRadius: 10,
                    border: '1px solid var(--jt-border, #e2e8f0)',
                    display: 'grid',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{offer.label}</strong>
                    <span style={{ fontWeight: 700, color: '#2563eb' }}>
                      {formatCurrencyAmount(bd.recurringTotalComp, offer.currency)}/yr
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                    <label>
                      City Hub
                      <select
                        value={offer.city}
                        onChange={(e) => updateOffer(idx as 0 | 1, { city: e.target.value })}
                        style={{ width: '100%', padding: 6, marginTop: 3 }}
                      >
                        {TECH_HUB_DIRECTORY.map((hub) => (
                          <option key={hub.id} value={hub.city}>
                            {hub.city} ({hub.countryCode})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Currency
                      <select
                        value={offer.currency}
                        onChange={(e) => updateOffer(idx as 0 | 1, { currency: e.target.value })}
                        style={{ width: '100%', padding: 6, marginTop: 3 }}
                      >
                        {Object.keys(CURRENCY_TABLE).map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Base Salary
                      <input
                        type="number"
                        value={offer.baseSalary}
                        onChange={(e) => updateOffer(idx as 0 | 1, { baseSalary: Number(e.target.value) })}
                        style={{ width: '100%', padding: 6, marginTop: 3 }}
                      />
                    </label>
                    <label>
                      Target Bonus %
                      <input
                        type="number"
                        value={offer.targetBonusPct}
                        onChange={(e) => updateOffer(idx as 0 | 1, { targetBonusPct: Number(e.target.value) })}
                        style={{ width: '100%', padding: 6, marginTop: 3 }}
                      />
                    </label>
                    <label>
                      Total Equity Grant
                      <input
                        type="number"
                        value={offer.totalEquityGrant}
                        onChange={(e) => updateOffer(idx as 0 | 1, { totalEquityGrant: Number(e.target.value) })}
                        style={{ width: '100%', padding: 6, marginTop: 3 }}
                      />
                    </label>
                    <label>
                      Sign-On Bonus
                      <input
                        type="number"
                        value={offer.signOnBonus}
                        onChange={(e) => updateOffer(idx as 0 | 1, { signOnBonus: Number(e.target.value) })}
                        style={{ width: '100%', padding: 6, marginTop: 3 }}
                      />
                    </label>
                  </div>

                  <div style={{ fontSize: 12, paddingTop: 8, borderTop: '1px solid var(--jt-border, #e2e8f0)' }}>
                    <div>Year 1 TC: <strong>{formatCurrencyAmount(bd.yearOneTotalComp, offer.currency)}</strong></div>
                    <div>4-Year Total Value: <strong>{formatCurrencyAmount(bd.fourYearTotalValue, offer.currency)}</strong></div>
                    <div>USD Recurring Equivalent: <strong>{formatCurrencyAmount(bd.usdEquivalentRecurring, 'USD')}</strong></div>
                  </div>
                </div>
              );
            })}
          </div>

          {computed.colaComparison && (
            <div
              style={{
                marginTop: 16,
                padding: 14,
                borderRadius: 10,
                background: 'var(--jt-surface-alt, #f8fafc)',
                border: '1px solid var(--jt-border, #e2e8f0)',
                fontSize: 13,
              }}
            >
              <strong>Purchasing Power Parity Insight:</strong> Making{' '}
              <strong>{formatCurrencyAmount(computed.colaComparison.sourceSalary, 'USD')}</strong> in{' '}
              {computed.colaComparison.fromHub.city} (COLA {computed.colaComparison.fromHub.colaIndex}) is
              equivalent in purchasing power to{' '}
              <strong>{formatCurrencyAmount(computed.colaComparison.equivalentTargetSalary, 'USD')}</strong> in{' '}
              {computed.colaComparison.toHub.city} (COLA {computed.colaComparison.toHub.colaIndex},{' '}
              {computed.colaComparison.percentDifference > 0 ? '+' : ''}
              {computed.colaComparison.percentDifference}% cost delta).
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
};

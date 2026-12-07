import React from 'react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import {
  ActivityHeatmap,
  AreaTrendChart,
  DonutChart,
  FunnelChart,
  SkillRadarChart,
} from '../../components/charts/AnalyticsCharts';

const FUNNEL_DATA = [
  { label: 'Saved & Matched', value: 48 },
  { label: 'Applied', value: 32 },
  { label: 'Recruiter Screen', value: 14 },
  { label: 'Technical Rounds', value: 8 },
  { label: 'Final / Offer', value: 3 },
];

const WEEKLY_APPLICATIONS = [
  { label: 'W1', value: 4 },
  { label: 'W2', value: 7 },
  { label: 'W3', value: 6 },
  { label: 'W4', value: 11 },
  { label: 'W5', value: 9 },
  { label: 'W6', value: 14 },
];

const RADAR_AXES = [
  { label: 'System Design', scoreOutOf100: 84 },
  { label: 'Algorithms', scoreOutOf100: 76 },
  { label: 'Backend APIs', scoreOutOf100: 92 },
  { label: 'Cloud / K8s', scoreOutOf100: 72 },
  { label: 'STAR Behavioral', scoreOutOf100: 88 },
  { label: 'Resume ATS', scoreOutOf100: 90 },
];

const HEATMAP_CELLS = Array.from({ length: 84 }, (_, idx) => ({
  date: `2026-W${String(Math.floor(idx / 7) + 1).padStart(2, '0')}-D${(idx % 7) + 1}`,
  count: (idx * 7 + 3) % 6,
}));

export const ReadinessScorecardPage: React.FC = () => {
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <Card>
          <CardHeader title="Conversion Funnel Velocity" subtitle="Stage-to-stage progression across active pipeline" />
          <CardBody>
            <FunnelChart stages={FUNNEL_DATA} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Weekly Execution Cadence" subtitle="Submitted applications over the last 6 weeks" />
          <CardBody>
            <AreaTrendChart points={WEEKLY_APPLICATIONS} />
          </CardBody>
        </Card>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <Card>
          <CardHeader title="6-Axis Interview Readiness" />
          <CardBody>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <SkillRadarChart axes={RADAR_AXES} />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Pipeline Status Distribution" />
          <CardBody>
            <DonutChart
              centerLabel="48 Roles"
              segments={[
                { label: 'Active Screening', value: 14 },
                { label: 'In Interview Loops', value: 8 },
                { label: 'Offers Received', value: 3 },
                { label: 'Saved Backlog', value: 23 },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="12-Week Prep Consistency Heatmap" />
          <CardBody>
            <ActivityHeatmap cells={HEATMAP_CELLS} />
          </CardBody>
        </Card>
      </div>
    </div>
  );
};

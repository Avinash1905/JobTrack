import { BarChart3, Download, TrendingUp } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export interface FunnelItem {
  stage: string;
  count: number;
  percentageOfApplied: number;
}

export interface SourceStatItem {
  source: string;
  totalApplications: number;
  interviewsReached: number;
  offersReceived: number;
  responseRatePercent: number;
}

export function AnalyticsDashboardPage({
  funnel = [
    { stage: 'applied', count: 42, percentageOfApplied: 100 },
    { stage: 'screening', count: 18, percentageOfApplied: 42.9 },
    { stage: 'assessment', count: 11, percentageOfApplied: 26.2 },
    { stage: 'interviewing', count: 8, percentageOfApplied: 19.0 },
    { stage: 'offer_received', count: 2, percentageOfApplied: 4.8 },
  ],
  sources = [
    { source: 'referral', totalApplications: 10, interviewsReached: 7, offersReceived: 2, responseRatePercent: 70.0 },
    { source: 'direct', totalApplications: 20, interviewsReached: 7, offersReceived: 0, responseRatePercent: 35.0 },
    { source: 'job_board', totalApplications: 12, interviewsReached: 4, offersReceived: 0, responseRatePercent: 33.3 },
  ],
}: {
  funnel?: FunnelItem[];
  sources?: SourceStatItem[];
}) {
  const { pushToast } = useToast();
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.count));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="jt-grid-stats">
        <StatCard label="Total Applications" value={42} delta="+8 this week" icon={<BarChart3 size={18} />} />
        <StatCard label="Screen Conversion" value="42.9%" delta="Referrals: 70%" icon={<TrendingUp size={18} />} />
        <StatCard label="Active Offers" value={2} delta="Avg $192,000" icon={<BarChart3 size={18} />} />
      </div>

      <Card>
        <CardHeader
          title="Application Funnel Conversion"
          subtitle="Stage-by-stage progression from submission to offer."
          actions={
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Download size={14} />}
              onClick={() => pushToast({ title: 'Career progress JSON/CSV report ready', tone: 'info' })}
            >
              Export Report
            </Button>
          }
        />
        <CardBody>
          <svg
            width="100%"
            height={funnel.length * 42 + 12}
            viewBox={`0 0 640 ${funnel.length * 42 + 12}`}
            role="img"
            aria-label="Application pipeline funnel chart"
          >
            {funnel.map((item, idx) => {
              const y = idx * 42 + 8;
              const barWidth = Math.max(16, Math.round((item.count / maxFunnel) * 380));
              return (
                <g key={item.stage} transform={`translate(0, ${y})`}>
                  <text x={0} y={20} fill="currentColor" fontSize="13" fontWeight="600">
                    {item.stage.replace(/_/g, ' ')}
                  </text>
                  <rect x={140} y={4} width={barWidth} height={24} rx={6} fill="#4f46e5" />
                  <text x={140 + barWidth + 10} y={20} fill="currentColor" fontSize="12.5">
                    {item.count} ({item.percentageOfApplied}%)
                  </text>
                </g>
              );
            })}
          </svg>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Channel & Source Effectiveness" />
        <CardBody>
          <DataTable
            columns={[
              { key: 'source', header: 'Source', render: (s) => <strong>{s.source}</strong> },
              { key: 'total', header: 'Applications', render: (s) => s.totalApplications },
              { key: 'interviews', header: 'Interviews', render: (s) => s.interviewsReached },
              { key: 'offers', header: 'Offers', render: (s) => s.offersReceived },
              {
                key: 'rate',
                header: 'Response Rate',
                render: (s) => (
                  <Badge tone={s.responseRatePercent >= 50 ? 'success' : 'info'}>
                    {s.responseRatePercent}%
                  </Badge>
                ),
              },
            ]}
            rows={sources}
            rowKey={(s) => s.source}
          />
        </CardBody>
      </Card>
    </div>
  );
}

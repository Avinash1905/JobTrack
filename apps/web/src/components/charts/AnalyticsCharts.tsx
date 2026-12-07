import React from 'react';

export interface ChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

const DEFAULT_PALETTE = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#e11d48', '#0891b2'];

export const FunnelChart: React.FC<{
  stages: ChartDataPoint[];
  height?: number;
}> = ({ stages, height = 220 }) => {
  const maxVal = Math.max(1, ...stages.map((s) => s.value));
  const rowHeight = Math.max(28, Math.floor((height - 16) / Math.max(1, stages.length)));

  return (
    <svg
      role="img"
      aria-label="Application pipeline funnel chart"
      viewBox={`0 0 520 ${Math.max(120, stages.length * rowHeight + 16)}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {stages.map((stage, idx) => {
        const y = idx * rowHeight + 8;
        const barWidth = Math.max(8, (stage.value / maxVal) * 290);
        const pctOfTop = Math.round((stage.value / maxVal) * 100);
        const color = stage.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];

        return (
          <g key={stage.label} transform={`translate(0, ${y})`}>
            <text x="6" y="18" fontSize="12" fontWeight="600" fill="currentColor">
              {stage.label}
            </text>
            <rect
              x="145"
              y="4"
              width="290"
              height="20"
              rx="6"
              fill="rgba(148, 163, 184, 0.16)"
            />
            <rect x="145" y="4" width={barWidth} height="20" rx="6" fill={color} />
            <text x="448" y="18" fontSize="12" fill="currentColor" opacity="0.85">
              {stage.value} ({pctOfTop}%)
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const DonutChart: React.FC<{
  segments: ChartDataPoint[];
  size?: number;
  centerLabel?: string;
}> = ({ segments, size = 190, centerLabel }) => {
  const total = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0) || 1;
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
      <svg width={size} height={size} viewBox="0 0 160 160" role="img" aria-label="Breakdown donut chart">
        <g transform="rotate(-90 80 80)">
          {segments.map((seg, idx) => {
            const fraction = Math.max(0, seg.value) / total;
            const dash = fraction * circumference;
            const strokeDashoffset = -offsetAcc;
            offsetAcc += dash;
            return (
              <circle
                key={seg.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={seg.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length]}
                strokeWidth="22"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={strokeDashoffset}
              />
            );
          })}
        </g>
        <text x="80" y="84" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor">
          {centerLabel ?? total}
        </text>
      </svg>
      <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
        {segments.map((seg, idx) => (
          <div key={seg.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                background: seg.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length],
              }}
            />
            <span>{seg.label}</span>
            <strong style={{ marginLeft: 'auto', paddingLeft: 12 }}>{seg.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AreaTrendChart: React.FC<{
  points: ChartDataPoint[];
  accentColor?: string;
  height?: number;
}> = ({ points, accentColor = '#2563eb', height = 180 }) => {
  if (points.length === 0) return null;
  const w = 520;
  const h = height;
  const padX = 28;
  const padY = 20;
  const maxVal = Math.max(1, ...points.map((p) => p.value));
  const stepX = points.length > 1 ? (w - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((pt, idx) => {
    const x = padX + idx * stepX;
    const y = h - padY - (pt.value / maxVal) * (h - padY * 2);
    return { x, y, ...pt };
  });

  const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1]!.x} ${h - padY} L ${coords[0]!.x} ${h - padY} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="Trend area chart">
      <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="rgba(148,163,184,0.35)" />
      <path d={areaPath} fill={accentColor} opacity="0.16" />
      <path d={linePath} fill="none" stroke={accentColor} strokeWidth="2.5" strokeLinejoin="round" />
      {coords.map((pt) => (
        <g key={pt.label}>
          <circle cx={pt.x} cy={pt.y} r="4" fill={accentColor} />
          <text x={pt.x} y={h - 4} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">
            {pt.label}
          </text>
        </g>
      ))}
    </svg>
  );
};

export const SkillRadarChart: React.FC<{
  axes: Array<{ label: string; scoreOutOf100: number }>;
  size?: number;
}> = ({ axes, size = 240 }) => {
  if (axes.length < 3) return null;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.34;
  const step = (2 * Math.PI) / axes.length;

  const pointAt = (idx: number, ratio: number): [number, number] => {
    const angle = idx * step - Math.PI / 2;
    return [cx + Math.cos(angle) * maxR * ratio, cy + Math.sin(angle) * maxR * ratio];
  };

  const polygonPoints = axes
    .map((ax, idx) => pointAt(idx, Math.max(0.05, Math.min(1, ax.scoreOutOf100 / 100))).join(','))
    .join(' ');

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Skill readiness radar chart">
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon
          key={ring}
          points={axes.map((_, i) => pointAt(i, ring).join(',')).join(' ')}
          fill="none"
          stroke="rgba(148, 163, 184, 0.35)"
        />
      ))}
      {axes.map((ax, idx) => {
        const [x, y] = pointAt(idx, 1.18);
        const [xEdge, yEdge] = pointAt(idx, 1);
        return (
          <g key={ax.label}>
            <line x1={cx} y1={cy} x2={xEdge} y2={yEdge} stroke="rgba(148, 163, 184, 0.3)" />
            <text x={x} y={y + 4} textAnchor="middle" fontSize="10" fontWeight="600" fill="currentColor">
              {ax.label}
            </text>
          </g>
        );
      })}
      <polygon points={polygonPoints} fill="rgba(37, 99, 235, 0.28)" stroke="#2563eb" strokeWidth="2" />
    </svg>
  );
};

export const ActivityHeatmap: React.FC<{
  cells: Array<{ date: string; count: number }>;
}> = ({ cells }) => {
  const maxCount = Math.max(1, ...cells.map((c) => c.count));
  const colorFor = (count: number): string => {
    if (count <= 0) return 'rgba(148, 163, 184, 0.16)';
    const ratio = count / maxCount;
    if (ratio >= 0.75) return '#1d4ed8';
    if (ratio >= 0.45) return '#3b82f6';
    return '#93c5fd';
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(14, minmax(12px, 18px))', gap: 4 }}>
      {cells.slice(0, 84).map((cell) => (
        <div
          key={cell.date}
          title={`${cell.date}: ${cell.count} actions`}
          style={{
            width: '100%',
            aspectRatio: '1 / 1',
            borderRadius: 3,
            background: colorFor(cell.count),
          }}
        />
      ))}
    </div>
  );
};

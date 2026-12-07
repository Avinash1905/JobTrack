import React, { useState } from 'react';
import { ExternalLink, Globe, Sparkles } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

type PortfolioPaletteKey = 'dark_slate' | 'light_editorial' | 'emerald_grid' | 'warm_studio';

const PREVIEW_THEMES: Record<PortfolioPaletteKey, { label: string; bg: string; fg: string; accent: string }> = {
  dark_slate: { label: 'Dark Slate', bg: '#0f172a', fg: '#f8fafc', accent: '#38bdf8' },
  light_editorial: { label: 'Light Editorial', bg: '#f8fafc', fg: '#0f172a', accent: '#2563eb' },
  emerald_grid: { label: 'Emerald Grid', bg: '#042f2e', fg: '#ecfdf5', accent: '#34d399' },
  warm_studio: { label: 'Warm Studio', bg: '#faf7f2', fg: '#1c1917', accent: '#d97706' },
};

export const PublicPortfolioPreviewPage: React.FC = () => {
  const [theme, setTheme] = useState<PortfolioPaletteKey>('dark_slate');
  const [handle, setHandle] = useState('avinash-dev');
  const [headline, setHeadline] = useState('Full-Stack Distributed Systems Engineer');
  const palette = PREVIEW_THEMES[theme];

  return (
    <Card>
      <CardHeader
        title="Public Career Portfolio Preview Studio"
        subtitle="Preview live color themes and vanity portfolio URLs before publishing static HTML + JSON-LD"
        actions={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Globe size={15} />
            <span style={{ fontSize: 12 }}>jobtrack.dev/u/{handle}</span>
          </div>
        }
      />
      <CardBody>
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <label style={{ fontSize: 12 }}>
            Vanity Handle
            <input value={handle} onChange={(e) => setHandle(e.target.value)} style={{ marginLeft: 8, padding: 6 }} />
          </label>
          <label style={{ fontSize: 12, flex: 1 }}>
            Headline
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              style={{ marginLeft: 8, padding: 6, width: '75%' }}
            />
          </label>
          <div style={{ display: 'flex', gap: 6 }}>
            {(Object.keys(PREVIEW_THEMES) as PortfolioPaletteKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTheme(key)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 6,
                  border: theme === key ? '2px solid #2563eb' : '1px solid var(--jt-border, #cbd5e1)',
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                {PREVIEW_THEMES[key].label}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            padding: 28,
            borderRadius: 12,
            background: palette.bg,
            color: palette.fg,
            transition: 'all 0.2s ease',
          }}
        >
          <div style={{ fontSize: 26, fontWeight: 800 }}>Avinash Rayavarapu</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: palette.accent, marginTop: 4 }}>{headline}</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            {['TypeScript', 'Node.js', 'PostgreSQL', 'Python', 'Kubernetes'].map((sk) => (
              <span
                key={sk}
                style={{
                  padding: '3px 10px',
                  borderRadius: 999,
                  border: `1px solid ${palette.accent}`,
                  fontSize: 12,
                }}
              >
                {sk}
              </span>
            ))}
          </div>
          <div style={{ marginTop: 18, display: 'flex', gap: 14, fontSize: 13, color: palette.accent }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Sparkles size={14} /> Featured: JobTrack Monorepo
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <ExternalLink size={14} /> Schema.org JSON-LD Enabled
            </span>
          </div>
        </div>
      </CardBody>
    </Card>
  );
};

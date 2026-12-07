import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class WorkspaceErrorBoundary extends React.Component<
  { children: React.ReactNode; fallbackTitle?: string },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; fallbackTitle?: string }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            padding: 24,
            borderRadius: 12,
            border: '1px solid #fecaca',
            background: '#fef2f2',
            color: '#991b1b',
            display: 'grid',
            gap: 10,
            maxWidth: 560,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            <AlertTriangle size={18} />
            <span>{this.props.fallbackTitle ?? 'Something went wrong in this panel'}</span>
          </div>
          <div style={{ fontSize: 13 }}>{this.state.message}</div>
          <div>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 14px',
                borderRadius: 6,
                border: '1px solid #fca5a5',
                background: '#ffffff',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              <RotateCw size={14} /> Retry View
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export const SkeletonBlock: React.FC<{ width?: string | number; height?: number; radius?: number }> = ({
  width = '100%',
  height = 16,
  radius = 6,
}) => (
  <div
    aria-hidden="true"
    style={{
      width,
      height,
      borderRadius: radius,
      background: 'linear-gradient(90deg, rgba(148,163,184,0.16) 25%, rgba(148,163,184,0.28) 50%, rgba(148,163,184,0.16) 75%)',
    }}
  />
);

export const CardListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div style={{ display: 'grid', gap: 12 }}>
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        style={{
          padding: 16,
          borderRadius: 10,
          border: '1px solid var(--jt-border, #e2e8f0)',
          display: 'grid',
          gap: 10,
        }}
      >
        <SkeletonBlock width="42%" height={18} />
        <SkeletonBlock width="85%" height={13} />
        <SkeletonBlock width="64%" height={13} />
      </div>
    ))}
  </div>
);

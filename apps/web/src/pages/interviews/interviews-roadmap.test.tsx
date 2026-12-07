import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../lib/auth-context';
import { RouterProvider } from '../../lib/router';
import { ThemeProvider } from '../../lib/theme';
import { ToastProvider } from '../../components/ui/Toast';
import { InterviewsPrepPage } from './InterviewsPrepPage';
import { SkillsRoadmapPage } from '../roadmap/SkillsRoadmapPage';

function wrap(node: ReactNode) {
  return renderToStaticMarkup(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider initialPath="/interviews">{node}</RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Interviews & Career Roadmap Frontend Pages', () => {
  it('renders InterviewsPrepPage with scheduled rounds and prep tabs', () => {
    const html = wrap(<InterviewsPrepPage />);
    expect(html).toContain('Interview Scheduling &amp; Prep Studio');
    expect(html).toContain('Stripe');
    expect(html).toContain('Mock Rubric');
  });

  it('renders SkillsRoadmapPage with milestones and study stats', () => {
    const html = wrap(<SkillsRoadmapPage />);
    expect(html).toContain('Skills Matrix &amp; Target Role Readiness');
    expect(html).toContain('Distributed Locking &amp; Consensus');
    expect(html).toContain('3.0 hrs');
  });
});

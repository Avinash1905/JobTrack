import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../lib/auth-context';
import { RouterProvider } from '../../lib/router';
import { ThemeProvider } from '../../lib/theme';
import { ToastProvider } from '../../components/ui/Toast';
import { ProfilePortfolioPage } from '../profiles/ProfilePortfolioPage';
import { CoverLetterStudioPage } from './CoverLetterStudioPage';
import { ResumeBuilderPage, computeResumeLineDiff } from './ResumeBuilderPage';

function wrap(node: ReactNode) {
  return renderToStaticMarkup(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider initialPath="/resumes">{node}</RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Candidate Profile & Resume Studio Pages', () => {
  it('renders ProfilePortfolioPage with completeness bar and sub-sections', () => {
    const html = wrap(<ProfilePortfolioPage />);
    expect(html).toContain('Candidate Profile &amp; Public Portfolio');
    expect(html).toContain('Completeness: 70%');
    expect(html).toContain('TechFlow');
  });

  it('computes resume line diffs and renders ResumeBuilderPage and CoverLetterStudioPage', () => {
    const diff = computeResumeLineDiff('TypeScript\nPython', 'TypeScript\nGo');
    expect(diff.added).toEqual(['Go']);
    expect(diff.removed).toEqual(['Python']);

    const resumeHtml = wrap(<ResumeBuilderPage />);
    expect(resumeHtml).toContain('Interactive Resume Builder');
    expect(resumeHtml).toContain('Live ATS Preview');

    const clHtml = wrap(<CoverLetterStudioPage />);
    expect(clHtml).toContain('Cover Letter Studio');
    expect(clHtml).toContain('Stripe');
  });
});

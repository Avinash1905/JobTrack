import { escapeHtml, sanitizeHref } from '@jobtrack/shared';

export interface EmailShellOptions {
  title: string;
  preheader: string;
  brandAccentHex?: string;
  footerReason: string;
  unsubscribeUrl?: string;
  bodyHtml: string;
}

export function renderPrimaryButton(label: string, href: string, accentHex = '#2563eb'): string {
  const safeHref = escapeHtml(sanitizeHref(href));
  return `<div style="margin:24px 0;">
  <a href="${safeHref}" style="display:inline-block;padding:12px 24px;background:${accentHex};color:#ffffff;font-weight:600;font-size:15px;line-height:1.2;text-decoration:none;border-radius:8px;">
    ${escapeHtml(label)}
  </a>
</div>`;
}

export function renderAlertBanner(
  tone: 'info' | 'warning' | 'urgent' | 'success',
  heading: string,
  detail: string,
): string {
  const palette: Record<typeof tone, { bg: string; border: string; text: string }> = {
    info: { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af' },
    warning: { bg: '#fffbeb', border: '#fde68a', text: '#92400e' },
    urgent: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b' },
    success: { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46' },
  };
  const colors = palette[tone];
  return `<div style="margin:18px 0;padding:14px 16px;background:${colors.bg};border:1px solid ${colors.border};border-radius:8px;color:${colors.text};">
  <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${escapeHtml(heading)}</div>
  <div style="font-size:13px;line-height:1.5;">${escapeHtml(detail)}</div>
</div>`;
}

export function renderKeyValueGrid(rows: Array<{ label: string; value: string }>): string {
  const cells = rows
    .map(
      (r) => `<tr>
  <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:36%;font-weight:600;">${escapeHtml(r.label)}</td>
  <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;">${escapeHtml(r.value)}</td>
</tr>`,
    )
    .join('\n');

  return `<table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0;border:1px solid #e2e8f0;border-radius:8px;">
${cells}
</table>`;
}

export function renderStatCardsRow(
  metrics: Array<{ label: string; value: string; hint?: string }>,
): string {
  const widthPct = Math.max(20, Math.floor(100 / Math.max(1, metrics.length)));
  const cols = metrics
    .map(
      (m) => `<td style="width:${widthPct}%;padding:10px;vertical-align:top;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;text-align:center;">
  <div style="font-size:20px;font-weight:700;color:#0f172a;">${escapeHtml(m.value)}</div>
  <div style="font-size:12px;font-weight:600;color:#475569;margin-top:4px;">${escapeHtml(m.label)}</div>
  ${m.hint ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(m.hint)}</div>` : ''}
</td>`,
    )
    .join('\n');

  return `<table role="presentation" style="width:100%;border-collapse:separate;border-spacing:8px;margin:16px -8px;">
<tr>${cols}</tr>
</table>`;
}

export function wrapEmailLayout(options: EmailShellOptions): string {
  const accent = options.brandAccentHex ?? '#2563eb';
  const unsubLink = options.unsubscribeUrl
    ? ` &middot; <a href="${escapeHtml(sanitizeHref(options.unsubscribeUrl))}" style="color:#64748b;text-decoration:underline;">Manage notification preferences</a>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</div>
  <table role="presentation" style="width:100%;padding:24px 12px;background:#f1f5f9;">
    <tr>
      <td align="center">
        <table role="presentation" style="max-width:620px;width:100%;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
          <tr>
            <td style="padding:20px 28px;background:#0f172a;border-bottom:3px solid ${accent};">
              <span style="font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">JobTrack</span>
              <span style="font-size:12px;color:#94a3b8;margin-left:10px;">Career &amp; Placement Platform</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              ${options.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:1.5;">
              <div>${escapeHtml(options.footerReason)}${unsubLink}</div>
              <div style="margin-top:6px;">JobTrack Platform &bull; Automated Career Operations</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

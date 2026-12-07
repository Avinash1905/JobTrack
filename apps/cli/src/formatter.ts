export type OutputFormat = 'table' | 'json' | 'csv';

export function formatTable(
  columns: readonly { key: string; header: string }[],
  rows: readonly Record<string, unknown>[]
): string {
  if (rows.length === 0) return '(no records)';

  const widths = columns.map((col) => {
    const cellWidths = rows.map((r) => String(r[col.key] ?? '').length);
    return Math.max(col.header.length, ...cellWidths);
  });

  const pad = (text: string, width: number) => text.padEnd(width, ' ');
  const headerLine = columns.map((c, i) => pad(c.header, widths[i]!)).join('  ');
  const sepLine = widths.map((w) => '-'.repeat(w)).join('  ');
  const bodyLines = rows.map((r) =>
    columns.map((c, i) => pad(String(r[c.key] ?? ''), widths[i]!)).join('  ')
  );

  return [headerLine, sepLine, ...bodyLines].join('\n');
}

export function formatCsvOutput(
  columns: readonly { key: string; header: string }[],
  rows: readonly Record<string, unknown>[]
): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map((c) => esc(c.key)).join(',')];
  for (const r of rows) {
    lines.push(columns.map((c) => esc(r[c.key])).join(','));
  }
  return lines.join('\n');
}

export function renderOutput(
  data: unknown,
  format: OutputFormat,
  columns?: readonly { key: string; header: string }[]
): string {
  if (format === 'json') {
    return JSON.stringify(data, null, 2);
  }
  if (Array.isArray(data) && columns) {
    if (format === 'csv') {
      return formatCsvOutput(columns, data as Record<string, unknown>[]);
    }
    return formatTable(columns, data as Record<string, unknown>[]);
  }
  return JSON.stringify(data, null, 2);
}

import React from 'react';
import { Download, FileJson, FileText } from 'lucide-react';

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildCsvDocument(headers: readonly string[], rows: Array<Record<string, unknown>>): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function triggerClientDownload(filename: string, content: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const DataExportToolbar: React.FC<{
  filenamePrefix: string;
  headers: string[];
  rows: Array<Record<string, unknown>>;
}> = ({ filenamePrefix, headers, rows }) => {
  return (
    <div style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
      <button
        type="button"
        onClick={() =>
          triggerClientDownload(`${filenamePrefix}.csv`, buildCsvDocument(headers, rows), 'text/csv;charset=utf-8')
        }
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', cursor: 'pointer', fontSize: 12 }}
      >
        <Download size={13} /> Export CSV
      </button>
      <button
        type="button"
        onClick={() =>
          triggerClientDownload(`${filenamePrefix}.json`, JSON.stringify(rows, null, 2), 'application/json')
        }
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', cursor: 'pointer', fontSize: 12 }}
      >
        <FileJson size={13} /> Export JSON
      </button>
      <button
        type="button"
        onClick={() => {
          const mdTable = [
            `| ${headers.join(' | ')} |`,
            `| ${headers.map(() => '---').join(' | ')} |`,
            ...rows.map((r) => `| ${headers.map((h) => String(r[h] ?? '')).join(' | ')} |`),
          ].join('\n');
          triggerClientDownload(`${filenamePrefix}.md`, mdTable, 'text/markdown;charset=utf-8');
        }}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', cursor: 'pointer', fontSize: 12 }}
      >
        <FileText size={13} /> Export Markdown
      </button>
    </div>
  );
};

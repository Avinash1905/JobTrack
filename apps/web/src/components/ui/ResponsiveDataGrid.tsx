import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { DataExportToolbar } from './DataExportToolbar';

export interface DataGridColumn<T> {
  key: keyof T & string;
  label: string;
  sortable?: boolean;
  render?: (row: T) => React.ReactNode;
}

export function ResponsiveDataGrid<T extends Record<string, unknown>>({
  title,
  columns,
  rows,
  exportFilename = 'jobtrack-export',
  pageSize = 10,
}: {
  title: string;
  columns: Array<DataGridColumn<T>>;
  rows: T[];
  exportFilename?: string;
  pageSize?: number;
}) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = !q
      ? rows
      : rows.filter((r) =>
          columns.some((c) => String(r[c.key] ?? '').toLowerCase().includes(q)),
        );

    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === bv) return 0;
      const cmp = String(av ?? '').localeCompare(String(bv ?? ''), undefined, { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <strong style={{ fontSize: 15 }}>{title} ({filteredAndSorted.length})</strong>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, border: '1px solid var(--jt-border, #cbd5e1)', borderRadius: 6, padding: '4px 8px' }}>
            <Search size={13} />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter table..."
              style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 12 }}
            />
          </div>
          <DataExportToolbar
            filenamePrefix={exportFilename}
            headers={columns.map((c) => c.key)}
            rows={filteredAndSorted}
          />
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--jt-border, #e2e8f0)' }}>
              {columns.map((col) => (
                <th key={col.key} style={{ padding: 9 }}>
                  {col.sortable !== false ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, border: 'none', background: 'transparent', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                    >
                      {col.label}
                      {sortKey === col.key ? sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : null}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, idx) => (
              <tr key={idx} style={{ borderBottom: '1px solid var(--jt-border, #e2e8f0)' }}>
                {columns.map((col) => (
                  <td key={col.key} style={{ padding: 9 }}>
                    {col.render ? col.render(row) : String(row[col.key] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'center', fontSize: 12 }}>
          <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
          <span>Page {safePage} / {totalPages}</span>
          <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

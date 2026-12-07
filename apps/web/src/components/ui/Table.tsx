import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

export interface TableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  render: (row: T) => ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  sortBy,
  sortDir,
  onSortChange,
  emptyMessage = 'No records found.',
}: {
  columns: readonly TableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSortChange?: (key: string, nextDir: 'asc' | 'desc') => void;
  emptyMessage?: string;
}) {
  if (rows.length === 0) {
    return (
      <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="jt-table-wrap">
      <table className="jt-table">
        <thead>
          <tr>
            {columns.map((col) => {
              const active = sortBy === col.key;
              return (
                <th key={col.key}>
                  {col.sortable && onSortChange ? (
                    <button
                      type="button"
                      className="jt-btn jt-btn-ghost jt-btn-sm"
                      style={{ padding: 0, fontWeight: 600 }}
                      onClick={() =>
                        onSortChange(col.key, active && sortDir === 'asc' ? 'desc' : 'asc')
                      }
                    >
                      <span>{col.header}</span>
                      {active && (sortDir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((col) => (
                <td key={col.key}>{col.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

'use client';

/**
 * Sync Logs Table Component
 *
 * Displays the history of sync operations between
 * the warehouse system and Odoo.
 */

import { IPaginatedResponse, ISyncLog } from '@/types';

interface SyncLogsTableProps {
  logs: IPaginatedResponse<ISyncLog> | null;
}

export function SyncLogsTable({ logs }: SyncLogsTableProps) {
  const formatDate = (dateStr: string | null): string => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const getStatusBadge = (status: string): string => {
    switch (status) {
      case 'completed':
        return 'badge-success';
      case 'in_progress':
        return 'badge-primary';
      case 'failed':
        return 'badge-danger';
      case 'pending':
        return 'badge-warning';
      default:
        return 'badge-secondary';
    }
  };

  const getDirectionLabel = (direction: string): string => {
    return direction === 'pull' ? '⬇️ Pull from Odoo' : '⬆️ Push to Odoo';
  };

  const getDuration = (start: string | null, end: string | null): string => {
    if (!start || !end) return '—';
    const ms = new Date(end).getTime() - new Date(start).getTime();
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  if (!logs || logs.data.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">🔄</div>
        <div className="empty-state-title">No sync operations yet</div>
        <div className="empty-state-text">
          Sync logs will appear here after you pull from or push to Odoo
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="card-header">
        <div>
          <div className="card-title">Synchronization History</div>
          <div className="card-subtitle">
            Audit trail of all Odoo sync operations
          </div>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Direction</th>
              <th>Status</th>
              <th>Total</th>
              <th>Success</th>
              <th>Errors</th>
              <th>Duration</th>
              <th>Started At</th>
              <th>Completed At</th>
            </tr>
          </thead>
          <tbody>
            {logs.data.map((log) => (
              <tr key={log.id}>
                <td style={{ fontWeight: 500 }}>
                  {getDirectionLabel(log.direction)}
                </td>
                <td>
                  <span className={`badge ${getStatusBadge(log.status)}`}>
                    {log.status.replace('_', ' ')}
                  </span>
                </td>
                <td style={{ fontWeight: 600 }}>{log.totalRecords}</td>
                <td style={{ color: 'var(--color-success)', fontWeight: 600 }}>
                  {log.successCount}
                </td>
                <td
                  style={{
                    color:
                      log.errorCount > 0
                        ? 'var(--color-danger)'
                        : 'var(--color-text-muted)',
                    fontWeight: log.errorCount > 0 ? 600 : 400,
                  }}
                >
                  {log.errorCount}
                </td>
                <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                  {getDuration(log.startedAt, log.completedAt)}
                </td>
                <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                  {formatDate(log.startedAt)}
                </td>
                <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                  {formatDate(log.completedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

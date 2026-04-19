import { Smartphone } from 'lucide-react';
import type { Viewer } from '../types';

interface ViewerListProps {
  viewers: Viewer[];
}

/**
 * Renders the list of currently connected viewers with their connection state.
 */
export function ViewerList({ viewers }: ViewerListProps) {
  return (
    <div className="glass-panel dashboard-card active-viewers">
      <h3>Active Viewers</h3>
      <ul className="viewer-list">
        {viewers.length === 0 ? (
          <li className="empty-state">No viewers connected yet.</li>
        ) : (
          viewers.map(viewer => (
            <li
              key={viewer.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 0',
                borderBottom: '1px solid var(--glass-border)',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
                <Smartphone size={14} color="var(--text-muted)" />
                {viewer.name}
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>#{viewer.id.substring(0, 4)}</span>
              </span>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  color: viewer.state === 'connected' ? 'var(--success-color)' : 'var(--warning-color)',
                }}
              >
                {viewer.state}
              </span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

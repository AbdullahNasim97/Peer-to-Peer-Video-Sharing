import { Power, ScanLine, Users } from 'lucide-react';

interface RoleSelectionProps {
  viewerName: string;
  onViewerNameChange: (name: string) => void;
  onHostClick: () => void;
  onJoinClick: () => void;
  onScanClick: () => void;
}

/**
 * Landing screen where the user picks Host or Viewer role.
 */
export function RoleSelection({ viewerName, onViewerNameChange, onHostClick, onJoinClick, onScanClick }: RoleSelectionProps) {
  return (
    <div className="glass-panel role-selection">
      <h2>Welcome to <span className="text-gradient">LAN Caster</span></h2>
      <p className="subtitle">Peer-to-peer screen sharing over your local network.</p>

      <div className="role-buttons" style={{ flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
        <button className="btn btn-primary btn-large" onClick={onHostClick}>
          <Power size={20} /> Share My Screen
        </button>

        <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '1.5rem', width: '100%' }}>
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Device Name
            </label>
            <input
              type="text"
              value={viewerName}
              onChange={(e) => onViewerNameChange(e.target.value)}
              className="text-input"
              onFocus={(e) => (e.target.style.borderColor = 'var(--accent-color)')}
              onBlur={(e) => (e.target.style.borderColor = 'var(--glass-border)')}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn btn-large" style={{ flex: 1 }} onClick={onJoinClick}>
              <Users size={18} /> Join Stream
            </button>
            <button className="btn btn-large" title="Scan QR to Connect" onClick={onScanClick}>
              <ScanLine size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

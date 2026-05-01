import { Users, X, Circle } from 'lucide-react';

interface PeersPopupProps {
  isOpen: boolean;
  onClose: () => void;
  peers: any[];
  selfId?: string | null;
}

export function PeersPopup({ isOpen, onClose, peers, selfId }: PeersPopupProps) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }} onClick={onClose}>
      <div className="glass-panel modal-content" style={{ maxWidth: '400px', width: '90%' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: 0, fontSize: '1.4rem' }}>
            <Users size={24} className="text-gradient" /> Peers Online
          </h2>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="peer-list-container" style={{ maxHeight: '400px', overflowY: 'auto', paddingRight: '5px' }}>
          {peers.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>No other peers in the lobby.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {peers.map(peer => (
                <li key={peer.id} style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  padding: '12px 16px', 
                  background: 'rgba(255,255,255,0.03)', 
                  borderRadius: '12px',
                  marginBottom: '8px',
                  border: '1px solid var(--glass-border)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ position: 'relative' }}>
                      <div style={{ width: '40px', height: '40px', background: 'rgba(129, 140, 248, 0.1)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                         <Users size={18} color="var(--accent-color)" />
                      </div>
                      <Circle size={10} fill="var(--success-color)" color="var(--success-color)" style={{ position: 'absolute', bottom: 0, right: 0, border: '2px solid var(--bg-secondary)', borderRadius: '50%' }} />
                    </div>
                    <div>
                      <p style={{ margin: 0, fontWeight: 600, fontSize: '0.95rem' }}>
                        {peer.name}{peer.id === selfId ? ' (You)' : ''}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>#{peer.id.slice(0, 6)}</p>
                    </div>
                  </div>
                  <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success-color)', fontSize: '0.7rem' }}>LOBBY</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
           <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
             Total Active: {peers.length}
           </p>
        </div>
      </div>
    </div>
  );
}

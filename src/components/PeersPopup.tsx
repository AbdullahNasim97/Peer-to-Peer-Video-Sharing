import { Users, X, Circle } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface PeersPopupProps {
  isOpen: boolean;
  onClose: () => void;
  peers: any[];
  selfId?: string | null;
}

export function PeersPopup({ isOpen, onClose, peers, selfId }: PeersPopupProps) {
  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }} onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '400px', width: '90%' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '1.15rem' }}>
            <Users size={18} color="var(--brand-light)" /> Connected Peers
          </h2>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="peer-list-container" style={{ maxHeight: '380px', overflowY: 'auto' }}>
          {peers.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0', fontSize: '0.85rem' }}>No other peers in the lobby.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {peers.map(peer => (
                <li key={peer.id} style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  padding: '9px 12px', 
                  background: 'var(--bg-elevated)', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1px solid var(--border-subtle)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ position: 'relative' }}>
                      <div style={{ width: '32px', height: '32px', background: 'var(--brand-tint)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                         <Users size={15} color="var(--brand-light)" />
                      </div>
                      <Circle size={8} fill="var(--live)" color="var(--live)" style={{ position: 'absolute', bottom: -2, right: -2 }} />
                    </div>
                    <div>
                      <p style={{ margin: 0, fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                        {peer.name}{peer.id === selfId ? ' (You)' : ''}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)' }}>#{peer.id.slice(0, 6)}</p>
                    </div>
                  </div>
                  <span className={peer.roomId ? 'badge badge-live' : 'badge'}>
                    {peer.roomId ? 'IN ROOM' : 'LOBBY'}
                  </span>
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

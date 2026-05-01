import { User, Volume2, VolumeX, UserX, Ban, UserPlus, Shield } from 'lucide-react';
import type { RoomParticipant } from '../types';

interface ViewerListProps {
  participants: RoomParticipant[];
  isHost: boolean;
  onKick?: (id: string) => void;
  onBan?: (id: string, duration: number) => void;
  onMute?: (id: string, muted: boolean) => void;
  onInvite?: () => void;
  onlineLobbyUsers?: any[];
  onInviteUser?: (id: string) => void;
  selfId: string | null;
}

/**
 * Renders the list of participants in the room with host controls.
 */
export function ViewerList({ 
  participants, 
  isHost, 
  onKick, 
  onBan, 
  onMute, 
  onInviteUser, 
  onlineLobbyUsers = [],
  selfId
}: ViewerListProps) {
  return (
    <div className="glass-panel dashboard-card active-viewers" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', minHeight: '300px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Room Participants</h3>
        <span className="badge" style={{ background: 'rgba(255,255,255,0.1)' }}>{participants.length}</span>
      </div>

      <ul className="viewer-list" style={{ flex: 1, overflowY: 'auto', listStyle: 'none', padding: 0, margin: 0 }}>
        {participants.map(p => {
          const isSelf = p.id === selfId;
          const statusTags = [];
          if (p.isHost) {
            statusTags.push('Host');
          } else if (isSelf) {
            statusTags.push('You');
          }
          
          const label = statusTags.length > 0 ? ` (${statusTags.join(', ')})` : '';

          return (
            <li
              key={p.id}
              className="participant-item"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 0',
                borderBottom: '1px solid var(--glass-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', opacity: p.status === 'offline' ? 0.5 : 1 }}>
                <div style={{ position: 'relative', padding: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px' }}>
                  <User size={18} color={p.isHost ? 'var(--accent-color)' : 'var(--text-muted)'} />
                  {p.isHost && <Shield size={10} style={{ position: 'absolute', bottom: 0, right: 0 }} color="var(--accent-color)" />}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                    {p.name}{label}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>#{p.id.slice(0, 4)}</span>
                    {p.status === 'offline' && (
                      <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger-color)', fontSize: '0.6rem', padding: '1px 4px' }}>OFFLINE</span>
                    )}
                  </div>
                </div>
              </div>

            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
               {/* Status Icons */}
               <div style={{ display: 'flex', gap: '8px', marginRight: '8px' }}>
                 {p.isMutedByHost ? (
                   <span title="Muted by host"><VolumeX size={14} color="var(--danger-color)" /></span>
                 ) : !p.micEnabled ? (
                   <span title="Mic disabled"><VolumeX size={14} color="var(--text-muted)" /></span>
                 ) : (
                   <Volume2 size={14} color="var(--success-color)" />
                 )}
               </div>

               {/* Admin Controls */}
               {isHost && !p.isHost && (
                 <div className="admin-actions" style={{ display: 'flex', gap: '4px' }}>
                    <button 
                      className="btn btn-icon" 
                      style={{ width: '32px', height: '32px', background: p.isMutedByHost ? 'rgba(239, 68, 68, 0.1)' : 'transparent' }}
                      onClick={() => onMute?.(p.id, !p.isMutedByHost)}
                      title={p.isMutedByHost ? "Unmute" : "Mute"}
                    >
                      {p.isMutedByHost ? <Volume2 size={14} /> : <VolumeX size={14} />}
                    </button>
                    <button 
                      className="btn btn-icon" 
                      style={{ width: '32px', height: '32px', color: 'var(--warning-color)' }}
                      onClick={() => onKick?.(p.id)}
                      title="Kick"
                    >
                      <UserX size={14} />
                    </button>
                    <button 
                      className="btn btn-icon" 
                      style={{ width: '32px', height: '32px', color: 'var(--danger-color)' }}
                      onClick={() => {
                        const mins = prompt('Ban duration in minutes (max 60):', '5');
                        if (mins) onBan?.(p.id, Math.min(60, parseInt(mins)));
                      }}
                      title="Ban"
                    >
                      <Ban size={14} />
                    </button>
                 </div>
               )}
            </div>
          </li>
          );
        })}
      </ul>

      {isHost && onlineLobbyUsers.length > 0 && (
        <div className="lobby-invites" style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
          <h4 style={{ fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '10px' }}>
            Online in Lobby
          </h4>
          <ul style={{ maxHeight: '120px', overflowY: 'auto' }}>
            {onlineLobbyUsers
              .filter(u => !participants.some(p => p.id === u.id))
              .map(u => (
                <li key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0' }}>
                  <span style={{ fontSize: '0.85rem' }}>{u.name}</span>
                  <button 
                    className="btn btn-primary" 
                    style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                    onClick={() => {
                      onInviteUser?.(u.id);
                    }}
                  >
                    <UserPlus size={12} /> Invite
                  </button>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { User, Volume2, VolumeX, UserX, Ban, UserPlus, Shield } from 'lucide-react';
import type { RoomParticipant } from '../types';
import { InputDialogModal } from './InputDialogModal';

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
  const [banModal, setBanModal] = useState<{ isOpen: boolean; targetId: string; name: string } | null>(null);
  return (
    <div className="dashboard-card active-viewers">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: '0.82rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>
          Participants
        </h3>
        <span className="badge">{participants.length}</span>
      </div>

      <ul className="viewer-list" style={{ flex: 1, overflowY: 'auto' }}>
        {participants.map(p => {
          const isSelf = p.id === selfId;
          const isTransmitting = p.micEnabled && !p.isMutedByHost;

          return (
            <li
              key={p.id}
              className="participant-item"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', opacity: p.status === 'offline' ? 0.45 : 1 }}>
                <div style={{ 
                  position: 'relative', 
                  width: '32px', 
                  height: '32px', 
                  background: 'var(--bg-elevated)', 
                  borderRadius: 'var(--radius-md)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  border: isTransmitting ? '2px solid var(--live)' : '1px solid var(--border-subtle)',
                  boxShadow: isTransmitting ? '0 0 8px rgba(16, 185, 129, 0.3)' : 'none',
                  transition: 'all 0.2s ease'
                }}>
                  <User size={15} color={p.isHost ? 'var(--brand-light)' : 'var(--text-secondary)'} />
                  {p.isHost && (
                    <Shield size={9} style={{ position: 'absolute', bottom: -2, right: -2 }} color="var(--brand-light)" />
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {p.name}
                    </span>
                    {p.isHost && <span className="badge" style={{ fontSize: '0.6rem', padding: '0 4px', color: 'var(--brand-light)' }}>HOST</span>}
                    {isSelf && <span className="badge" style={{ fontSize: '0.6rem', padding: '0 4px' }}>YOU</span>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>#{p.id.slice(0, 4)}</span>
                    {p.status === 'offline' && (
                      <span className="badge" style={{ background: 'var(--danger-tint)', color: 'var(--danger)', fontSize: '0.6rem', padding: '0 4px' }}>OFFLINE</span>
                    )}
                  </div>
                </div>
              </div>

            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
               {/* Status Icons */}
               <div style={{ display: 'flex', gap: '6px', marginRight: '4px' }}>
                 {p.isMutedByHost ? (
                   <span title="Muted by host"><VolumeX size={14} color="var(--danger)" /></span>
                 ) : !p.micEnabled ? (
                   <span title="Mic muted"><VolumeX size={14} color="var(--text-muted)" /></span>
                 ) : (
                   <Volume2 size={14} color="var(--live)" />
                 )}
               </div>

               {/* Admin Controls */}
               {isHost && !p.isHost && (
                 <div className="admin-actions">
                    <button 
                      className={`btn btn-icon ${p.isMutedByHost ? 'btn-danger' : ''}`} 
                      style={{ width: '28px', height: '28px' }}
                      onClick={() => onMute?.(p.id, !p.isMutedByHost)}
                      title={p.isMutedByHost ? "Unmute participant" : "Mute participant"}
                    >
                      {p.isMutedByHost ? <VolumeX size={13} /> : <Volume2 size={13} />}
                    </button>
                    <button 
                      className="btn btn-icon" 
                      style={{ width: '28px', height: '28px', color: 'var(--warning)' }}
                      onClick={() => onKick?.(p.id)}
                      title="Kick from room"
                    >
                      <UserX size={13} />
                    </button>
                    <button 
                      className="btn btn-icon" 
                      style={{ width: '28px', height: '28px', color: 'var(--danger)' }}
                      onClick={() => setBanModal({ isOpen: true, targetId: p.id, name: p.name })}
                      title="Ban participant"
                    >
                      <Ban size={13} />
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

      {banModal && (
        <InputDialogModal
          isOpen={banModal.isOpen}
          title={`Ban ${banModal.name}`}
          description="Enter ban duration in minutes (max 60 minutes)."
          defaultValue="5"
          placeholder="Duration in minutes..."
          inputType="number"
          confirmLabel="Apply Ban"
          onConfirm={(mins) => {
            const num = Math.min(60, Math.max(1, parseInt(mins) || 5));
            onBan?.(banModal.targetId, num);
            setBanModal(null);
          }}
          onClose={() => setBanModal(null)}
        />
      )}
    </div>
  );
}

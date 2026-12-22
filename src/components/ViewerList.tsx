import { useState } from 'react';
import { Mic, MicOff, VolumeX, Volume2, UserX, Ban, UserPlus, Check, Crown } from 'lucide-react';
import type { RoomParticipant } from '../types';
import type { LobbyUser } from '../context/SignalingContext';
import { displayName } from '../utils/format';
import { InputDialogModal } from './InputDialogModal';

interface ViewerListProps {
  participants: RoomParticipant[];
  isHost: boolean;
  onKick?: (id: string) => void;
  onBan?: (id: string, duration: number) => void;
  onMute?: (id: string, muted: boolean) => void;
  onlineLobbyUsers?: LobbyUser[];
  onInviteUser?: (id: string) => void;
  selfId: string | null;
  selfPublicId: string | null;
}

/** Stable hue per name, so each person keeps the same avatar colour on every device. */
function nameHue(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function Avatar({ name, size = 'md', speaking = false }: { name: string; size?: 'sm' | 'md'; speaking?: boolean }) {
  return (
    <span
      className={`avatar avatar-${size} ${speaking ? 'is-speaking' : ''}`}
      style={{ '--avatar-hue': nameHue(name) } as React.CSSProperties}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/**
 * Renders the people in the room, host moderation controls, and lobby users the host can invite.
 */
export function ViewerList({
  participants,
  isHost,
  onKick,
  onBan,
  onMute,
  onInviteUser,
  onlineLobbyUsers = [],
  selfId,
  selfPublicId,
}: ViewerListProps) {
  const [banModal, setBanModal] = useState<{ isOpen: boolean; targetId: string; name: string } | null>(null);
  const [invited, setInvited] = useState<Set<string>>(() => new Set());

  const invitableUsers = onlineLobbyUsers.filter(
    (u) => u.id !== selfPublicId && !participants.some((p) => p.publicId === u.id)
  ).map((u) => ({ ...u, name: displayName(u) }));

  // Host first, then you, then everyone else in join order
  const sorted = [...participants].sort((a, b) => {
    const rank = (p: RoomParticipant) => (p.isHost ? 0 : p.id === selfId ? 1 : 2);
    return rank(a) - rank(b);
  });

  return (
    <div className="dashboard-card active-viewers">
      <div className="people-header">
        <h3 className="people-title">People</h3>
        <span className="people-count" aria-label={`${participants.length} in room`}>{participants.length}</span>
      </div>

      <ul className="viewer-list">
        {sorted.map((p) => {
          const isSelf = p.id === selfId;
          const isOffline = p.status === 'offline';
          const isTransmitting = p.micEnabled && !p.isMutedByHost && !isOffline;
          const statusText = isOffline
            ? 'Reconnecting…'
            : p.isMutedByHost
              ? 'Muted by host'
              : p.micEnabled
                ? 'Mic on'
                : 'Mic off';

          return (
            <li key={p.id} className={`participant-item ${isOffline ? 'is-offline' : ''}`}>
              <Avatar name={p.name} speaking={isTransmitting} />

              <div className="participant-text">
                <div className="participant-name-row">
                  <span className="participant-name" title={p.name}>{p.name}</span>
                  {p.isHost && (
                    <span className="role-chip role-host">
                      <Crown size={10} aria-hidden="true" />
                      {isSelf ? 'Host · You' : 'Host'}
                    </span>
                  )}
                  {isSelf && !p.isHost && <span className="role-chip">You</span>}
                </div>
                <span className={`participant-status ${p.isMutedByHost ? 'is-danger' : isTransmitting ? 'is-live' : ''}`}>
                  {isOffline ? null : isTransmitting ? <Mic size={11} aria-hidden="true" /> : <MicOff size={11} aria-hidden="true" />}
                  {statusText}
                </span>
              </div>

              {isHost && !p.isHost && (
                <div className="admin-actions">
                  <button
                    className={`icon-action ${p.isMutedByHost ? 'is-active-danger' : ''}`}
                    onClick={() => onMute?.(p.id, !p.isMutedByHost)}
                    title={p.isMutedByHost ? 'Unmute participant' : 'Mute participant'}
                    aria-label={p.isMutedByHost ? `Unmute ${p.name}` : `Mute ${p.name}`}
                    aria-pressed={p.isMutedByHost}
                  >
                    {p.isMutedByHost ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                  <button
                    className="icon-action is-warning"
                    onClick={() => onKick?.(p.id)}
                    title="Remove from room"
                    aria-label={`Remove ${p.name} from room`}
                  >
                    <UserX size={14} />
                  </button>
                  <button
                    className="icon-action is-danger"
                    onClick={() => setBanModal({ isOpen: true, targetId: p.id, name: p.name })}
                    title="Ban participant"
                    aria-label={`Ban ${p.name}`}
                  >
                    <Ban size={14} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {isHost && (
        <div className="lobby-invites">
          <h4 className="invites-title">Online in lobby</h4>
          {invitableUsers.length === 0 ? (
            <p className="invites-empty">No one else is in the lobby right now.</p>
          ) : (
            <ul className="invite-list">
              {invitableUsers.map((u) => {
                const wasInvited = invited.has(u.id);
                return (
                  <li key={u.id} className="invite-item">
                    <Avatar name={u.name} size="sm" />
                    <span className="invite-name" title={u.name}>{u.name}</span>
                    <button
                      className={`invite-btn ${wasInvited ? 'is-sent' : ''}`}
                      disabled={wasInvited}
                      onClick={() => {
                        onInviteUser?.(u.id);
                        setInvited((prev) => new Set(prev).add(u.id));
                      }}
                      aria-label={wasInvited ? `Invite sent to ${u.name}` : `Invite ${u.name}`}
                    >
                      {wasInvited ? <Check size={12} /> : <UserPlus size={12} />}
                      <span>{wasInvited ? 'Invited' : 'Invite'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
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

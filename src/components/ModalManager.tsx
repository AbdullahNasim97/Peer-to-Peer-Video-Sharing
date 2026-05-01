import { LobbyDrawer } from './LobbyDrawer';
import { PeersPopup } from './PeersPopup';
import { FeaturesModal } from './FeaturesModal';
import { Countdown } from './Countdown';
import type { ChatMessage } from './ChatPanel';

interface ModalManagerProps {
  // Modal states
  isChatOpen: boolean;
  isPeersOpen: boolean;
  isFeaturesOpen: boolean;
  invitation: any | null;
  banInfo: { expiry: number } | null;
  
  // Handlers
  onCloseChat: () => void;
  onClosePeers: () => void;
  onCloseFeatures: () => void;
  onAcceptInvitation: (roomId: string, hasPassword?: boolean) => void;
  onDeclineInvitation: () => void;
  
  // Data
  lobbyChatMessages: ChatMessage[];
  onSendLobbyChat: (txt: string) => void;
  onlineUsers: any[];
  selfId: string | null;
}

export function ModalManager({
  isChatOpen,
  isPeersOpen,
  isFeaturesOpen,
  invitation,
  banInfo,
  onCloseChat,
  onClosePeers,
  onCloseFeatures,
  onAcceptInvitation,
  onDeclineInvitation,
  lobbyChatMessages,
  onSendLobbyChat,
  onlineUsers,
  selfId
}: ModalManagerProps) {
  return (
    <>
      {/* Invitations */}
      {invitation && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content" style={{ textAlign: 'center' }}>
            <h3>Room Invitation</h3>
            <p><strong>{invitation.from}</strong> has invited you to join <strong>{invitation.roomId}</strong>.</p>
            <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
              <button 
                className="btn btn-primary" 
                style={{ flex: 1 }} 
                onClick={() => onAcceptInvitation(invitation.roomId, invitation.hasPassword)}
              >
                Join
              </button>
              <button className="btn" style={{ flex: 1 }} onClick={onDeclineInvitation}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Bans */}
      {banInfo && (
        <div className="modal-overlay" style={{ zIndex: 9999 }}>
          <div className="glass-panel modal-content" style={{ textAlign: 'center', borderColor: 'var(--danger-color)' }}>
            <h2 style={{ color: 'var(--danger-color)' }}>Banned</h2>
            <p>You have been banned from this room.</p>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', margin: '1rem 0' }}>
               <Countdown expiry={banInfo.expiry} onComplete={() => window.location.reload()} />
            </div>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>Go Back</button>
          </div>
        </div>
      )}

      {isChatOpen && (
        <LobbyDrawer 
          isOpen={isChatOpen}
          onClose={onCloseChat}
          messages={lobbyChatMessages}
          onSend={onSendLobbyChat}
        />
      )}

      {isPeersOpen && (
        <PeersPopup 
          isOpen={isPeersOpen}
          onClose={onClosePeers}
          peers={onlineUsers}
          selfId={selfId}
        />
      )}

      {isFeaturesOpen && (
        <FeaturesModal 
          isOpen={isFeaturesOpen}
          onClose={onCloseFeatures}
        />
      )}
    </>
  );
}

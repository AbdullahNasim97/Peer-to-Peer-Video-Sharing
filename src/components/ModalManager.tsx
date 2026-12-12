import { LobbyDrawer } from './LobbyDrawer';
import { PeersPopup } from './PeersPopup';
import { FeaturesModal } from './FeaturesModal';
import { HelpModal } from './HelpModal';
import { Countdown } from './Countdown';
import { SourcePickerModal } from './SourcePickerModal';
import type { ChatMessage } from './ChatPanel';

interface ModalManagerProps {
  // Modal states
  isChatOpen: boolean;
  isPeersOpen: boolean;
  isFeaturesOpen: boolean;
  isHelpOpen: boolean;
  invitation: any | null;
  banInfo: { expiry: number } | null;
  
  // Handlers
  onCloseChat: () => void;
  onClosePeers: () => void;
  onCloseFeatures: () => void;
  onCloseHelp: () => void;
  onAcceptInvitation: (roomId: string, hasPassword?: boolean) => void;
  onDeclineInvitation: () => void;
  
  // Chat Data & Handlers
  chatMessages: ChatMessage[];
  onSendChat: (txt: string) => void;
  chatTitle?: string;
  chatSenderName?: string;
  allowLinks?: boolean;

  // Lobby peers & source picker
  onlineUsers: any[];
  selfId: string | null;
  sourcePicker: { isOpen: boolean; sources: any[]; onSelect: (id: string) => void; onClose: () => void };
}

export function ModalManager({
  isChatOpen,
  isPeersOpen,
  isFeaturesOpen,
  isHelpOpen,
  invitation,
  banInfo,
  onCloseChat,
  onClosePeers,
  onCloseFeatures,
  onCloseHelp,
  onAcceptInvitation,
  onDeclineInvitation,
  chatMessages,
  onSendChat,
  chatTitle,
  chatSenderName,
  allowLinks,
  onlineUsers,
  selfId,
  sourcePicker,
}: ModalManagerProps) {
  return (
    <>
      {/* Invitations */}
      {invitation && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.2rem' }}>Room Invitation</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              <strong>{invitation.from}</strong> has invited you to join <strong>{invitation.roomId}</strong>.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
              <button 
                className="btn btn-primary" 
                style={{ flex: 1 }} 
                onClick={() => onAcceptInvitation(invitation.roomId, invitation.hasPassword)}
              >
                Join Stream
              </button>
              <button className="btn" style={{ flex: 1 }} onClick={onDeclineInvitation}>Decline</button>
            </div>
          </div>
        </div>
      )}

      {/* Bans */}
      {banInfo && (
        <div className="modal-overlay" style={{ zIndex: 9999 }}>
          <div className="modal-content" style={{ textAlign: 'center', borderColor: 'var(--danger)' }}>
            <h2 style={{ color: 'var(--danger)', fontSize: '1.4rem', margin: '0 0 0.5rem 0' }}>Banned from Room</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>You have been temporarily suspended from this session.</p>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', margin: '1rem 0', color: 'var(--danger)' }}>
              <Countdown expiry={banInfo.expiry} onComplete={() => window.location.reload()} />
            </div>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>Return to Lobby</button>
          </div>
        </div>
      )}

      {isChatOpen && (
        <LobbyDrawer 
          isOpen={isChatOpen}
          onClose={onCloseChat}
          messages={chatMessages}
          onSend={onSendChat}
          title={chatTitle}
          senderName={chatSenderName}
          allowLinks={allowLinks}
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

      {isHelpOpen && (
        <HelpModal 
          onClose={onCloseHelp}
        />
      )}

      {/* Screen Source Picker */}
      <SourcePickerModal 
        isOpen={sourcePicker.isOpen}
        onClose={sourcePicker.onClose}
        sources={sourcePicker.sources}
        onSelect={sourcePicker.onSelect}
      />
    </>
  );
}

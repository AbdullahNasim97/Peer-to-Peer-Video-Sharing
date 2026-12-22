import { LobbyDrawer } from './LobbyDrawer';
import { PeersPopup } from './PeersPopup';
import { FeaturesModal } from './FeaturesModal';
import { HelpModal } from './HelpModal';
import { Countdown } from './Countdown';
import { SourcePickerModal } from './SourcePickerModal';
import { Dialog } from './Dialog';
import type { ChatMessage } from '../types';
import type { Invitation, LobbyUser } from '../context/SignalingContext';
import type { CaptureSources } from '../hooks/useLocalMedia';

interface ModalManagerProps {
  // Modal states
  isChatOpen: boolean;
  isPeersOpen: boolean;
  isFeaturesOpen: boolean;
  isHelpOpen: boolean;
  invitation: Invitation | null;
  banInfo: { expiry: number } | null;
  
  // Handlers
  onCloseChat: () => void;
  onClosePeers: () => void;
  onCloseFeatures: () => void;
  onCloseHelp: () => void;
  onAcceptInvitation: (roomId: string) => void;
  onDeclineInvitation: () => void;
  onDismissBan: () => void;
  
  // Chat Data & Handlers
  chatMessages: ChatMessage[];
  onSendChat: (txt: string) => void;
  chatTitle?: string;
  chatSenderName?: string;
  allowLinks?: boolean;

  // Lobby peers & source picker
  onlineUsers: LobbyUser[];
  selfId: string | null;
  sourcePicker: { isOpen: boolean; sources: CaptureSources['sources']; onSelect: (id: string) => void; onClose: () => void };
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
  onDismissBan,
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
        <Dialog
          title="Room invitation"
          onClose={onDeclineInvitation}
          footer={(
            <>
              <button className="btn" onClick={onDeclineInvitation}>Decline</button>
              <button className="btn btn-primary" onClick={() => onAcceptInvitation(invitation.roomId)}>Join</button>
            </>
          )}
        >
          <p className="dialog-text">
            <strong>{invitation.from}</strong> has invited you to join <strong>{invitation.roomId}</strong>.
          </p>
        </Dialog>
      )}

      {/* Bans */}
      {banInfo && (
        <div className="modal-overlay is-top">
          <div className="modal-content ban-card" role="alertdialog" aria-modal="true" aria-labelledby="ban-title">
            <h2 id="ban-title">Banned from this room</h2>
            <p className="dialog-text">The host has blocked you for now. You can try again in:</p>
            <div className="ban-timer">
              <Countdown expiry={banInfo.expiry} onComplete={onDismissBan} />
            </div>
            <button className="btn btn-primary" onClick={onDismissBan} autoFocus>Return to Lobby</button>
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

      {isPeersOpen && <PeersPopup onClose={onClosePeers} peers={onlineUsers} selfId={selfId} />}

      {isFeaturesOpen && <FeaturesModal onClose={onCloseFeatures} />}

      {isHelpOpen && <HelpModal onClose={onCloseHelp} />}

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

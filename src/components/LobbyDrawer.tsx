import { X, MessageSquare } from 'lucide-react';
import { ChatPanel } from './ChatPanel';
import type { ChatMessage } from '../types';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface LobbyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  onSend: (text: string) => void;
  title?: string;
  senderName?: string;
  allowLinks?: boolean;
}

export function LobbyDrawer({
  isOpen,
  onClose,
  messages,
  onSend,
  title = 'Universal Network Chat',
  senderName = 'Lobby',
  allowLinks = true,
}: LobbyDrawerProps) {
  useEscapeKey(onClose, isOpen);

  return (
    <>
      {/* Backdrop */}
      <div 
        className={`drawer-backdrop ${isOpen ? 'open' : ''}`} 
        onClick={onClose}
      />
      
      {/* Side Drawer */}
      <div className={`side-drawer ${isOpen ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-header">
          <h3 className="dialog-title">
            <MessageSquare size={18} aria-hidden="true" />
            {title}
          </h3>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close chat">
            <X size={16} />
          </button>
        </div>
        
        <div className="drawer-content">
          <ChatPanel 
            messages={messages}
            onSend={onSend}
            senderName={senderName}
            allowLinks={allowLinks}
            heading={null}
          />
        </div>
      </div>
    </>
  );
}

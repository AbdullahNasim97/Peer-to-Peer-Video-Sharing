import { X, MessageSquare } from 'lucide-react';
import { ChatPanel } from './ChatPanel';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface LobbyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: any[];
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MessageSquare size={18} color="var(--brand-light)" />
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              {title}
            </h3>
          </div>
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

import { X, MessageSquare } from 'lucide-react';
import { ChatPanel } from './ChatPanel';

interface LobbyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: any[];
  onSend: (text: string) => void;
}

export function LobbyDrawer({ isOpen, onClose, messages, onSend }: LobbyDrawerProps) {
  return (
    <>
      {/* Backdrop */}
      <div 
        className={`drawer-backdrop ${isOpen ? 'open' : ''}`} 
        onClick={onClose}
      />
      
      {/* Side Drawer */}
      <div className={`side-drawer ${isOpen ? 'open' : ''}`}>
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <MessageSquare size={20} className="text-gradient" />
            <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Universal Chat</h3>
          </div>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        
        <div className="drawer-content">
          <ChatPanel 
            messages={messages}
            onSend={onSend}
            senderName="Lobby"
            allowLinks={true}
          />
        </div>
      </div>
    </>
  );
}

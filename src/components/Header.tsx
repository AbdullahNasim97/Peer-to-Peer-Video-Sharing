import { ArrowLeft, Radio, Monitor, Users, MessageSquare, Zap } from 'lucide-react';
import type { Role } from '../types';

interface HeaderProps {
  role: Role;
  onBack?: () => void;
  isHost?: boolean;
  onTogglePeers?: () => void;
  onToggleChat?: () => void;
  onShowFeatures?: () => void;
  isChatOpen?: boolean;
  isPeersOpen?: boolean;
  userName?: string;
  onUpdateName?: (name: string) => void;
}

export function Header({ 
  role, 
  onBack, 
  onTogglePeers, 
  onToggleChat, 
  onShowFeatures,
  isChatOpen,
  isPeersOpen,
  userName,
  onUpdateName
}: HeaderProps) {
  const isActive = role !== 'selection';
  const isLobby = role === 'lobby';

  return (
    <header className="glass-panel header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {isActive && (
          <button className="btn btn-icon" title="Back to Menu" onClick={onBack} style={{ width: '34px', height: '34px' }}>
            <ArrowLeft size={17} />
          </button>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Radio size={24} className="text-gradient" />
          <h1 className="text-gradient" style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>Bridgelet</h1>
        </div>
      </div>

      <nav className="header-nav" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
        {isActive && (
          <>
            <button 
              className={`nav-btn ${isLobby ? 'active' : ''}`} 
              onClick={isLobby ? undefined : onBack}
              title="Browse Rooms"
            >
              <Monitor size={18} />
              <span>Rooms</span>
            </button>

            <button 
              className={`nav-btn ${isPeersOpen ? 'active' : ''}`} 
              onClick={onTogglePeers}
              title="Online Peers"
            >
              <Users size={18} />
              <span>Peers</span>
            </button>

            <button 
              className={`nav-btn ${isChatOpen ? 'active' : ''}`} 
              onClick={onToggleChat}
              title="Universal Chat"
            >
              <MessageSquare size={18} />
              <span>Chat</span>
            </button>

            <div style={{ width: '1px', height: '24px', background: 'var(--glass-border)', margin: '0 5px' }} />

            <button 
              className="nav-btn" 
              onClick={onShowFeatures}
              title="Features"
            >
              <Zap size={18} />
              <span>Features</span>
            </button>

            {userName && (
              <button 
                className="nav-btn" 
                onClick={() => {
                  const newName = prompt('Enter new display name:', userName);
                  if (newName && newName !== userName) onUpdateName?.(newName);
                }}
                title="Change Name"
                style={{ background: 'rgba(129, 140, 248, 0.1)', color: 'var(--accent-color)' }}
              >
                <span>{userName}</span>
              </button>
            )}
          </>
        )}
      </nav>
    </header>
  );
}

import { ArrowLeft, HelpCircle, MessageSquare } from 'lucide-react';
import type { Role } from '../types';

interface HeaderProps {
  role: Role;
  chatCount: number;
  showChat: boolean;
  onBack: () => void;
  onToggleChat: () => void;
  onToggleHelp: () => void;
}

export function Header({ role, chatCount, showChat, onBack, onToggleChat, onToggleHelp }: HeaderProps) {
  const statusLabel = role === 'host' ? 'Broadcasting' : role === 'viewer' ? 'Viewing' : 'Idle';
  const isActive = role !== 'selection';

  return (
    <header className="glass-panel header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {isActive && (
          <button className="btn btn-icon" title="Back to Menu" onClick={onBack} style={{ width: '34px', height: '34px' }}>
            <ArrowLeft size={17} />
          </button>
        )}
        <h1 className="text-gradient">LAN Screen Caster</h1>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div className="status-indicator">
          <span className={`dot ${isActive ? 'online' : 'offline'}`} />
          <span>{statusLabel}</span>
        </div>

        {isActive && (
          <button
            className={`btn btn-icon ${showChat ? 'active' : ''}`}
            title="Toggle Chat"
            onClick={onToggleChat}
            style={{ width: '34px', height: '34px' }}
          >
            <MessageSquare size={17} />
            {chatCount > 0 && <span className="chat-badge">{chatCount}</span>}
          </button>
        )}

        <button className="btn btn-icon" title="Help & Setup Guide" onClick={onToggleHelp} style={{ width: '34px', height: '34px' }}>
          <HelpCircle size={17} />
        </button>
      </div>
    </header>
  );
}

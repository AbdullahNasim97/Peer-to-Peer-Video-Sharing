import { ArrowLeft, Monitor, Users, MessageSquare, Zap, HelpCircle, Edit2, Palette } from 'lucide-react';
import type { Role } from '../types';

interface HeaderProps {
  role: Role;
  onBack?: () => void;
  isHost?: boolean;
  onTogglePeers?: () => void;
  onToggleChat?: () => void;
  onShowFeatures?: () => void;
  onShowHelp?: () => void;
  onEditName?: () => void;
  onOpenTheme?: () => void;
  isChatOpen?: boolean;
  isPeersOpen?: boolean;
  userName?: string;
}

export function Header({ 
  role, 
  onBack, 
  onTogglePeers, 
  onToggleChat, 
  onShowFeatures,
  onShowHelp,
  onEditName,
  onOpenTheme,
  isChatOpen,
  isPeersOpen,
  userName
}: HeaderProps) {
  const isActive = role !== 'selection';
  const isLobby = role === 'lobby';

  return (
    <header className="header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {onBack && (
          <button className="btn btn-icon" title="Leave room" aria-label="Leave room" onClick={onBack} style={{ width: '32px', height: '32px' }}>
            <ArrowLeft size={16} />
          </button>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <img
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt=""
            className="brand-logo"
          />
          <span className="brand-title" style={{ fontSize: '1rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Nearcast
          </span>
          <span className="badge" style={{ fontSize: '0.68rem', padding: '1px 6px', color: 'var(--text-secondary)', background: 'var(--bg-elevated)', border: '1px solid var(--border-default)' }}>
            LAN
          </span>
        </div>
      </div>

      <nav className="header-nav">
        {isActive && (
          <>
            <button 
              className={`nav-btn ${isLobby ? 'active' : ''}`} 
              onClick={isLobby ? undefined : onBack}
              title="Rooms near you"
              aria-label="Rooms"
            >
              <Monitor size={15} />
              <span>Rooms</span>
            </button>

            <button 
              className={`nav-btn ${isPeersOpen ? 'active' : ''}`} 
              onClick={onTogglePeers}
              title="People on your network"
              aria-label="People"
            >
              <Users size={15} />
              <span>People</span>
            </button>

            <button 
              className={`nav-btn ${isChatOpen ? 'active' : ''}`} 
              onClick={onToggleChat}
              title="Chat with everyone on your network"
              aria-label="Chat"
            >
              <MessageSquare size={15} />
              <span>Chat</span>
            </button>

            <div className="nav-divider" />

            <button 
              className="nav-btn" 
              onClick={onShowHelp}
              title="Setup guide"
              aria-label="Help"
            >
              <HelpCircle size={15} />
              <span>Help</span>
            </button>

            <button 
              className="nav-btn" 
              onClick={onShowFeatures}
              title="Features"
              aria-label="Features"
            >
              <Zap size={15} />
              <span>Features</span>
            </button>

            <button 
              className="nav-btn" 
              onClick={onOpenTheme}
              title="Change colours"
            aria-label="Theme"
            >
              <Palette size={15} />
              <span>Theme</span>
            </button>

            {userName && (
              <button
                className="user-chip"
                onClick={onEditName}
                title={`${userName}: click to rename yourself`}
                aria-label={`Rename yourself (currently ${userName})`}
              >
                <span className="user-avatar" aria-hidden="true">{userName.trim().charAt(0).toUpperCase() || '?'}</span>
                <span className="header-user-name">{userName}</span>
                <Edit2 size={11} className="edit-icon" color="var(--text-muted)" />
              </button>
            )}
          </>
        )}
        {!isActive && onOpenTheme && (
          <button 
            className="nav-btn" 
            onClick={onOpenTheme}
            title="Change colours"
            aria-label="Theme"
          >
            <Palette size={15} />
            <span>Theme</span>
          </button>
        )}
      </nav>
    </header>
  );
}

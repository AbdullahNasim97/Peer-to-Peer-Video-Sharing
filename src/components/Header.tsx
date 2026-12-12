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
        {isActive && (
          <button className="btn btn-icon" title="Back" onClick={onBack} style={{ width: '32px', height: '32px' }}>
            <ArrowLeft size={16} />
          </button>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <img 
            src="/logo.png" 
            alt="Fluxcast" 
            style={{ width: '24px', height: '24px', borderRadius: '5px', objectFit: 'cover' }} 
          />
          <span className="brand-title" style={{ fontSize: '1rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Fluxcast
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
              title="Browse Rooms"
            >
              <Monitor size={15} />
              <span>Rooms</span>
            </button>

            <button 
              className={`nav-btn ${isPeersOpen ? 'active' : ''}`} 
              onClick={onTogglePeers}
              title="Connected LAN Peers"
            >
              <Users size={15} />
              <span>Peers</span>
            </button>

            <button 
              className={`nav-btn ${isChatOpen ? 'active' : ''}`} 
              onClick={onToggleChat}
              title="Network Chat"
            >
              <MessageSquare size={15} />
              <span>Chat</span>
            </button>

            <div style={{ width: '1px', height: '18px', background: 'var(--border-subtle)', margin: '0 4px' }} />

            <button 
              className="nav-btn" 
              onClick={onShowHelp}
              title="Setup Guide & Tips"
            >
              <HelpCircle size={15} />
              <span>Help</span>
            </button>

            <button 
              className="nav-btn" 
              onClick={onShowFeatures}
              title="Features"
            >
              <Zap size={15} />
              <span>Features</span>
            </button>

            <button 
              className="nav-btn" 
              onClick={onOpenTheme}
              title="Change Visual Theme"
            >
              <Palette size={15} />
              <span>Theme</span>
            </button>

            {userName && (
              <button 
                className="btn" 
                onClick={onEditName}
                title="Click to rename yourself"
                style={{ 
                  padding: '5px 10px', 
                  fontSize: '0.8rem', 
                  background: 'var(--bg-elevated)', 
                  borderColor: 'var(--border-default)',
                  gap: '6px'
                }}
              >
                <span>{userName}</span>
                <Edit2 size={11} color="var(--text-muted)" />
              </button>
            )}
          </>
        )}
        {!isActive && onOpenTheme && (
          <button 
            className="nav-btn" 
            onClick={onOpenTheme}
            title="Change Visual Theme"
          >
            <Palette size={15} />
            <span>Theme</span>
          </button>
        )}
      </nav>
    </header>
  );
}

import React, { useState, type ReactNode } from 'react';
import { MessageSquare, Users, Copy, Check } from 'lucide-react';
import { VideoPlayer } from './VideoPlayer';
import { ViewerList } from './ViewerList';
import { StreamSidebar } from './StreamSidebar';
import { useRoomData, useRoomChat } from '../context/RoomContext';
import { useSignaling } from '../context/SignalingContext';
import { useNotification } from '../context/NotificationContext';

interface RoomLayoutProps {
  userName: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  stream?: MediaStream | null;
  isHost: boolean;
  hasStream: boolean;
  scaleMode: 'fit' | 'fill' | 'stretch';
  showStats: boolean;
  onScaleCycle: () => void;
  onToggleStats: () => void;
  onPlaceholderClick?: () => void;
  actions: ReactNode;
  adminPanel?: ReactNode;
  isStartingBroadcast?: boolean;
  isAudioMuted?: boolean;
  onToggleAudioMute?: () => void;
}

export function RoomLayout({
  userName,
  videoRef,
  stream,
  isHost,
  hasStream,
  scaleMode,
  showStats,
  onScaleCycle,
  onToggleStats,
  onPlaceholderClick,
  actions,
  adminPanel,
  isStartingBroadcast = false,
  isAudioMuted = false,
  onToggleAudioMute,
}: RoomLayoutProps) {
  const [mobileTab, setMobileTab] = useState<'chat' | 'viewers'>('chat');
  const [copied, setCopied] = useState(false);

  // Consumes only data and chat contexts — isolated from 1Hz stats re-render storms
  const {
    roomState,
    kickUser,
    banUser,
    muteUser,
    inviteUser,
    selfId,
  } = useRoomData();

  const { chatMessages, sendMessage } = useRoomChat();
  const { lobbyState } = useSignaling();
  const { notify } = useNotification();

  if (!roomState) return null;

  const copyRoomName = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(roomState.id);
      ok = true;
    } catch {
      // navigator.clipboard is missing on plain-HTTP LAN addresses; fall back to execCommand
      const ta = document.createElement('textarea');
      ta.value = roomState.id;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } else {
      notify('Could not copy. The room name is shown in the bar.', 'warning');
    }
  };

  return (
    <div className="host-dashboard with-sidebar">
      {/* ── Left: Video + Controls ── */}
      <div className={`dashboard-card video-preview ${hasStream ? 'no-padding' : ''}`}>
        <VideoPlayer
          videoRef={videoRef}
          stream={stream}
          hasStream={hasStream}
          isHost={isHost}
          muted={isHost ? true : isAudioMuted} // Local echo suppression for host, dynamic mute state for viewer
          scaleMode={scaleMode}
          showStats={showStats}
          onScaleCycle={onScaleCycle}
          onToggleStats={onToggleStats}
          onPlaceholderClick={onPlaceholderClick}
          isStartingBroadcast={isStartingBroadcast}
          isAudioMuted={isAudioMuted}
          onToggleAudioMute={onToggleAudioMute}
        />

        <div className="bottom-controls">
          <div className="action-buttons">
            {actions}
          </div>

          <button
            type="button"
            className={`room-info ${copied ? 'is-copied' : ''}`}
            onClick={copyRoomName}
            title="Copy room name"
            aria-label={copied ? 'Room name copied' : `Copy room name ${roomState.id}`}
          >
            <span className="room-info-label">Room</span>
            <span className="room-info-name">{roomState.id}</span>
            {copied ? <Check size={13} className="room-info-icon" /> : <Copy size={13} className="room-info-icon" />}
          </button>
        </div>

        {adminPanel}
      </div>

      {/* ── Mobile Segmented Tab Bar (Visible on mobile screens) ── */}
      <div className="mobile-tab-bar">
        <button
          className={`mobile-tab-btn ${mobileTab === 'chat' ? 'active' : ''}`}
          onClick={() => setMobileTab('chat')}
        >
          <MessageSquare size={14} />
          <span>Chat{chatMessages.length > 0 ? ` (${chatMessages.length})` : ''}</span>
        </button>
        <button
          className={`mobile-tab-btn ${mobileTab === 'viewers' ? 'active' : ''}`}
          onClick={() => setMobileTab('viewers')}
        >
          <Users size={14} />
          <span>People ({roomState.participants.length})</span>
        </button>
      </div>

      {/* ── Right: Sidebar ── */}
      <div className={`room-sidebar ${mobileTab === 'chat' ? 'show-chat' : 'show-viewers'}`}>

        <div className={`sidebar-section viewers-section ${mobileTab === 'viewers' ? 'visible' : ''}`}>
          <ViewerList
            participants={roomState.participants}
            isHost={isHost}
            onKick={kickUser}
            onBan={banUser}
            onMute={muteUser}
            onInviteUser={inviteUser}
            onlineLobbyUsers={lobbyState.onlineUsers}
            selfId={selfId}
          />
        </div>

        <div className={`sidebar-section chat-section ${mobileTab === 'chat' ? 'visible' : ''}`}>
          <StreamSidebar
            chatMessages={chatMessages}
            senderName={userName}
            showStats={showStats}
            onSend={(txt) => sendMessage(txt, userName)}
            allowLinks={roomState.settings.allowChatLinks}
          />
        </div>
      </div>
    </div>
  );
}

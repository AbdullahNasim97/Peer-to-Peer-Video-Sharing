import React, { useState, type ReactNode } from 'react';
import { MessageSquare, Users } from 'lucide-react';
import { VideoPlayer } from './VideoPlayer';
import { ViewerList } from './ViewerList';
import { StreamSidebar } from './StreamSidebar';
import { useRoomData, useRoomChat } from '../context/RoomContext';
import { useSignaling } from '../context/SignalingContext';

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

  if (!roomState) return null;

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
          <div className="action-buttons" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {actions}
          </div>

          <div className="room-info" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Room</span>
            <span className="badge" style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}>{roomState.id}</span>
          </div>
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
          <span>Chat ({chatMessages.length})</span>
        </button>
        <button
          className={`mobile-tab-btn ${mobileTab === 'viewers' ? 'active' : ''}`}
          onClick={() => setMobileTab('viewers')}
        >
          <Users size={14} />
          <span>Viewers ({roomState.participants.length})</span>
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

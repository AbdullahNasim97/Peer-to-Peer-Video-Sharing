import React, { type ReactNode } from 'react';
import { VideoPlayer } from './VideoPlayer';
import { ViewerList } from './ViewerList';
import { StreamSidebar } from './StreamSidebar';
import { useRoom } from '../context/RoomContext';
import { useSignaling } from '../context/SignalingContext';

interface RoomLayoutProps {
  userName: string;
  videoRef: React.RefObject<HTMLVideoElement>;
  isHost: boolean;
  hasStream: boolean;
  scaleMode: 'fit' | 'fill' | 'stretch';
  showStats: boolean;
  onScaleCycle: () => void;
  onToggleStats: () => void;
  onPlaceholderClick?: () => void;
  actions: ReactNode;
  adminPanel?: ReactNode;
}

export function RoomLayout({
  userName,
  videoRef,
  isHost,
  hasStream,
  scaleMode,
  showStats,
  onScaleCycle,
  onToggleStats,
  onPlaceholderClick,
  actions,
  adminPanel
}: RoomLayoutProps) {
  const { 
    roomState, 
    chatMessages, 
    stats, 
    statsHistory, 
    sendMessage, 
    kickUser, 
    banUser, 
    muteUser, 
    inviteUser,
    selfId
  } = useRoom();

  const { lobbyState } = useSignaling();

  if (!roomState) return null;

  return (
    <div className="host-dashboard with-sidebar">
      {/* ── Left: Video + Controls ── */}
      <div className={`glass-panel dashboard-card video-preview ${hasStream ? 'no-padding' : ''}`}>
        <VideoPlayer
          videoRef={videoRef}
          hasStream={hasStream}
          isHost={isHost}
          muted={isHost} // Local echo suppression
          scaleMode={scaleMode}
          showStats={showStats}
          stats={stats}
          onScaleCycle={onScaleCycle}
          onToggleStats={onToggleStats}
          onPlaceholderClick={onPlaceholderClick}
        />

        <div className="bottom-controls" style={{ padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="action-buttons" style={{ display: 'flex', gap: '10px' }}>
            {actions}
          </div>

          <div className="room-info" style={{ textAlign: 'right' }}>
             <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.6 }}>Room ID</p>
             <p style={{ margin: 0, fontWeight: 'bold' }}>{roomState.id}</p>
          </div>
        </div>

        {adminPanel}
      </div>

      {/* ── Right: Sidebar ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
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
        
        <StreamSidebar
          chatMessages={chatMessages}
          senderName={userName}
          statsHistory={statsHistory}
          showStats={showStats}
          onSend={(txt) => sendMessage(txt, userName)}
          allowLinks={roomState.settings.allowChatLinks}
        />
      </div>
    </div>
  );
}

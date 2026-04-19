import { VideoPlayer } from '../components/VideoPlayer';
import { StreamSidebar } from '../components/StreamSidebar';
import type { ChatMessage } from '../components/ChatPanel';
import type { ScaleMode, StreamStats, StatsHistory } from '../types';

interface ViewerDashboardProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  remoteStream: MediaStream | null;
  connectionStatus: string;
  hostId: string | null;
  viewerName: string;
  showChat: boolean;

  // Stats/display
  showStats: boolean;
  scaleMode: ScaleMode;
  stats: StreamStats | null;
  statsHistory: StatsHistory;

  // Chat
  chatMessages: ChatMessage[];
  senderName: string;

  // Callbacks
  onScaleCycle: () => void;
  onToggleStats: () => void;
  onSendMessage: (text: string) => void;
}

const STATUS_LABELS: Record<string, string> = {
  disconnected: 'Not connected',
  connected: 'Socket connected, waiting…',
  requesting: 'Requesting stream from host…',
  approved: 'Approved — setting up stream…',
};

const STATUS_COLORS: Record<string, string> = {
  streaming: 'var(--success-color)',
  approved: 'var(--warning-color)',
};

/**
 * Viewer page — video + connection status bar + optional sidebar.
 * Zero business logic — all state flows in as props.
 */
export function ViewerDashboard({
  videoRef, remoteStream, connectionStatus, hostId, viewerName, showChat,
  showStats, scaleMode, stats, statsHistory,
  chatMessages, senderName,
  onScaleCycle, onToggleStats, onSendMessage,
}: ViewerDashboardProps) {
  const statusLabel = connectionStatus === 'streaming'
    ? `Streaming from Host ${hostId ? '#' + hostId.substring(0, 4) : ''}`
    : STATUS_LABELS[connectionStatus] ?? connectionStatus;

  const dotColor = STATUS_COLORS[connectionStatus] ?? 'var(--danger-color)';

  return (
    <div className={`viewer-dashboard ${showChat ? 'with-sidebar' : ''}`}>
      {/* ── Main video column ── */}
      <div className="viewer-main">
        {/* Status Bar */}
        <div
          className="glass-panel"
          style={{ padding: '12px 20px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="dot" style={{ background: dotColor }} />
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{statusLabel}</span>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{viewerName}</span>
        </div>

        {/* Video */}
        <div className={`glass-panel dashboard-card video-preview ${remoteStream ? 'no-padding' : ''}`} style={{ flex: 1 }}>
          <VideoPlayer
            videoRef={videoRef}
            hasStream={!!remoteStream}
            isHost={false}
            muted={false}
            scaleMode={scaleMode}
            showStats={showStats}
            stats={stats}
            onScaleCycle={onScaleCycle}
            onToggleStats={onToggleStats}
          />
        </div>
      </div>

      {/* ── Sidebar ── */}
      {showChat && (
        <StreamSidebar
          chatMessages={chatMessages}
          senderName={senderName}
          statsHistory={statsHistory}
          showStats={showStats}
          onSend={onSendMessage}
        />
      )}
    </div>
  );
}

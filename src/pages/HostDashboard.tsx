import { Monitor, Zap } from 'lucide-react';
import { VideoPlayer } from '../components/VideoPlayer';
import { ViewerList } from '../components/ViewerList';
import { QrCodeCard } from '../components/QrCodeCard';
import { StreamSidebar } from '../components/StreamSidebar';
import type { ChatMessage } from '../components/ChatPanel';
import type { ScaleMode, StreamStats, StatsHistory, Viewer } from '../types';

interface HostDashboardProps {
  // Stream
  videoRef: React.RefObject<HTMLVideoElement | null>;
  localStream: MediaStream | null;
  viewers: Viewer[];
  joinUrl: string | null;

  // Controls
  resolution: number;
  fps: number;
  preferredCodec: string;
  privacyMode: boolean;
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
  onStartBroadcast: () => void;
  onStopBroadcast: () => void;
  onResolutionChange: (v: number) => void;
  onFpsChange: (v: number) => void;
  onCodecChange: (v: string) => void;
  onPrivacyChange: (v: boolean) => void;
  onScaleCycle: () => void;
  onToggleStats: () => void;
  onSendMessage: (text: string) => void;
}

/**
 * Host page — orchestrates the video preview, stream controls, viewers list, QR panel and sidebar.
 * Does NOT contain any business logic; every action is a callback prop.
 */
export function HostDashboard({
  videoRef, localStream, viewers, joinUrl,
  resolution, fps, preferredCodec, privacyMode, showChat,
  showStats, scaleMode, stats, statsHistory,
  chatMessages, senderName,
  onStartBroadcast, onStopBroadcast,
  onResolutionChange, onFpsChange, onCodecChange, onPrivacyChange,
  onScaleCycle, onToggleStats, onSendMessage,
}: HostDashboardProps) {
  return (
    <div className={`host-dashboard ${showChat ? 'with-sidebar' : ''}`}>
      {/* ── Left: Video + Controls ── */}
      <div className={`glass-panel dashboard-card video-preview ${localStream ? 'no-padding' : ''}`}>
        <VideoPlayer
          videoRef={videoRef}
          hasStream={!!localStream}
          isHost
          muted
          scaleMode={scaleMode}
          showStats={showStats}
          stats={stats}
          onScaleCycle={onScaleCycle}
          onToggleStats={onToggleStats}
          onPlaceholderClick={onStartBroadcast}
        />

        {/* Stream Quality Controls */}
        <div
          className="controls"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', padding: localStream ? '1rem 1.5rem' : '1rem 0 0' }}
        >
          <div className="control-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label>Resolution</label>
            <select value={resolution} onChange={(e) => onResolutionChange(Number(e.target.value))} className="dropdown-select">
              <option value={480}>480p</option>
              <option value={720}>720p HD</option>
              <option value={1080}>1080p FHD</option>
              <option value={2160}>4K UHD</option>
            </select>
          </div>
          <div className="control-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label>Frame Rate</label>
            <select value={fps} onChange={(e) => onFpsChange(Number(e.target.value))} className="dropdown-select">
              <option value={15}>15 FPS</option>
              <option value={30}>30 FPS</option>
              <option value={60}>60 FPS</option>
            </select>
          </div>
          <div className="control-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label>Encoder</label>
            <select value={preferredCodec} onChange={(e) => onCodecChange(e.target.value)} className="dropdown-select">
              <option value="auto">Auto (Best)</option>
              <option value="H264">H.264</option>
              <option value="VP9">VP9</option>
              <option value="VP8">VP8</option>
              <option value="AV1">AV1</option>
              <option value="HEVC">HEVC</option>
            </select>
          </div>
        </div>

        {/* Broadcast Actions */}
        <div className="controls" style={{ padding: localStream ? '0 1.5rem 1.5rem' : undefined, borderTop: 'none' }}>
          {!localStream ? (
            <button className="btn btn-primary" onClick={onStartBroadcast}>
              <Zap size={16} /> Start Broadcast
            </button>
          ) : (
            <>
              <button className="btn btn-primary" onClick={onStartBroadcast} style={{ marginRight: '10px' }}>
                <Monitor size={16} /> Change Screen
              </button>
              <button className="btn btn-danger" onClick={onStopBroadcast}>Stop Sharing</button>
            </>
          )}
          <div className="toggle-wrapper" style={{ marginLeft: 'auto' }}>
            <label className="switch">
              <input type="checkbox" checked={privacyMode} onChange={(e) => onPrivacyChange(e.target.checked)} />
              <span className="slider round" />
            </label>
            <span>Privacy {privacyMode ? 'ON' : 'OFF'}</span>
          </div>
        </div>
      </div>

      {/* ── Right: Viewers, QR, Sidebar ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <ViewerList viewers={viewers} />
        {joinUrl && <QrCodeCard joinUrl={joinUrl} />}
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
    </div>
  );
}

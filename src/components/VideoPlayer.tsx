import { BarChart2, Expand, Maximize2, Monitor, Search } from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';
import { StatsOverlay } from './StatsOverlay';
import type { ScaleMode, StreamStats } from '../types';

interface VideoPlayerProps {
  /** The <video> ref managed by useWebRTC */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Whether there is an active stream to show */
  hasStream: boolean;
  isHost: boolean;
  muted?: boolean;
  scaleMode: ScaleMode;
  showStats: boolean;
  stats: StreamStats | null;
  onScaleCycle: () => void;
  onToggleStats: () => void;
  /** Called when placeholder is clicked (host only) */
  onPlaceholderClick?: () => void;
}

const CONTAINER_ID = 'video-container';

/**
 * Wraps the <video> element with overlay controls and stats.
 * Used by both HostDashboard and ViewerDashboard.
 */
export function VideoPlayer({
  videoRef,
  hasStream,
  isHost,
  muted = false,
  scaleMode,
  showStats,
  stats,
  onScaleCycle,
  onToggleStats,
  onPlaceholderClick,
}: VideoPlayerProps) {
  const { toggleFullscreen } = useFullscreen(CONTAINER_ID);

  const scaleTitles: Record<ScaleMode, string> = {
    fit: 'Zoom to Fill',
    fill: 'Stretch to Fill',
    stretch: 'Fit to Screen',
  };

  const ScaleIcon = scaleMode === 'fit' ? Monitor : scaleMode === 'fill' ? Search : Expand;

  return (
    <div
      className={`video-placeholder ${hasStream ? 'active-video' : ''}`}
      id={CONTAINER_ID}
      style={{ border: hasStream ? 'none' : undefined }}
    >
      {hasStream ? (
        <div className="video-container">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={muted}
            className={`video-player scale-${scaleMode}`}
          />

          {showStats && stats && <StatsOverlay stats={stats} isHost={isHost} />}

          <div className="player-controls">
            <button className="btn btn-icon" title={scaleTitles[scaleMode]} onClick={onScaleCycle}>
              <ScaleIcon size={18} />
            </button>
            <button className="btn btn-icon" title="Toggle Stats" onClick={onToggleStats}>
              <BarChart2 size={18} color={showStats ? 'var(--accent-color)' : 'currentColor'} />
            </button>
            <button className="btn btn-icon" title="Fullscreen" onClick={toggleFullscreen}>
              <Maximize2 size={18} />
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}
          onClick={onPlaceholderClick}
        >
          <Monitor size={48} color="var(--text-muted)" strokeWidth={1} />
          <span className="placeholder-text">
            {isHost ? 'Click to Select Screen' : 'Waiting for host to share screen…'}
          </span>
          {!isHost && <div className="spinner" />}
        </div>
      )}
    </div>
  );
}

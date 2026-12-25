import { useEffect, useState } from 'react';
import { BarChart2, Expand, Maximize2, Monitor, Search, Radio, VolumeX } from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';
import { StatsOverlay } from './StatsOverlay';
import { useStreamStats } from '../lib/statsStore';
import type { ScaleMode, StreamStats } from '../types';

interface VideoPlayerProps {
  /** The <video> ref managed by room pages */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Direct active media stream */
  stream?: MediaStream | null;
  /** Whether there is an active stream to show */
  hasStream: boolean;
  /** Someone is sharing, even if the picture has not arrived yet. */
  isBroadcasting?: boolean;
  isHost: boolean;
  muted?: boolean;
  scaleMode: ScaleMode;
  showStats: boolean;
  stats?: StreamStats | null;
  onScaleCycle: () => void;
  onToggleStats: () => void;
  /** Called when placeholder is clicked (host only) */
  onPlaceholderClick?: () => void;
  isStartingBroadcast?: boolean;
  isAudioMuted?: boolean;
  onToggleAudioMute?: () => void;
  /** The browser refused to play with sound; the video now plays muted. */
  onAutoplayBlocked?: () => void;
}

const CONTAINER_ID = 'video-container';

function DockResolution({ fallbackRes }: { fallbackRes?: string }) {
  const { stats } = useStreamStats();
  const res = fallbackRes || stats?.res;
  if (!res || res === '0x0') return null;
  return (
    <span className="dock-res">
      {res}
    </span>
  );
}

/**
 * Wraps the <video> element with overlay controls and stats.
 * Used by both HostRoom and ViewerRoom.
 */
export function VideoPlayer({
  videoRef,
  stream,
  hasStream,
  isBroadcasting = false,
  isHost,
  muted = false,
  scaleMode,
  showStats,
  stats,
  onScaleCycle,
  onToggleStats,
  onPlaceholderClick,
  isStartingBroadcast = false,
  isAudioMuted = false,
  onToggleAudioMute,
  onAutoplayBlocked,
}: VideoPlayerProps) {
  const { toggleFullscreen } = useFullscreen(CONTAINER_ID);

  // Which stream has shown its first frame; until then the player says it is loading.
  const [shown, setShown] = useState<MediaStream | null>(null);
  const isLoading = hasStream ? shown !== stream : isBroadcasting && !isHost;

  // Directly and reliably bind stream to video element whenever stream changes or video mounts
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      video.muted = muted;
      video.play().catch((err) => {
        if (!muted && err.name === 'NotAllowedError') {
          video.muted = true;
          onAutoplayBlocked?.();
          video.play().catch(() => {});
        }
      });
    } else {
      video.srcObject = null;
    }
  }, [videoRef, stream, hasStream, muted, onAutoplayBlocked]);

  const scaleTitles: Record<ScaleMode, string> = {
    fit: 'Size: show everything',
    fill: 'Size: fill, edges may be cut',
    stretch: 'Size: stretch',
  };

  const ScaleIcon = scaleMode === 'fit' ? Monitor : scaleMode === 'fill' ? Search : Expand;

  return (
    <div
      className={`video-placeholder ${hasStream ? 'active-video' : ''}`}
      id={CONTAINER_ID}
    >
      {hasStream ? (
        <div
          className="video-container"
          onClick={() => {
            if (!isHost && isAudioMuted) {
              onToggleAudioMute?.();
            }
          }}
        >
          <video
            ref={(el) => {
              if (videoRef) {
                (videoRef as React.MutableRefObject<HTMLVideoElement | null>).current = el;
              }
              if (el && stream && el.srcObject !== stream) {
                el.srcObject = stream;
                el.muted = muted;
                el.play().catch(() => {});
              }
            }}
            autoPlay
            playsInline
            muted={muted}
            onLoadedMetadata={(e) => {
              (e.target as HTMLVideoElement).play().catch(() => {});
            }}
            onLoadedData={() => setShown(stream ?? null)}
            onCanPlay={(e) => {
              (e.target as HTMLVideoElement).play().catch(() => {});
            }}
            className={`video-player scale-${scaleMode}`}
          />

          {isLoading && !isHost && (
            <div className="video-loading skeleton-block" role="status">
              <span className="loading-label"><span className="spinner" aria-hidden="true" />Loading the picture…</span>
            </div>
          )}

          {showStats && <StatsOverlay stats={stats} isHost={isHost} />}

          {/* Interactive Tap-to-Unmute Banner */}
          {!isHost && hasStream && isAudioMuted && (
            <div
              className="unmute-audio-banner"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAudioMute?.();
              }}
              title="Turn sound on"
            >
              <VolumeX size={15} color="var(--brand-light)" />
              <span>Sound is off. Click to listen</span>
            </div>
          )}

          {/* Anchored Controller Dock */}
          <div className="player-controls">
            <div className="dock-status">
              <span className="badge badge-live">
                {isHost ? 'SHARING' : 'LIVE'}
              </span>
              <DockResolution fallbackRes={stats?.res} />
            </div>

            <span className="dock-divider" />

            <button className="btn btn-icon" title={scaleTitles[scaleMode]} aria-label={scaleTitles[scaleMode]} onClick={onScaleCycle}>
              <ScaleIcon size={16} />
            </button>
            <button 
              className="btn btn-icon" 
              title="Show quality details" aria-label="Show quality details"
              aria-pressed={showStats}
              onClick={onToggleStats}
            >
              <BarChart2 size={16} />
            </button>
            <button className="btn btn-icon" title="Full screen" aria-label="Full screen" onClick={toggleFullscreen}>
              <Maximize2 size={16} />
            </button>
          </div>
        </div>
      ) : (
        isLoading ? (
        <div className="video-loading skeleton-block" role="status">
          <span className="loading-label"><span className="spinner" aria-hidden="true" />Loading the picture…</span>
        </div>
        ) : (
        <div className="placeholder-inner">
          <div className="placeholder-icon">
            {isHost ? (
              <Radio size={28} color="var(--brand-light)" />
            ) : (
              <Monitor size={28} color="var(--text-muted)" />
            )}
          </div>

          <div>
            <p className="placeholder-title">
              {isHost ? 'Ready to share' : 'Waiting for the host'}
            </p>
            <p className="placeholder-desc">
              {isHost 
                ? (isStartingBroadcast ? 'Opening the screen list…' : 'Choose a screen or a window to show') 
                : 'The picture appears here when they start sharing'}
            </p>
          </div>

          {isHost ? (
            <button
              className="btn btn-primary"
              onClick={(e) => {
                e.stopPropagation();
                if (!isStartingBroadcast) {
                  onPlaceholderClick?.();
                }
              }}
              disabled={isStartingBroadcast}
            >
              <Monitor size={15} />
              <span>{isStartingBroadcast ? 'Opening…' : 'Choose What to Share'}</span>
            </button>
          ) : (
            <div className="spinner" role="status" aria-label="Waiting for the host" />
          )}
        </div>
        )
      )}
    </div>
  );
}

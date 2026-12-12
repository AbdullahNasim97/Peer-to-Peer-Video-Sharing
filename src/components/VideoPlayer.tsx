import { useEffect } from 'react';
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
}

const CONTAINER_ID = 'video-container';

function DockResolution({ fallbackRes }: { fallbackRes?: string }) {
  const { stats } = useStreamStats();
  const res = fallbackRes || stats?.res;
  if (!res || res === '0x0') return null;
  return (
    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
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
}: VideoPlayerProps) {
  const { toggleFullscreen } = useFullscreen(CONTAINER_ID);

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
          onToggleAudioMute?.();
          video.play().catch(() => {});
        }
      });
    } else {
      video.srcObject = null;
    }
  }, [stream, hasStream, muted, onToggleAudioMute]);

  const scaleTitles: Record<ScaleMode, string> = {
    fit: 'Scale: Fit to Screen',
    fill: 'Scale: Zoom to Fill',
    stretch: 'Scale: Stretch to Fill',
  };

  const ScaleIcon = scaleMode === 'fit' ? Monitor : scaleMode === 'fill' ? Search : Expand;

  return (
    <div
      className={`video-placeholder ${hasStream ? 'active-video' : ''}`}
      id={CONTAINER_ID}
      style={{ border: hasStream ? 'none' : undefined }}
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
            onCanPlay={(e) => {
              (e.target as HTMLVideoElement).play().catch(() => {});
            }}
            className={`video-player scale-${scaleMode}`}
          />

          {showStats && <StatsOverlay stats={stats} isHost={isHost} />}

          {/* Interactive Tap-to-Unmute Banner */}
          {!isHost && hasStream && isAudioMuted && (
            <div
              className="unmute-audio-banner"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAudioMute?.();
              }}
              title="Click to unmute live stream audio"
            >
              <VolumeX size={15} color="var(--brand-light)" />
              <span>Audio Muted (Browser Autoplay) • Click to Listen</span>
            </div>
          )}

          {/* Anchored Controller Dock */}
          <div className="player-controls">
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 6px' }}>
              <span className="badge badge-live" style={{ fontSize: '0.65rem' }}>
                {isHost ? 'BROADCASTING' : 'STREAM'}
              </span>
              <DockResolution fallbackRes={stats?.res} />
            </div>

            <div style={{ width: '1px', height: '16px', background: 'var(--border-default)', margin: '0 2px' }} />

            <button className="btn btn-icon" title={scaleTitles[scaleMode]} onClick={onScaleCycle}>
              <ScaleIcon size={16} />
            </button>
            <button 
              className="btn btn-icon" 
              title="Toggle Stats HUD (Parsec telemetry overlay)" 
              onClick={onToggleStats}
              style={{ color: showStats ? 'var(--live)' : 'inherit' }}
            >
              <BarChart2 size={16} />
            </button>
            <button className="btn btn-icon" title="Toggle Fullscreen" onClick={toggleFullscreen}>
              <Maximize2 size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '14px', padding: '2rem' }}
        >
          <div style={{ 
            width: '64px', 
            height: '64px', 
            borderRadius: 'var(--radius-lg)', 
            background: 'var(--bg-elevated)', 
            border: '1px solid var(--border-default)',
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center' 
          }}>
            {isHost ? (
              <Radio size={28} color="var(--brand-light)" />
            ) : (
              <Monitor size={28} color="var(--text-muted)" />
            )}
          </div>

          <div style={{ textAlign: 'center' }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)' }}>
              {isHost ? 'Ready to Broadcast' : 'Waiting for Broadcast'}
            </p>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {isHost 
                ? (isStartingBroadcast ? 'Opening screen picker...' : 'Select a monitor or application window to begin sharing') 
                : 'The host has not started streaming their screen yet'}
            </p>
          </div>

          {isHost ? (
            <button 
              className="btn btn-primary" 
              style={{ marginTop: '8px' }} 
              onClick={(e) => {
                e.stopPropagation();
                if (!isStartingBroadcast) {
                  onPlaceholderClick?.();
                }
              }}
              disabled={isStartingBroadcast}
            >
              <Monitor size={15} />
              <span>{isStartingBroadcast ? 'Opening Picker...' : 'Select Screen to Share'}</span>
            </button>
          ) : (
            <div className="spinner" style={{ marginTop: '8px' }} />
          )}
        </div>
      )}
    </div>
  );
}

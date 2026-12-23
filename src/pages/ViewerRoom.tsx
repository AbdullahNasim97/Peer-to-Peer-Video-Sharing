import { useCallback, useRef, useState } from 'react';
import { Mic, MicOff, LogOut } from 'lucide-react';
import { useRoom } from '../context/RoomContext';
import { RoomLayout } from '../components/RoomLayout';
import type { LatencyMode } from '../lib/webrtcConfig';

const CAN_SET_LATENCY = typeof RTCRtpReceiver !== 'undefined' && 'jitterBufferTarget' in RTCRtpReceiver.prototype;

interface ViewerRoomProps {
  userName: string;
}

export function ViewerRoom({ userName }: ViewerRoomProps) {
  const {
    roomState,
    remoteStream,
    connectionStatus,
    leaveRoom,
    micEnabled,
    setMicEnabled,
    latencyMode,
    setLatencyMode,
  } = useRoom();

  const videoRef = useRef<HTMLVideoElement>(null);
  const [showStats, setShowStats] = useState(false);
  const [scaleMode, setScaleMode] = useState<'fit' | 'fill' | 'stretch'>('fit');
  const [isAudioMuted, setIsAudioMuted] = useState(false);

  const isBroadcasting = roomState?.isBroadcasting ?? false;
  const hasActiveVideoStream = (isBroadcasting || !!remoteStream) && !!remoteStream && remoteStream.getVideoTracks().length > 0;

  // The browser refused to play sound before a click: play silently and offer a button.
  const handleAutoplayBlocked = useCallback(() => setIsAudioMuted(true), []);

  const handleToggleAudioMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isAudioMuted;
    video.muted = nextMuted;
    setIsAudioMuted(nextMuted);
    if (!nextMuted) {
      video.play().catch(() => {});
    }
  };

  const handleScaleCycle = () => {
    setScaleMode(prev => prev === 'fit' ? 'fill' : prev === 'fill' ? 'stretch' : 'fit');
  };

  if (!roomState) return null;

  const isMicAllowed = roomState.settings?.allowMic !== false;

  const actions = (
    <>
      <button 
        className={`btn btn-toggle ${isMicAllowed && micEnabled ? 'is-on' : 'is-off'}`}
        aria-pressed={isMicAllowed && micEnabled}
        onClick={() => {
          if (isMicAllowed) setMicEnabled(!micEnabled);
        }}
        disabled={!isMicAllowed}
        title={!isMicAllowed ? "The host has turned off viewer microphones" : micEnabled ? "Turn microphone off" : "Turn microphone on"}
      >
        {micEnabled && isMicAllowed ? <Mic size={15} /> : <MicOff size={15} />}
        <span>{!isMicAllowed ? 'Mic Not Allowed' : micEnabled ? 'Mic On' : 'Mic Off'}</span>
      </button>
      {CAN_SET_LATENCY && (
        <select
          aria-label="Playback delay"
          title="Lowest delay suits games. Smoothest adds a short buffer for busy Wi-Fi."
          value={latencyMode}
          onChange={(e) => setLatencyMode(e.target.value as LatencyMode)}
          className="dropdown-select toolbar-select"
        >
          <option value="low">Lowest delay</option>
          <option value="auto">Balanced</option>
          <option value="smooth">Smoothest</option>
        </select>
      )}
      <span className={`badge ${connectionStatus === 'streaming' ? 'is-connected' : ''}`}>
        {connectionStatus === 'streaming' ? 'CONNECTED' : !isBroadcasting ? 'WAITING' : connectionStatus === 'failed' ? 'CONNECTION FAILED' : 'CONNECTING'}
      </span>
      <button className="btn btn-danger" onClick={leaveRoom}>
         <LogOut size={13} />
         <span>Leave</span>
      </button>
    </>
  );

  return (
    <RoomLayout
      userName={userName}
      videoRef={videoRef}
      stream={remoteStream}
      isHost={false}
      hasStream={hasActiveVideoStream}
      scaleMode={scaleMode}
      showStats={showStats}
      onScaleCycle={handleScaleCycle}
      onToggleStats={() => setShowStats(!showStats)}
      isAudioMuted={isAudioMuted}
      onToggleAudioMute={handleToggleAudioMute}
      onAutoplayBlocked={handleAutoplayBlocked}
      actions={actions}
    />
  );
}

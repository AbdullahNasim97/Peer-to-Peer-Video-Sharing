import { useRef, useState, useEffect } from 'react';
import { Mic, MicOff, LogOut } from 'lucide-react';
import { useRoom } from '../context/RoomContext';
import { RoomLayout } from '../components/RoomLayout';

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
  } = useRoom();

  const videoRef = useRef<HTMLVideoElement>(null);
  const [showStats, setShowStats] = useState(false);
  const [scaleMode, setScaleMode] = useState<'fit' | 'fill' | 'stretch'>('fit');
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [, setHasAutoplayFailed] = useState(false);

  const isBroadcasting = roomState?.isBroadcasting ?? false;
  const hasActiveVideoStream = (isBroadcasting || !!remoteStream) && !!remoteStream && remoteStream.getVideoTracks().length > 0;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.srcObject !== (remoteStream ?? null)) {
      video.srcObject = remoteStream ?? null;
    }

    if (remoteStream && remoteStream.getVideoTracks().length > 0) {
      video.muted = isAudioMuted;
      video.play().catch((err) => {
        console.debug('[ViewerRoom] Autoplay blocked, falling back to muted playback:', err);
        video.muted = true;
        setIsAudioMuted(true);
        setHasAutoplayFailed(true);
        video.play().catch(() => {});
      });
    }
  }, [remoteStream, hasActiveVideoStream]);

  useEffect(() => {
    const video = videoRef.current;
    if (video && video.muted !== isAudioMuted) {
      video.muted = isAudioMuted;
      if (!isAudioMuted) {
        video.play().catch(() => {});
      }
    }
  }, [isAudioMuted]);

  const handleToggleAudioMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isAudioMuted;
    video.muted = nextMuted;
    setIsAudioMuted(nextMuted);
    setHasAutoplayFailed(false);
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
        title={!isMicAllowed ? "Host has disabled viewer mics" : micEnabled ? "Mute Microphone" : "Unmute Microphone"}
      >
        {micEnabled && isMicAllowed ? <Mic size={15} /> : <MicOff size={15} />}
        <span>{!isMicAllowed ? 'Mic Disabled' : micEnabled ? 'Mic On' : 'Muted'}</span>
      </button>
      <span className="badge" style={{ 
        color: connectionStatus === 'streaming' ? 'var(--live)' : 'var(--text-secondary)',
        background: connectionStatus === 'streaming' ? 'var(--live-tint)' : 'var(--bg-elevated)',
        borderColor: connectionStatus === 'streaming' ? 'rgba(16, 185, 129, 0.3)' : 'var(--border-subtle)'
      }}>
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
      actions={actions}
    />
  );
}

import { useRef, useState, useEffect } from 'react';
import { Monitor, MonitorOff, Mic, MicOff, LogOut, Settings, Video } from 'lucide-react';
import { useRoom } from '../context/RoomContext';
import type { ContentMode } from '../lib/webrtcConfig';
import { RoomSettingsModal } from '../components/RoomSettingsModal';
import { ObsModal } from '../components/ObsModal';
import { RoomLayout } from '../components/RoomLayout';

interface HostRoomProps {
  userName: string;
  /** Asks for confirmation before ending; falls back to leaving immediately. */
  onRequestLeave?: () => void;
}

export function HostRoom({ userName, onRequestLeave }: HostRoomProps) {
  const {
    roomState,
    localStream,
    remoteStream,
    leaveRoom,
    startBroadcast,
    stopBroadcast,
    updateRoomSettings,
    micEnabled,
    setMicEnabled,
    setStreamingQuality,
    isStartingBroadcast,
  } = useRoom();

  const videoRef = useRef<HTMLVideoElement>(null);
  const [resolution, setResolution] = useState(720);
  const [fps, setFps] = useState(30);
  const [contentMode, setContentMode] = useState<ContentMode>('video');
  const [showStats, setShowStats] = useState(false);
  const [scaleMode, setScaleMode] = useState<'fit' | 'fill' | 'stretch'>('fit');
  const [isObsOpen, setIsObsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const activeStream = localStream ?? (roomState?.isBroadcasting ? remoteStream : null);
  const hasStream = !!activeStream && activeStream.getVideoTracks().length > 0;

  useEffect(() => {
    if (videoRef.current) {
      if (videoRef.current.srcObject !== (activeStream ?? null)) {
        videoRef.current.srcObject = activeStream ?? null;
      }
      if (activeStream && activeStream.getVideoTracks().length > 0) {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [activeStream]);

  const handleScaleCycle = () => {
    setScaleMode(prev => prev === 'fit' ? 'fill' : prev === 'fill' ? 'stretch' : 'fit');
  };

  if (!roomState) return null;

  const isObsLive = roomState.isBroadcasting && roomState.source === 'obs';
  const onEndSession = onRequestLeave ?? leaveRoom;

  const actions = (
    <>
      <button
        className={`btn btn-toggle ${micEnabled ? 'is-on' : 'is-off'}`}
        onClick={() => setMicEnabled(!micEnabled)}
        title={micEnabled ? 'Turn microphone off' : 'Turn microphone on'}
        aria-pressed={micEnabled}
      >
        {micEnabled ? <Mic size={15} /> : <MicOff size={15} />}
        <span>{micEnabled ? 'Mic On' : 'Mic Off'}</span>
      </button>

      {isObsLive ? (
        <span className="badge is-connected" title="Press Stop Streaming in OBS to end">OBS IS LIVE</span>
      ) : !localStream ? (
        <button
          className="btn"
          onClick={() => startBroadcast(resolution, fps, contentMode)}
          disabled={isStartingBroadcast}
        >
          <Monitor size={15} />
          <span>{isStartingBroadcast ? 'Starting…' : 'Share Screen'}</span>
        </button>
      ) : (
        <button className="btn btn-danger" onClick={stopBroadcast}>
          <MonitorOff size={15} />
          <span>Stop Sharing</span>
        </button>
      )}
    </>
  );

  const adminPanel = (
    <div className="settings-panel host-toolbar">
      <div className="toolbar-group" role="group" aria-label="Stream quality">
        <span className="toolbar-label">Quality</span>
        <select
          id="host-resolution"
          aria-label="Resolution"
          value={resolution}
          onChange={(e) => {
            const newRes = Number(e.target.value);
            setResolution(newRes);
            setStreamingQuality(newRes, fps, contentMode);
          }}
          className="dropdown-select toolbar-select"
        >
          <option value={480}>480p</option>
          <option value={720}>720p HD</option>
          <option value={1080}>1080p Full HD</option>
        </select>
        <select
          id="host-fps"
          aria-label="Frame rate"
          value={fps}
          onChange={(e) => {
            const newFps = Number(e.target.value);
            setFps(newFps);
            setStreamingQuality(resolution, newFps, contentMode);
          }}
          className="dropdown-select toolbar-select"
        >
          <option value={15}>15 fps</option>
          <option value={30}>30 fps</option>
          <option value={60}>60 fps</option>
        </select>
        <select
          id="host-content"
          aria-label="What you are sharing"
          title="Video and games keep motion smooth. Text and slides keep small text sharp."
          value={contentMode}
          onChange={(e) => {
            const mode = e.target.value as ContentMode;
            setContentMode(mode);
            setStreamingQuality(resolution, fps, mode);
          }}
          className="dropdown-select toolbar-select"
        >
          <option value="video">Video and games</option>
          <option value="text">Text and slides</option>
        </select>
        <button className="btn toolbar-ghost" onClick={() => setIsSettingsOpen(true)} title="Room permissions" aria-label="Permissions">
          <Settings size={14} />
          <span>Permissions</span>
        </button>
        <button className="btn toolbar-ghost" onClick={() => setIsObsOpen(true)} title="Share the picture from OBS Studio" aria-label="Use OBS">
          <Video size={14} />
          <span>Use OBS</span>
        </button>
      </div>

      <button className="btn btn-danger end-session-btn" onClick={onEndSession}>
        <LogOut size={14} />
        <span>End Session</span>
      </button>

      {isObsOpen && <ObsModal onClose={() => setIsObsOpen(false)} />}
      <RoomSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={roomState.settings}
        onUpdate={updateRoomSettings}
      />
    </div>
  );

  return (
    <RoomLayout
      userName={userName}
      videoRef={videoRef}
      stream={activeStream}
      isHost={true}
      hasStream={hasStream}
      scaleMode={scaleMode}
      showStats={showStats}
      onScaleCycle={handleScaleCycle}
      onToggleStats={() => setShowStats(!showStats)}
      onPlaceholderClick={() => startBroadcast(resolution, fps, contentMode)}
      isStartingBroadcast={isStartingBroadcast}
      actions={actions}
      adminPanel={adminPanel}
    />
  );
}

import { useRef, useState, useEffect } from 'react';
import { Monitor, Mic, MicOff, LogOut, Settings } from 'lucide-react';
import { useRoom } from '../context/RoomContext';
import { RoomSettingsModal } from '../components/RoomSettingsModal';
import { RoomLayout } from '../components/RoomLayout';
import { BITRATE_TIERS } from '../lib/webrtcConfig';

interface HostRoomProps {
  userName: string;
}

export function HostRoom({ userName }: HostRoomProps) {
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
  const [showStats, setShowStats] = useState(false);
  const [scaleMode, setScaleMode] = useState<'fit' | 'fill' | 'stretch'>('fit');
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

  const actions = (
    <>
      <button 
        className={`btn ${micEnabled ? 'btn-primary' : 'btn-danger'}`} 
        onClick={() => setMicEnabled(!micEnabled)}
        title={micEnabled ? 'Mute Microphone' : 'Unmute Microphone'}
      >
        {micEnabled ? <Mic size={15} /> : <MicOff size={15} />}
        <span>{micEnabled ? 'Mic On' : 'Muted'}</span>
      </button>

      {!localStream ? (
        <button 
          className="btn btn-primary" 
          onClick={() => startBroadcast(resolution, fps)}
          disabled={isStartingBroadcast}
        >
          <Monitor size={15} />
          <span>{isStartingBroadcast ? 'Starting...' : 'Share Screen'}</span>
        </button>
      ) : (
        <button className="btn btn-danger" onClick={stopBroadcast}>
          <span>Stop Sharing</span>
        </button>
      )}
    </>
  );

  const adminPanel = (
    <div className="settings-panel">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
         <div className="control-group">
           <label>Resolution</label>
           <select value={resolution} onChange={(e) => setResolution(Number(e.target.value))} className="dropdown-select">
             <option value={480}>480p SD</option>
             <option value={720}>720p HD</option>
             <option value={1080}>1080p FHD</option>
           </select>
         </div>
         <div className="control-group">
           <label>Frame Rate</label>
           <select 
             value={fps} 
             onChange={(e) => {
               const newFps = Number(e.target.value);
               setFps(newFps);
               const targetBitrate = newFps >= 60 ? BITRATE_TIERS.ULTRA_60 : BITRATE_TIERS.HD_30;
               setStreamingQuality(targetBitrate, newFps);
             }} 
             className="dropdown-select"
           >
             <option value={15}>15 FPS</option>
             <option value={30}>30 FPS</option>
             <option value={60}>60 FPS (Pro LAN)</option>
           </select>
         </div>
         <div className="control-group">
           <label>Session</label>
           <div style={{ display: 'flex', gap: '6px' }}>
             <button className="btn btn-icon" onClick={() => setIsSettingsOpen(true)} title="Room Permissions">
               <Settings size={15} />
             </button>
             <button className="btn btn-danger" style={{ flex: 1 }} onClick={leaveRoom}>
               <LogOut size={13} />
               <span>End</span>
             </button>
           </div>
         </div>
      </div>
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
      onPlaceholderClick={() => startBroadcast(resolution, fps)}
      isStartingBroadcast={isStartingBroadcast}
      actions={actions}
      adminPanel={adminPanel}
    />
  );
}

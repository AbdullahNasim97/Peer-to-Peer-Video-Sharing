import { useRef, useState, useEffect } from 'react';
import { Monitor, Mic, MicOff, LogOut, Settings } from 'lucide-react';
import { useRoom } from '../context/RoomContext';
import { RoomSettingsModal } from '../components/RoomSettingsModal';
import { RoomLayout } from '../components/RoomLayout';

interface HostRoomProps {
  userName: string;
}

export function HostRoom({ userName }: HostRoomProps) {
  const {
    roomState,
    localStream,
    micEnabled,
    leaveRoom,
    startBroadcast,
    stopBroadcast,
    setMicEnabled,
    updateRoomSettings,
  } = useRoom();

  const videoRef = useRef<HTMLVideoElement>(null);
  const [resolution, setResolution] = useState(720);
  const [fps, setFps] = useState(30);
  const [showStats, setShowStats] = useState(false);
  const [scaleMode, setScaleMode] = useState<'fit' | 'fill' | 'stretch'>('fit');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    if (videoRef.current && localStream) {
      videoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const handleScaleCycle = () => {
    setScaleMode(prev => prev === 'fit' ? 'fill' : prev === 'fill' ? 'stretch' : 'fit');
  };

  if (!roomState) return null;

  const actions = (
    <>
      <button 
        className={`btn ${micEnabled ? 'btn-primary' : 'btn-danger'}`} 
        onClick={() => setMicEnabled(!micEnabled)}
        title={micEnabled ? "Mute Mic" : "Unmute Mic"}
      >
        {micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
        {micEnabled ? "Talking" : "Muted"}
      </button>

      {!localStream ? (
        <button className="btn btn-primary" onClick={() => startBroadcast(resolution, fps)}>
          <Monitor size={18} /> Share Screen
        </button>
      ) : (
        <button className="btn btn-danger" onClick={stopBroadcast}>
          Stop Sharing
        </button>
      )}
    </>
  );

  const adminPanel = (
    <div className="settings-panel" style={{ padding: '0 1.5rem 1.5rem', borderTop: '1px solid var(--glass-border)', marginTop: '1rem', paddingTop: '1rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
         <div className="control-group">
           <label>Resolution</label>
           <select value={resolution} onChange={(e) => setResolution(Number(e.target.value))} className="dropdown-select">
             <option value={480}>480p</option>
             <option value={720}>720p HD</option>
             <option value={1080}>1080p FHD</option>
           </select>
         </div>
         <div className="control-group">
           <label>Frame Rate</label>
           <select value={fps} onChange={(e) => setFps(Number(e.target.value))} className="dropdown-select">
             <option value={15}>15 FPS</option>
             <option value={30}>30 FPS</option>
             <option value={60}>60 FPS</option>
           </select>
         </div>
          <div className="control-group">
            <label>Admin</label>
            <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
              <button className="btn btn-icon" onClick={() => setIsSettingsOpen(true)} title="Room Settings">
                <Settings size={18} />
              </button>
              <button className="btn btn-danger" style={{ flex: 1 }} onClick={leaveRoom}>
                <LogOut size={14} /> Close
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
      isHost={true}
      hasStream={!!localStream}
      scaleMode={scaleMode}
      showStats={showStats}
      onScaleCycle={handleScaleCycle}
      onToggleStats={() => setShowStats(!showStats)}
      onPlaceholderClick={() => startBroadcast(resolution, fps)}
      actions={actions}
      adminPanel={adminPanel}
    />
  );
}

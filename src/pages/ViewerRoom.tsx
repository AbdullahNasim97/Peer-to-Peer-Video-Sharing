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
    micEnabled,
    leaveRoom,
    setMicEnabled,
  } = useRoom();

  const videoRef = useRef<HTMLVideoElement>(null);
  const [showStats, setShowStats] = useState(false);
  const [scaleMode, setScaleMode] = useState<'fit' | 'fill' | 'stretch'>('fit');

  useEffect(() => {
    if (videoRef.current && remoteStream) {
      videoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const handleScaleCycle = () => {
    setScaleMode(prev => prev === 'fit' ? 'fill' : prev === 'fill' ? 'stretch' : 'fit');
  };

  if (!roomState) return null;

  const isBroadcasting = roomState.isBroadcasting;

  const actions = (
    <>
      <button 
        className={`btn ${micEnabled ? 'btn-primary' : 'btn-danger'}`} 
        onClick={() => setMicEnabled(!micEnabled)}
        title={micEnabled ? "Mute Mic" : "Unmute Mic"}
      >
        {micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
        {micEnabled ? (connectionStatus === 'streaming' ? 'Voice On' : 'Talking') : 'Muted'}
      </button>
      <span style={{ 
        fontSize: '0.8rem', 
        color: connectionStatus === 'streaming' ? 'var(--success-color)' : 'var(--text-muted)',
        display: 'flex',
        alignItems: 'center',
        fontWeight: 600
      }}>
        ● {connectionStatus.toUpperCase()}
      </span>
      <button className="btn btn-danger" onClick={leaveRoom}>
         <LogOut size={14} /> Leave
      </button>
    </>
  );

  return (
    <RoomLayout
      userName={userName}
      videoRef={videoRef}
      isHost={false}
      hasStream={isBroadcasting}
      scaleMode={scaleMode}
      showStats={showStats}
      onScaleCycle={handleScaleCycle}
      onToggleStats={() => setShowStats(!showStats)}
      actions={actions}
    />
  );
}

import { useState, useEffect, useCallback } from 'react';
import { Radio } from 'lucide-react';
import { useSignaling } from './context/SignalingContext';
import { useRoom } from './context/RoomContext';
import { generateDeviceName } from './utils/nameGenerator';

import { Header } from './components/Header';
import { Lobby } from './pages/Lobby';
import { HostRoom } from './pages/HostRoom';
import { ViewerRoom } from './pages/ViewerRoom';
import { ModalManager } from './components/ModalManager';

import type { Role } from './types';
import './App.css';

export default function App() {
  // ── Persistence & Identity ───────────────────────────────────────────────
  const storedName = localStorage.getItem('bridgelet_username');
  const [viewerName, setViewerName] = useState(storedName || generateDeviceName());
  const [role, setRole] = useState<Role>('selection');

  // ── UI Modal State ───────────────────────────────────────────────────────
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isPeersOpen, setIsPeersOpen] = useState(false);
  const [isFeaturesOpen, setIsFeaturesOpen] = useState(false);

  // ── Contexts ─────────────────────────────────────────────────────────────
  const { 
    socket, 
    lobbyState, 
    invitation, 
    setInvitation, 
    setName, 
    lobbyChatMessages,
    sendLobbyMessage
  } = useSignaling();
  
  const { 
    roomState, 
    joinRoom,
    leaveRoom, 
    banInfo,
  } = useRoom();

  // ── Navigation & Routing ─────────────────────────────────────────────────
  useEffect(() => {
    const handleHash = () => {
      const hash = decodeURIComponent(window.location.hash.replace('#', ''));
      if (hash && role !== 'room' && storedName) {
        setName(storedName);
        joinRoom(hash);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [role, joinRoom, setName, storedName]);

  useEffect(() => {
    if (roomState?.id) {
       window.location.hash = encodeURIComponent(roomState.id);
       setRole('room');
       setIsChatOpen(false);
       setIsPeersOpen(false);
    } else if (role === 'room') {
       window.location.hash = '';
       setRole('lobby');
    }
  }, [roomState?.id, role]);

  const handleBack = useCallback(() => {
    if (role === 'room') {
      if (window.confirm('Leave the room?')) {
        leaveRoom();
        setRole('lobby');
      }
    } else if (role === 'lobby') {
      setRole('selection');
    }
  }, [role, leaveRoom]);

  // Tab Close Guard
  useEffect(() => {
    const handleUnload = (e: BeforeUnloadEvent) => {
      if (role === 'room') { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [role]);

  const updateIdentity = (name: string) => {
    setViewerName(name);
    setName(name);
    localStorage.setItem('bridgelet_username', name);
  };

  const isHost = roomState?.hostId === socket?.id;

  return (
    <div className="app-container">
      <Header
        role={role}
        onBack={role !== 'selection' ? handleBack : undefined}
        isHost={isHost}
        onTogglePeers={() => setIsPeersOpen(!isPeersOpen)}
        onToggleChat={() => setIsChatOpen(!isChatOpen)}
        onShowFeatures={() => setIsFeaturesOpen(true)}
        isChatOpen={isChatOpen}
        isPeersOpen={isPeersOpen}
        userName={viewerName}
        onUpdateName={updateIdentity}
      />

      <main className="main-content">
        {role === 'selection' && (
           <div className="glass-panel" style={{ maxWidth: '420px', margin: '40px auto', padding: '3rem 2rem', textAlign: 'center' }}>
             <div style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '20px', border: '1px solid var(--glass-border)' }}>
                  <Radio size={48} className="text-gradient" strokeWidth={2.5} />
                </div>
                <div>
                  <h2 style={{ fontSize: '2rem', margin: 0 }}>Identify Yourself</h2>
                  <p className="subtitle" style={{ margin: '0.5rem 0 0' }}>Join the network as a unique device.</p>
                </div>
             </div>
             
             <div style={{ textAlign: 'left', marginBottom: '2rem' }}>
                <label className="label" style={{ marginBottom: '0.75rem', display: 'block', paddingLeft: '4px' }}>Display Name</label>
                <input 
                   type="text" 
                   className="text-input" 
                   value={viewerName} 
                   onChange={(e) => setViewerName(e.target.value)} 
                   placeholder="Enter your name..."
                   autoFocus
                />
             </div>

             <button className="btn btn-primary btn-large" style={{ width: '100%', height: '54px', fontSize: '1.1rem' }} onClick={() => {
                updateIdentity(viewerName);
                setRole('lobby');
             }}>
                Step into the Lobby
             </button>
           </div>
        )}

        {role === 'lobby' && <Lobby rooms={lobbyState.rooms} />}

        {role === 'room' && roomState && (
          isHost ? <HostRoom userName={viewerName} /> : <ViewerRoom userName={viewerName} />
        )}
      </main>

      <ModalManager 
        isChatOpen={isChatOpen}
        isPeersOpen={isPeersOpen}
        isFeaturesOpen={isFeaturesOpen}
        invitation={invitation}
        banInfo={banInfo}
        onCloseChat={() => setIsChatOpen(false)}
        onClosePeers={() => setIsPeersOpen(false)}
        onCloseFeatures={() => setIsFeaturesOpen(false)}
        onAcceptInvitation={(roomId, hasPass) => {
          const pass = hasPass ? prompt('Enter room password:') || '' : undefined;
          joinRoom(roomId, pass);
        }}
        onDeclineInvitation={() => setInvitation(null)}
        lobbyChatMessages={lobbyChatMessages}
        onSendLobbyChat={(txt) => sendLobbyMessage(txt, viewerName)}
        onlineUsers={lobbyState.onlineUsers}
        selfId={socket?.id ?? null}
      />
    </div>
  );
}

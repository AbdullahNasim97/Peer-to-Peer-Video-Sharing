import { useState, useEffect, useCallback, useRef } from 'react';
import { useSignaling } from './context/SignalingContext';
import { useRoom } from './context/RoomContext';
import { generateDeviceName } from './utils/nameGenerator';

import { Header } from './components/Header';
import { Lobby } from './pages/Lobby';
import { HostRoom } from './pages/HostRoom';
import { ViewerRoom } from './pages/ViewerRoom';
import { ModalManager } from './components/ModalManager';
import { InputDialogModal } from './components/InputDialogModal';
import { ThemeSelectorModal } from './components/ThemeSelectorModal';
import { useEscapeKey } from './hooks/useEscapeKey';

import { ArrowRight, Shuffle, Wifi, ShieldCheck, Zap } from 'lucide-react';
import type { Role } from './types';
import './App.css';

export default function App() {
  // ── Persistence & Identity ───────────────────────────────────────────────
  const storedName = localStorage.getItem('fluxcast_username') || localStorage.getItem('bridgelet_username');
  const [viewerName, setViewerName] = useState(storedName || generateDeviceName());
  
  const initialHash = typeof window !== 'undefined' ? decodeURIComponent(window.location.hash.replace('#', '')).trim() : '';
  const savedRoom = typeof window !== 'undefined' ? (localStorage.getItem('fluxcast_active_room') || '') : '';
  const targetRoom = initialHash || savedRoom;

  const determineInitialRole = (): Role => {
    if (targetRoom) return 'lobby'; // Will automatically reconnect into the room
    if (storedName) return 'lobby';
    return 'selection';
  };

  const [role, setRole] = useState<Role>(determineInitialRole);

  // ── UI Modal State ───────────────────────────────────────────────────────
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isPeersOpen, setIsPeersOpen] = useState(false);
  const [isFeaturesOpen, setIsFeaturesOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [isNameModalOpen, setIsNameModalOpen] = useState(false);
  const [passwordModal, setPasswordModal] = useState<{ isOpen: boolean; roomId: string } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean, title: string, message: string, onConfirm: () => void } | null>(null);

  // ── Contexts ─────────────────────────────────────────────────────────────
  const { 
    socket, 
    isConnected,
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
    sourcePicker,
    chatMessages: roomChatMessages,
    sendMessage: sendRoomMessage,
  } = useRoom();

  // ── Navigation & Routing ─────────────────────────────────────────────────
  const lastAttemptedHash = useRef('');
  useEffect(() => {
    const handleHash = () => {
      const hash = decodeURIComponent(window.location.hash.replace('#', '')).trim();
      const roomToJoin = hash || savedRoom;
      const effectiveName = storedName || viewerName;
      if (roomToJoin && role !== 'room' && effectiveName && isConnected) {
        if (roomToJoin !== lastAttemptedHash.current || !roomState) {
          lastAttemptedHash.current = roomToJoin;
          setName(effectiveName);
          joinRoom(roomToJoin);
        }
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [role, joinRoom, setName, storedName, viewerName, savedRoom, isConnected, roomState]);

  useEffect(() => {
    if (roomState?.id) {
       window.location.hash = encodeURIComponent(roomState.id);
       localStorage.setItem('fluxcast_active_room', roomState.id);
       setRole('room');
       setIsChatOpen(false);
       setIsPeersOpen(false);
    } else if (role === 'room') {
       window.location.hash = '';
       localStorage.removeItem('fluxcast_active_room');
       setRole('lobby');
    }
  }, [roomState?.id, role]);

  const handleBack = useCallback(() => {
    if (role === 'room') {
      setConfirmModal({
        isOpen: true,
        title: 'Leave Room?',
        message: 'Are you sure you want to leave this session? Any active broadcast will stop.',
        onConfirm: () => {
          localStorage.removeItem('fluxcast_active_room');
          leaveRoom();
          setRole('lobby');
          setConfirmModal(null);
        }
      });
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
    localStorage.setItem('fluxcast_username', name);
  };

  const isHost = roomState?.hostId === socket?.id;

  useEscapeKey(() => setConfirmModal(null), !!confirmModal?.isOpen);

  return (
    <div className="app-container">
      <Header
        role={role}
        onBack={role === 'room' ? handleBack : undefined}
        isHost={isHost}
        onTogglePeers={() => setIsPeersOpen(!isPeersOpen)}
        onToggleChat={() => setIsChatOpen(!isChatOpen)}
        onShowFeatures={() => setIsFeaturesOpen(true)}
        onShowHelp={() => setIsHelpOpen(true)}
        onEditName={() => setIsNameModalOpen(true)}
        onOpenTheme={() => setIsThemeOpen(true)}
        isChatOpen={isChatOpen}
        isPeersOpen={isPeersOpen}
        userName={viewerName}
      />

      <main className="main-content">
        {role === 'selection' && (
          <div className="welcome-stage">
            <form
              className="modal-content welcome-card"
              onSubmit={(e) => {
                e.preventDefault();
                if (!viewerName.trim()) return;
                updateIdentity(viewerName.trim());
                setRole('lobby');
              }}
            >
              <div className="welcome-head">
                <div className="welcome-logo-wrap" aria-hidden="true">
                  <span className="welcome-ring" />
                  <span className="welcome-ring delay" />
                  <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" className="welcome-logo" />
                </div>
                <h2 className="welcome-title">Welcome to Fluxcast</h2>
                <p className="welcome-sub">Choose the name other devices on your network will see.</p>
              </div>

              <div className="form-group welcome-field">
                <label className="form-label" htmlFor="display-name">Display name</label>
                <div className="welcome-input-row">
                  <input
                    id="display-name"
                    type="text"
                    className="text-input"
                    value={viewerName}
                    onChange={(e) => setViewerName(e.target.value)}
                    placeholder="e.g. Abdullah's MacBook"
                    maxLength={40}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="welcome-shuffle"
                    onClick={() => setViewerName(generateDeviceName())}
                    title="Suggest a random name"
                    aria-label="Suggest a random name"
                  >
                    <Shuffle size={15} />
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-large welcome-submit" disabled={!viewerName.trim()}>
                <span>Continue to Lobby</span>
                <ArrowRight size={16} className="welcome-submit-arrow" />
              </button>
            </form>

            <ul className="welcome-facts">
              <li><Wifi size={14} aria-hidden="true" /><span>Works on your local network</span></li>
              <li><ShieldCheck size={14} aria-hidden="true" /><span>No account, no cloud relay</span></li>
              <li><Zap size={14} aria-hidden="true" /><span>Direct peer-to-peer video</span></li>
            </ul>
          </div>
        )}

        {role === 'lobby' && <Lobby rooms={lobbyState.rooms} />}

        {role === 'room' && roomState && (
          isHost ? <HostRoom userName={viewerName} onRequestLeave={handleBack} /> : <ViewerRoom userName={viewerName} />
        )}
      </main>

      <ModalManager 
        isChatOpen={isChatOpen}
        isPeersOpen={isPeersOpen}
        isFeaturesOpen={isFeaturesOpen}
        isHelpOpen={isHelpOpen}
        invitation={invitation}
        banInfo={banInfo}
        onCloseChat={() => setIsChatOpen(false)}
        onClosePeers={() => setIsPeersOpen(false)}
        onCloseFeatures={() => setIsFeaturesOpen(false)}
        onCloseHelp={() => setIsHelpOpen(false)}
        onAcceptInvitation={(roomId, hasPass) => {
          if (hasPass) {
            setPasswordModal({ isOpen: true, roomId });
          } else {
            joinRoom(roomId);
          }
        }}
        onDeclineInvitation={() => setInvitation(null)}
        chatMessages={role === 'room' ? roomChatMessages : lobbyChatMessages}
        onSendChat={(txt) => {
          if (role === 'room') {
            sendRoomMessage(txt, viewerName);
          } else {
            sendLobbyMessage(txt, viewerName);
          }
        }}
        chatTitle={role === 'room' ? `Room Chat · ${roomState?.id || ''}` : 'Network Chat'}
        chatSenderName={viewerName}
        allowLinks={role === 'room' ? roomState?.settings?.allowChatLinks : true}
        onlineUsers={lobbyState.onlineUsers}
        selfId={socket?.id ?? null}
        sourcePicker={sourcePicker}
      />

      {/* Change Name Modal */}
      <InputDialogModal
        isOpen={isNameModalOpen}
        title="Change Display Name"
        description="Choose how you appear to other peers on the network."
        defaultValue={viewerName}
        placeholder="Enter your name..."
        confirmLabel="Update Name"
        onConfirm={(newName) => {
          if (newName) updateIdentity(newName);
        }}
        onClose={() => setIsNameModalOpen(false)}
      />

      {/* Invitation Password Modal */}
      {passwordModal?.isOpen && (
        <InputDialogModal
          isOpen={passwordModal.isOpen}
          title="Password Protected Room"
          description={`Please enter the password to join room "${passwordModal.roomId}".`}
          placeholder="Enter room password..."
          inputType="password"
          confirmLabel="Join Room"
          onConfirm={(pass) => {
            joinRoom(passwordModal.roomId, pass);
            setPasswordModal(null);
          }}
          onClose={() => setPasswordModal(null)}
        />
      )}

      {/* Aesthetic Confirmation Modal */}
      {confirmModal?.isOpen && (
        <div className="modal-overlay" style={{ zIndex: 11000 }} onClick={(e) => { if (e.target === e.currentTarget) setConfirmModal(null); }}>
          <div className="modal-content confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title" className="confirm-title">{confirmModal.title}</h2>
            <p className="confirm-message">{confirmModal.message}</p>
            <div className="confirm-actions">
              <button className="btn" style={{ flex: 1 }} onClick={() => setConfirmModal(null)} autoFocus>Cancel</button>
              <button className="btn btn-danger" style={{ flex: 1 }} onClick={confirmModal.onConfirm}>Leave</button>
            </div>
          </div>
        </div>
      )}

      {/* Visual Theme Selector Modal */}
      <ThemeSelectorModal
        isOpen={isThemeOpen}
        onClose={() => setIsThemeOpen(false)}
      />
    </div>
  );
}

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSignaling } from './context/SignalingContext';
import { useRoom } from './context/RoomContext';
import { generateDeviceName } from './utils/nameGenerator';

import { Header } from './components/Header';
import { Lobby } from './pages/Lobby';
import { HostRoom } from './pages/HostRoom';
import { ViewerRoom } from './pages/ViewerRoom';
import { RoomSkeleton } from './components/RoomSkeleton';
import { ModalManager } from './components/ModalManager';
import { InputDialogModal } from './components/InputDialogModal';
import { ThemeSelectorModal } from './components/ThemeSelectorModal';
import { useEscapeKey } from './hooks/useEscapeKey';

import { ArrowRight, Shuffle, Wifi, ShieldCheck, Zap } from 'lucide-react';
import type { Role } from './types';
import { readStoredName, readHashRoom, saveName } from './lib/storage';
import './App.css';

/** The server cuts display names to this length. */
const NAME_MAX = 24;

export default function App() {
  // ── Persistence & Identity ───────────────────────────────────────────────
  const [storedName] = useState(() => readStoredName());
  const [viewerName, setViewerName] = useState(storedName || generateDeviceName());

  // A room link (#room) or a saved name skips the first-run screen.
  const [screen, setScreen] = useState<'selection' | 'lobby'>(() => (readHashRoom() || storedName ? 'lobby' : 'selection'));

  // ── UI Modal State ───────────────────────────────────────────────────────
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isPeersOpen, setIsPeersOpen] = useState(false);
  const [isFeaturesOpen, setIsFeaturesOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [isNameModalOpen, setIsNameModalOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean, title: string, message: string, onConfirm: () => void } | null>(null);

  // ── Contexts ─────────────────────────────────────────────────────────────
  const { 
    socket,
    sessionReady,
    selfPublicId,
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
    pendingRoom,
    banInfo,
    clearBan,
    sourcePicker,
    passwordPrompt,
    clearPasswordPrompt,
    chatMessages: roomChatMessages,
    sendMessage: sendRoomMessage,
  } = useRoom();

  // ── Navigation & Routing ─────────────────────────────────────────────────
  // A #room link is joined once per link per session. Reloads need no join:
  // the server resumes this tab's seat from its session token.
  const attemptedRoom = useRef('');
  const roomId = roomState?.id;
  const role: Role = roomId ? 'room' : screen;

  // Opening a room link: show the room's outline instead of flashing the lobby.
  const linkedRoom = roomId ? '' : readHashRoom();
  const isOpeningLink = !!linkedRoom && (!sessionReady || pendingRoom === linkedRoom);

  // Entering or leaving a room closes the lobby panels.
  const [lastRoomId, setLastRoomId] = useState(roomId);
  if (roomId !== lastRoomId) {
    setLastRoomId(roomId);
    setScreen('lobby');
    setIsChatOpen(false);
    setIsPeersOpen(false);
  }

  useEffect(() => {
    const tryJoin = () => {
      const target = readHashRoom();
      if (!target || !sessionReady || roomId === target || attemptedRoom.current === target) return;
      attemptedRoom.current = target;
      joinRoom(target);
    };
    const onHashChange = () => {
      attemptedRoom.current = '';
      tryJoin();
    };
    tryJoin();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [joinRoom, sessionReady, roomId]);

  // Keep the address bar in step with the room.
  useEffect(() => {
    if (!roomId) return;
    attemptedRoom.current = roomId;
    if (readHashRoom() !== roomId) window.location.hash = encodeURIComponent(roomId);
    return () => {
      history.replaceState(null, '', window.location.pathname + window.location.search);
      attemptedRoom.current = '';
    };
  }, [roomId]);

  const handleBack = useCallback(() => {
    if (role === 'room') {
      setConfirmModal({
        isOpen: true,
        title: 'Leave Room?',
        message: 'Are you sure you want to leave this session? Any active broadcast will stop.',
        onConfirm: () => {
          leaveRoom();
          setConfirmModal(null);
        }
      });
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
    saveName(name);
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
                setScreen('lobby');
              }}
            >
              <div className="welcome-head">
                <div className="welcome-logo-wrap" aria-hidden="true">
                  <span className="welcome-ring" />
                  <span className="welcome-ring delay" />
                  <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" className="welcome-logo" />
                </div>
                <h2 className="welcome-title">Welcome to Nearcast</h2>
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
                    placeholder="e.g. Living Room Laptop"
                    maxLength={NAME_MAX}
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
                <span>Continue</span>
                <ArrowRight size={16} className="welcome-submit-arrow" />
              </button>
            </form>

            <ul className="welcome-facts">
              <li><Wifi size={14} aria-hidden="true" /><span>Works on your local network</span></li>
              <li><ShieldCheck size={14} aria-hidden="true" /><span>No account needed</span></li>
              <li><Zap size={14} aria-hidden="true" /><span>Video goes straight between devices</span></li>
            </ul>
          </div>
        )}

        {role === 'lobby' && (isOpeningLink ? <RoomSkeleton name={linkedRoom} /> : <Lobby rooms={lobbyState.rooms} />)}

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
        // The server asks for the password itself when the room needs one.
        onAcceptInvitation={(roomId) => joinRoom(roomId)}
        onDeclineInvitation={() => setInvitation(null)}
        onDismissBan={clearBan}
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
        selfId={selfPublicId}
        sourcePicker={sourcePicker}
      />

      {/* Change Name Modal */}
      <InputDialogModal
        isOpen={isNameModalOpen}
        title="Change Display Name"
        description="Choose how you appear to other peers on the network."
        defaultValue={viewerName}
        placeholder="Enter your name..."
        maxLength={NAME_MAX}
        confirmLabel="Update Name"
        onConfirm={(newName) => {
          if (newName) updateIdentity(newName);
        }}
        onClose={() => setIsNameModalOpen(false)}
      />

      {/* Password prompt: shown whenever the server says a room needs one */}
      {passwordPrompt && (
        <InputDialogModal
          key={`${passwordPrompt.roomId}-${passwordPrompt.attempt}`}
          isOpen
          title="Password Protected Room"
          description={passwordPrompt.wrong
            ? `That password was wrong. Try again to join "${passwordPrompt.roomId}".`
            : `Enter the password to join "${passwordPrompt.roomId}".`}
          placeholder="Room password"
          inputType="password"
          confirmLabel="Join Room"
          onConfirm={(pass) => joinRoom(passwordPrompt.roomId, pass)}
          onClose={clearPasswordPrompt}
        />
      )}

      {/* Aesthetic Confirmation Modal */}
      {confirmModal?.isOpen && (
        <div className="modal-overlay is-top" onClick={(e) => { if (e.target === e.currentTarget) setConfirmModal(null); }}>
          <div className="modal-content confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title" className="confirm-title">{confirmModal.title}</h2>
            <p className="confirm-message">{confirmModal.message}</p>
            <div className="confirm-actions">
              <button className="btn" onClick={() => setConfirmModal(null)} autoFocus>Cancel</button>
              <button className="btn btn-danger" onClick={confirmModal.onConfirm}>Leave</button>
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

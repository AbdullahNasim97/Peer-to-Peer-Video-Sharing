/**
 * NearcastContext.tsx — Global State & Service Orchestrator for Nearcast Mobile
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { MediaStream } from 'react-native-webrtc';
import { signalingService } from '../services/signalingService';
import { peerManager } from '../services/peerManager';
import { findComputers, type FoundComputer } from '../services/discovery';
import { mobileStorage } from '../services/storage';
import type {
  RoomState,
  ChatMessage,
  LobbyState,
  StreamStats,
  ConnectionStatus,
} from '../types';

interface NearcastContextType {
  serverUrl: string;
  userName: string;
  status: ConnectionStatus;
  errorMessage: string | null;
  lobbyState: LobbyState;
  roomState: RoomState | null;
  chatMessages: ChatMessage[];
  remoteVideoStream: MediaStream | null;
  micEnabled: boolean;
  isMutedByHost: boolean;
  streamStats: StreamStats | null;
  isSharingScreen: boolean;
  /** Our own stable id, used to recognise our chat messages and our row in People. */
  selfPublicId: string | null;
  startMuted: boolean;
  setStartMuted: (muted: boolean) => void;
  /** Set when the server asks for a room password. */
  passwordRequest: { roomId: string; wrong: boolean } | null;
  /** The room being created or joined, until the server answers. */
  pendingRoom: string | null;
  /** False until the first room list has arrived from this computer. */
  lobbyReady: boolean;
  computers: FoundComputer[];
  isSearching: boolean;
  searchComputers: () => void;
  dismissPasswordRequest: () => void;
  connectToServer: (url: string, name?: string) => void;
  createRoom: (roomId?: string, password?: string) => void;
  joinRoom: (roomId: string, password?: string) => void;
  leaveRoom: () => void;
  startScreenShare: () => Promise<boolean>;
  stopScreenShare: () => void;
  toggleMic: () => void;
  sendChatMessage: (text: string) => void;
  setUserName: (name: string) => void;
  setServerUrl: (url: string) => void;
  clearError: () => void;
}

const NearcastContext = createContext<NearcastContextType | null>(null);

export function NearcastProvider({ children }: { children: React.ReactNode }) {
  const [serverUrl, setServerUrlState] = useState<string>(() => {
    return mobileStorage.getItem('nearcast_server_url') || '';
  });
  const [userName, setUserNameState] = useState<string>(() => {
    const saved = mobileStorage.getItem('nearcast_username');
    if (saved) return saved;
    const generated = 'Mobile-' + Math.floor(1000 + Math.random() * 9000);
    mobileStorage.setItem('nearcast_username', generated);
    return generated;
  });
  const [selfPublicId, setSelfPublicId] = useState<string | null>(null);
  const [passwordRequest, setPasswordRequest] = useState<{ roomId: string; wrong: boolean } | null>(null);
  const [pendingRoom, setPendingRoom] = useState<string | null>(null);
  const [lobbyReady, setLobbyReady] = useState(false);
  const [computers, setComputers] = useState<FoundComputer[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchId = useRef(0);
  const [startMuted, setStartMutedState] = useState(() => mobileStorage.getItem('nearcast_start_muted') !== 'false');
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const [lobbyState, setLobbyState] = useState<LobbyState>({ rooms: [], onlineUsers: [] });
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [remoteVideoStream, setRemoteVideoStream] = useState<MediaStream | null>(null);
  const [micEnabled, setMicEnabledState] = useState<boolean>(false);
  const [isMutedByHost, setIsMutedByHost] = useState<boolean>(false);
  const [streamStats, setStreamStats] = useState<StreamStats | null>(null);
  const [isSharingScreen, setIsSharingScreen] = useState<boolean>(false);

  // Initialize WebRTC callbacks
  useEffect(() => {
    peerManager.init(
      (peerId, stream) => {
        console.log(`[NearcastContext] Received media stream from ${peerId}`);
        // If stream has video track, mount it as the main stream
        if (stream.getVideoTracks().length > 0) {
          setRemoteVideoStream(stream);
          setStatus('streaming');
        }
      },
      (peerId, peerState) => {
        console.log(`[NearcastContext] Peer state for ${peerId}: ${peerState}`);
      },
      (stats) => {
        setStreamStats(stats);
      }
    );
  }, []);

  // Never leave a button waiting for an answer that does not come.
  useEffect(() => {
    if (!pendingRoom) return;
    const timer = setTimeout(() => {
      setPendingRoom(null);
      setErrorMessage('No answer from the Nearcast computer. Please try again.');
    }, 15000);
    return () => clearTimeout(timer);
  }, [pendingRoom]);

  const searchComputers = useCallback(() => {
    const id = ++searchId.current;
    setComputers([]);
    setIsSearching(true);
    findComputers(
      (computer) => setComputers((prev) => (prev.some((c) => c.url === computer.url) ? prev : [...prev, computer])),
      () => searchId.current !== id,
    )
      .catch((e) => console.warn('[Discovery]', e))
      .finally(() => { if (searchId.current === id) setIsSearching(false); });
  }, []);

  // Register signaling callbacks
  useEffect(() => {
    /** Everything tied to the room we were in; the server connection stays up. */
    const resetRoom = (message: string) => {
      mobileStorage.removeItem('nearcast_active_room');
      peerManager.cleanup();
      setRoomState(null);
      setRemoteVideoStream(null);
      setStreamStats(null);
      setIsSharingScreen(false);
      setIsMutedByHost(false);
      setMicEnabledState(false);
      setChatMessages([]);
      setStatus('connected');
      setErrorMessage(message);
    };

    signalingService.setCallbacks({
      onSession: (publicId) => {
        setSelfPublicId(publicId);
        setStatus((s) => (s === 'in-room' || s === 'streaming' ? s : 'connected'));
        setErrorMessage(null);
      },
      onConnectError: () => {
        setStatus('error');
        setPendingRoom(null);
        setErrorMessage('Cannot reach the Nearcast computer. Check that it is running and on the same Wi-Fi.');
      },
      onPasswordRequired: (data) => {
        mobileStorage.removeItem('nearcast_active_room');
        setPendingRoom(null);
        setPasswordRequest(data);
      },
      onConnect: () => {
        setStatus('connected');
        setErrorMessage(null);
        const savedRoom = mobileStorage.getItem('nearcast_active_room');
        if (savedRoom) {
          console.log(`[NearcastContext] Rejoining active room from storage: ${savedRoom}`);
          signalingService.joinRoom(savedRoom);
        }
      },
      onDisconnect: () => {
        setStatus('disconnected');
        setLobbyState({ rooms: [], onlineUsers: [] });
        setLobbyReady(false);
        peerManager.cleanup();
        setRoomState(null);
        setRemoteVideoStream(null);
        setStreamStats(null);
        setIsSharingScreen(false);
        setMicEnabledState(false);
      },
      onError: (err) => {
        // The connection itself is fine, so the status stays as it is.
        if (err.message === 'Room not found') mobileStorage.removeItem('nearcast_active_room');
        setPendingRoom(null);
        setErrorMessage(err.message || 'Something went wrong');
      },
      onLobbyState: (state) => {
        setLobbyState(state);
        setLobbyReady(true);
      },
      onRoomJoined: async (data) => {
        setRoomState(data.roomState);
        setStatus('in-room');
        setPendingRoom(null);
        setErrorMessage(null);
        setPasswordRequest(null);
        mobileStorage.setItem('nearcast_active_room', data.roomId);

        const socketId = signalingService.getSocketId() || '';
        const me = data.roomState.participants.find((p) => p.id === socketId);
        const micOn = data.roomState.settings.allowMic && !me?.isMutedByHost
          && mobileStorage.getItem('nearcast_start_muted') === 'false';
        setIsMutedByHost(!!me?.isMutedByHost);
        setMicEnabledState(micOn);
        peerManager.setMicEnabled(micOn);

        await peerManager.setupLocalAudio();
        // The microphone question can stay open for a while; we may have left by now.
        if (mobileStorage.getItem('nearcast_active_room') !== data.roomId
          || signalingService.getSocketId() !== socketId) return;
        peerManager.syncParticipants(data.roomState.participants, socketId, data.roomState);

        // Start stats sampling if broadcaster is active
        if (data.roomState.broadcasterId) {
          peerManager.startStatsSampling(data.roomState.broadcasterId);
        }
      },
      onRoomStateUpdate: (state) => {
        setRoomState(state);
        const me = state.participants.find((p) => p.id === signalingService.getSocketId());
        if (me) {
          setIsMutedByHost(me.isMutedByHost);
          // The host can switch microphones off for the whole room.
          if (!me.isHost && (me.isMutedByHost || !state.settings.allowMic)) {
            peerManager.silenceMic();
            setMicEnabledState(false);
          }
        }
        peerManager.syncParticipants(state.participants, signalingService.getSocketId() || '', state);

        // broadcasterId is null while nobody is sharing.
        if (!state.isBroadcasting || !state.broadcasterId) {
          peerManager.stopStatsSampling();
          setStreamStats(null);
          setRemoteVideoStream(null);
          setStatus('in-room');
        } else {
          peerManager.startStatsSampling(state.broadcasterId);
          // The picture can arrive before this message does.
          const stream = peerManager.getVideoStream(state.broadcasterId);
          if (stream) {
            setRemoteVideoStream(stream);
            setStatus('streaming');
          }
        }
      },
      onRoomClosed: () => resetRoom('The room was closed by the host.'),
      onChatHistory: (messages) => {
        setChatMessages(messages);
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => [...prev, msg]);
      },
      onHostMuted: (data) => {
        setIsMutedByHost(data.muted);
        if (data.muted) {
          peerManager.setMicEnabled(false);
          setMicEnabledState(false);
        }
      },
      onKicked: () => resetRoom('The host removed you from the room.'),
      onBanned: () => resetRoom('You are banned from this room.'),
      onOffer: async ({ from, offer }) => {
        await peerManager.handleOffer(from, offer);
      },
      onAnswer: async ({ from, answer }) => {
        await peerManager.handleAnswer(from, answer);
      },
      onCandidate: async ({ from, candidate }) => {
        await peerManager.handleCandidate(from, candidate);
      },
    });
  }, []);

  const setUserName = useCallback((name: string) => {
    setUserNameState(name);
    mobileStorage.setItem('nearcast_username', name);
    signalingService.setName(name);
  }, []);

  const setStartMuted = useCallback((muted: boolean) => {
    setStartMutedState(muted);
    mobileStorage.setItem('nearcast_start_muted', String(muted));
  }, []);

  const dismissPasswordRequest = useCallback(() => setPasswordRequest(null), []);

  const setServerUrl = useCallback((url: string) => {
    setServerUrlState(url);
    mobileStorage.setItem('nearcast_server_url', url);
  }, []);

  const connectToServer = useCallback((url: string, name?: string) => {
    if (!url.trim()) {
      setErrorMessage('Scan the QR code shown in Nearcast on the computer, or enter its address in Settings.');
      return;
    }
    // A saved room belongs to the server it was joined on.
    if (url !== mobileStorage.getItem('nearcast_server_url')) mobileStorage.removeItem('nearcast_active_room');
    peerManager.cleanup();
    setRoomState(null);
    setRemoteVideoStream(null);
    setIsSharingScreen(false);
    setStatus('connecting');
    setLobbyReady(false);
    setLobbyState({ rooms: [], onlineUsers: [] });
    searchId.current += 1; // a computer was chosen: stop looking
    setIsSearching(false);
    setErrorMessage(null);
    const chosenName = name || userName;
    if (name) setUserName(name);
    setServerUrl(url);
    signalingService.connect(url, chosenName);
  }, [userName, setUserName, setServerUrl]);

  // Reconnect to the last computer when the app opens.
  useEffect(() => {
    if (serverUrl) connectToServer(serverUrl);
    else searchComputers();
    // Only once, at start-up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createRoom = useCallback((roomId?: string, password?: string) => {
    setErrorMessage(null);
    setPendingRoom(roomId || 'room');
    signalingService.createRoom(roomId, password);
  }, []);

  const joinRoom = useCallback((roomId: string, password?: string) => {
    setErrorMessage(null);
    setPendingRoom(roomId);
    signalingService.joinRoom(roomId, password);
  }, []);

  const leaveRoom = useCallback(() => {
    mobileStorage.removeItem('nearcast_active_room');
    signalingService.leaveRoom();
    peerManager.stopScreenCapture();
    setIsSharingScreen(false);
    peerManager.cleanup();
    setRoomState(null);
    setRemoteVideoStream(null);
    setChatMessages([]);
    setStatus('connected');
  }, []);

  const startScreenShare = useCallback(async () => {
    try {
      const stream = await peerManager.startScreenCapture(
        roomState?.participants,
        signalingService.getSocketId() || undefined
      );
      if (stream) {
        setIsSharingScreen(true);
        return true;
      }
      return false;
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to start screen capture');
      return false;
    }
  }, [roomState]);

  const stopScreenShare = useCallback(() => {
    peerManager.stopScreenCapture();
    setIsSharingScreen(false);
  }, []);

  const toggleMic = useCallback(() => {
    if (isMutedByHost) return;
    const nextState = !micEnabled;
    peerManager.setMicEnabled(nextState);
    setMicEnabledState(nextState);
  }, [micEnabled, isMutedByHost]);

  const sendChatMessage = useCallback((text: string) => {
    if (!text.trim()) return;
    signalingService.sendChatMessage(text);
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  return (
    <NearcastContext.Provider
      value={{
        serverUrl,
        userName,
        status,
        errorMessage,
        lobbyState,
        roomState,
        chatMessages,
        remoteVideoStream,
        micEnabled,
        isMutedByHost,
        streamStats,
        isSharingScreen,
        selfPublicId,
        startMuted,
        setStartMuted,
        passwordRequest,
        pendingRoom,
        lobbyReady,
        computers,
        isSearching,
        searchComputers,
        dismissPasswordRequest,
        connectToServer,
        createRoom,
        joinRoom,
        leaveRoom,
        startScreenShare,
        stopScreenShare,
        toggleMic,
        sendChatMessage,
        setUserName,
        setServerUrl,
        clearError,
      }}
    >
      {children}
    </NearcastContext.Provider>
  );
}

export function useNearcast() {
  const context = useContext(NearcastContext);
  if (!context) {
    throw new Error('useNearcast must be used within a NearcastProvider');
  }
  return context;
}

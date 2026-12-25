import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSignaling } from './SignalingContext';
import { useNotification } from './NotificationContext';
import { useLocalMedia, getElectron, captureOptions, type CaptureSources } from '../hooks/useLocalMedia';
import { useMeshNetwork } from '../hooks/useMeshNetwork';
import type { ChatMessage, RoomState, StreamStats, StatsHistory } from '../types';
import { audioEngine } from '../lib/audioEngine';
import { statsStore, useStreamStats, useStatsPolling } from '../lib/statsStore';
import { bitrateFor, LATENCY_TARGET_MS, type ContentMode, type LatencyMode } from '../lib/webrtcConfig';

// ─── Sub-Context Definitions ───────────────────────────────────────────────

interface PasswordPrompt {
  roomId: string;
  wrong: boolean;
  attempt: number;
}

interface RoomDataContextType {
  roomState: RoomState | null;
  connectionStatus: string;
  preferredCodec: string;
  banInfo: { expiry: number } | null;
  clearBan: () => void;
  passwordPrompt: PasswordPrompt | null;
  clearPasswordPrompt: () => void;
  selfId: string | null;
  createRoom: (roomId: string, password?: string) => void;
  joinRoom: (roomId: string, password?: string) => void;
  leaveRoom: () => void;
  /** The room being created or joined, until the server answers. */
  pendingRoom: string | null;
  updateRoomSettings: (settings: Partial<RoomState['settings']>) => void;
  kickUser: (targetId: string) => void;
  banUser: (targetId: string, duration: number) => void;
  muteUser: (targetId: string, muted: boolean) => void;
  inviteUser: (targetId: string) => void;
  setPreferredCodec: (codec: string) => void;
}

interface RoomChatContextType {
  chatMessages: ChatMessage[];
  sendMessage: (text: string, senderName?: string) => void;
}

type SourcePickerState = { isOpen: boolean; sources: CaptureSources['sources'] };

interface RoomMediaContextType {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  micEnabled: boolean;
  setMicEnabled: (enabled: boolean) => void;
  startBroadcast: (res: number, fps: number, mode: ContentMode) => Promise<void>;
  stopBroadcast: () => void;
  /** Changes resolution, FPS and content type of the live share, and the encoder settings. */
  setStreamingQuality: (resolution: number, fps: number, mode: ContentMode) => void;
  /** Viewer only: how much the browser buffers before playing. */
  latencyMode: LatencyMode;
  setLatencyMode: (mode: LatencyMode) => void;
  sourcePicker: SourcePickerState & { onSelect: (id: string) => void; onClose: () => void };
  isStartingBroadcast: boolean;
}

interface RoomStatsContextType {
  stats: StreamStats | null;
  statsHistory: StatsHistory;
}

const RoomDataContext = createContext<RoomDataContextType | undefined>(undefined);
const RoomChatContext = createContext<RoomChatContextType | undefined>(undefined);
const RoomMediaContext = createContext<RoomMediaContextType | undefined>(undefined);
const RoomStatsContext = createContext<RoomStatsContextType | undefined>(undefined);

/** Identifies a stream by its tracks, so a re-wrapped stream with the same tracks counts as unchanged. */
const trackKey = (stream: MediaStream | null) =>
  stream ? stream.getTracks().map((t) => t.id).sort().join() : '';

const clearHash = () => {
  if (window.location.hash) history.replaceState(null, '', window.location.pathname + window.location.search);
};

// ─── Provider ──────────────────────────────────────────────────────────────

export const RoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { socket, selfPublicId, setInvitation } = useSignaling();
  const { notify } = useNotification();

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [preferredCodec, setPreferredCodec] = useState('auto');
  const [banInfo, setBanInfo] = useState<{ expiry: number } | null>(null);
  const [passwordPrompt, setPasswordPrompt] = useState<PasswordPrompt | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [sourcePicker, setSourcePicker] = useState<SourcePickerState>({ isOpen: false, sources: [] });
  const [pendingRoom, setPendingRoom] = useState<string | null>(null);
  const [isStartingBroadcast, setIsStartingBroadcast] = useState(false);
  const isStartingBroadcastRef = useRef(false);
  const qualityRef = useRef({ resolution: 720, fps: 30, mode: 'video' as ContentMode });
  const [latencyMode, setLatencyModeState] = useState<LatencyMode>('auto');

  const {
    localStream,
    micStream,
    micEnabled,
    setMicEnabled,
    releaseMic,
    adoptScreenStream,
    startScreenCapture,
    stopScreenCapture,
    applyCaptureQuality,
  } = useLocalMedia({
    onStopBroadcast: useCallback(() => {
      socket?.emit('broadcast-state', false);
    }, [socket]),
  });

  const handleRemoteStream = useCallback((peerId: string, stream: MediaStream) => {
    // New MediaStream object so React sees the change (tracks are shared, not copied).
    setRemoteStreams((prev) => new Map(prev).set(peerId, new MediaStream(stream.getTracks())));
  }, []);

  const { broadcastVideo, getPeerConnection, setStreamingParameters, setPlayoutTarget } = useMeshNetwork({
    socket,
    roomState,
    preferredCodec,
    micStream,
    localStream,
    onRemoteStream: handleRemoteStream,
    onConnectionStatus: setConnectionStatus,
  });

  /** Everything that must happen when this client is no longer in a room. */
  const resetRoom = useCallback(() => {
    stopScreenCapture();
    releaseMic();
    setRoomState(null);
    setChatMessages([]);
    setRemoteStreams(new Map());
    setConnectionStatus('disconnected');
    setSourcePicker({ isOpen: false, sources: [] });
    audioEngine.reset();
    statsStore.reset();
  }, [stopScreenCapture, releaseMic]);

  // Never leave a button waiting for an answer that does not come.
  useEffect(() => {
    if (!pendingRoom) return;
    const timer = setTimeout(() => {
      setPendingRoom(null);
      notify('No answer from the Nearcast computer. Please try again.', 'error');
    }, 10_000);
    return () => clearTimeout(timer);
  }, [pendingRoom, notify]);

  // ── Signaling event listeners ───────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const onRoomJoined = ({ roomState: rs, isHost }: { roomState: RoomState; isHost: boolean }) => {
      setPendingRoom(null);
      setRoomState((prev) => {
        if (prev?.id !== rs.id) notify(isHost ? `Room created: ${rs.id}` : `Joined room: ${rs.id}`, 'success');
        return rs;
      });
      setPasswordPrompt(null);
      setBanInfo(null);
      setInvitation(null);
    };
    const onRoomUpdate = (state: RoomState) => setRoomState(state);
    const onRoomClosed = ({ reason }: { reason?: string } = {}) => {
      notify(reason === 'host-disconnected'
        ? 'The host lost their connection, so the room was closed.'
        : 'Room has been closed by the host.', 'warning');
      resetRoom();
      clearHash();
    };
    const onKicked = () => {
      notify('You have been removed from the room.', 'error');
      resetRoom();
      clearHash();
    };
    const onBanned = ({ expiry }: { expiry: number }) => {
      setPendingRoom(null);
      notify('You have been banned from this room.', 'error');
      setBanInfo({ expiry });
      resetRoom();
      clearHash();
    };
    const onPasswordRequired = ({ roomId, wrong }: { roomId: string; wrong: boolean }) => {
      setPendingRoom(null);
      setPasswordPrompt((prev) => ({ roomId, wrong, attempt: (prev?.attempt ?? 0) + 1 }));
    };
    const onChatMessage = (data: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-199), data]);
    };
    const onChatHistory = (history: ChatMessage[]) => {
      setChatMessages(history.slice(-200));
    };
    // A host mute switches the mic off. Lifting it only allows the mic again;
    // it never switches it back on behind the user's back.
    const onHostMuted = ({ muted }: { muted: boolean }) => {
      if (muted) {
        setMicEnabled(false);
        notify('The host muted your microphone.', 'warning');
      } else {
        notify('The host allowed your microphone again.', 'info');
      }
    };
    const onError = ({ message }: { message: string }) => {
      setPendingRoom(null);
      notify(message, 'error');
      if (message === 'Room not found') clearHash();
    };

    socket.on('room-joined', onRoomJoined);
    socket.on('room-state-update', onRoomUpdate);
    socket.on('room-closed', onRoomClosed);
    socket.on('kicked', onKicked);
    socket.on('banned', onBanned);
    socket.on('password-required', onPasswordRequired);
    socket.on('chat-message', onChatMessage);
    socket.on('chat-history', onChatHistory);
    socket.on('host-muted', onHostMuted);
    socket.on('error', onError);

    return () => {
      socket.off('room-joined', onRoomJoined);
      socket.off('room-state-update', onRoomUpdate);
      socket.off('room-closed', onRoomClosed);
      socket.off('kicked', onKicked);
      socket.off('banned', onBanned);
      socket.off('password-required', onPasswordRequired);
      socket.off('chat-message', onChatMessage);
      socket.off('chat-history', onChatHistory);
      socket.off('host-muted', onHostMuted);
      socket.off('error', onError);
    };
  }, [socket, setInvitation, setMicEnabled, notify, resetRoom]);

  // Host turned viewer mics off: follow it.
  const selfId = socket?.id ?? null;
  const isHost = !!roomState && selfId === roomState.hostId;
  useEffect(() => {
    if (roomState && !roomState.settings.allowMic && !isHost && micEnabled) {
      setMicEnabled(false);
      socket?.emit('toggle-mic', false);
    }
  }, [roomState, isHost, micEnabled, setMicEnabled, socket]);

  // Pick the broadcaster's stream for the video player. Only replace it when
  // its tracks actually changed, so the player never restarts for nothing.
  const broadcasterId = roomState?.isBroadcasting ? (roomState.broadcasterId || roomState.hostId) : null;
  const candidateStream = broadcasterId ? remoteStreams.get(broadcasterId) ?? null : null;
  const candidateKey = trackKey(candidateStream);
  // Keyed on the track ids on purpose: a new MediaStream object with the same tracks must not count as a change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const remoteStream = useMemo(() => candidateStream, [candidateKey]);

  // Voice from everyone except the broadcaster's own video stream goes through the audio engine.
  useEffect(() => {
    const activePeerIds = new Set<string>();
    remoteStreams.forEach((stream, peerId) => {
      if (peerId.startsWith('relay-')) return; // played by the video itself
      if (peerId === broadcasterId && stream.getVideoTracks().length > 0) return;
      activePeerIds.add(peerId);
      audioEngine.attachPeerStream(peerId, stream);
    });
    audioEngine.pruneInactivePeers(activePeerIds);
  }, [remoteStreams, broadcasterId]);

  // ── Actions ─────────────────────────────────────────────────────────────
  const createRoom = useCallback((roomId: string, password?: string) => {
    setPendingRoom(roomId);
    socket?.emit('create-room', { roomId, password });
  }, [socket]);

  const joinRoom = useCallback((roomId: string, password?: string) => {
    setPendingRoom(roomId);
    socket?.emit('join-room', { roomId, password });
  }, [socket]);

  const leaveRoom = useCallback(() => {
    socket?.emit('leave-room');
    resetRoom();
    clearHash();
  }, [socket, resetRoom]);

  const clearPasswordPrompt = useCallback(() => setPasswordPrompt(null), []);
  const clearBan = useCallback(() => setBanInfo(null), []);

  const stopBroadcast = useCallback(() => {
    stopScreenCapture();
    socket?.emit('broadcast-state', false);
  }, [stopScreenCapture, socket]);

  const goLive = useCallback((stream: MediaStream) => {
    const { resolution, fps, mode } = qualityRef.current;
    socket?.emit('broadcast-state', true);
    setStreamingParameters(bitrateFor(resolution, fps), fps, mode);
    stream.getTracks().forEach((track) => broadcastVideo(track, stream));
    if (stream.getAudioTracks().length === 0) {
      notify('Sharing without sound. To include it, share again and turn on audio in the picker.', 'info');
    }
  }, [socket, setStreamingParameters, broadcastVideo, notify]);

  const startBroadcast = useCallback(async (resolution: number, fps: number, mode: ContentMode) => {
    if (isStartingBroadcastRef.current) return;
    isStartingBroadcastRef.current = true;
    setIsStartingBroadcast(true);
    qualityRef.current = { resolution, fps, mode };
    try {
      const result = await startScreenCapture(resolution, fps);
      if (!result) return;
      if ('sources' in result) {
        setSourcePicker({ isOpen: true, sources: result.sources });
        return;
      }
      goLive(result);
    } finally {
      isStartingBroadcastRef.current = false;
      setIsStartingBroadcast(false);
    }
  }, [startScreenCapture, goLive]);

  // Electron: the user picked a source in our picker.
  const handleSourceSelect = useCallback(async (sourceId: string) => {
    const electron = getElectron();
    if (!electron?.selectSource || isStartingBroadcastRef.current) return;
    isStartingBroadcastRef.current = true;
    setIsStartingBroadcast(true);
    setSourcePicker({ isOpen: false, sources: [] });
    const { resolution, fps } = qualityRef.current;
    try {
      electron.selectSource(sourceId);
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia(captureOptions(resolution, fps));
      } catch (err) {
        const name = (err as DOMException)?.name;
        if (name === 'NotAllowedError' || name === 'AbortError') return;
        // Window capture has no loopback audio: retry with video only.
        electron.selectSource(sourceId);
        stream = await navigator.mediaDevices.getDisplayMedia(captureOptions(resolution, fps, false));
      }
      adoptScreenStream(stream);
      goLive(stream);
    } catch (err) {
      console.error('[RoomContext] Screen capture failed:', err);
      notify('Could not start screen sharing.', 'error');
    } finally {
      isStartingBroadcastRef.current = false;
      setIsStartingBroadcast(false);
    }
  }, [adoptScreenStream, goLive, notify]);

  const setStreamingQuality = useCallback((resolution: number, fps: number, mode: ContentMode) => {
    qualityRef.current = { resolution, fps, mode };
    applyCaptureQuality(resolution, fps);
    setStreamingParameters(bitrateFor(resolution, fps), fps, mode);
  }, [applyCaptureQuality, setStreamingParameters]);

  const setLatencyMode = useCallback((mode: LatencyMode) => {
    setLatencyModeState(mode);
    setPlayoutTarget(LATENCY_TARGET_MS[mode]);
  }, [setPlayoutTarget]);

  // The server uses the session's own name as the sender.
  const sendMessage = useCallback((text: string) => {
    socket?.emit('chat-message', { text });
  }, [socket]);

  const updateRoomSettings = useCallback((settings: Partial<RoomState['settings']>) => {
    socket?.emit('update-room-settings', settings);
  }, [socket]);

  const kickUser = useCallback((targetId: string) => socket?.emit('kick-user', targetId), [socket]);
  const banUser = useCallback((targetId: string, duration: number) => socket?.emit('ban-user', { targetId, durationMinutes: duration }), [socket]);
  const muteUser = useCallback((targetId: string, muted: boolean) => socket?.emit('mute-user', { targetId, muted }), [socket]);
  const inviteUser = useCallback((targetId: string) => socket?.emit('invite-user', targetId), [socket]);

  const handleToggleMic = useCallback(async (enabled: boolean) => {
    if (enabled && roomState && !isHost && !roomState.settings.allowMic) {
      notify('The host has turned off viewer microphones.', 'info');
      return;
    }
    const result = await setMicEnabled(enabled);
    if (enabled && !result) {
      notify(window.isSecureContext
        ? 'No microphone available, or access was blocked.'
        : 'Microphones need a secure (https) page. Open the https address instead.', 'error');
    }
    socket?.emit('toggle-mic', result);
  }, [setMicEnabled, socket, notify, roomState, isHost]);

  // Stats: viewers measure the broadcaster; the host measures the first online viewer.
  // With the relay, both sides measure their connection to the relay.
  const isSending = isHost && roomState?.source !== 'obs';
  const targetPeerId = isSending
    ? (roomState?.relayId && roomState.relayId === broadcasterId ? broadcasterId : roomState?.participants.find((p) => p.id !== selfId && p.status === 'online')?.id ?? null)
    : broadcasterId;
  useStatsPolling(getPeerConnection, targetPeerId, isSending, !!roomState);

  // ── Context values ──────────────────────────────────────────────────────
  const dataValue = useMemo(() => ({
    roomState,
    connectionStatus,
    preferredCodec,
    banInfo,
    clearBan,
    passwordPrompt,
    clearPasswordPrompt,
    selfId,
    createRoom,
    joinRoom,
    leaveRoom,
    pendingRoom,
    updateRoomSettings,
    kickUser,
    banUser,
    muteUser,
    inviteUser,
    setPreferredCodec,
  }), [
    roomState, connectionStatus, preferredCodec, banInfo, clearBan, passwordPrompt, clearPasswordPrompt, selfId,
    createRoom, joinRoom, leaveRoom, pendingRoom, updateRoomSettings, kickUser, banUser, muteUser, inviteUser,
  ]);

  // Your own messages are found by your public id, which survives a reconnect (a socket id does not).
  const chatValue = useMemo(() => ({
    chatMessages: chatMessages.map((m) => ({ ...m, isSelf: !!selfPublicId && m.senderId === selfPublicId })),
    sendMessage,
  }), [chatMessages, selfPublicId, sendMessage]);

  const closeSourcePicker = useCallback(() => setSourcePicker({ isOpen: false, sources: [] }), []);
  const mediaValue = useMemo(() => ({
    localStream,
    remoteStream,
    micEnabled,
    setMicEnabled: handleToggleMic,
    startBroadcast,
    stopBroadcast,
    setStreamingQuality,
    latencyMode,
    setLatencyMode,
    sourcePicker: { ...sourcePicker, onSelect: handleSourceSelect, onClose: closeSourcePicker },
    isStartingBroadcast,
  }), [
    localStream, remoteStream, micEnabled, handleToggleMic, startBroadcast, stopBroadcast,
    setStreamingQuality, latencyMode, setLatencyMode, sourcePicker, handleSourceSelect, closeSourcePicker, isStartingBroadcast,
  ]);

  return (
    <RoomDataContext.Provider value={dataValue}>
      <RoomChatContext.Provider value={chatValue}>
        <RoomMediaContext.Provider value={mediaValue}>
          <RoomStatsContextContainer>
            {children}
          </RoomStatsContextContainer>
        </RoomMediaContext.Provider>
      </RoomChatContext.Provider>
    </RoomDataContext.Provider>
  );
};

/** Keeps the 1 Hz stats updates away from every other context consumer. */
const RoomStatsContextContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { stats, history } = useStreamStats();
  const value = useMemo(() => ({ stats, statsHistory: history }), [stats, history]);
  return <RoomStatsContext.Provider value={value}>{children}</RoomStatsContext.Provider>;
};

/* eslint-disable react-refresh/only-export-components */
export const useRoomData = () => {
  const context = useContext(RoomDataContext);
  if (!context) throw new Error('useRoomData must be used within a RoomProvider');
  return context;
};

export const useRoomChat = () => {
  const context = useContext(RoomChatContext);
  if (!context) throw new Error('useRoomChat must be used within a RoomProvider');
  return context;
};

export const useRoomMedia = () => {
  const context = useContext(RoomMediaContext);
  if (!context) throw new Error('useRoomMedia must be used within a RoomProvider');
  return context;
};

export const useRoomStats = () => {
  const context = useContext(RoomStatsContext);
  if (!context) throw new Error('useRoomStats must be used within a RoomProvider');
  return context;
};

export const useRoom = () => ({ ...useRoomData(), ...useRoomChat(), ...useRoomMedia() });

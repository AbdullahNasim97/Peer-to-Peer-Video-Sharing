import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSignaling } from './SignalingContext';
import { useNotification } from './NotificationContext';
import { useLocalMedia } from '../hooks/useLocalMedia';
import { useMeshNetwork } from '../hooks/useMeshNetwork';
import type { RoomState, StreamStats, StatsHistory } from '../types';
import type { ChatMessage } from '../components/ChatPanel';
import { audioEngine } from '../lib/audioEngine';
import { statsStore, useStreamStats, useStatsPolling } from '../lib/statsStore';
import { BITRATE_TIERS } from '../lib/webrtcConfig';

// ─── Sub-Context Definitions ───────────────────────────────────────────────

interface RoomDataContextType {
  roomState: RoomState | null;
  connectionStatus: string;
  preferredCodec: string;
  banInfo: { expiry: number } | null;
  selfId: string | null;
  createRoom: (roomId: string, password?: string) => void;
  joinRoom: (roomId: string, password?: string) => void;
  leaveRoom: () => void;
  updateRoomSettings: (settings: Partial<RoomState['settings']>) => void;
  kickUser: (targetId: string) => void;
  banUser: (targetId: string, duration: number) => void;
  muteUser: (targetId: string, muted: boolean) => void;
  inviteUser: (targetId: string) => void;
  setPreferredCodec: (codec: string) => void;
}

interface RoomChatContextType {
  chatMessages: ChatMessage[];
  sendMessage: (text: string, senderName: string) => void;
}

interface RoomMediaContextType {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  micEnabled: boolean;
  setMicEnabled: (enabled: boolean) => void;
  startBroadcast: (res: number, fps: number) => Promise<void>;
  stopBroadcast: () => void;
  setStreamingQuality: (bitrate: number, fps: number) => void;
  sourcePicker: { isOpen: boolean; sources: any[]; onSelect: (id: string) => void; onClose: () => void };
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

// ─── Provider ──────────────────────────────────────────────────────────────

export const RoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { socket, setInvitation } = useSignaling();
  const { notify } = useNotification();

  // 1. Data State
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [preferredCodec, setPreferredCodec] = useState('auto');
  const [banInfo, setBanInfo] = useState<{ expiry: number } | null>(null);

  // 2. Chat State (strictly bounded to max 200 messages to prevent unbounded memory growth)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // 3. Media State
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  // 4. Source Picker State
  const [sourcePicker, setSourcePicker] = useState<{ isOpen: boolean; sources: any[] }>({ isOpen: false, sources: [] });
  const [isStartingBroadcast, setIsStartingBroadcast] = useState(false);
  const isStartingBroadcastRef = useRef(false);

  // ── Local media hook ────────────────────────────────────────────────────
  const {
    localStream,
    micStream,
    micEnabled,
    setMicEnabled,
    setLocalStream,
    startScreenCapture,
    stopScreenCapture,
  } = useLocalMedia({
    onStopBroadcast: useCallback(() => {
      socket?.emit('broadcast-state', false);
    }, [socket]),
  });

  // Stable ref to roomState for real-time track updates without callback invalidation
  const roomStateRef = useRef<RoomState | null>(roomState);
  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  // ── Stable callbacks for networking ─────────────────────────────────────
  const handleRemoteStream = useCallback((peerId: string, stream: MediaStream) => {
    // Clone incoming tracks into a fresh MediaStream instance so React state detects reference change
    const freshStream = new MediaStream(stream.getTracks());
    setRemoteStreams((prev) => {
      const next = new Map(prev);
      next.set(peerId, freshStream);
      return next;
    });

    // If this stream belongs to the broadcaster or has video tracks, update remoteStream directly
    const hasVideo = freshStream.getVideoTracks().length > 0;
    const isBroadcaster = roomStateRef.current?.broadcasterId === peerId ||
      (roomStateRef.current?.isBroadcasting && roomStateRef.current?.hostId === peerId);
    if (hasVideo || isBroadcaster) {
      setRemoteStream(freshStream);
    }
  }, []);

  const handleConnectionStatus = useCallback((status: string) => {
    setConnectionStatus(status);
  }, []);

  const { syncMesh, broadcastVideo, getPeerConnection, setStreamingParameters } = useMeshNetwork({
    socket,
    roomState,
    preferredCodec,
    micStream,
    localStream,
    onRemoteStream: handleRemoteStream,
    onConnectionStatus: handleConnectionStatus,
  });

  // ── Signaling event listeners ───────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const onRoomJoined = ({ roomState: rs, isHost }: { roomState: RoomState; isHost: boolean }) => {
      console.log('[RoomContext] Room joined successfully:', rs.id);
      const message = isHost ? `Room created: ${rs.id}` : `Joined room: ${rs.id}`;
      notify(message, 'success');
      setRoomState(rs);
      setInvitation(null);
    };

    const onRoomUpdate = (state: RoomState) => {
      setRoomState(state);
      if (state.broadcasterId && state.isBroadcasting) {
        setRemoteStreams((currentMap) => {
          const bStream = currentMap.get(state.broadcasterId!);
          if (bStream && bStream.getVideoTracks().length > 0) {
            setRemoteStream(bStream);
          }
          return currentMap;
        });
      }
    };

    const onRoomClosed = () => {
      notify('Room has been closed by the host.', 'warning');
      setRoomState(null);
      setRemoteStream(null);
      setRemoteStreams(new Map());
      setConnectionStatus('disconnected');
      audioEngine.reset();
      statsStore.reset();
    };

    const onKicked = () => {
      notify('You have been kicked from the room.', 'error');
      setRoomState(null);
      setRemoteStream(null);
      setRemoteStreams(new Map());
      setConnectionStatus('disconnected');
      audioEngine.reset();
      statsStore.reset();
    };

    const onBanned = ({ expiry }: { expiry: number }) => {
      notify('You have been banned from this room.', 'error');
      setBanInfo({ expiry });
      setRoomState(null);
      setRemoteStream(null);
      setRemoteStreams(new Map());
      setConnectionStatus('disconnected');
      audioEngine.reset();
      statsStore.reset();
    };

    const onChatMessage = (data: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-199), { ...data, isSelf: data.fromId === socket.id }]);
    };

    const onChatHistory = (history: ChatMessage[]) => {
      setChatMessages(history.slice(-200).map((msg) => ({ ...msg, isSelf: msg.fromId === socket.id })));
    };

    const onHostMuted = ({ muted }: { muted: boolean }) => {
      setMicEnabled(!muted);
    };

    const onError = ({ message }: { message: string }) => {
      notify(message, 'error');
      if (message === 'Room not found') {
        window.location.hash = '';
      }
    };

    socket.on('room-joined', onRoomJoined);
    socket.on('room-state-update', onRoomUpdate);
    socket.on('room-closed', onRoomClosed);
    socket.on('kicked', onKicked);
    socket.on('banned', onBanned);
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
      socket.off('chat-message', onChatMessage);
      socket.off('chat-history', onChatHistory);
      socket.off('host-muted', onHostMuted);
      socket.off('error', onError);
    };
  }, [socket, setInvitation, setMicEnabled, notify]);

  // ── Sync mesh and enforce settings ─────────────────────────────────────
  useEffect(() => {
    syncMesh();
  }, [roomState?.participants, syncMesh]);

  useEffect(() => {
    if (roomState && !roomState.settings.allowMic && socket?.id !== roomState.hostId) {
      if (micEnabled) setMicEnabled(false);
    }
  }, [roomState?.settings.allowMic, socket?.id, micEnabled, setMicEnabled]);

  useEffect(() => {
    const broadcasterId = roomState?.broadcasterId || (roomState?.isBroadcasting ? roomState?.hostId : null);
    if (!broadcasterId) {
      setRemoteStream(null);
      return;
    }
    const stream = remoteStreams.get(broadcasterId);
    setRemoteStream(stream ? new MediaStream(stream.getTracks()) : null);
  }, [roomState?.broadcasterId, roomState?.isBroadcasting, roomState?.hostId, remoteStreams]);

  // ── Audio Engine Management (Singleton Lifecycle) ──────────────────────
  useEffect(() => {
    const broadcasterId = roomState?.broadcasterId;
    const activePeerIds = new Set<string>();

    remoteStreams.forEach((stream, peerId) => {
      // If the peer is the active broadcaster AND the stream has video, the video player plays it.
      // Otherwise, the audio engine plays the peer's mic audio unhindered.
      const hasVideo = stream.getVideoTracks().length > 0;
      if (peerId === broadcasterId && hasVideo) return;
      activePeerIds.add(peerId);
      audioEngine.attachPeerStream(peerId, stream);
    });

    audioEngine.pruneInactivePeers(activePeerIds);

    return () => {
      if (!roomState) {
        audioEngine.reset();
      }
    };
  }, [remoteStreams, roomState]);

  // ── Action Callbacks ────────────────────────────────────────────────────
  const createRoom = useCallback((roomId: string, password?: string) => {
    socket?.emit('create-room', { roomId, password });
  }, [socket]);

  const joinRoom = useCallback((roomId: string, password?: string) => {
    socket?.emit('join-room', { roomId, password });
  }, [socket]);

  const leaveRoom = useCallback(() => {
    socket?.emit('leave-room');
    setRoomState(null);
    setChatMessages([]);
    setRemoteStream(null);
    setRemoteStreams(new Map());
    setConnectionStatus('disconnected');
    audioEngine.reset();
    statsStore.reset();
  }, [socket]);

  const stopBroadcast = useCallback(() => {
    stopScreenCapture();
    socket?.emit('broadcast-state', false);
  }, [stopScreenCapture, socket]);

  const startBroadcast = useCallback(async (res: number, fps: number) => {
    if (isStartingBroadcastRef.current) {
      console.warn('[RoomContext] Broadcast initiation already active, ignoring concurrent call');
      return;
    }
    isStartingBroadcastRef.current = true;
    setIsStartingBroadcast(true);

    try {
      const result = await startScreenCapture(res, fps);
      if (!result) return;

      if ('sources' in result) {
        setSourcePicker({ isOpen: true, sources: result.sources });
        return;
      }

      const stream = result;
      socket?.emit('broadcast-state', true);

      // Apply high-performance LAN streaming parameters
      const targetBitrate = fps >= 60 ? BITRATE_TIERS.ULTRA_60 : BITRATE_TIERS.HD_30;
      setStreamingParameters(targetBitrate, fps);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) await broadcastVideo(videoTrack, stream);
      stream.getAudioTracks().forEach((track) => broadcastVideo(track, stream));
    } catch (err) {
      console.error('[RoomContext] startBroadcast failed:', err);
    } finally {
      isStartingBroadcastRef.current = false;
      setIsStartingBroadcast(false);
    }
  }, [startScreenCapture, socket, broadcastVideo, setStreamingParameters]);

  const handleSourceSelect = useCallback(async (sourceId: string) => {
    const electron = (window as any).electron;
    if (electron?.selectSource) {
      if (isStartingBroadcastRef.current) return;
      isStartingBroadcastRef.current = true;
      setIsStartingBroadcast(true);

      try {
        electron.selectSource(sourceId);
        setSourcePicker({ isOpen: false, sources: [] });

        let stream: MediaStream | null = null;
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true,
          });
        } catch (err: any) {
          if (err.name === 'NotAllowedError' || err.name === 'AbortError') {
            console.log('[RoomContext] Screen selection cancelled');
            return;
          }
          // Retry video-only if audio capture fails (e.g. window sharing without loopback)
          try {
            stream = await navigator.mediaDevices.getDisplayMedia({
              video: true,
              audio: false,
            });
          } catch (err2: any) {
            if (err2.name === 'NotAllowedError' || err2.name === 'AbortError') return;
            console.error('[RoomContext] getDisplayMedia fallback error:', err2);
            return;
          }
        }

        if (!stream) return;

        setLocalStream(stream);
        socket?.emit('broadcast-state', true);
        setStreamingParameters(BITRATE_TIERS.ULTRA_60, 60);

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            stopBroadcast();
          };
          await broadcastVideo(videoTrack, stream);
        }
        stream.getAudioTracks().forEach((track) => broadcastVideo(track, stream));
      } catch (err) {
        console.error('[RoomContext] handleSourceSelect error:', err);
      } finally {
        isStartingBroadcastRef.current = false;
        setIsStartingBroadcast(false);
      }
    }
  }, [socket, broadcastVideo, setLocalStream, setStreamingParameters, stopBroadcast]);

  const setStreamingQuality = useCallback((bitrate: number, fps: number) => {
    setStreamingParameters(bitrate, fps);
  }, [setStreamingParameters]);

  const sendMessage = useCallback((text: string, senderName: string) => {
    socket?.emit('chat-message', { from: senderName, text });
  }, [socket]);

  const updateRoomSettings = useCallback((settings: Partial<RoomState['settings']>) => {
    socket?.emit('update-room-settings', settings);
  }, [socket]);

  const kickUser = useCallback((targetId: string) => socket?.emit('kick-user', targetId), [socket]);
  const banUser = useCallback((targetId: string, duration: number) => socket?.emit('ban-user', { targetId, durationMinutes: duration }), [socket]);
  const muteUser = useCallback((targetId: string, muted: boolean) => socket?.emit('mute-user', { targetId, muted }), [socket]);
  const inviteUser = useCallback((targetId: string) => socket?.emit('invite-user', targetId), [socket]);

  const handleToggleMic = useCallback((enabled: boolean) => {
    setMicEnabled(enabled);
    socket?.emit('toggle-mic', enabled);
  }, [setMicEnabled, socket]);

  // ── Decoupled Stats Polling (Runs in background without triggering RoomProvider renders) ──
  const isHost = socket?.id === roomState?.hostId;
  const targetPeerId = isHost
    ? (roomState?.participants.find((p) => p.id !== socket?.id)?.id ?? null)
    : (roomState?.broadcasterId || roomState?.hostId || null);

  useStatsPolling(getPeerConnection, targetPeerId, isHost, !!roomState);

  // ── Context Value Memoization ───────────────────────────────────────────
  const dataValue = useMemo(() => ({
    roomState,
    connectionStatus,
    preferredCodec,
    banInfo,
    selfId: socket?.id ?? null,
    createRoom,
    joinRoom,
    leaveRoom,
    updateRoomSettings,
    kickUser,
    banUser,
    muteUser,
    inviteUser,
    setPreferredCodec,
  }), [
    roomState,
    connectionStatus,
    preferredCodec,
    banInfo,
    socket?.id,
    createRoom,
    joinRoom,
    leaveRoom,
    updateRoomSettings,
    kickUser,
    banUser,
    muteUser,
    inviteUser,
    setPreferredCodec,
  ]);

  const chatValue = useMemo(() => ({ chatMessages, sendMessage }), [chatMessages, sendMessage]);

  const mediaValue = useMemo(() => ({
    localStream,
    remoteStream,
    micEnabled,
    setMicEnabled: handleToggleMic,
    startBroadcast,
    stopBroadcast,
    setStreamingQuality,
    sourcePicker: {
      ...sourcePicker,
      onSelect: handleSourceSelect,
      onClose: () => setSourcePicker({ isOpen: false, sources: [] }),
    },
    isStartingBroadcast,
  }), [
    localStream,
    remoteStream,
    micEnabled,
    handleToggleMic,
    startBroadcast,
    stopBroadcast,
    setStreamingQuality,
    sourcePicker,
    handleSourceSelect,
    isStartingBroadcast,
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

/**
 * Isolated container for stats context — keeps 1Hz stats updates isolated so
 * RoomDataContext, RoomChatContext, and RoomMediaContext consumers never re-render!
 */
const RoomStatsContextContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { stats, history } = useStreamStats();
  const value = useMemo(() => ({ stats, statsHistory: history }), [stats, history]);

  return (
    <RoomStatsContext.Provider value={value}>
      {children}
    </RoomStatsContext.Provider>
  );
};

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

export const useRoom = () => {
  const data = useRoomData();
  const chat = useRoomChat();
  const media = useRoomMedia();

  return {
    ...data,
    ...chat,
    ...media,
  };
};

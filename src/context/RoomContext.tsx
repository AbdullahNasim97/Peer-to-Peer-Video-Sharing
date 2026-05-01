import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { useSignaling } from './SignalingContext';
import { useNotification } from './NotificationContext';
import { useLocalMedia } from '../hooks/useLocalMedia';
import { useMeshNetwork } from '../hooks/useMeshNetwork';
import type { RoomState, StreamStats, StatsHistory } from '../types';
import type { ChatMessage } from '../components/ChatPanel';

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

  // 2. Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // 3. Media State
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  // 4. Stats State
  const [stats] = useState<StreamStats | null>(null);
  const [statsHistory] = useState<StatsHistory>({ bitrate: [], fps: [] });

  // ── Local media hook ────────────────────────────────────────────────────
  const {
    localStream,
    micStream,
    micEnabled,
    setMicEnabled,
    startScreenCapture,
    stopScreenCapture,
  } = useLocalMedia({
    onStopBroadcast: useCallback(() => {
      socket?.emit('broadcast-state', false);
    }, [socket]),
  });

  // ── Stable callbacks for networking ─────────────────────────────────────
  const handleRemoteStream = useCallback((peerId: string, stream: MediaStream) => {
    setRemoteStreams((prev) => {
      const next = new Map(prev);
      next.set(peerId, stream);
      return next;
    });
  }, []);

  const handleConnectionStatus = useCallback((status: string) => {
    setConnectionStatus(status);
  }, []);

  const { syncMesh, broadcastVideo } = useMeshNetwork({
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

    const onRoomJoined = ({ roomState: rs }: { roomState: RoomState }) => {
      console.log('[RoomContext] Room joined successfully:', rs.id);
      setRoomState(rs);
      setInvitation(null);
      notify(`Joined room: ${rs.id}`, 'success');
    };
    const onRoomUpdate = (state: RoomState) => setRoomState(state);
    const onRoomClosed = () => {
      notify('Room has been closed by the host.', 'warning');
      setRoomState(null);
      setRemoteStream(null);
      setRemoteStreams(new Map());
      setConnectionStatus('disconnected');
    };
    const onKicked = () => {
      notify('You have been kicked from the room.', 'error');
      setRoomState(null);
      setRemoteStream(null);
      setRemoteStreams(new Map());
      setConnectionStatus('disconnected');
    };
    const onBanned = ({ expiry }: { expiry: number }) => {
      notify('You have been banned from this room.', 'error');
      setBanInfo({ expiry });
      setRoomState(null);
      setRemoteStream(null);
      setRemoteStreams(new Map());
      setConnectionStatus('disconnected');
    };
    const onChatMessage = (data: ChatMessage) => {
      setChatMessages((prev) => [...prev, { ...data, isSelf: data.fromId === socket.id }]);
    };
    const onChatHistory = (history: ChatMessage[]) => {
      setChatMessages(history.map((msg) => ({ ...msg, isSelf: msg.fromId === socket.id })));
    };
    const onHostMuted = ({ muted }: { muted: boolean }) => {
      setMicEnabled(!muted);
    };

    const onError = ({ message }: { message: string }) => {
      notify(message, 'error');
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
  }, [socket, setInvitation, setMicEnabled]);

  // ── Sync mesh and enforce settings ─────────────────────────────────────
  useEffect(() => { syncMesh(); }, [roomState?.participants, syncMesh]);

  useEffect(() => {
    if (roomState && !roomState.settings.allowMic && socket?.id !== roomState.hostId) {
      if (micEnabled) setMicEnabled(false);
    }
  }, [roomState?.settings.allowMic, socket?.id, micEnabled, setMicEnabled]);

  useEffect(() => {
    if (!roomState?.broadcasterId) {
      setRemoteStream(null);
      return;
    }
    const stream = remoteStreams.get(roomState.broadcasterId);
    setRemoteStream(stream ?? null);
  }, [roomState?.broadcasterId, remoteStreams]);

  useEffect(() => {
    const audios: HTMLAudioElement[] = [];
    remoteStreams.forEach((stream, peerId) => {
      if (peerId === roomState?.broadcasterId) return;
      const audio = new Audio();
      audio.srcObject = stream;
      audio.play().catch(() => {});
      audios.push(audio);
    });
    return () => {
      audios.forEach((a) => { a.pause(); a.srcObject = null; });
    };
  }, [remoteStreams, roomState?.broadcasterId]);

  // ── Action Callbacks ────────────────────────────────────────────────────
  const createRoom = useCallback((roomId: string, password?: string) => {
    console.log('[RoomContext] Emitting create-room:', roomId);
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
  }, [socket]);

  const startBroadcast = useCallback(async (res: number, fps: number) => {
    const stream = await startScreenCapture(res, fps);
    if (!stream) return;
    socket?.emit('broadcast-state', true);
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) await broadcastVideo(videoTrack, stream);
    stream.getAudioTracks().forEach((track) => broadcastVideo(track, stream));
  }, [startScreenCapture, socket, broadcastVideo]);

  const stopBroadcast = useCallback(() => {
    stopScreenCapture();
    socket?.emit('broadcast-state', false);
  }, [stopScreenCapture, socket]);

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

  // ── Context Value Memoization ───────────────────────────────────────────
  const dataValue = useMemo(() => ({
    roomState, connectionStatus, preferredCodec, banInfo, selfId: socket?.id ?? null,
    createRoom, joinRoom, leaveRoom, updateRoomSettings, kickUser, banUser, muteUser, inviteUser, setPreferredCodec
  }), [roomState, connectionStatus, preferredCodec, banInfo, socket?.id, createRoom, joinRoom, leaveRoom, updateRoomSettings, kickUser, banUser, muteUser, inviteUser, setPreferredCodec]);

  const chatValue = useMemo(() => ({ chatMessages, sendMessage }), [chatMessages, sendMessage]);
  const mediaValue = useMemo(() => ({ localStream, remoteStream, micEnabled, setMicEnabled, startBroadcast, stopBroadcast }), [localStream, remoteStream, micEnabled, setMicEnabled, startBroadcast, stopBroadcast]);
  const statsValue = useMemo(() => ({ stats, statsHistory }), [stats, statsHistory]);

  return (
    <RoomDataContext.Provider value={dataValue}>
      <RoomChatContext.Provider value={chatValue}>
        <RoomMediaContext.Provider value={mediaValue}>
          <RoomStatsContext.Provider value={statsValue}>
            {children}
          </RoomStatsContext.Provider>
        </RoomMediaContext.Provider>
      </RoomChatContext.Provider>
    </RoomDataContext.Provider>
  );
};

// ─── Individual Context Hooks ──────────────────────────────────────────────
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

// ─── Legacy Combined Hook (Backward Compatibility) ────────────────────────
export const useRoom = () => {
  return {
    ...useRoomData(),
    ...useRoomChat(),
    ...useRoomMedia(),
    ...useRoomStats(),
  };
};

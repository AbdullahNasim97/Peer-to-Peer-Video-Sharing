import React, { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { io, Socket } from 'socket.io-client';
import { SIGNALING_SERVER } from '../lib/webrtcConfig';
import { readStoredName, readSessionToken, saveName, saveSessionToken } from '../lib/storage';

interface LobbyRoom {
  id: string;
  participantsCount: number;
  isLocked: boolean;
  isBroadcasting: boolean;
}

interface LobbyUser {
  id: string;
  name: string;
}

interface LobbyState {
  rooms: LobbyRoom[];
  onlineUsers: LobbyUser[];
}

interface Invitation {
  from: string;
  roomId: string;
  hasPassword: boolean;
}

interface ChatMessage {
  from: string;
  text: string;
  timestamp: number;
  fromId: string;
  isSelf?: boolean;
}

interface SignalingContextType {
  socket: Socket | null;
  isConnected: boolean;
  /** True once the server has issued or resumed this tab's session. */
  sessionReady: boolean;
  lobbyState: LobbyState;
  invitation: Invitation | null;
  lobbyChatMessages: ChatMessage[];
  setInvitation: (inv: Invitation | null) => void;
  setName: (name: string) => void;
  sendLobbyMessage: (text: string, from?: string) => void;
}

const EMPTY_LOBBY: LobbyState = { rooms: [], onlineUsers: [] };
const SignalingContext = createContext<SignalingContextType | undefined>(undefined);

export const SignalingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [lobbyState, setLobbyState] = useState<LobbyState>(EMPTY_LOBBY);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [lobbyChatMessages, setLobbyChatMessages] = useState<ChatMessage[]>([]);
  const nameRef = useRef(readStoredName() || 'Anonymous');

  useEffect(() => {
    const s = io(SIGNALING_SERVER, {
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    const handleConnect = () => {
      setIsConnected(true);
      // The token lets the server put this tab back in its room after a reload or a dropped connection.
      s.emit('set-name', { name: nameRef.current, sessionToken: readSessionToken() });
    };
    const handleDisconnect = () => {
      setIsConnected(false);
      setSessionReady(false);
      // Never show rooms we can no longer see.
      setLobbyState(EMPTY_LOBBY);
    };
    const onSession = ({ token }: { token: string }) => {
      saveSessionToken(token);
      setSessionReady(true);
    };
    const onLobbyState = (state: LobbyState) => setLobbyState(state);
    const onLobbyChatHistory = (history: ChatMessage[]) => {
      setLobbyChatMessages(history.slice(-200).map((msg) => ({ ...msg, isSelf: msg.fromId === s.id })));
    };
    const onLobbyChatMessage = (data: ChatMessage) => {
      setLobbyChatMessages((prev) => [...prev.slice(-199), { ...data, isSelf: data.fromId === s.id }]);
    };

    s.on('connect', handleConnect);
    s.on('disconnect', handleDisconnect);
    s.on('session', onSession);
    s.on('lobby-state', onLobbyState);
    s.on('invite-received', setInvitation);
    s.on('lobby-chat-history', onLobbyChatHistory);
    s.on('lobby-chat-message', onLobbyChatMessage);
    setSocket(s);

    return () => {
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
    };
  }, []);

  const setName = useCallback((name: string) => {
    const clean = name.trim() || 'Anonymous';
    nameRef.current = clean;
    saveName(clean);
    socket?.emit('set-name', { name: clean, sessionToken: readSessionToken() });
  }, [socket]);

  // The server always uses the session's own name as the sender.
  const sendLobbyMessage = useCallback((text: string) => {
    socket?.emit('lobby-chat-message', { text });
  }, [socket]);

  const value = useMemo(() => ({
    socket,
    isConnected,
    sessionReady,
    lobbyState,
    invitation,
    lobbyChatMessages,
    setInvitation,
    setName,
    sendLobbyMessage,
  }), [socket, isConnected, sessionReady, lobbyState, invitation, lobbyChatMessages, setName, sendLobbyMessage]);

  return <SignalingContext.Provider value={value}>{children}</SignalingContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSignaling = () => {
  const context = useContext(SignalingContext);
  if (!context) throw new Error('useSignaling must be used within a SignalingProvider');
  return context;
};

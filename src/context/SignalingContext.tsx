import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { SIGNALING_SERVER } from '../lib/webrtcConfig';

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
  lobbyState: LobbyState;
  invitation: Invitation | null;
  serverIP: string | null;
  lobbyChatMessages: ChatMessage[];
  setInvitation: (inv: Invitation | null) => void;
  setName: (name: string) => void;
  sendLobbyMessage: (text: string, from: string) => void;
}

const SignalingContext = createContext<SignalingContextType | undefined>(undefined);

export const SignalingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [lobbyState, setLobbyState] = useState<LobbyState>({ rooms: [], onlineUsers: [] });
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [serverIP, setServerIP] = useState<string | null>(null);
  const [lobbyChatMessages, setLobbyChatMessages] = useState<ChatMessage[]>([]);
  const [userName, setUserName] = useState('Anonymous');
  
  const socketRef = useRef<Socket | null>(null);
  const fingerprintRef = useRef<string>('');

  useEffect(() => {
    // Persistent identification
    let fp = localStorage.getItem('bridgelet_fp');
    if (!fp) {
      fp = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('bridgelet_fp', fp);
    }
    fingerprintRef.current = fp;

    const socket = io(SIGNALING_SERVER, { 
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      // Immediately set name on connect/reconnect
      if (userName && userName !== 'Anonymous') {
        socket.emit('set-name', { name: userName, fingerprint: fingerprintRef.current });
      }
    });
    socket.on('disconnect', () => setIsConnected(false));
    socket.on('server-info', ({ hostIP }) => setServerIP(hostIP));
    
    const onLobbyState = (state: LobbyState) => setLobbyState(state);
    const onLobbyChatHistory = (history: ChatMessage[]) => {
      setLobbyChatMessages(history.map(msg => ({ ...msg, isSelf: msg.fromId === socket.id })));
    };
    const onLobbyChatMessage = (data: ChatMessage) => {
      setLobbyChatMessages(prev => [...prev, { ...data, isSelf: data.fromId === socket.id }]);
    };

    socket.on('lobby-state', onLobbyState);
    socket.on('invite-received', (invite) => setInvitation(invite));
    socket.on('lobby-chat-history', onLobbyChatHistory);
    socket.on('lobby-chat-message', onLobbyChatMessage);

    return () => {
      socket.off('lobby-state', onLobbyState);
      socket.off('lobby-chat-history', onLobbyChatHistory);
      socket.off('lobby-chat-message', onLobbyChatMessage);
      socket.disconnect();
    };
  }, []);

  // Separate effect to emit name changes without reconnecting
  useEffect(() => {
    if (isConnected && userName && userName !== 'Anonymous') {
      socketRef.current?.emit('set-name', { name: userName, fingerprint: fingerprintRef.current });
    }
  }, [userName, isConnected]);

  const setName = useCallback((name: string) => {
    setUserName(name);
    socketRef.current?.emit('set-name', { name, fingerprint: fingerprintRef.current });
  }, []);

  const sendLobbyMessage = useCallback((text: string, from: string) => {
    socketRef.current?.emit('lobby-chat-message', { text, from });
  }, []);

  return (
    <SignalingContext.Provider value={{
      socket: socketRef.current,
      isConnected,
      lobbyState,
      invitation,
      serverIP,
      lobbyChatMessages,
      setInvitation,
      setName,
      sendLobbyMessage
    }}>
      {children}
    </SignalingContext.Provider>
  );
};

export const useSignaling = () => {
  const context = useContext(SignalingContext);
  if (!context) throw new Error('useSignaling must be used within a SignalingProvider');
  return context;
};

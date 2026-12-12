/**
 * FluxcastContext.tsx — Global State & Service Orchestrator for Fluxcast Mobile
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { MediaStream } from 'react-native-webrtc';
import { signalingService } from '../services/signalingService';
import { peerManager } from '../services/peerManager';
import { mobileStorage } from '../services/storage';
import type {
  RoomState,
  ChatMessage,
  LobbyState,
  StreamStats,
  ConnectionStatus,
} from '../types';

interface FluxcastContextType {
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

const FluxcastContext = createContext<FluxcastContextType | null>(null);

export function FluxcastProvider({ children }: { children: React.ReactNode }) {
  const [serverUrl, setServerUrlState] = useState<string>(() => {
    return mobileStorage.getItem('fluxcast_server_url') || 'http://192.168.100.102:3002';
  });
  const [userName, setUserNameState] = useState<string>(() => {
    return mobileStorage.getItem('fluxcast_username') || ('Mobile-' + Math.floor(1000 + Math.random() * 9000));
  });
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const [lobbyState, setLobbyState] = useState<LobbyState>({ rooms: [], onlineUsers: [] });
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [remoteVideoStream, setRemoteVideoStream] = useState<MediaStream | null>(null);
  const [micEnabled, setMicEnabledState] = useState<boolean>(true);
  const [isMutedByHost, setIsMutedByHost] = useState<boolean>(false);
  const [streamStats, setStreamStats] = useState<StreamStats | null>(null);
  const [isSharingScreen, setIsSharingScreen] = useState<boolean>(false);

  // Initialize WebRTC callbacks
  useEffect(() => {
    peerManager.init(
      (peerId, stream) => {
        console.log(`[FluxcastContext] Received media stream from ${peerId}`);
        // If stream has video track, mount it as the main stream
        if (stream.getVideoTracks().length > 0) {
          setRemoteVideoStream(stream);
          setStatus('streaming');
        }
      },
      (peerId, peerState) => {
        console.log(`[FluxcastContext] Peer state for ${peerId}: ${peerState}`);
      },
      (stats) => {
        setStreamStats(stats);
      }
    );
  }, []);

  // Register signaling callbacks
  useEffect(() => {
    signalingService.setCallbacks({
      onConnect: () => {
        setStatus('connected');
        setErrorMessage(null);
        const savedRoom = mobileStorage.getItem('fluxcast_active_room');
        if (savedRoom) {
          console.log(`[FluxcastContext] Rejoining active room from storage: ${savedRoom}`);
          setTimeout(() => {
            signalingService.joinRoom(savedRoom);
          }, 300);
        }
      },
      onDisconnect: () => {
        setStatus('disconnected');
        setRoomState(null);
        setRemoteVideoStream(null);
        setIsSharingScreen(false);
        peerManager.cleanup();
      },
      onError: (err) => {
        setErrorMessage(err.message || 'Connection error occurred');
        setStatus('error');
      },
      onLobbyState: (state) => {
        setLobbyState(state);
      },
      onRoomJoined: async (data) => {
        setRoomState(data.roomState);
        setStatus('in-room');
        setErrorMessage(null);
        mobileStorage.setItem('fluxcast_active_room', data.roomId);
        
        // Acquire local mic for audio mesh
        await peerManager.setupLocalAudio();

        // Sync participants for P2P mesh
        peerManager.syncParticipants(data.roomState.participants, signalingService.getSocketId() || '');

        // Start stats sampling if broadcaster is active
        if (data.roomState.broadcasterId) {
          peerManager.startStatsSampling(data.roomState.broadcasterId);
        }
      },
      onRoomStateUpdate: (state) => {
        setRoomState(state);
        peerManager.syncParticipants(state.participants, signalingService.getSocketId() || '');

        if (state.broadcasterId && !state.isBroadcasting) {
          setRemoteVideoStream(null);
          setStatus('in-room');
        } else if (state.broadcasterId && state.isBroadcasting) {
          peerManager.startStatsSampling(state.broadcasterId);
        }
      },
      onRoomClosed: () => {
        mobileStorage.removeItem('fluxcast_active_room');
        setRoomState(null);
        setRemoteVideoStream(null);
        setIsSharingScreen(false);
        setStatus('connected');
        peerManager.cleanup();
        setErrorMessage('The room was closed by the host.');
      },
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
      onKicked: () => {
        mobileStorage.removeItem('fluxcast_active_room');
        setRoomState(null);
        setRemoteVideoStream(null);
        setIsSharingScreen(false);
        setStatus('connected');
        peerManager.cleanup();
        setErrorMessage('You have been kicked from the room by the host.');
      },
      onBanned: () => {
        mobileStorage.removeItem('fluxcast_active_room');
        setRoomState(null);
        setRemoteVideoStream(null);
        setIsSharingScreen(false);
        setStatus('connected');
        peerManager.cleanup();
        setErrorMessage('You are banned from joining this room.');
      },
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
    mobileStorage.setItem('fluxcast_username', name);
  }, []);

  const setServerUrl = useCallback((url: string) => {
    setServerUrlState(url);
    mobileStorage.setItem('fluxcast_server_url', url);
  }, []);

  const connectToServer = useCallback((url: string, name?: string) => {
    setStatus('connecting');
    setErrorMessage(null);
    const chosenName = name || userName;
    if (name) setUserName(name);
    setServerUrl(url);
    signalingService.connect(url, chosenName);
  }, [userName, setUserName, setServerUrl]);

  const createRoom = useCallback((roomId?: string, password?: string) => {
    setErrorMessage(null);
    signalingService.createRoom(roomId, password);
  }, []);

  const joinRoom = useCallback((roomId: string, password?: string) => {
    setErrorMessage(null);
    signalingService.joinRoom(roomId, password);
  }, []);

  const leaveRoom = useCallback(() => {
    mobileStorage.removeItem('fluxcast_active_room');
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
    <FluxcastContext.Provider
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
    </FluxcastContext.Provider>
  );
}

export function useFluxcast() {
  const context = useContext(FluxcastContext);
  if (!context) {
    throw new Error('useFluxcast must be used within a FluxcastProvider');
  }
  return context;
}

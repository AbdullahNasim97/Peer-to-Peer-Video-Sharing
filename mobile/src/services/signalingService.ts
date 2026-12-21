/**
 * signalingService.ts — Socket.IO Signaling Client for Fluxcast Mobile
 */

import { io, Socket } from 'socket.io-client';
import { mobileStorage } from './storage';
import type { RoomState, ChatMessage, LobbyState } from '../types';

export type SignalingCallbacks = {
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
  onError?: (err: { message: string }) => void;
  onLobbyState?: (state: LobbyState) => void;
  onLobbyChatHistory?: (messages: ChatMessage[]) => void;
  onLobbyChatMessage?: (message: ChatMessage) => void;
  onRoomJoined?: (data: { roomId: string; isHost: boolean; roomState: RoomState }) => void;
  onRoomStateUpdate?: (roomState: RoomState) => void;
  onRoomClosed?: () => void;
  onChatHistory?: (messages: ChatMessage[]) => void;
  onChatMessage?: (message: ChatMessage) => void;
  onHostMuted?: (data: { muted: boolean }) => void;
  onKicked?: () => void;
  onBanned?: (data: { expiry: number }) => void;
  onOffer?: (data: { from: string; offer: any }) => void;
  onAnswer?: (data: { from: string; answer: any }) => void;
  onCandidate?: (data: { from: string; candidate: any }) => void;
};

class SignalingService {
  private socket: Socket | null = null;
  private currentServerUrl: string = '';
  /** Server-issued session token; sent back on reconnect to keep our room seat. */
  private sessionToken: string = '';
  private userName: string = 'Mobile User';
  private callbacks: SignalingCallbacks = {};

  constructor() {
    this.sessionToken = mobileStorage.getItem('fluxcast_session') || '';
  }

  public getSocket(): Socket | null {
    return this.socket;
  }

  public getSocketId(): string | null {
    return this.socket?.id ?? null;
  }

  public isConnected(): boolean {
    return !!this.socket && this.socket.connected;
  }

  public getServerUrl(): string {
    return this.currentServerUrl;
  }

  public setCallbacks(callbacks: SignalingCallbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  public connect(serverUrl: string, userName: string) {
    if (this.socket) {
      this.disconnect();
    }

    // Format URL properly: ensure http/https prefix
    let formattedUrl = serverUrl.trim();
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = `http://${formattedUrl}`;
    }

    this.currentServerUrl = formattedUrl;
    this.userName = userName;

    console.log(`[Signaling] Connecting to ${formattedUrl} as "${userName}"...`);

    this.socket = io(formattedUrl, {
      transports: ['websocket', 'polling'],
      timeout: 10000,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      rejectUnauthorized: false, // Allow self-signed certs over LAN
    });

    this.socket.on('connect', () => {
      console.log(`[Signaling] Connected with ID: ${this.socket?.id}`);
      this.socket?.emit('set-name', {
        name: this.userName,
        sessionToken: this.sessionToken,
      });
      this.callbacks.onConnect?.();
    });

    this.socket.on('session', ({ token }: { token: string }) => {
      this.sessionToken = token;
      mobileStorage.setItem('fluxcast_session', token);
    });

    this.socket.on('disconnect', (reason) => {
      console.log(`[Signaling] Disconnected: ${reason}`);
      this.callbacks.onDisconnect?.(reason);
    });

    this.socket.on('error', (err) => {
      console.warn(`[Signaling] Error:`, err);
      this.callbacks.onError?.(err);
    });

    this.socket.on('lobby-state', (state: LobbyState) => {
      this.callbacks.onLobbyState?.(state);
    });

    this.socket.on('lobby-chat-history', (history: ChatMessage[]) => {
      this.callbacks.onLobbyChatHistory?.(history);
    });

    this.socket.on('lobby-chat-message', (msg: ChatMessage) => {
      this.callbacks.onLobbyChatMessage?.(msg);
    });

    this.socket.on('room-joined', (data) => {
      console.log(`[Signaling] Successfully joined room: ${data.roomId}`);
      this.callbacks.onRoomJoined?.(data);
    });

    this.socket.on('room-state-update', (state: RoomState) => {
      this.callbacks.onRoomStateUpdate?.(state);
    });

    this.socket.on('room-closed', () => {
      console.log(`[Signaling] Room was closed by host`);
      this.callbacks.onRoomClosed?.();
    });

    this.socket.on('chat-history', (messages: ChatMessage[]) => {
      this.callbacks.onChatHistory?.(messages);
    });

    this.socket.on('chat-message', (msg: ChatMessage) => {
      this.callbacks.onChatMessage?.(msg);
    });

    this.socket.on('host-muted', (data: { muted: boolean }) => {
      this.callbacks.onHostMuted?.(data);
    });

    this.socket.on('kicked', () => {
      this.callbacks.onKicked?.();
    });

    this.socket.on('banned', (data: { expiry: number }) => {
      this.callbacks.onBanned?.(data);
    });

    // WebRTC Signaling Events
    this.socket.on('offer', (data: { from: string; offer: any }) => {
      this.callbacks.onOffer?.(data);
    });

    this.socket.on('answer', (data: { from: string; answer: any }) => {
      this.callbacks.onAnswer?.(data);
    });

    this.socket.on('candidate', (data: { from: string; candidate: any }) => {
      this.callbacks.onCandidate?.(data);
    });
  }

  public createRoom(roomId?: string, password?: string) {
    if (!this.socket) return;
    console.log(`[Signaling] Emitting create-room: ${roomId}`);
    this.socket.emit('create-room', { roomId, password });
  }

  public setBroadcastState(isBroadcasting: boolean) {
    if (!this.socket) return;
    console.log(`[Signaling] Emitting broadcast-state: ${isBroadcasting}`);
    this.socket.emit('broadcast-state', isBroadcasting);
  }

  public joinRoom(roomId: string, password?: string) {
    if (!this.socket) return;
    console.log(`[Signaling] Emitting join-room: ${roomId}`);
    this.socket.emit('join-room', { roomId, password });
  }

  public leaveRoom() {
    if (!this.socket) return;
    console.log(`[Signaling] Emitting leave-room`);
    this.socket.emit('leave-room');
  }

  public sendChatMessage(text: string) {
    if (!this.socket) return;
    this.socket.emit('chat-message', {
      text,
      from: this.userName,
    });
  }

  public toggleMic(enabled: boolean) {
    if (!this.socket) return;
    this.socket.emit('toggle-mic', enabled);
  }

  public sendOffer(to: string, offer: any) {
    if (!this.socket) return;
    this.socket.emit('offer', { to, offer });
  }

  public sendAnswer(to: string, answer: any) {
    if (!this.socket) return;
    this.socket.emit('answer', { to, answer });
  }

  public sendCandidate(to: string, candidate: any) {
    if (!this.socket) return;
    this.socket.emit('candidate', { to, candidate });
  }

  public disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const signalingService = new SignalingService();

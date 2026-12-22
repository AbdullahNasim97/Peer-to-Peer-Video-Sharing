/**
 * signalingService.ts — Socket.IO Signaling Client for Nearcast Mobile
 */

import { io, Socket } from 'socket.io-client';
import { mobileStorage } from './storage';
import type { RoomState, ChatMessage, LobbyState } from '../types';

export type SignalingCallbacks = {
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
  onError?: (err: { message: string }) => void;
  /** The server could not be reached. */
  onConnectError?: () => void;
  onSession?: (publicId: string) => void;
  onPasswordRequired?: (data: { roomId: string; wrong: boolean }) => void;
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
  /** The server ignores room requests until it has issued a session. */
  private sessionReady = false;
  private pendingRoomRequest: (() => void) | null = null;

  constructor() {
    this.sessionToken = mobileStorage.getItem('nearcast_session') || '';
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
    const pending = this.pendingRoomRequest; // e.g. a room from a scanned QR code
    this.disconnect();
    this.pendingRoomRequest = pending;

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
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.socket.on('connect', () => {
      console.log(`[Signaling] Connected with ID: ${this.socket?.id}`);
      this.socket?.emit('set-name', {
        name: this.userName,
        sessionToken: this.sessionToken,
      });
    });

    this.socket.on('connect_error', () => this.callbacks.onConnectError?.());

    this.socket.on('session', ({ token, publicId }: { token: string; publicId: string }) => {
      this.sessionToken = token;
      this.sessionReady = true;
      mobileStorage.setItem('nearcast_session', token);
      this.callbacks.onSession?.(publicId);
      const request = this.pendingRoomRequest;
      this.pendingRoomRequest = null;
      if (request) request();
      else this.callbacks.onConnect?.();
    });

    this.socket.on('password-required', (data: { roomId: string; wrong: boolean }) => {
      this.callbacks.onPasswordRequired?.(data);
    });

    this.socket.on('disconnect', (reason) => {
      console.log(`[Signaling] Disconnected: ${reason}`);
      this.sessionReady = false;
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

  /** Changes the name others see, straight away when connected. */
  public setName(name: string) {
    this.userName = name;
    if (this.sessionReady) this.socket?.emit('set-name', { name, sessionToken: this.sessionToken });
  }

  /** Sends a room request now, or as soon as the server has issued a session. */
  private requestRoom(event: 'create-room' | 'join-room', roomId?: string, password?: string) {
    const send = () => this.socket?.emit(event, { roomId, password });
    if (this.sessionReady) send();
    else this.pendingRoomRequest = send;
  }

  public createRoom(roomId?: string, password?: string) {
    this.requestRoom('create-room', roomId, password);
  }

  public setBroadcastState(isBroadcasting: boolean) {
    if (!this.socket) return;
    console.log(`[Signaling] Emitting broadcast-state: ${isBroadcasting}`);
    this.socket.emit('broadcast-state', isBroadcasting);
  }

  public joinRoom(roomId: string, password?: string) {
    this.requestRoom('join-room', roomId, password);
  }

  public leaveRoom() {
    if (!this.socket) return;
    console.log(`[Signaling] Emitting leave-room`);
    this.socket.emit('leave-room');
  }

  public sendChatMessage(text: string) {
    if (!this.socket) return;
    this.socket.emit('chat-message', { text });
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
    this.sessionReady = false;
    this.pendingRoomRequest = null;
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const signalingService = new SignalingService();

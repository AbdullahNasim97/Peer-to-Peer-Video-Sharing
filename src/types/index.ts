// ─── Shared application types ──────────────────────────────────────────────

export type Role = 'selection' | 'lobby' | 'room';
export type ScaleMode = 'fit' | 'fill' | 'stretch';

export interface ChatMessage {
  from: string;
  text: string;
  timestamp: number;
  /** The sender's public id (stable across reconnects). */
  senderId?: string;
  isSelf?: boolean;
}

export interface RoomParticipant {
  id: string;
  publicId: string;
  name: string;
  isHost: boolean;
  micEnabled: boolean;
  isMutedByHost: boolean;
  /** 'online' | 'offline' — set by server during reconnect grace period */
  status: 'online' | 'offline';
}

export interface RoomSettings {
  allowMic: boolean;
  allowChatLinks: boolean;
}

export interface RoomState {
  id: string;
  isLocked: boolean;
  hostId: string;
  participants: RoomParticipant[];
  isBroadcasting: boolean;
  /** Whose picture to show: a member, or the relay (`relayId`). */
  broadcasterId: string | null;
  /** Set while the server passes the picture on; the host sends its one copy here. */
  relayId?: string | null;
  source?: 'screen' | 'obs';
  settings: RoomSettings;
}

export interface StreamStats {
  timestamp: number;
  bitrate: number;
  fps: number;
  res: string;
  packetLoss: number;
  jitter: number;
  codec: string;
  encoder: string;
  decoder: string;
  hwTag: '' | 'NVENC' | 'HW' | 'SW';
}

export interface StatsHistory {
  bitrate: number[];
  fps: number[];
}

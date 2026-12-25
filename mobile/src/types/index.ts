/**
 * Nearcast Mobile — Shared Data Types & Protocol Definitions
 */

export type ScaleMode = 'fit' | 'fill' | 'stretch';

export interface RoomParticipant {
  id: string;
  /** Stable, shareable id; stays the same when this person reconnects. */
  publicId: string;
  name: string;
  isHost: boolean;
  micEnabled: boolean;
  isMutedByHost: boolean;
  status: 'online' | 'offline';
}

export interface RoomSettings {
  allowMic: boolean;
  allowChatLinks: boolean;
  isLocked?: boolean;
}

export interface RoomState {
  id: string;
  isLocked: boolean;
  hostId: string;
  participants: RoomParticipant[];
  isBroadcasting: boolean;
  broadcasterId: string | null;
  /** Set while the computer passes the picture on (many viewers, or OBS). */
  relayId?: string | null;
  source?: 'screen' | 'obs';
  settings: RoomSettings;
}

export interface ChatMessage {
  from: string;
  text: string;
  timestamp: number;
  /** publicId of the sender. */
  senderId: string;
}

export interface StreamStats {
  timestamp: number;
  bitrate: number;
  fps: number;
  res: string;
  packetLoss: number;
  jitter: number;
  codec: string;
}

export interface PublicRoomSummary {
  id: string;
  participantsCount: number;
  isLocked: boolean;
  isBroadcasting: boolean;
}

export interface LobbyState {
  rooms: PublicRoomSummary[];
  onlineUsers: {
    id: string;
    name: string;
    status: 'online' | 'offline';
    inRoom: boolean;
    /** null when the room is locked. */
    roomId: string | null;
  }[];
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'in-room' | 'streaming' | 'error';

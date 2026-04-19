// ─── Shared application types ──────────────────────────────────────────────

export type Role = 'selection' | 'host' | 'viewer';
export type ScaleMode = 'fit' | 'fill' | 'stretch';

export interface Viewer {
  id: string;
  name: string;
  state: string;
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

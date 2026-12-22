/**
 * statsStore.ts — High-Performance Decoupled WebRTC Telemetry Store
 *
 * Decouples 1Hz WebRTC getStats() polling from the React Context tree.
 * Prevents re-render cascades across VideoPlayer, Chat, and Participant list.
 * Only components explicitly consuming useStreamStats() will re-render when new
 * telemetry arrives.
 */

import { useSyncExternalStore, useEffect } from 'react';
import type { StreamStats, StatsHistory } from '../types';
import { parseStats } from './statsParser';

type StatsListener = (stats: StreamStats, history: StatsHistory) => void;

class StatsStore {
  private static instance: StatsStore | null = null;
  private currentStats: StreamStats | null = null;
  private history: StatsHistory = { bitrate: [], fps: [] };
  private snapshot: { stats: StreamStats | null; history: StatsHistory } = {
    stats: null,
    history: { bitrate: [], fps: [] },
  };
  private listeners: Set<StatsListener> = new Set();
  private pollInterval: number | null = null;
  private prevStatsRef = { current: {} as Parameters<typeof parseStats>[3]['current'] };

  private constructor() {}

  public static getInstance(): StatsStore {
    if (!StatsStore.instance) {
      StatsStore.instance = new StatsStore();
    }
    return StatsStore.instance;
  }

  public getSnapshot = (): { stats: StreamStats | null; history: StatsHistory } => {
    return this.snapshot;
  };

  public subscribe = (listener: StatsListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public updateStats(stats: StreamStats): void {
    this.currentStats = stats;

    if (stats.bitrate > 0 || stats.fps > 0) {
      this.history = {
        bitrate: [...this.history.bitrate.slice(-59), stats.bitrate],
        fps: [...this.history.fps.slice(-59), stats.fps],
      };
    }

    this.snapshot = {
      stats: this.currentStats,
      history: this.history,
    };

    this.listeners.forEach((listener) => {
      try {
        listener(this.currentStats!, this.history);
      } catch (err) {
        console.error('[StatsStore] Listener error:', err);
      }
    });
  }

  /**
   * Starts 1Hz polling for the given peer connection.
   */
  public startPolling(
    getPeerConnection: (id: string) => RTCPeerConnection | undefined,
    targetPeerId: string,
    isHost: boolean,
  ): void {
    this.stopPolling();

    this.pollInterval = window.setInterval(async () => {
      try {
        const pc = getPeerConnection(targetPeerId);
        if (!pc || (pc.connectionState !== 'connected' && pc.iceConnectionState !== 'connected')) {
          return;
        }

        const report = await pc.getStats();
        const parsed = parseStats(report, targetPeerId, isHost, this.prevStatsRef);
        this.updateStats(parsed);
      } catch {
        // Silently catch stats polling errors during renegotiation or track swap
      }
    }, 1000);
  }

  public stopPolling(): void {
    if (this.pollInterval !== null) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }

  public reset(): void {
    this.stopPolling();
    this.currentStats = null;
    this.history = { bitrate: [], fps: [] };
    this.snapshot = {
      stats: null,
      history: this.history,
    };
    this.prevStatsRef.current = {};
    const defaultStats: StreamStats = {
      timestamp: Date.now(),
      bitrate: 0,
      fps: 0,
      res: '0x0',
      packetLoss: 0,
      jitter: 0,
      codec: 'N/A',
      encoder: '',
      decoder: '',
      hwTag: '',
    };
    this.listeners.forEach((listener) => {
      try {
        listener(defaultStats, { bitrate: [], fps: [] });
      } catch {
        // Ignored
      }
    });
  }
}

export const statsStore = StatsStore.getInstance();

/**
 * Custom React hook that subscribes only the caller to telemetry updates.
 * Does not cause parent tree or sibling re-renders.
 */
export function useStreamStats() {
  const store = statsStore;

  const snapshot = useSyncExternalStore(
    (onStoreChange) => store.subscribe(() => onStoreChange()),
    store.getSnapshot,
    store.getSnapshot,
  );

  return snapshot;
}

/**
 * Hook to manage starting/stopping polling based on active stream & peer.
 */
export function useStatsPolling(
  getPeerConnection: ((id: string) => RTCPeerConnection | undefined) | null,
  targetPeerId: string | null,
  isHost: boolean,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled || !getPeerConnection || !targetPeerId) {
      statsStore.stopPolling();
      return;
    }

    statsStore.startPolling(getPeerConnection, targetPeerId, isHost);

    return () => {
      statsStore.stopPolling();
    };
  }, [getPeerConnection, targetPeerId, isHost, enabled]);
}

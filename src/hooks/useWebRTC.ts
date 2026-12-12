/**
 * useWebRTC.ts — W3C Perfect Negotiation Hook for P2P Mesh Network
 *
 * Exposes a robust, declarative WebRTC interface implementing W3C Perfect
 * Negotiation, LAN-optimized ICE candidate gathering, and 60FPS high-bitrate streaming.
 */

import { useEffect, useRef, useCallback } from 'react';
import type { Socket } from 'socket.io-client';
import { PeerManager } from '../lib/peerManager';
import type { RoomState } from '../types';

export interface UseWebRTCOptions {
  socket: Socket | null;
  roomState: RoomState | null;
  preferredCodec: string;
  micStream: MediaStream | null;
  localStream: MediaStream | null;
  onRemoteStream: (peerId: string, stream: MediaStream) => void;
  onConnectionStatus: (status: string) => void;
}

export function useWebRTC({
  socket,
  roomState,
  preferredCodec,
  micStream,
  localStream,
  onRemoteStream,
  onConnectionStatus,
}: UseWebRTCOptions) {
  const peerManagerRef = useRef<PeerManager | null>(null);
  const syncTimeoutRef = useRef<any>(null);

  // Stable callback refs
  const onRemoteStreamRef = useRef(onRemoteStream);
  const onConnectionStatusRef = useRef(onConnectionStatus);
  useEffect(() => { onRemoteStreamRef.current = onRemoteStream; });
  useEffect(() => { onConnectionStatusRef.current = onConnectionStatus; });

  // Stream refs
  const micStreamRef = useRef<MediaStream | null>(micStream);
  const localStreamRef = useRef<MediaStream | null>(localStream);
  useEffect(() => { micStreamRef.current = micStream; }, [micStream]);
  useEffect(() => { localStreamRef.current = localStream; }, [localStream]);

  const prevLocalStreamRef = useRef<MediaStream | null>(null);

  // Create/destroy PeerManager when socket or codec changes
  useEffect(() => {
    if (!socket) return;

    console.log('[useWebRTC] Initializing PeerManager with W3C Perfect Negotiation');

    const getLocalTracks = () => {
      const items: { track: MediaStreamTrack; stream: MediaStream }[] = [];
      const mic = micStreamRef.current;
      if (mic) {
        mic.getAudioTracks().forEach((track) => items.push({ track, stream: mic }));
      }
      const local = localStreamRef.current;
      if (local) {
        local.getTracks().forEach((track) => items.push({ track, stream: local }));
      }
      return items;
    };

    const manager = new PeerManager(
      socket,
      preferredCodec,
      (peerId, stream) => onRemoteStreamRef.current(peerId, stream),
      (_peerId, state) => {
        if (state === 'connected') onConnectionStatusRef.current('streaming');
        if (state === 'failed') onConnectionStatusRef.current('failed');
        if (state === 'disconnected') onConnectionStatusRef.current('disconnected');
      },
      getLocalTracks
    );

    peerManagerRef.current = manager;

    // Signaling event listeners with Perfect Negotiation handlers
    const handleOffer = async ({ from, offer }: { from: string; offer: RTCSessionDescriptionInit }) => {
      console.log(`[useWebRTC] Processing offer from ${from.slice(0, 6)}`);
      await manager.handleOffer(from, offer);
    };

    const handleAnswer = async ({ from, answer }: { from: string; answer: RTCSessionDescriptionInit }) => {
      console.log(`[useWebRTC] Processing answer from ${from.slice(0, 6)}`);
      await manager.handleAnswer(from, answer);
    };

    const handleCandidate = async ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      await manager.addIceCandidate(from, candidate);
    };

    socket.on('offer', handleOffer);
    socket.on('answer', handleAnswer);
    socket.on('candidate', handleCandidate);

    return () => {
      console.log('[useWebRTC] Tearing down PeerManager');
      socket.off('offer', handleOffer);
      socket.off('answer', handleAnswer);
      socket.off('candidate', handleCandidate);
      manager.closeAll();
      peerManagerRef.current = null;
    };
  }, [socket, preferredCodec]);

  // Sync tracks to all existing peer connections
  useEffect(() => {
    const manager = peerManagerRef.current;
    if (!manager || !roomState || !socket) return;

    const oldLocalStream = prevLocalStreamRef.current;
    prevLocalStreamRef.current = localStream;

    roomState.participants.forEach((p) => {
      if (p.id === socket.id) return;
      const pc = manager.get(p.id);
      if (!pc) return;

      if (micStream) {
        micStream.getAudioTracks().forEach((track) => {
          manager.addTrack(p.id, track, micStream);
        });
      } else {
        manager.removeTrack(p.id, 'audio');
      }

      if (localStream) {
        localStream.getTracks().forEach((track) => {
          manager.addTrack(p.id, track, localStream);
        });
      } else if (oldLocalStream) {
        oldLocalStream.getTracks().forEach((track) => {
          manager.removeTrack(p.id, track);
        });
        manager.removeTrack(p.id, 'video');
      }
    });
  }, [micStream, localStream, socket, roomState]);

  const syncMesh = useCallback(async () => {
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);

    syncTimeoutRef.current = setTimeout(async () => {
      const manager = peerManagerRef.current;
      if (!manager || !socket || !roomState) return;

      // Prune stale peer connections for peers that disconnected or reconnected under new IDs
      const activeIds = new Set(roomState.participants.map((p) => p.id));
      Object.keys(manager.all).forEach((id) => {
        if (!activeIds.has(id)) {
          console.log(`[useWebRTC] Pruning disconnected peer ${id.slice(0, 6)}`);
          manager.remove(id);
        }
      });

      for (const p of roomState.participants) {
        if (p.id === socket.id) continue;

        if (!manager.get(p.id)) {
          console.log(`[useWebRTC] Creating connection to ${p.id.slice(0, 6)}`);
          manager.create(p.id);
        }

        const mic = micStreamRef.current;
        if (mic) {
          mic.getAudioTracks().forEach((track) => {
            manager.addTrack(p.id, track, mic);
          });
        }

        const local = localStreamRef.current;
        if (local) {
          local.getTracks().forEach((track) => {
            manager.addTrack(p.id, track, local);
          });
        }
      }
    }, 150);
  }, [socket, roomState]);

  const broadcastVideo = useCallback(
    async (track: MediaStreamTrack, stream: MediaStream) => {
      const manager = peerManagerRef.current;
      if (!manager || !socket || !roomState) return;

      console.log(`[useWebRTC] Broadcasting ${track.kind} track to ${roomState.participants.length - 1} peer(s)`);

      for (const p of roomState.participants) {
        if (p.id === socket.id) continue;
        manager.addTrack(p.id, track, stream);
      }
    },
    [socket, roomState]
  );

  const setStreamingParameters = useCallback((bitrate: number, fps: number) => {
    peerManagerRef.current?.setStreamingParameters(bitrate, fps);
  }, []);

  const getPeerConnection = useCallback((peerId: string): RTCPeerConnection | undefined => {
    return peerManagerRef.current?.get(peerId);
  }, []);

  return { syncMesh, broadcastVideo, getPeerConnection, setStreamingParameters };
}

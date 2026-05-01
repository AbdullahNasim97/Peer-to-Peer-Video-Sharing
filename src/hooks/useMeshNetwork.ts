import { useEffect, useRef, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { PeerManager } from '../lib/peerManager';
import type { RoomState } from '../types';

interface MeshOptions {
  socket: Socket | null;
  roomState: RoomState | null;
  preferredCodec: string;
  micStream: MediaStream | null;
  localStream: MediaStream | null;
  onRemoteStream: (peerId: string, stream: MediaStream) => void;
  onConnectionStatus: (status: string) => void;
}

/**
 * Manages the WebRTC mesh network for a room.
 *
 * Key design decisions:
 * - The PeerManager is only created/destroyed when `socket` or `preferredCodec`
 *   change — NOT when callbacks change. Callbacks are stored in refs to ensure
 *   the PeerManager always calls the latest version without being recreated.
 * - micStream and localStream are stored in refs and synced separately so adding/removing
 *   tracks never triggers a full reconnect for existing peers.
 * - broadcastVideo creates the peer connection if it doesn't exist before adding
 *   tracks — the track add triggers onnegotiationneeded which fires the offer.
 */
export function useMeshNetwork({
  socket,
  roomState,
  preferredCodec,
  micStream,
  localStream,
  onRemoteStream,
  onConnectionStatus,
}: MeshOptions) {
  const peerManagerRef = useRef<PeerManager | null>(null);

  // ── Stable callback refs — update on every render without recreating manager ─
  const onRemoteStreamRef = useRef(onRemoteStream);
  const onConnectionStatusRef = useRef(onConnectionStatus);
  useEffect(() => { onRemoteStreamRef.current = onRemoteStream; });
  useEffect(() => { onConnectionStatusRef.current = onConnectionStatus; });

  // ── Stream refs — avoids re-running the manager setup effect ────────────────
  const micStreamRef = useRef<MediaStream | null>(micStream);
  const localStreamRef = useRef<MediaStream | null>(localStream);
  useEffect(() => { micStreamRef.current = micStream; }, [micStream]);
  useEffect(() => { localStreamRef.current = localStream; }, [localStream]);

  // ── Create / destroy PeerManager when socket or codec changes ──────────────
  useEffect(() => {
    if (!socket) return;

    console.log('[Mesh] Initializing PeerManager');

    const manager = new PeerManager(
      socket,
      preferredCodec,
      // Indirected through refs — stable identity, always-current value
      (peerId, stream) => onRemoteStreamRef.current(peerId, stream),
      (_peerId, state) => {
        if (state === 'connected') onConnectionStatusRef.current('streaming');
        if (state === 'failed') onConnectionStatusRef.current('failed');
        if (state === 'disconnected') onConnectionStatusRef.current('disconnected');
      }
    );

    peerManagerRef.current = manager;

    // ── Signaling event handlers ──────────────────────────────────────────
    const handleOffer = async ({ from, offer }: { from: string; offer: RTCSessionDescriptionInit }) => {
      console.log(`[Mesh] Offer received from ${from.slice(0, 6)}`);
      await manager.handleOffer(from, offer);
    };

    const handleAnswer = async ({ from, answer }: { from: string; answer: RTCSessionDescriptionInit }) => {
      console.log(`[Mesh] Answer received from ${from.slice(0, 6)}`);
      await manager.handleAnswer(from, answer);
    };

    const handleCandidate = async ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      await manager.addIceCandidate(from, candidate);
    };

    socket.on('offer', handleOffer);
    socket.on('answer', handleAnswer);
    socket.on('candidate', handleCandidate);

    return () => {
      console.log('[Mesh] Tearing down PeerManager');
      socket.off('offer', handleOffer);
      socket.off('answer', handleAnswer);
      socket.off('candidate', handleCandidate);
      manager.closeAll();
      peerManagerRef.current = null;
    };
  // Only recreate when the identity of the socket or codec changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, preferredCodec]);

  // ── Sync mic track to all existing peer connections ────────────────────────
  useEffect(() => {
    const manager = peerManagerRef.current;
    if (!manager || !roomState || !socket) return;

    roomState.participants.forEach((p) => {
      if (p.id === socket.id) return;
      const pc = manager.get(p.id);
      if (!pc) return; // Only sync to already-established connections
      if (micStream) {
        micStream.getAudioTracks().forEach((track) => {
          manager.addTrack(p.id, track, micStream);
        });
      }
    });
  }, [micStream, socket]);
  // Note: roomState.participants deliberately excluded to avoid re-running on
  // every participant join/leave. Newly joined peers get mic via syncMesh.

  // ── Ensure peer connections exist for all room participants ────────────────
  /**
   * Call this whenever participants list changes.
   * Creates any missing peer connections and adds the mic track to new peers.
   * Does NOT initiate video — that's handled by broadcastVideo.
   */
  const syncMesh = useCallback(async () => {
    const manager = peerManagerRef.current;
    if (!manager || !socket || !roomState) return;

    for (const p of roomState.participants) {
      if (p.id === socket.id) continue;

      // Create a connection if one doesn't already exist
      if (!manager.get(p.id)) {
        console.log(`[Mesh] Creating connection to ${p.id.slice(0, 6)}`);
        manager.create(p.id);
      }

      // Add mic audio to new peers
      const mic = micStreamRef.current;
      if (mic) {
        mic.getAudioTracks().forEach((track) => {
          manager.addTrack(p.id, track, mic);
        });
      }

      // Add local broadcast stream to new peers (if we are broadcasting)
      const local = localStreamRef.current;
      if (local) {
        local.getTracks().forEach((track) => {
          manager.addTrack(p.id, track, local);
        });
      }
    }
  }, [socket, roomState]);

  // ── Broadcast a video (or audio) track to all peers in the room ───────────
  /**
   * Adds/replaces the given track on every peer connection.
   * The PeerManager auto-creates the connection if needed, which triggers
   * onnegotiationneeded → offer → answer flow automatically.
   */
  const broadcastVideo = useCallback(
    async (track: MediaStreamTrack, stream: MediaStream) => {
      const manager = peerManagerRef.current;
      if (!manager || !socket || !roomState) return;

      console.log(`[Mesh] Broadcasting ${track.kind} track to ${roomState.participants.length - 1} peer(s)`);

      for (const p of roomState.participants) {
        if (p.id === socket.id) continue;
        // addTrack creates the PC if missing and triggers onnegotiationneeded
        manager.addTrack(p.id, track, stream);
      }
    },
    [socket, roomState]
  );

  return { syncMesh, broadcastVideo };
}

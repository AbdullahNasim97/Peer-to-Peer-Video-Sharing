/**
 * useWebRTC.ts — keeps one RTCPeerConnection per online room member
 * (W3C perfect negotiation lives in PeerManager) and keeps the local mic and
 * screen tracks attached to every connection.
 */

import { useEffect, useRef, useCallback, useMemo } from 'react';
import type { Socket } from 'socket.io-client';
import { PeerManager } from '../lib/peerManager';
import { DEFAULT_VIDEO_BITRATE, type ContentMode } from '../lib/webrtcConfig';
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

  const onRemoteStreamRef = useRef(onRemoteStream);
  const onConnectionStatusRef = useRef(onConnectionStatus);
  useEffect(() => {
    onRemoteStreamRef.current = onRemoteStream;
    onConnectionStatusRef.current = onConnectionStatus;
  });

  const micStreamRef = useRef<MediaStream | null>(micStream);
  const localStreamRef = useRef<MediaStream | null>(localStream);

  // Kept here so a rebuilt PeerManager (new codec or socket) starts with the same settings.
  const encodingRef = useRef({ bitrate: DEFAULT_VIDEO_BITRATE, fps: 30, mode: 'video' as ContentMode });
  const playoutTargetRef = useRef<number | null>(null);

  // Online peers other than me, as a stable comma-joined key so that unrelated
  // room updates (mic toggles, chat settings) do not re-run the sync.
  const selfId = socket?.id;
  const peerKey = useMemo(
    () => (roomState?.participants ?? [])
      .filter((p) => p.status === 'online' && p.id !== selfId)
      .map((p) => p.id)
      .sort()
      .join(','),
    [roomState?.participants, selfId],
  );
  const peerIds = useMemo(() => (peerKey ? peerKey.split(',') : []), [peerKey]);
  const peerIdsRef = useRef(peerIds);
  useEffect(() => { peerIdsRef.current = peerIds; }, [peerIds]);

  // Create/destroy the PeerManager when the socket or codec changes.
  useEffect(() => {
    if (!socket) return;

    const getLocalTracks = () => {
      const items: { track: MediaStreamTrack; stream: MediaStream }[] = [];
      const mic = micStreamRef.current;
      mic?.getAudioTracks().forEach((track) => items.push({ track, stream: mic }));
      const local = localStreamRef.current;
      local?.getTracks().forEach((track) => items.push({ track, stream: local }));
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
      getLocalTracks,
    );
    manager.setStreamingParameters(encodingRef.current.bitrate, encodingRef.current.fps);
    manager.setContentMode(encodingRef.current.mode);
    manager.setPlayoutTarget(playoutTargetRef.current);
    peerManagerRef.current = manager;

    const handleOffer = ({ from, offer }: { from: string; offer: RTCSessionDescriptionInit }) =>
      manager.handleOffer(from, offer);
    const handleAnswer = ({ from, answer }: { from: string; answer: RTCSessionDescriptionInit }) =>
      manager.handleAnswer(from, answer);
    const handleCandidate = ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) =>
      manager.addIceCandidate(from, candidate);

    socket.on('offer', handleOffer);
    socket.on('answer', handleAnswer);
    socket.on('candidate', handleCandidate);

    return () => {
      socket.off('offer', handleOffer);
      socket.off('answer', handleAnswer);
      socket.off('candidate', handleCandidate);
      manager.closeAll();
      peerManagerRef.current = null;
    };
  }, [socket, preferredCodec]);

  // Mic changed: detach the old mic's own tracks (never other audio, such as
  // the screen share's sound) and attach the new ones.
  useEffect(() => {
    const manager = peerManagerRef.current;
    const old = micStreamRef.current;
    micStreamRef.current = micStream;
    if (!manager || old === micStream) return;
    for (const id of peerIdsRef.current) {
      old?.getTracks().forEach((t) => manager.removeTrack(id, t));
      micStream?.getAudioTracks().forEach((t) => manager.addTrack(id, t, micStream));
    }
  }, [micStream]);

  // Screen stream changed: same, for the shared screen's tracks.
  useEffect(() => {
    const manager = peerManagerRef.current;
    const old = localStreamRef.current;
    localStreamRef.current = localStream;
    if (!manager || old === localStream) return;
    for (const id of peerIdsRef.current) {
      if (localStream) {
        localStream.getTracks().forEach((t) => manager.addTrack(id, t, localStream));
        // Drop old audio that the new share does not replace.
        old?.getAudioTracks().forEach((t) => manager.removeTrack(id, t));
      } else {
        old?.getTracks().forEach((t) => manager.removeTrack(id, t));
      }
    }
  }, [localStream]);

  // Members changed: close connections to people who left, open them to newcomers.
  useEffect(() => {
    const manager = peerManagerRef.current;
    if (!manager) return;
    const wanted = new Set(peerIds);
    Object.keys(manager.all).forEach((id) => {
      if (!wanted.has(id)) manager.remove(id);
    });
    for (const id of peerIds) {
      if (!manager.get(id)) manager.create(id); // create() attaches current local tracks
    }
  }, [peerIds, socket, preferredCodec]);

  const broadcastVideo = useCallback((track: MediaStreamTrack, stream: MediaStream) => {
    const manager = peerManagerRef.current;
    if (!manager) return;
    for (const id of peerIdsRef.current) manager.addTrack(id, track, stream);
  }, []);

  const setStreamingParameters = useCallback((bitrate: number, fps: number, mode: ContentMode) => {
    encodingRef.current = { bitrate, fps, mode };
    peerManagerRef.current?.setContentMode(mode);
    peerManagerRef.current?.setStreamingParameters(bitrate, fps);
  }, []);

  const setPlayoutTarget = useCallback((ms: number | null) => {
    playoutTargetRef.current = ms;
    peerManagerRef.current?.setPlayoutTarget(ms);
  }, []);

  const getPeerConnection = useCallback((peerId: string): RTCPeerConnection | undefined => {
    return peerManagerRef.current?.get(peerId);
  }, []);

  return { broadcastVideo, getPeerConnection, setStreamingParameters, setPlayoutTarget };
}

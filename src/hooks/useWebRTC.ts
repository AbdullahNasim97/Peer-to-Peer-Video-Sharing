/**
 * useWebRTC — top-level hook that orchestrates:
 *   - Socket.io signaling connection
 *   - PeerManager (peer connections, tracks, offers/answers)
 *   - Media capture (getDisplayMedia)
 *   - Stats polling
 *   - Chat messaging
 *   - Full cleanup for navigation
 *
 * Each concern lives in its own module in src/lib/.
 * This hook only wires them together and exposes a clean public API.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

import { SIGNALING_SERVER } from '../lib/webrtcConfig';
import { PeerManager } from '../lib/peerManager';
import { parseStats } from '../lib/statsParser';

import type { ChatMessage } from '../components/ChatPanel';
import type { StreamStats, StatsHistory, Viewer } from '../types';

interface UseWebRTCProps {
  isHost: boolean;
  privacyMode: boolean;
}

export function useWebRTC({ isHost, privacyMode }: UseWebRTCProps) {
  // ── State ──────────────────────────────────────────────────────────────────
  const [localStream,      setLocalStream]      = useState<MediaStream | null>(null);
  const [remoteStream,     setRemoteStream]      = useState<MediaStream | null>(null);
  const [viewers,          setViewers]           = useState<Viewer[]>([]);
  const [connectionStatus, setConnectionStatus]  = useState<string>('disconnected');
  const [hostId,           setHostId]            = useState<string | null>(null);
  const [serverIP,         setServerIP]          = useState<string | null>(null);
  const [preferredCodec,   setPreferredCodec]    = useState<string>('auto');
  const [stats,            setStats]             = useState<StreamStats | null>(null);
  const [statsHistory,     setStatsHistory]      = useState<StatsHistory>({ bitrate: [], fps: [] });
  const [chatMessages,     setChatMessages]      = useState<ChatMessage[]>([]);

  // ── Refs (no re-render on change) ─────────────────────────────────────────
  const videoRef        = useRef<HTMLVideoElement>(null);
  const localStreamRef  = useRef<MediaStream | null>(null);
  const socketRef       = useRef<Socket | null>(null);
  const peerManagerRef  = useRef<PeerManager | null>(null);
  const prevStatsRef    = useRef<Record<string, any>>({});

  // Keep localStreamRef in sync
  useEffect(() => { localStreamRef.current = localStream; }, [localStream]);

  // ── Socket + Signaling ─────────────────────────────────────────────────────
  useEffect(() => {
    const socket = io(SIGNALING_SERVER, { reconnectionAttempts: 5 });
    socketRef.current = socket;

    // Build a fresh PeerManager whenever role or codec preference changes
    const manager = new PeerManager(
      isHost,
      preferredCodec,
      socket,
      // onTrack — viewer receives a remote stream
      (stream) => setRemoteStream(stream),
      // onStateChange — update connection status + viewer list
      (peerId, state) => {
        if (state === 'connected') {
          setConnectionStatus('streaming');
          setViewers((prev) => prev.map((v) => v.id === peerId ? { ...v, state: 'connected' } : v));
        }
        if (state === 'failed') setConnectionStatus('failed');
      },
    );
    peerManagerRef.current = manager;

    // ── Server info ──────────────────────────────────────────────────────────
    socket.on('server-info', ({ hostIP }: { hostIP: string }) => {
      console.log('[Socket] Server IP:', hostIP);
      setServerIP(hostIP);
    });

    // ── Chat ─────────────────────────────────────────────────────────────────
    socket.on('chat-message', (data: { from: string; text: string; timestamp: number }) => {
      setChatMessages((prev) => [...prev, { ...data, isSelf: false }]);
    });

    // ── Host-only events ─────────────────────────────────────────────────────
    if (isHost) {
      socket.on('connect', () => {
        console.log('[Host] Socket connected, registering…');
        socket.emit('register-host');
        setConnectionStatus('connected');
      });

      socket.on('viewer-requested', async ({ viewerId, name }: { viewerId: string; name: string }) => {
        console.log('[Host] Viewer joined:', name, viewerId.slice(0, 4));
        setViewers((prev) => [...prev, { id: viewerId, name, state: 'connecting' }]);
        socket.emit('approve-viewer', { viewerId });

        await new Promise((r) => setTimeout(r, 300));

        const pc = manager.create(viewerId);
        const stream = localStreamRef.current;
        if (stream) {
          manager.pushTracks(viewerId, stream);
          await manager.sendOffer(viewerId);
        }
      });

      socket.on('answer', async ({ from, answer }: { from: string; answer: RTCSessionDescriptionInit }) => {
        await manager.handleAnswer(from, answer);
      });

      // Viewer disconnected — clean up the dead peer so they can rejoin
      socket.on('viewer-left', ({ viewerId }: { viewerId: string }) => {
        console.log('[Host] Viewer left:', viewerId.slice(0, 4));
        manager.remove(viewerId);
        setViewers((prev) => prev.filter((v) => v.id !== viewerId));
      });
    }

    // ── Viewer-only events ───────────────────────────────────────────────────
    if (!isHost) {
      socket.on('connect', () => {
        console.log('[Viewer] Socket connected');
        setConnectionStatus('connected');
      });

      socket.on('stream-approved', ({ hostId: hId }: { hostId: string }) => {
        console.log('[Viewer] Approved by host', hId.slice(0, 4));
        setHostId(hId);
        setConnectionStatus('approved');
      });

      socket.on('offer', async ({ from, offer }: { from: string; offer: RTCSessionDescriptionInit }) => {
        console.log('[Viewer] Received offer from', from.slice(0, 4));
        setHostId(from);
        await manager.handleOffer(from, offer);
      });
    }

    // ── Shared ICE ───────────────────────────────────────────────────────────
    socket.on('candidate', async ({ from, candidate }: { from: string; candidate: RTCIceCandidateInit }) => {
      await manager.addIceCandidate(from, candidate);
    });

    return () => {
      socket.disconnect();
    };
  }, [isHost, preferredCodec]);

  // ── Push tracks when host starts / switches stream ────────────────────────
  useEffect(() => {
    if (!isHost || !localStream) return;
    const socket = socketRef.current;
    const manager = peerManagerRef.current;
    if (!socket || !manager) return;

    Object.keys(manager.all).forEach(async (peerId) => {
      manager.pushTracks(peerId, localStream);
      await manager.sendOffer(peerId);
      console.log(`[Host] Re-offer sent to ${peerId.slice(0, 4)} after stream change`);
    });
  }, [localStream, isHost]);

  // ── Attach stream to video element ────────────────────────────────────────
  useEffect(() => {
    const stream = isHost ? localStream : remoteStream;
    if (videoRef.current && stream && videoRef.current.srcObject !== stream) {
      console.log(`[WebRTC] Attaching ${isHost ? 'local' : 'remote'} stream to <video>`);
      videoRef.current.srcObject = stream;
    }
  }, [localStream, remoteStream, isHost]);

  // ── Privacy mode ──────────────────────────────────────────────────────────
  useEffect(() => {
    localStream?.getVideoTracks().forEach((t) => { t.enabled = !privacyMode; });
  }, [privacyMode, localStream]);

  // ── Public API: media capture ─────────────────────────────────────────────

  const startBroadcast = useCallback(async (resolution = 720, fps = 30) => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      alert('Screen sharing requires localhost or HTTPS.\n\nOpen http://localhost:5173 on the host machine.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { height: { ideal: resolution }, frameRate: { ideal: fps } },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 48_000,
          channelCount: 2,
        },
      });
      setLocalStream(stream);
      stream.getVideoTracks()[0].onended = stopBroadcast;
    } catch (e) {
      console.error('[Host] getDisplayMedia error:', e);
    }
  }, []);

  const stopBroadcast = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    setLocalStream(null);
  }, []);

  const changeQuality = useCallback(async (resolution: number, fps: number) => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ height: { ideal: resolution }, frameRate: { ideal: fps } });
    } catch (e) {
      console.error('[Host] applyConstraints error:', e);
    }
  }, []);

  // ── Public API: viewer ────────────────────────────────────────────────────

  const connectToHost = useCallback((name: string) => {
    const attempt = (tries: number) => {
      const socket = socketRef.current;
      if (socket?.connected) {
        socket.emit('request-stream', { name });
        setConnectionStatus('requesting');
        console.log('[Viewer] request-stream emitted');
      } else if (tries > 0) {
        setTimeout(() => attempt(tries - 1), 500);
      } else {
        console.error('[Viewer] Socket never became ready');
      }
    };
    attempt(6); // up to 3 s of retries
  }, []);

  // ── Public API: stats ─────────────────────────────────────────────────────

  const getStats = useCallback(async () => {
    const manager = peerManagerRef.current;
    const entries = Object.entries(manager?.all ?? {});
    if (!entries.length) return null;

    const [peerId, pc] = entries[0];
    const report = await pc.getStats();
    const parsed = parseStats(report, peerId, isHost, prevStatsRef);

    setStats(parsed);
    setStatsHistory((prev) => ({
      bitrate: [...prev.bitrate.slice(-119), parsed.bitrate],
      fps:     [...prev.fps.slice(-119),     parsed.fps],
    }));
    return parsed;
  }, [isHost]);

  // ── Public API: chat ──────────────────────────────────────────────────────

  const sendMessage = useCallback((text: string, senderName: string) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    const msg: ChatMessage = { from: senderName, text, timestamp: Date.now(), isSelf: true };
    setChatMessages((prev) => [...prev, msg]);
    socket.emit('chat-message', { from: senderName, text });
  }, []);

  // ── Public API: cleanup (back navigation) ─────────────────────────────────

  const cleanup = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    peerManagerRef.current?.closeAll();
    socketRef.current?.disconnect();

    socketRef.current  = null;
    peerManagerRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);
    setViewers([]);
    setConnectionStatus('disconnected');
    setHostId(null);
    setStats(null);
    setServerIP(null);
    setChatMessages([]);
    setStatsHistory({ bitrate: [], fps: [] });
  }, []);

  // ── Return ────────────────────────────────────────────────────────────────
  return {
    // Actions
    startBroadcast,
    stopBroadcast,
    changeQuality,
    connectToHost,
    getStats,
    sendMessage,
    cleanup,
    // State
    localStream,
    remoteStream,
    viewers,
    videoRef,
    connectionStatus,
    hostId,
    stats,
    statsHistory,
    serverIP,
    // Codec
    preferredCodec,
    setPreferredCodec,
    // Chat
    chatMessages,
  };
}

import type { Socket } from 'socket.io-client';
import { ICE_SERVERS, MAX_VIDEO_BITRATE, sortCodecs } from './webrtcConfig';

type OnTrack = (peerId: string, stream: MediaStream) => void;
type OnStateChange = (peerId: string, state: RTCPeerConnectionState) => void;

/**
 * Manages the lifecycle of multiple RTCPeerConnection instances.
 * Implements Perfect Negotiation to avoid signaling glare.
 *
 * Design notes:
 * - The "impolite" peer is the one with the lexicographically smaller socket.id.
 *   Impolite peers ignore colliding offers; polite peers roll back and yield.
 * - Codec preferences are applied when the first video transceiver is created
 *   (i.e. when a video track is added), not at construction time when there
 *   are no transceivers yet.
 * - Pending ICE candidates are flushed immediately after setRemoteDescription
 *   succeeds, ensuring candidates are never silently lost.
 */
export class PeerManager {
  private peers: Record<string, RTCPeerConnection> = {};
  private pendingCandidates: Record<string, RTCIceCandidateInit[]> = {};
  private makingOffer: Record<string, boolean> = {};
  private ignoreOffer: Record<string, boolean> = {};

  private readonly socket: Socket;
  private readonly preferredCodec: string;
  private readonly onTrack: OnTrack;
  private readonly onStateChange: OnStateChange;

  constructor(
    socket: Socket,
    preferredCodec: string,
    onTrack: OnTrack,
    onStateChange: OnStateChange,
  ) {
    this.socket = socket;
    this.preferredCodec = preferredCodec;
    this.onTrack = onTrack;
    this.onStateChange = onStateChange;
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  get all(): Record<string, RTCPeerConnection> {
    return this.peers;
  }

  /**
   * Creates a fresh RTCPeerConnection for the given peer.
   * If a connection already exists it is closed first.
   */
  create(peerId: string): RTCPeerConnection {
    this.remove(peerId);

    const pc = new RTCPeerConnection({ 
      iceServers: ICE_SERVERS,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require'
    });
    this.peers[peerId] = pc;
    this.makingOffer[peerId] = false;
    this.ignoreOffer[peerId] = false;

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.socket.emit('candidate', { candidate: e.candidate, to: peerId });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[WebRTC] ${peerId.slice(0, 6)} → ${pc.connectionState}`);
      this.onStateChange(peerId, pc.connectionState);

      if (pc.connectionState === 'failed') {
        console.warn(`[WebRTC] Connection to ${peerId.slice(0, 6)} failed. Attempting ICE restart...`);
        this.restartIce(peerId);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        console.warn(`[WebRTC] ICE to ${peerId.slice(0, 6)} failed. Attempting ICE restart...`);
        this.restartIce(peerId);
      }
    };

    pc.ontrack = (e) => {
      const stream = e.streams?.[0] ?? new MediaStream([e.track]);
      console.log(`[WebRTC] Track received from ${peerId.slice(0, 6)}: ${e.track.kind}`);
      this.onTrack(peerId, stream);
    };

    pc.onnegotiationneeded = async () => {
      try {
        if (this.makingOffer[peerId]) return;
        this.makingOffer[peerId] = true;
        console.log(`[WebRTC] Negotiation needed → ${peerId.slice(0, 6)}`);
        await pc.setLocalDescription();
        this.socket.emit('offer', { offer: pc.localDescription, to: peerId });
      } catch (err) {
        console.error('[WebRTC] onnegotiationneeded error:', err);
      } finally {
        this.makingOffer[peerId] = false;
      }
    };

    return pc;
  }

  get(peerId: string): RTCPeerConnection | undefined {
    return this.peers[peerId];
  }

  /**
   * Adds (or replaces) a track on the peer connection.
   * Creates the peer connection first if it doesn't exist.
   * Applies codec preferences when a video track is being added.
   */
  addTrack(peerId: string, track: MediaStreamTrack, stream: MediaStream): void {
    // Auto-create a connection if one doesn't exist yet
    let pc = this.peers[peerId];
    if (!pc) {
      console.log(`[WebRTC] addTrack — creating new PC for ${peerId.slice(0, 6)}`);
      pc = this.create(peerId);
    }

    if (track.kind === 'video') track.contentHint = 'motion';

    const existingSender = pc.getSenders().find((s) => s.track?.kind === track.kind);
    if (existingSender) {
      if (existingSender.track === track) return; // Already added, nothing to do
      existingSender.replaceTrack(track).catch((e) =>
        console.error('[WebRTC] replaceTrack error:', e)
      );
    } else {
      pc.addTrack(track, stream);
      // Apply codec preferences once a video transceiver actually exists
      if (track.kind === 'video') {
        this.applyCodecPreferences(pc);
      }
    }

    if (track.kind === 'video') {
      track.contentHint = 'motion';
      this.applyBitrateParams(peerId);
    }
  }

  async handleOffer(peerId: string, offer: RTCSessionDescriptionInit): Promise<void> {
    // Create a connection if we don't have one (viewer-side receives host offer)
    const pc = this.peers[peerId] ?? this.create(peerId);
    const isPolite = this.socket.id! > peerId;

    try {
      const offerCollision =
        this.makingOffer[peerId] || pc.signalingState !== 'stable';
      this.ignoreOffer[peerId] = !isPolite && offerCollision;

      if (this.ignoreOffer[peerId]) {
        console.warn(`[WebRTC] Ignoring colliding offer from ${peerId.slice(0, 6)}`);
        return;
      }

      if (offerCollision && isPolite) {
        // Roll back our own pending offer before accepting theirs
        await pc.setLocalDescription({ type: 'rollback' });
      }

      await pc.setRemoteDescription(offer);
      // Flush any ICE candidates that arrived before the remote description
      await this.flushPendingCandidates(peerId);

      await pc.setLocalDescription();
      this.socket.emit('answer', { answer: pc.localDescription, to: peerId });
    } catch (e) {
      console.error('[WebRTC] handleOffer error:', e);
    }
  }

  async handleAnswer(peerId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.peers[peerId];
    if (!pc) return;
    try {
      await pc.setRemoteDescription(answer);
      // Flush candidates queued before the answer arrived
      await this.flushPendingCandidates(peerId);
    } catch (e) {
      console.error('[WebRTC] handleAnswer error:', e);
    }
  }

  async addIceCandidate(peerId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const pc = this.peers[peerId];
    if (!pc) return;

    try {
      if (pc.remoteDescription) {
        await pc.addIceCandidate(candidate);
      } else {
        // Queue until remote description arrives
        if (!this.pendingCandidates[peerId]) this.pendingCandidates[peerId] = [];
        this.pendingCandidates[peerId].push(candidate);
      }
    } catch (e) {
      // Ignore benign "operation failed" errors from stale candidates
      console.warn('[WebRTC] addIceCandidate ignored:', e);
    }
  }

  remove(peerId: string): void {
    this.peers[peerId]?.close();
    delete this.peers[peerId];
    delete this.pendingCandidates[peerId];
    delete this.makingOffer[peerId];
    delete this.ignoreOffer[peerId];
  }

  closeAll(): void {
    Object.keys(this.peers).forEach((id) => this.remove(id));
  }

  restartIce(peerId: string): void {
    const pc = this.peers[peerId];
    if (!pc) return;
    try {
      pc.restartIce();
      // Most browsers require a fresh offer after restartIce()
      // This is usually handled by onnegotiationneeded after restartIce()
      // but we can force it if needed.
    } catch (e) {
      console.error(`[WebRTC] restartIce error for ${peerId.slice(0, 6)}:`, e);
    }
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /** Drains the pending ICE candidate queue for a peer after remote SDP is set. */
  private async flushPendingCandidates(peerId: string): Promise<void> {
    const queue = this.pendingCandidates[peerId];
    if (!queue?.length) return;
    this.pendingCandidates[peerId] = [];
    const pc = this.peers[peerId];
    if (!pc) return;
    for (const c of queue) {
      try {
        await pc.addIceCandidate(c);
      } catch {
        // Best-effort
      }
    }
    console.log(`[WebRTC] Flushed ${queue.length} pending ICE candidates for ${peerId.slice(0, 6)}`);
  }

  /**
   * Applies codec preferences to the video transceiver.
   * Must be called after a video track has been added so the transceiver exists.
   */
  private applyCodecPreferences(pc: RTCPeerConnection): void {
    try {
      const transceivers = pc.getTransceivers();
      const videoTC = transceivers.find((t) => t.sender.track?.kind === 'video');
      if (!videoTC) return;
      const capabilities = RTCRtpReceiver.getCapabilities('video');
      if (!capabilities) return;
      const sorted = sortCodecs(capabilities.codecs, this.preferredCodec);
      videoTC.setCodecPreferences(sorted);
    } catch (e) {
      console.warn('[WebRTC] setCodecPreferences not supported:', e);
    }
  }

  private applyBitrateParams(peerId: string): void {
    const pc = this.peers[peerId];
    if (!pc) return;
    const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
    if (!sender) return;

    const params = sender.getParameters();
    if (!params.encodings) params.encodings = [{}];
    
    // Performance tricks: high priority for video delivery
    params.encodings[0].maxBitrate = MAX_VIDEO_BITRATE;
    params.encodings[0].priority = 'high';
    params.encodings[0].networkPriority = 'high';
    
    sender.setParameters(params).catch(() => {});
  }
}

/**
 * peerManager.ts — Robust WebRTC Mesh Manager with W3C Perfect Negotiation
 *
 * Implements the W3C Perfect Negotiation state machine to eliminate offer/answer
 * collisions and signaling glare during screen sharing switches, participant arrival,
 * and renegotiations. Configures sender parameters for high-bitrate 60FPS LAN streaming.
 */

import type { Socket } from 'socket.io-client';
import {
  getRtcConfiguration, DEFAULT_VIDEO_BITRATE, sortCodecs, viewerBitrate, CONTENT_SETTINGS, type ContentMode,
} from './webrtcConfig';

/** Early ICE candidates kept per peer until its offer arrives. */
const MAX_PENDING_CANDIDATES = 64;

type OnTrack = (peerId: string, stream: MediaStream) => void;
type OnStateChange = (peerId: string, state: RTCPeerConnectionState) => void;

export type GetLocalTracks = (peerId: string) => { track: MediaStreamTrack; stream: MediaStream }[];

export class PeerManager {
  private peers: Record<string, RTCPeerConnection> = {};
  private remoteStreams: Record<string, MediaStream> = {};
  private pendingCandidates: Record<string, RTCIceCandidateInit[]> = {};

  // W3C Perfect Negotiation state machine trackers
  private makingOffer: Record<string, boolean> = {};
  private ignoreOffer: Record<string, boolean> = {};
  private isSettingRemoteAnswerPending: Record<string, boolean> = {};
  private needNegotiation: Record<string, boolean> = {};

  private readonly socket: Socket;
  private readonly preferredCodec: string;
  private readonly onTrack: OnTrack;
  private readonly onStateChange: OnStateChange;
  private readonly getLocalTracks?: GetLocalTracks;
  private readonly receivesFrom?: (peerId: string) => boolean;

  private currentBitrate: number = DEFAULT_VIDEO_BITRATE;
  private currentFps: number = 60;
  private contentMode: ContentMode = 'video';
  private playoutTargetMs: number | null = null;
  /** Senders being handed a new track; replaceTrack is async, so sender.track is still empty meanwhile. */
  private claimed = new Map<RTCRtpSender, MediaStreamTrack>();

  constructor(
    socket: Socket,
    preferredCodec: string,
    onTrack: OnTrack,
    onStateChange: OnStateChange,
    getLocalTracks?: GetLocalTracks,
    /** Peers that never make an offer (the relay), so we ask them for picture and sound. */
    receivesFrom?: (peerId: string) => boolean,
  ) {
    this.socket = socket;
    this.preferredCodec = preferredCodec;
    this.onTrack = onTrack;
    this.onStateChange = onStateChange;
    this.getLocalTracks = getLocalTracks;
    this.receivesFrom = receivesFrom;
  }

  // ── Public Accessors ───────────────────────────────────────────────────────

  public get all(): Record<string, RTCPeerConnection> {
    return this.peers;
  }

  public get(peerId: string): RTCPeerConnection | undefined {
    return this.peers[peerId];
  }

  /**
   * Determine politeness: The polite peer has a lexicographically greater socket ID.
   * A polite peer yields and rolls back when an offer collision occurs.
   */
  private isPolite(peerId: string): boolean {
    return (this.socket.id || '') > peerId;
  }

  // ── Lifecycle Management ───────────────────────────────────────────────────

  /**
   * Creates a fresh RTCPeerConnection using LAN-optimized ICE gathering.
   */
  public create(peerId: string): RTCPeerConnection {
    const early = this.pendingCandidates[peerId] ?? []; // may arrive before the offer
    this.remove(peerId);

    const config = getRtcConfiguration();
    const pc = new RTCPeerConnection(config);

    this.peers[peerId] = pc;
    this.makingOffer[peerId] = false;
    this.ignoreOffer[peerId] = false;
    this.isSettingRemoteAnswerPending[peerId] = false;
    this.pendingCandidates[peerId] = early;

    // Trickle ICE: relay host/local candidates instantly without blocking
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.socket.emit('candidate', { candidate: e.candidate, to: peerId });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[WebRTC] ${peerId.slice(0, 6)} state → ${pc.connectionState}`);
      this.onStateChange(peerId, pc.connectionState);

      // One ICE restart per failure (restartIce triggers renegotiation).
      if (pc.connectionState === 'failed') {
        console.warn(`[WebRTC] Connection failed with ${peerId.slice(0, 6)}, restarting ICE`);
        // The relay forgets a failed viewer, so that needs a new connection.
        if (this.receivesFrom?.(peerId)) this.create(peerId);
        else this.restartIce(peerId);
      }
    };

    pc.ontrack = (e) => {
      console.log(`[WebRTC] Received ${e.track.kind} track from ${peerId.slice(0, 6)}`);

      this.applyPlayoutTarget(e.receiver);

      let peerStream = this.remoteStreams[peerId];
      if (!peerStream) {
        peerStream = e.streams && e.streams[0] ? e.streams[0] : new MediaStream();
        this.remoteStreams[peerId] = peerStream;
      }

      // If this is a video track, remove any previous or ended video tracks
      if (e.track.kind === 'video') {
        peerStream.getVideoTracks().forEach((existingTrack) => {
          if (existingTrack.id !== e.track.id || existingTrack.readyState === 'ended') {
            peerStream.removeTrack(existingTrack);
          }
        });
      }

      if (!peerStream.getTracks().some((t) => t.id === e.track.id)) {
        peerStream.addTrack(e.track);
      }

      const notifyTrackUpdate = () => {
        this.onTrack(peerId, peerStream);
      };

      e.track.onunmute = () => {
        console.log(`[WebRTC] Track ${e.track.kind} unmuted from ${peerId.slice(0, 6)}`);
        notifyTrackUpdate();
      };

      e.track.onended = () => {
        if (this.remoteStreams[peerId]) {
          this.remoteStreams[peerId].removeTrack(e.track);
          this.onTrack(peerId, this.remoteStreams[peerId]);
        }
      };

      notifyTrackUpdate();
    };

    // W3C Perfect Negotiation: onnegotiationneeded
    pc.onnegotiationneeded = () => {
      this.startNegotiation(peerId);
    };

    // Attach active local tracks immediately if available
    if (this.getLocalTracks) {
      try {
        const localTracks = this.getLocalTracks(peerId);
        for (const item of localTracks) {
          this.attachTrackInternal(pc, peerId, item.track, item.stream);
        }
      } catch (err) {
        console.error(`[WebRTC] Failed to pre-attach local tracks for ${peerId.slice(0, 6)}:`, err);
      }
    }

    if (this.receivesFrom?.(peerId)) {
      pc.addTransceiver('video', { direction: 'recvonly' });
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }

    return pc;
  }

  // ── Track Manipulation ─────────────────────────────────────────────────────

  /**
   * Adds or replaces a track on a peer connection.
   */
  public addTrack(peerId: string, track: MediaStreamTrack, stream: MediaStream): void {
    let pc = this.peers[peerId];
    if (!pc) {
      console.log(`[WebRTC] Creating PC for ${peerId.slice(0, 6)} before addTrack`);
      pc = this.create(peerId);
      // Fall through to attach track to the newly created PC
    }

    if (pc.signalingState === 'closed') return;
    this.attachTrackInternal(pc, peerId, track, stream);
  }

  private attachTrackInternal(
    pc: RTCPeerConnection,
    peerId: string,
    track: MediaStreamTrack,
    stream: MediaStream,
  ): void {
    if (pc.signalingState === 'closed') return;

    if (track.kind === 'video') {
      track.contentHint = CONTENT_SETTINGS[this.contentMode].contentHint;
    }

    const senders = pc.getSenders();
    if (senders.some((s) => this.claimed.get(s) === track)) return;

    try {
      if (track.kind === 'video') {
        const existingVideoSender = senders.find((s) => s.track?.kind === 'video');
        if (existingVideoSender) {
          if (existingVideoSender.track === track) return;
          existingVideoSender.replaceTrack(track).then(() => {
            this.applyBitrateParams(peerId);
          }).catch((e) => {
            console.error(`[WebRTC] replaceTrack video error for ${peerId.slice(0, 6)}:`, e);
          });
        } else {
          if (!this.reuseIdleTransceiver(pc, track, stream)) pc.addTrack(track, stream);
          this.applyCodecPreferences(pc);
          this.applyAllBitrates(); // one more viewer shares the upload budget
        }
      } else {
        // Audio track handling: avoid clobbering other audio tracks (e.g. mic vs system audio)
        const existingAudioSender = senders.find((s) => s.track === track);
        if (existingAudioSender) return;

        const reusableSender = senders.find(
          (s) => s.track?.kind === 'audio' && s.track.readyState === 'ended'
        );
        if (reusableSender) {
          reusableSender.replaceTrack(track).catch((e) => {
            console.error(`[WebRTC] replaceTrack audio error for ${peerId.slice(0, 6)}:`, e);
          });
        } else if (!this.reuseIdleTransceiver(pc, track, stream)) {
          pc.addTrack(track, stream);
        }
      }
    } catch (err) {
      console.error(`[WebRTC] Failed to attach ${track.kind} track to ${peerId.slice(0, 6)}:`, err);
    }
  }

  /**
   * Sends a track over a transceiver whose earlier track was removed.
   * addTrack() never reuses one that has already sent, so without this every
   * stop/start of a share would add another media section for good.
   */
  private reuseIdleTransceiver(pc: RTCPeerConnection, track: MediaStreamTrack, stream: MediaStream): boolean {
    const idle = pc.getTransceivers().find((t) =>
      t.direction !== 'stopped' && t.currentDirection !== 'stopped' &&
      !t.sender.track && !this.claimed.has(t.sender) && t.receiver.track.kind === track.kind);
    if (!idle) return false;
    this.claimed.set(idle.sender, track);
    idle.sender.setStreams?.(stream);
    idle.direction = idle.direction === 'recvonly' || idle.direction === 'sendrecv' ? 'sendrecv' : 'sendonly';
    idle.sender.replaceTrack(track)
      .then(() => { if (track.kind === 'video') this.applyAllBitrates(); })
      .catch((e) => console.error('[WebRTC] Could not reuse a transceiver:', e))
      .finally(() => this.claimed.delete(idle.sender));
    return true;
  }

  /**
   * Removes a track or sender of kind 'video' | 'audio' from a peer connection.
   */
  public removeTrack(peerId: string, trackOrKind: MediaStreamTrack | 'video' | 'audio'): void {
    const pc = this.peers[peerId];
    if (!pc || pc.signalingState === 'closed') return;

    const senders = pc.getSenders();
    if (typeof trackOrKind === 'string') {
      const sender = senders.find((s) => s.track?.kind === trackOrKind);
      if (sender) {
        try {
          pc.removeTrack(sender);
          console.log(`[WebRTC] Removed ${trackOrKind} sender for ${peerId.slice(0, 6)}`);
        } catch (err) {
          console.error(`[WebRTC] removeTrack error for ${peerId.slice(0, 6)}:`, err);
        }
      }
    } else {
      const sender = senders.find((s) => s.track === trackOrKind);
      if (sender) {
        try {
          pc.removeTrack(sender);
          console.log(`[WebRTC] Removed specific track sender for ${peerId.slice(0, 6)}`);
        } catch (err) {
          console.error(`[WebRTC] removeTrack error for ${peerId.slice(0, 6)}:`, err);
        }
      }
    }
  }

  // ── W3C Perfect Negotiation Implementation ────────────────────────────────

  public async startNegotiation(peerId: string): Promise<void> {
    const pc = this.peers[peerId];
    if (!pc || pc.signalingState === 'closed') return;

    if (pc.signalingState !== 'stable' || this.makingOffer[peerId]) {
      this.needNegotiation[peerId] = true;
      return;
    }

    this.needNegotiation[peerId] = false;
    this.makingOffer[peerId] = true;
    try {
      console.log(`[WebRTC] Initiating offer for ${peerId.slice(0, 6)}`);
      await pc.setLocalDescription();
      this.socket.emit('offer', { offer: pc.localDescription, to: peerId });
    } catch (err) {
      console.error(`[WebRTC] startNegotiation error for ${peerId.slice(0, 6)}:`, err);
    } finally {
      this.makingOffer[peerId] = false;
    }
  }

  public async handleOffer(peerId: string, offer: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.peers[peerId] ?? this.create(peerId);
    const isPolite = this.isPolite(peerId);

    try {
      const readyForOffer =
        !this.makingOffer[peerId] &&
        (pc.signalingState === 'stable' || this.isSettingRemoteAnswerPending[peerId]);
      const offerCollision = !readyForOffer;

      this.ignoreOffer[peerId] = !isPolite && offerCollision;

      if (this.ignoreOffer[peerId]) {
        console.warn(`[WebRTC] Impolite peer ignoring colliding offer from ${peerId.slice(0, 6)}`);
        return;
      }

      if (offerCollision && isPolite) {
        console.log(`[WebRTC] Polite peer rolling back colliding offer for ${peerId.slice(0, 6)}`);
        await pc.setLocalDescription({ type: 'rollback' });
        this.needNegotiation[peerId] = true;
      }

      await pc.setRemoteDescription(offer);
      await this.flushPendingCandidates(peerId);

      await pc.setLocalDescription();
      this.socket.emit('answer', { answer: pc.localDescription, to: peerId });
      this.ignoreOffer[peerId] = false;

      if (this.needNegotiation[peerId]) {
        setTimeout(() => this.startNegotiation(peerId), 50);
      }
    } catch (e) {
      console.error(`[WebRTC] handleOffer error for ${peerId.slice(0, 6)}:`, e);
    }
  }

  public async handleAnswer(peerId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.peers[peerId];
    if (!pc) return;

    try {
      this.isSettingRemoteAnswerPending[peerId] = true;
      await pc.setRemoteDescription(answer);
      this.isSettingRemoteAnswerPending[peerId] = false;
      this.ignoreOffer[peerId] = false;
      await this.flushPendingCandidates(peerId);
      this.applyBitrateParams(peerId);

      if (this.needNegotiation[peerId]) {
        this.startNegotiation(peerId);
      }
    } catch (e) {
      this.isSettingRemoteAnswerPending[peerId] = false;
      console.error(`[WebRTC] handleAnswer error for ${peerId.slice(0, 6)}:`, e);
    }
  }

  public async addIceCandidate(peerId: string, candidate: RTCIceCandidateInit): Promise<void> {
    if (!candidate) return;
    const pc = this.peers[peerId];
    if (!pc || !pc.remoteDescription || !pc.remoteDescription.type) {
      const queue = (this.pendingCandidates[peerId] ??= []);
      if (queue.length < MAX_PENDING_CANDIDATES) queue.push(candidate);
      return;
    }

    if (this.ignoreOffer[peerId]) {
      return;
    }

    try {
      await pc.addIceCandidate(candidate);
    } catch (e) {
      console.warn(`[WebRTC] addIceCandidate dropped for ${peerId.slice(0, 6)}:`, e);
    }
  }

  // ── Teardown & Reset ──────────────────────────────────────────────────────

  public remove(peerId: string): void {
    const pc = this.peers[peerId];
    if (pc) {
      try {
        pc.close();
      } catch {
        // Ignored
      }
    }
    delete this.peers[peerId];
    delete this.remoteStreams[peerId];
    delete this.pendingCandidates[peerId];
    delete this.makingOffer[peerId];
    delete this.ignoreOffer[peerId];
    delete this.isSettingRemoteAnswerPending[peerId];
    delete this.needNegotiation[peerId];
    if (pc) this.applyAllBitrates(); // the remaining viewers can use its share
  }

  public closeAll(): void {
    Object.keys(this.peers).forEach((id) => this.remove(id));
  }

  public restartIce(peerId: string): void {
    const pc = this.peers[peerId];
    if (!pc) return;
    try {
      pc.restartIce();
    } catch (e) {
      console.error(`[WebRTC] restartIce error for ${peerId.slice(0, 6)}:`, e);
    }
  }

  // ── Sender Encoding & 60FPS Optimization ──────────────────────────────────

  public setStreamingParameters(bitrate: number, fps: number): void {
    this.currentBitrate = bitrate;
    this.currentFps = fps;
    this.applyAllBitrates();
  }

  /** Switches between smooth (video) and sharp (text) encoding, also for a live share. */
  public setContentMode(mode: ContentMode): void {
    this.contentMode = mode;
    for (const pc of Object.values(this.peers)) {
      const track = this.videoSender(pc)?.track;
      if (track) track.contentHint = CONTENT_SETTINGS[mode].contentHint;
    }
    this.applyAllBitrates();
  }

  /** Viewer side: how much the browser should buffer before playing (null = browser decides). */
  public setPlayoutTarget(ms: number | null): void {
    this.playoutTargetMs = ms;
    for (const pc of Object.values(this.peers)) pc.getReceivers().forEach((r) => this.applyPlayoutTarget(r));
  }

  private applyPlayoutTarget(receiver: RTCRtpReceiver): void {
    if (!('jitterBufferTarget' in receiver)) return;
    try {
      // Same value for audio and video, so they stay in sync.
      (receiver as RTCRtpReceiver & { jitterBufferTarget: number | null }).jitterBufferTarget = this.playoutTargetMs;
    } catch (e) {
      console.warn('[WebRTC] Could not set the playout buffer:', e);
    }
  }

  private videoSender(pc: RTCPeerConnection): RTCRtpSender | undefined {
    return pc.getSenders().find((s) => s.track?.kind === 'video');
  }

  private applyAllBitrates(): void {
    Object.keys(this.peers).forEach((id) => this.applyBitrateParams(id));
  }

  private applyBitrateParams(peerId: string): void {
    const pc = this.peers[peerId];
    if (!pc) return;

    const sender = this.videoSender(pc);
    if (!sender) return;
    const viewers = Object.values(this.peers).filter((p) => this.videoSender(p)).length;

    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }

      // A ceiling, not a floor: congestion control may still go lower on busy Wi-Fi.
      params.encodings[0].maxBitrate = viewerBitrate(this.currentBitrate, viewers);
      params.encodings[0].maxFramerate = this.currentFps;
      params.encodings[0].priority = 'high';
      params.encodings[0].networkPriority = 'high';
      (params as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference =
        CONTENT_SETTINGS[this.contentMode].degradationPreference;

      sender.setParameters(params).catch((err) => {
        console.warn(`[WebRTC] setParameters failed for ${peerId.slice(0, 6)}:`, err);
      });
    } catch {
      // Ignored
    }
  }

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
      console.warn('[WebRTC] setCodecPreferences warning:', e);
    }
  }

  private async flushPendingCandidates(peerId: string): Promise<void> {
    const queue = this.pendingCandidates[peerId];
    if (!queue || queue.length === 0) return;

    this.pendingCandidates[peerId] = [];
    const pc = this.peers[peerId];
    if (!pc) return;

    for (const c of queue) {
      try {
        await pc.addIceCandidate(c);
      } catch {
        // Best effort
      }
    }
  }
}

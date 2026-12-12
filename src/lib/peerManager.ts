/**
 * peerManager.ts — Robust WebRTC Mesh Manager with W3C Perfect Negotiation
 *
 * Implements the W3C Perfect Negotiation state machine to eliminate offer/answer
 * collisions and signaling glare during screen sharing switches, participant arrival,
 * and renegotiations. Configures sender parameters for high-bitrate 60FPS LAN streaming.
 */

import type { Socket } from 'socket.io-client';
import { getRtcConfiguration, DEFAULT_VIDEO_BITRATE, sortCodecs, applySdpBandwidth } from './webrtcConfig';

type OnTrack = (peerId: string, stream: MediaStream) => void;
type OnStateChange = (peerId: string, state: RTCPeerConnectionState) => void;

export type GetLocalTracks = () => { track: MediaStreamTrack; stream: MediaStream }[];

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

  private currentBitrate: number = DEFAULT_VIDEO_BITRATE;
  private currentFps: number = 60;

  constructor(
    socket: Socket,
    preferredCodec: string,
    onTrack: OnTrack,
    onStateChange: OnStateChange,
    getLocalTracks?: GetLocalTracks,
  ) {
    this.socket = socket;
    this.preferredCodec = preferredCodec;
    this.onTrack = onTrack;
    this.onStateChange = onStateChange;
    this.getLocalTracks = getLocalTracks;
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
    this.remove(peerId);

    const config = getRtcConfiguration();
    const pc = new RTCPeerConnection(config);

    this.peers[peerId] = pc;
    this.makingOffer[peerId] = false;
    this.ignoreOffer[peerId] = false;
    this.isSettingRemoteAnswerPending[peerId] = false;
    this.pendingCandidates[peerId] = [];

    // Trickle ICE: relay host/local candidates instantly without blocking
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.socket.emit('candidate', { candidate: e.candidate, to: peerId });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[WebRTC] ${peerId.slice(0, 6)} state → ${pc.connectionState}`);
      this.onStateChange(peerId, pc.connectionState);

      if (pc.connectionState === 'failed') {
        console.warn(`[WebRTC] Connection failed with ${peerId.slice(0, 6)}, retrying with STUN fallback...`);
        try {
          pc.setConfiguration(getRtcConfiguration(true));
        } catch {}
        this.restartIce(peerId);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        console.warn(`[WebRTC] ICE failed with ${peerId.slice(0, 6)}, retrying with STUN fallback...`);
        try {
          pc.setConfiguration(getRtcConfiguration(true));
        } catch {}
        this.restartIce(peerId);
      }
    };

    pc.ontrack = (e) => {
      console.log(`[WebRTC] Received ${e.track.kind} track from ${peerId.slice(0, 6)}`);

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
        const localTracks = this.getLocalTracks();
        for (const item of localTracks) {
          this.attachTrackInternal(pc, peerId, item.track, item.stream);
        }
      } catch (err) {
        console.error(`[WebRTC] Failed to pre-attach local tracks for ${peerId.slice(0, 6)}:`, err);
      }
    }

    return pc;
  }

  // ── Track Manipulation ─────────────────────────────────────────────────────

  /**
   * Adds or replaces a track on a peer connection.
   * Sets contentHint to 'motion' and applies 60FPS high-bitrate encoding parameters.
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
      track.contentHint = 'motion';
    }

    const senders = pc.getSenders();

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
          pc.addTrack(track, stream);
          this.applyCodecPreferences(pc);
          this.applyBitrateParams(peerId);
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
        } else {
          pc.addTrack(track, stream);
        }
      }
    } catch (err) {
      console.error(`[WebRTC] Failed to attach ${track.kind} track to ${peerId.slice(0, 6)}:`, err);
    }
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
      const offer = await pc.createOffer();
      const mungedSdp = applySdpBandwidth(offer.sdp || '', this.currentBitrate);
      await pc.setLocalDescription({ type: offer.type, sdp: mungedSdp });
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

      const answer = await pc.createAnswer();
      const mungedSdp = applySdpBandwidth(answer.sdp || '', this.currentBitrate);
      await pc.setLocalDescription({ type: answer.type, sdp: mungedSdp });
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
      if (!this.pendingCandidates[peerId]) this.pendingCandidates[peerId] = [];
      this.pendingCandidates[peerId].push(candidate);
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
    Object.keys(this.peers).forEach((peerId) => {
      this.applyBitrateParams(peerId);
    });
  }

  private applyBitrateParams(peerId: string): void {
    const pc = this.peers[peerId];
    if (!pc) return;

    const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
    if (!sender) return;

    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }

      params.encodings[0].maxBitrate = this.currentBitrate;
      params.encodings[0].maxFramerate = this.currentFps;
      params.encodings[0].scaleResolutionDownBy = 1.0;
      params.encodings[0].priority = 'high';
      params.encodings[0].networkPriority = 'high';
      (params as any).degradationPreference = 'maintain-resolution';

      sender.setParameters(params).catch(() => {});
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

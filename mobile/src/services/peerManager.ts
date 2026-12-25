/**
 * peerManager.ts — Mobile WebRTC Peer Connection Manager
 * Powered by react-native-webrtc for native iOS and Android performance.
 */

import {
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
  MediaStream,
  mediaDevices,
} from 'react-native-webrtc';
import { signalingService } from './signalingService';
import type { RoomState, StreamStats } from '../types';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 0,
};

/** The part of the room state that tells where the picture comes from. */
type RelayInfo = Pick<RoomState, 'relayId' | 'broadcasterId' | 'hostId' | 'source'>;

type TrackCallback = (peerId: string, stream: MediaStream) => void;
type StateCallback = (peerId: string, state: string) => void;
type StatsCallback = (stats: StreamStats) => void;

class MobilePeerManager {
  private peers: Map<string, RTCPeerConnection> = new Map();
  private remoteStreams: Map<string, MediaStream> = new Map();
  /** The stream carrying each peer's picture (their microphone is a separate stream). */
  private videoStreams: Map<string, MediaStream> = new Map();
  private pendingCandidates: Map<string, any[]> = new Map();
  private localAudioStream: MediaStream | null = null;
  private localScreenStream: MediaStream | null = null;
  private isMicMuted: boolean = true;
  private myId: string = '';
  /** The computer's relay, when it passes the picture on. It only answers offers. */
  private relay: { id: string; live: boolean; sends: boolean } | null = null;
  /** Peers with an offer of ours still being created. */
  private makingOffer: Set<string> = new Set();
  /** Peers we must offer to again once the connection is stable. */
  private needsOffer: Set<string> = new Set();

  private onTrackCallback?: TrackCallback;
  private onStateCallback?: StateCallback;
  private onStatsCallback?: StatsCallback;
  private statsInterval: any = null;
  private prevBytesReceived: number = 0;
  private prevStatsTimestamp: number = 0;

  /**
   * RFC 4566-compliant SDP munging for bandwidth constraint injection on mobile.
   * Places b=AS and b=TIAS immediately after c=IN IP4/6 in video media sections
   * before any media attribute lines (a=) to eliminate slow-start pixelation.
   */
  public applySdpBandwidth(sdp: string, bitrateBps: number = 8000000): string {
    if (!sdp || bitrateBps <= 0) return sdp;

    const kbps = Math.round(bitrateBps / 1000);
    const startKbps = Math.min(6000, kbps);

    const lines = sdp.split(/\r\n|\r|\n/);
    while (lines.length > 0 && lines[lines.length - 1] === '') {
      lines.pop();
    }

    const result: string[] = [];
    let inVideoSection = false;
    let bandwidthInserted = false;

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];

      if (line.startsWith('m=')) {
        if (line.startsWith('m=video')) {
          inVideoSection = true;
          bandwidthInserted = false;
        } else {
          inVideoSection = false;
        }
      }

      if (inVideoSection && (line.startsWith('b=AS:') || line.startsWith('b=TIAS:'))) {
        continue;
      }

      // Inject GCC bitrate parameters on video fmtp lines to eliminate slow-start pixelation
      if (inVideoSection && line.startsWith('a=fmtp:')) {
        // No forced minimum: a weak Wi-Fi link must be able to drop below it.
        if (!line.includes('x-google-start-bitrate')) {
          line = `${line};x-google-start-bitrate=${startKbps};x-google-max-bitrate=${kbps}`;
        }
      }

      if (inVideoSection && !bandwidthInserted && line.startsWith('a=')) {
        result.push(`b=AS:${kbps}`);
        result.push(`b=TIAS:${bitrateBps}`);
        bandwidthInserted = true;
      }

      result.push(line);

      if (inVideoSection && !bandwidthInserted && (line.startsWith('c=IN IP4') || line.startsWith('c=IN IP6'))) {
        result.push(`b=AS:${kbps}`);
        result.push(`b=TIAS:${bitrateBps}`);
        bandwidthInserted = true;
      }
    }

    if (inVideoSection && !bandwidthInserted) {
      result.push(`b=AS:${kbps}`);
      result.push(`b=TIAS:${bitrateBps}`);
    }

    return result.join('\r\n') + '\r\n';
  }

  /**
   * Applies 8 Mbps 30 FPS parameters with maintain-resolution degradation preference
   * to eliminate blur, thermal throttling, and pixelation artifacts.
   */
  public async applyVideoSenderParams(videoSender: any): Promise<void> {
    if (!videoSender || !videoSender.getParameters || !videoSender.setParameters) return;
    try {
      const params = videoSender.getParameters() || {};
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.encodings[0].maxBitrate = 8000000;
      params.encodings[0].maxFramerate = 30;
      params.degradationPreference = 'maintain-resolution';
      await videoSender.setParameters(params);
    } catch (e) {
      console.warn('[PeerManager] Error setting video sender parameters:', e);
    }
  }

  public init(
    onTrack: TrackCallback,
    onState: StateCallback,
    onStats?: StatsCallback
  ) {
    this.onTrackCallback = onTrack;
    this.onStateCallback = onState;
    this.onStatsCallback = onStats;
  }

  /**
   * Acquire local microphone audio stream for the WebRTC mesh
   */
  public async setupLocalAudio(): Promise<MediaStream | null> {
    try {
      if (this.localAudioStream) return this.localAudioStream;

      const stream = await mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        } as any,
        video: false,
      });

      stream.getAudioTracks().forEach((track: any) => {
        track.enabled = !this.isMicMuted;
      });
      this.localAudioStream = stream;
      console.log('[PeerManager] Local microphone initialized');
      return stream;
    } catch (err) {
      console.warn('[PeerManager] Failed to acquire microphone:', err);
      return null;
    }
  }

  public getVideoStream(peerId: string): MediaStream | undefined {
    return this.videoStreams.get(peerId);
  }

  public isSharingScreen(): boolean {
    return !!this.localScreenStream;
  }

  public getLocalScreenStream(): MediaStream | null {
    return this.localScreenStream;
  }

  public async startScreenCapture(participants?: Array<{ id: string }>, myId?: string): Promise<MediaStream | null> {
    try {
      if (this.localScreenStream) return this.localScreenStream;

      console.log('[PeerManager] Requesting mobile screen capture...');
      const stream = await (mediaDevices as any).getDisplayMedia({
        video: true,
        android: {
          resolutionScale: 0.5,
        },
      } as any);

      this.localScreenStream = stream;
      console.log('[PeerManager] Mobile screen capture acquired successfully!');
      signalingService.setBroadcastState(true);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          this.stopScreenCapture();
        };

        // If participant list was passed, make sure peers are initialized
        if (participants && myId) {
          for (const p of participants) {
            if (p.id !== myId) {
              this.getOrCreatePeer(p.id);
            }
          }
        }

        for (const peerId of [...this.peers.keys()]) await this.offerLocalTracks(peerId);
      }

      return stream;
    } catch (err) {
      console.warn('[PeerManager] Mobile screen capture canceled or failed:', err);
      return null;
    }
  }

  /** Adds any local track the peer does not have yet; true when something was added. */
  private async attachLocalTracks(peerId: string, pc: any): Promise<boolean> {
    let added = false;
    const isRelay = peerId === this.relay?.id;
    // Voices always go directly; the screen goes to the relay instead of everyone once it is live.
    const screen = isRelay ? this.relay?.sends : !this.relay?.live;
    for (const stream of [isRelay ? null : this.localAudioStream, screen ? this.localScreenStream : null]) {
      if (!stream) continue;
      for (const track of stream.getTracks() as any[]) {
        let sender = pc.getSenders().find((s: any) => s.track?.id === track.id);
        if (!sender) {
          sender = pc.addTrack(track, stream);
          added = true;
        }
        if (track.kind === 'video') await this.applyVideoSenderParams(sender);
      }
    }
    return added;
  }

  private async offerLocalTracks(peerId: string) {
    const pc = this.peers.get(peerId);
    if (!pc) return;
    try {
      if (await this.attachLocalTracks(peerId, pc)) await this.negotiate(peerId);
    } catch (e) {
      console.warn(`[PeerManager] Error adding tracks for ${peerId}:`, e);
    }
  }

  /** Sends an offer, or remembers to once the current exchange has finished. */
  private async negotiate(peerId: string) {
    const pc = this.peers.get(peerId);
    if (!pc) return;
    if (pc.signalingState !== 'stable' || this.makingOffer.has(peerId)) {
      this.needsOffer.add(peerId);
      return;
    }
    this.needsOffer.delete(peerId);
    this.makingOffer.add(peerId);
    try {
      const offer = await pc.createOffer({});
      // The other side may have made an offer while ours was being created.
      if (pc.signalingState !== 'stable') {
        this.needsOffer.add(peerId);
        return;
      }
      const desc = new RTCSessionDescription({
        type: offer.type,
        sdp: this.applySdpBandwidth(offer.sdp || '', 8000000),
      });
      await pc.setLocalDescription(desc);
      signalingService.sendOffer(peerId, desc);
    } catch (e) {
      console.warn(`[PeerManager] Could not offer to ${peerId}:`, e);
    } finally {
      this.makingOffer.delete(peerId);
      if (this.needsOffer.has(peerId) && pc.signalingState === 'stable') void this.negotiate(peerId);
    }
  }

  private async negotiateIfNeeded(peerId: string) {
    if (this.needsOffer.has(peerId)) await this.negotiate(peerId);
  }

  private async flushCandidates(peerId: string, pc: RTCPeerConnection) {
    const queued = this.pendingCandidates.get(peerId) || [];
    this.pendingCandidates.delete(peerId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch (e) {
        console.warn('[PeerManager] Error applying queued candidate:', e);
      }
    }
  }

  private dropPeer(peerId: string) {
    try {
      this.peers.get(peerId)?.close();
    } catch (e) {}
    this.peers.delete(peerId);
    this.remoteStreams.delete(peerId);
    this.videoStreams.delete(peerId);
    this.pendingCandidates.delete(peerId);
    this.makingOffer.delete(peerId);
    this.needsOffer.delete(peerId);
  }

  public stopScreenCapture() {
    if (this.localScreenStream) {
      this.localScreenStream.getTracks().forEach((track: any) => {
        try {
          track.stop();
        } catch (e) {}
      });
      this.localScreenStream = null;

      // Remove video senders from peers
      for (const [peerId, pc] of this.peers) {
        try {
          const senders = (pc as any).getSenders ? (pc as any).getSenders() : [];
          for (const sender of senders) {
            if (sender.track && sender.track.kind === 'video') {
              (pc as any).removeTrack(sender);
            }
          }
          void this.negotiate(peerId);
        } catch (e) {}
      }

      signalingService.setBroadcastState(false);
      console.log('[PeerManager] Mobile screen capture stopped');
    }
  }

  /** Follows the room's relay: connects to it, and stops or restarts the direct copies of our screen. */
  private setRelay(state: RelayInfo | undefined, myId: string) {
    const id = state?.relayId;
    const live = !!id && state?.broadcasterId === id;
    const sends = !!id && state?.hostId === myId && state?.source !== 'obs';
    this.relay = id && (live || sends) ? { id, live, sends } : null;
    if (!live) return;
    for (const [peerId, pc] of this.peers) {
      if (peerId === id) continue;
      const senders = (pc as any).getSenders().filter((s: any) => s.track?.kind === 'video');
      senders.forEach((s: any) => (pc as any).removeTrack(s));
      if (senders.length) void this.negotiate(peerId);
    }
  }

  /** Watching through the relay: ask it for picture and sound. */
  private async openRelay() {
    const relay = this.relay;
    if (!relay) return;
    if (relay.sends) {
      this.getOrCreatePeer(relay.id);
      await this.offerLocalTracks(relay.id);
      return;
    }
    if (this.peers.has(relay.id)) return;
    const pc: any = this.getOrCreatePeer(relay.id);
    pc.addTransceiver('video', { direction: 'recvonly' });
    pc.addTransceiver('audio', { direction: 'recvonly' });
    await this.negotiate(relay.id);
  }

  public async syncParticipants(participants: Array<{ id: string }>, myId: string, state?: RelayInfo) {
    if (!myId) return;
    this.myId = myId;
    this.setRelay(state, myId);

    // Drop connections to people who left or reconnected under a new socket ID
    const activeIds = new Set(participants.map((p) => p.id));
    if (this.relay) activeIds.add(this.relay.id);
    for (const peerId of [...this.peers.keys()]) {
      if (!activeIds.has(peerId)) this.dropPeer(peerId);
    }

    for (const p of participants) {
      if (p.id === myId) continue;
      this.getOrCreatePeer(p.id);
      await this.offerLocalTracks(p.id);
    }
    await this.openRelay();
  }

  public setMicEnabled(enabled: boolean) {
    this.applyMic(enabled);
    signalingService.toggleMic(enabled);
  }

  /** Turns the microphone off here without telling the server (it already knows). */
  public silenceMic() {
    this.applyMic(false);
  }

  private applyMic(enabled: boolean) {
    this.isMicMuted = !enabled;
    this.localAudioStream?.getAudioTracks().forEach((track: any) => {
      track.enabled = enabled;
    });
  }

  /**
   * Get or create a peer connection for a given peer ID
   */
  public getOrCreatePeer(peerId: string): RTCPeerConnection {
    let pc = this.peers.get(peerId);
    if (pc) return pc;

    console.log(`[PeerManager] Creating RTCPeerConnection for ${peerId}`);
    pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(peerId, pc);

    // ICE Candidate trickle
    (pc as any).onicecandidate = (event: any) => {
      if (event.candidate) {
        signalingService.sendCandidate(peerId, event.candidate);
      }
    };

    // Connection state monitor
    (pc as any).onconnectionstatechange = () => {
      const state = pc?.connectionState ?? 'unknown';
      console.log(`[PeerManager] Peer ${peerId} state: ${state}`);
      this.onStateCallback?.(peerId, state);
      // The relay forgets a viewer whose connection failed, so start a new one.
      if (state === 'failed' && peerId === this.relay?.id && !this.relay.sends && this.peers.get(peerId) === pc) {
        this.dropPeer(peerId);
        void this.openRelay();
      }
    };

    // Remote track arrived
    (pc as any).ontrack = (event: any) => {
      console.log(`[PeerManager] Received remote track from ${peerId}:`, event.track.kind);
      const stream = event.streams?.[0] || new MediaStream([event.track]);
      this.remoteStreams.set(peerId, stream);
      if (event.track.kind === 'video') this.videoStreams.set(peerId, stream);
      this.onTrackCallback?.(peerId, stream);
    };

    return pc;
  }

  /**
   * Handle incoming Offer from host or peer
   */
  public async handleOffer(from: string, offer: any) {
    const pc = this.getOrCreatePeer(from);
    try {
      if (pc.signalingState === 'have-local-offer') {
        // Both sides offered at once. Same rule as the web app: the greater ID gives way.
        if (this.myId <= from) return;
        await pc.setLocalDescription(new RTCSessionDescription({ type: 'rollback', sdp: '' }));
        this.needsOffer.add(from);
      }
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await this.flushCandidates(from, pc);
      if (await this.attachLocalTracks(from, pc)) this.needsOffer.add(from);

      // Create Answer with high-bitrate SDP munging
      const answer = await pc.createAnswer();
      const mungedSdp = this.applySdpBandwidth(answer.sdp || '', 8000000);
      const sessionDesc = new RTCSessionDescription({ type: answer.type, sdp: mungedSdp });
      await pc.setLocalDescription(sessionDesc);
      signalingService.sendAnswer(from, sessionDesc);
      await this.negotiateIfNeeded(from);
    } catch (err) {
      console.error(`[PeerManager] Failed to handle offer from ${from}:`, err);
    }
  }

  /**
   * Handle incoming Answer
   */
  public async handleAnswer(from: string, answer: any) {
    const pc = this.peers.get(from);
    if (!pc || pc.signalingState !== 'have-local-offer') return;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(answer));
      await this.flushCandidates(from, pc);
      await this.negotiateIfNeeded(from);
    } catch (err) {
      console.error(`[PeerManager] Failed to handle answer from ${from}:`, err);
    }
  }

  /**
   * Handle incoming Candidate
   */
  public async handleCandidate(from: string, candidate: any) {
    const pc = this.peers.get(from);
    if (!pc || !pc.remoteDescription) {
      const queued = this.pendingCandidates.get(from) || [];
      if (queued.length < 64) queued.push(candidate);
      this.pendingCandidates.set(from, queued);
      return;
    }

    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
      console.warn(`[PeerManager] Failed to add ICE candidate:`, err);
    }
  }

  /**
   * Start periodic WebRTC stats sampling
   */
  public startStatsSampling(broadcasterId?: string) {
    this.stopStatsSampling();
    this.statsInterval = setInterval(async () => {
      if (!broadcasterId) return;
      const pc = this.peers.get(broadcasterId);
      if (!pc || pc.connectionState !== 'connected') return;

      try {
        const reports = await pc.getStats();
        let fps = 0;
        let bitrate = 0;
        let jitter = 0;
        let packetLoss = 0;
        let res = '1080p';
        let codec = 'H264';

        reports.forEach((report: any) => {
          if (report.type === 'inbound-rtp' && report.kind === 'video') {
            fps = Math.round(report.framesPerSecond || 0);
            jitter = Math.round((report.jitter || 0) * 1000);
            const totalPackets = (report.packetsReceived || 0) + (report.packetsLost || 0);
            if (totalPackets > 0) {
              packetLoss = Math.round(((report.packetsLost || 0) / totalPackets) * 100);
            }
            if (report.frameWidth && report.frameHeight) {
              res = `${report.frameWidth}x${report.frameHeight}`;
            }
            if (report.bytesReceived !== undefined) {
              const now = Date.now();
              const currentBytes = Number(report.bytesReceived) || 0;
              if (this.prevStatsTimestamp > 0 && now > this.prevStatsTimestamp) {
                const deltaBytes = Math.max(0, currentBytes - this.prevBytesReceived);
                const deltaTime = (now - this.prevStatsTimestamp) / 1000;
                bitrate = Math.round((deltaBytes * 8) / deltaTime / 1000); // kbps
              }
              this.prevBytesReceived = currentBytes;
              this.prevStatsTimestamp = now;
            }
          }
        });

        this.onStatsCallback?.({
          timestamp: Date.now(),
          bitrate,
          fps,
          res,
          packetLoss,
          jitter,
          codec,
        });
      } catch (e) {
        // Stats parsing fallback
      }
    }, 1500);
  }

  public stopStatsSampling() {
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
      this.statsInterval = null;
    }
    this.prevBytesReceived = 0;
    this.prevStatsTimestamp = 0;
  }

  /**
   * Close all active peer connections and release media resources
   */
  public cleanup() {
    this.stopStatsSampling();
    this.relay = null;
    for (const peerId of [...this.peers.keys()]) this.dropPeer(peerId);
    this.pendingCandidates.clear();
    this.stopScreenCapture();

    if (this.localAudioStream) {
      this.localAudioStream.getTracks().forEach((track: any) => {
        try {
          track.stop();
        } catch (e) {}
      });
      this.localAudioStream = null;
    }
  }
}

export const peerManager = new MobilePeerManager();

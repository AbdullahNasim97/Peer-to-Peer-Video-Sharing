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
import type { StreamStats } from '../types';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 0,
};

type TrackCallback = (peerId: string, stream: MediaStream) => void;
type StateCallback = (peerId: string, state: string) => void;
type StatsCallback = (stats: StreamStats) => void;

class MobilePeerManager {
  private peers: Map<string, RTCPeerConnection> = new Map();
  private remoteStreams: Map<string, MediaStream> = new Map();
  private pendingCandidates: Map<string, any[]> = new Map();
  private localAudioStream: MediaStream | null = null;
  private localScreenStream: MediaStream | null = null;
  private isMicMuted: boolean = false;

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
    const minKbps = Math.min(2000, kbps);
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
        if (!line.includes('x-google-min-bitrate')) {
          line = `${line};x-google-min-bitrate=${minKbps};x-google-start-bitrate=${startKbps};x-google-max-bitrate=${kbps}`;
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
      params.encodings[0].minBitrate = 2000000;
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

      this.localAudioStream = stream;
      console.log('[PeerManager] Local microphone initialized');
      return stream;
    } catch (err) {
      console.warn('[PeerManager] Failed to acquire microphone:', err);
      return null;
    }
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

        for (const [peerId, pc] of this.peers.entries()) {
          try {
            const senders = (pc as any).getSenders ? (pc as any).getSenders() : [];
            let videoSender = senders.find((s: any) => s.track && s.track.kind === 'video');
            if (videoSender) {
              if (videoSender.replaceTrack) {
                await videoSender.replaceTrack(videoTrack);
              }
            } else {
              videoSender = pc.addTrack(videoTrack, stream);
            }
            await this.applyVideoSenderParams(videoSender);

            const offer = await pc.createOffer();
            const mungedSdp = this.applySdpBandwidth(offer.sdp || '', 8000000);
            const sessionDesc = new RTCSessionDescription({ type: offer.type, sdp: mungedSdp });
            await pc.setLocalDescription(sessionDesc);
            signalingService.sendOffer(peerId, sessionDesc);
          } catch (e) {
            console.warn(`[PeerManager] Error offering screen to ${peerId}:`, e);
          }
        }
      }

      return stream;
    } catch (err) {
      console.warn('[PeerManager] Mobile screen capture canceled or failed:', err);
      return null;
    }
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
      for (const pc of this.peers.values()) {
        try {
          const senders = (pc as any).getSenders ? (pc as any).getSenders() : [];
          for (const sender of senders) {
            if (sender.track && sender.track.kind === 'video') {
              (pc as any).removeTrack(sender);
            }
          }
        } catch (e) {}
      }

      signalingService.setBroadcastState(false);
      console.log('[PeerManager] Mobile screen capture stopped');
    }
  }

  public async syncParticipants(participants: Array<{ id: string }>, myId: string) {
    if (!myId) return;

    // Prune stale peer connections that left or reconnected under a new socket ID
    const activeIds = new Set(participants.map((p) => p.id));
    for (const [peerId, pc] of this.peers.entries()) {
      if (!activeIds.has(peerId)) {
        console.log(`[PeerManager] Pruning disconnected peer ${peerId}`);
        try {
          pc.close();
        } catch (e) {}
        this.peers.delete(peerId);
        this.remoteStreams.delete(peerId);
        this.pendingCandidates.delete(peerId);
      }
    }

    for (const p of participants) {
      if (p.id === myId) continue;
      const pc = this.getOrCreatePeer(p.id);

      // If we are currently sharing screen, offer it to this peer
      if (this.localScreenStream) {
        const videoTrack = this.localScreenStream.getVideoTracks()[0];
        if (videoTrack) {
          const senders = (pc as any).getSenders ? (pc as any).getSenders() : [];
          let videoSender = senders.find((s: any) => s.track && s.track.kind === 'video');
          if (videoSender) {
            if (videoSender.replaceTrack) {
              await videoSender.replaceTrack(videoTrack);
            }
          } else {
            videoSender = pc.addTrack(videoTrack, this.localScreenStream);
          }
          await this.applyVideoSenderParams(videoSender);

          try {
            const offer = await pc.createOffer();
            const mungedSdp = this.applySdpBandwidth(offer.sdp || '', 8000000);
            const sessionDesc = new RTCSessionDescription({ type: offer.type, sdp: mungedSdp });
            await pc.setLocalDescription(sessionDesc);
            signalingService.sendOffer(p.id, sessionDesc);
          } catch (err) {
            console.warn(`[PeerManager] Error offering screen to participant ${p.id}:`, err);
          }
        }
      }
    }
  }

  public setMicEnabled(enabled: boolean) {
    this.isMicMuted = !enabled;
    if (this.localAudioStream) {
      this.localAudioStream.getAudioTracks().forEach((track: any) => {
        track.enabled = enabled;
      });
    }
    signalingService.toggleMic(enabled);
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
    this.pendingCandidates.set(peerId, []);

    // Attach local audio track if available
    if (this.localAudioStream) {
      this.localAudioStream.getTracks().forEach((track: any) => {
        try {
          pc?.addTrack(track, this.localAudioStream!);
        } catch (e) {
          console.warn('[PeerManager] Error adding audio track:', e);
        }
      });
    }

    // Attach local screen track if available
    if (this.localScreenStream) {
      this.localScreenStream.getTracks().forEach((track: any) => {
        try {
          pc?.addTrack(track, this.localScreenStream!);
        } catch (e) {
          console.warn('[PeerManager] Error adding screen track:', e);
        }
      });
    }

    // ICE Candidate trickle
    pc.onicecandidate = (event: any) => {
      if (event.candidate) {
        signalingService.sendCandidate(peerId, event.candidate);
      }
    };

    // Connection state monitor
    pc.onconnectionstatechange = () => {
      const state = pc?.connectionState ?? 'unknown';
      console.log(`[PeerManager] Peer ${peerId} state: ${state}`);
      this.onStateCallback?.(peerId, state);
    };

    // Remote track arrived
    pc.ontrack = (event: any) => {
      console.log(`[PeerManager] Received remote track from ${peerId}:`, event.track.kind);
      const stream = event.streams?.[0] || new MediaStream([event.track]);
      this.remoteStreams.set(peerId, stream);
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
      console.log(`[PeerManager] Handling offer from ${from}`);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));

      // Flush buffered ICE candidates
      const queued = this.pendingCandidates.get(from) || [];
      while (queued.length > 0) {
        const cand = queued.shift();
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch (e) {
          console.warn('[PeerManager] Error flushing queued candidate:', e);
        }
      }

      // Create Answer with high-bitrate SDP munging
      const answer = await pc.createAnswer();
      const mungedSdp = this.applySdpBandwidth(answer.sdp || '', 8000000);
      const sessionDesc = new RTCSessionDescription({ type: answer.type, sdp: mungedSdp });
      await pc.setLocalDescription(sessionDesc);
      signalingService.sendAnswer(from, sessionDesc);
    } catch (err) {
      console.error(`[PeerManager] Failed to handle offer from ${from}:`, err);
    }
  }

  /**
   * Handle incoming Answer
   */
  public async handleAnswer(from: string, answer: any) {
    const pc = this.peers.get(from);
    if (!pc) return;
    try {
      console.log(`[PeerManager] Handling answer from ${from}`);
      await pc.setRemoteDescription(new RTCSessionDescription(answer));

      const queued = this.pendingCandidates.get(from) || [];
      while (queued.length > 0) {
        const cand = queued.shift();
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch (e) {
          console.warn('[PeerManager] Error applying queued candidate:', e);
        }
      }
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
      queued.push(candidate);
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
    this.stopScreenCapture();

    this.peers.forEach((pc, id) => {
      try {
        pc.close();
      } catch (e) {}
    });
    this.peers.clear();
    this.remoteStreams.clear();
    this.pendingCandidates.clear();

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

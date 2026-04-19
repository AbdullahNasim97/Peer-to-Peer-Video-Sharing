import type { Socket } from 'socket.io-client';
import { ICE_SERVERS, MAX_VIDEO_BITRATE, sortCodecs } from './webrtcConfig';

type OnTrack = (stream: MediaStream) => void;
type OnStateChange = (peerId: string, state: RTCPeerConnectionState) => void;

/**
 * Manages the lifecycle of all RTCPeerConnection instances.
 *
 * Responsibilities:
 *  - Create / replace peer connections
 *  - Set codec preferences on creation
 *  - Handle ICE candidate queuing (before remote description is set)
 *  - Push tracks with optimal bitrate parameters
 *  - Send offers and process answers
 */
export class PeerManager {
  private peers: Record<string, RTCPeerConnection> = {};
  private pending: Record<string, RTCIceCandidateInit[]> = {};

  constructor(
    private readonly isHost: boolean,
    private readonly preferredCodec: string,
    private readonly socket: Socket,
    private readonly onTrack: OnTrack,
    private readonly onStateChange: OnStateChange,
  ) {}

  // ── Public API ─────────────────────────────────────────────────────────────

  get all(): Record<string, RTCPeerConnection> {
    return this.peers;
  }

  /**
   * Creates a fresh RTCPeerConnection for a given peer ID.
   * Closes any existing connection for that ID first.
   */
  create(peerId: string): RTCPeerConnection {
    this.peers[peerId]?.close();

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.peers[peerId] = pc;

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.socket.emit('candidate', { candidate: e.candidate, to: peerId });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[Peer ${peerId.slice(0, 4)}] state →`, pc.connectionState);
      this.onStateChange(peerId, pc.connectionState);
    };

    if (!this.isHost) {
      pc.ontrack = (e) => {
        console.log('[Viewer] ontrack fired:', e.track.kind);
        const stream = e.streams?.[0] ?? new MediaStream([e.track]);
        this.onTrack(stream);
      };
    }

    this.applyCodecPreferences(pc);

    return pc;
  }

  get(peerId: string): RTCPeerConnection | undefined {
    return this.peers[peerId];
  }

  getOrCreate(peerId: string): RTCPeerConnection {
    return this.peers[peerId] ?? this.create(peerId);
  }

  /**
   * Adds all tracks from the stream to the peer connection.
   * Replaces existing senders if already present (for stream switching).
   * Applies high-bitrate parameters to the video sender.
   */
  pushTracks(peerId: string, stream: MediaStream): void {
    const pc = this.peers[peerId];
    if (!pc) return;

    stream.getTracks().forEach((track) => {
      if (track.kind === 'video') track.contentHint = 'motion';

      const sender = pc.getSenders().find((s) => s.track?.kind === track.kind);
      if (sender) {
        sender.replaceTrack(track);
      } else {
        pc.addTrack(track, stream);
      }
    });

    this.applyBitrateParams(peerId);
  }

  async sendOffer(peerId: string): Promise<void> {
    const pc = this.peers[peerId];
    if (!pc) return;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.socket.emit('offer', { offer, to: peerId });
      console.log(`[Host] Offer sent to ${peerId.slice(0, 4)}`);
    } catch (err) {
      console.error('[Host] createOffer failed:', err);
    }
  }

  async handleAnswer(peerId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.peers[peerId];
    if (!pc) return;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(answer));
      await this.drainPending(peerId);
    } catch (e) {
      console.error('[Host] setRemoteDescription(answer) error', e);
    }
  }

  async handleOffer(peerId: string, offer: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.getOrCreate(peerId);
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.socket.emit('answer', { answer, to: peerId });
      console.log('[Viewer] Answer sent');
      await this.drainPending(peerId);
    } catch (e) {
      console.error('[Viewer] Offer handling error:', e);
    }
  }

  async addIceCandidate(peerId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const pc = this.peers[peerId];
    if (!pc) return;

    if (!pc.remoteDescription) {
      if (!this.pending[peerId]) this.pending[peerId] = [];
      this.pending[peerId].push(candidate);
    } else {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {
        console.error('[ICE] addIceCandidate error:', e);
      }
    }
  }

  /** Closes and removes a single peer connection by ID. */
  remove(peerId: string): void {
    this.peers[peerId]?.close();
    delete this.peers[peerId];
    delete this.pending[peerId];
  }

  /** Closes all open peer connections and clears internal state. */
  closeAll(): void {
    Object.values(this.peers).forEach((pc) => pc.close());
    this.peers = {};
    this.pending = {};
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private applyCodecPreferences(pc: RTCPeerConnection): void {
    try {
      const transceivers = pc.getTransceivers();
      const videoTC =
        transceivers.find((t) => t.receiver.track.kind === 'video') ??
        pc.addTransceiver('video', { direction: this.isHost ? 'sendonly' : 'recvonly' });

      const { codecs } = RTCRtpReceiver.getCapabilities('video')!;
      videoTC.setCodecPreferences(sortCodecs(codecs, this.preferredCodec));
    } catch (e) {
      console.warn('[WebRTC] setCodecPreferences not supported or failed:', e);
    }
  }

  private applyBitrateParams(peerId: string): void {
    const pc = this.peers[peerId];
    if (!pc) return;
    const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
    if (!sender) return;

    const params = sender.getParameters();
    if (!params.encodings) params.encodings = [{}];
    params.encodings[0].maxBitrate = MAX_VIDEO_BITRATE;
    params.encodings[0].degradationPreference = 'maintain-framerate';
    sender.setParameters(params).catch((e) =>
      console.warn('[WebRTC] setParameters failed:', e),
    );
  }

  private async drainPending(peerId: string): Promise<void> {
    for (const c of this.pending[peerId] ?? []) {
      try {
        await this.peers[peerId]?.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // best-effort drain
      }
    }
    this.pending[peerId] = [];
  }
}

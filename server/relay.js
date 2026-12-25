/**
 * server/relay.js — passes one shared screen on to many viewers.
 *
 * Without it the host encodes and uploads a separate copy for every viewer,
 * which stops working well after a handful of people. Here the source (a host's
 * browser, or OBS) sends one copy, and the packets are forwarded unchanged:
 * nothing is decoded, so the picture is not degraded.
 *
 * The other side always makes the offer and the relay only answers, so offers
 * can never collide. Every RelayStream has one source for its whole life; a new
 * share gets a new stream, and with it a new id for the viewers to connect to.
 */
import { createSecretKey } from 'node:crypto';
import {
  RTCPeerConnection, RtcpPayloadSpecificFeedback, ReceiverEstimatedMaxBitrate, RtcpRrPacket,
  useH264, useVP8, useOPUS, useNACK, usePLI, useREMB, useSdesMid,
} from 'werift';

const MAX_VIEWERS = 60;
const MAX_CANDIDATES = 64;
/** Viewers asking for a full picture at the same moment cause one request. */
const KEYFRAME_INTERVAL_MS = 400;
/** How long a viewer's offer waits for the source to start sending. */
const SOURCE_WAIT_MS = 20_000;

/**
 * Bits per second this computer may send in total, shared by all viewers.
 * The source is told its share, so the browser's own guess (which reads the
 * uneven timing of a busy server as a slow network) is not needed.
 */
const UPLOAD_BUDGET = 50_000_000;
const MAX_BITRATE = 20_000_000;
const MIN_BITRATE = 1_000_000;
/** Above this share of lost packets a viewer counts as struggling. */
const HIGH_LOSS = 0.05;

const feedback = [useNACK(), usePLI(), useREMB()];
const h264 = (profile) => useH264({
  rtcpFeedback: feedback,
  parameters: `level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=${profile}`,
});
const VIDEO_CODECS = [h264('42e01f'), h264('42001f'), h264('4d001f'), h264('64001f'), useVP8({ rtcpFeedback: feedback })];
const AUDIO_CODECS = [useOPUS({ parameters: 'minptime=10;useinbandfec=1;stereo=1;sprop-stereo=1' })];

function connection(video, localAddresses) {
  return new RTCPeerConnection({
    codecs: { video, audio: AUDIO_CODECS },
    headerExtensions: { video: [useSdesMid()], audio: [useSdesMid()] },
    iceServers: [], // local network only; never contacts anyone outside
    iceUseIpv6: false,
    iceAdditionalHostAddresses: localAddresses,
    // About a second of a high quality stream, for viewers on weak Wi-Fi.
    retransmissionHistory: { maxPackets: 2048, durationMs: 1500 },
  });
}

function bitrateLimitPacket(bitrate, mediaSsrc) {
  let exponent = 0;
  while (bitrate / 2 ** exponent >= 2 ** 18) exponent += 1;
  return new RtcpPayloadSpecificFeedback({
    feedback: new ReceiverEstimatedMaxBitrate({
      senderSsrc: 1, mediaSsrc: 0, ssrcNum: 1, brExp: exponent,
      brMantissa: Math.floor(bitrate / 2 ** exponent), ssrcFeedbacks: [mediaSsrc],
    }),
  });
}

/**
 * Windows gives a socket room for 64 KB, under a tenth of a second of video, so
 * any short pause here would lose packets. The library has no setting for it.
 */
function enlargeBuffers(pc) {
  for (const { connection: ice } of pc.iceTransports) {
    for (const protocol of ice.protocols ?? []) {
      try {
        protocol.transport?.socket?.setRecvBufferSize(4 * 1024 * 1024);
        protocol.transport?.socket?.setSendBufferSize(4 * 1024 * 1024);
      } catch { /* the default size still works, only less smoothly */ }
    }
  }
}

/**
 * The library hands its raw encryption keys to Node for every packet, and Node
 * prepares them again each time. Prepared keys do the same work about ten times
 * faster, which decides how many viewers one computer can serve.
 */
function prepareKeys(pc) {
  for (const { srtp, srtcp } of pc.dtlsTransports) {
    for (const context of [srtp, srtcp].flatMap((s) => Object.values(s ?? {}))) {
      const cipher = context?.cipher;
      if (!cipher) continue;
      for (const name of ['srtpSessionKey', 'srtcpSessionKey', 'srtpSessionAuthTag', 'srtcpSessionAuthTag']) {
        if (Buffer.isBuffer(cipher[name])) cipher[name] = createSecretKey(cipher[name]);
      }
    }
  }
}

const fingerprintOf = (sdp) => sdp.match(/^a=fingerprint:(.+)$/m)?.[1] ?? '';

export class RelayStream {
  /** @param {{ onEnded?: () => void, onLive?: () => void, idleMs?: number, log?: (m: string) => void, localAddresses?: string[] }} options */
  constructor({ onEnded, onLive, idleMs = 0, log = () => {}, localAddresses = ['127.0.0.1'] } = {}) {
    this.onEnded = onEnded;
    this.onLive = onLive;
    /** Ends the stream after this long without a packet; 0 = never (a still phone screen sends none). */
    this.idleMs = idleMs;
    this.lastPacket = 0;
    this.log = log;
    this.localAddresses = localAddresses;
    this.closed = false;
    this.source = null; // { pc, fingerprint, video, audio }
    this.viewers = new Map(); // key -> { pc, fingerprint }
    this.candidates = new Map(); // key -> candidates that came before the offer was handled
    this.queues = new Map(); // key -> promise; offers from one client are handled in order
    this.lastKeyframeRequest = 0;
    this.keyframeTimer = null;
    this.bitrateLimit = MAX_BITRATE;
    this.bitrateTimer = null;
    this.live = new Promise((resolve) => { this.markLive = resolve; });
  }

  get isLive() { return !!this.source?.video; }

  // ── Source ────────────────────────────────────────────────────────────────
  /** Takes the source's offer and returns the answer. Throws if a different source is already connected. */
  offerFromSource(key, sdp) { return this.#inOrder(key, () => this.#sourceOffer(key, sdp)); }

  async #sourceOffer(key, sdp) {
    if (this.closed) throw new Error('This share has ended');
    const fingerprint = fingerprintOf(sdp);
    if (this.source && this.source.fingerprint !== fingerprint) throw new Error('Someone is already sharing');
    if (!this.source) {
      const pc = connection(VIDEO_CODECS, this.localAddresses);
      this.source = { pc, fingerprint, video: null, audio: null };
      pc.onRemoteTransceiverAdded.subscribe((transceiver) => {
        transceiver.onTrack.subscribe((track) => this.#sourceTrack(track, transceiver));
      });
      pc.connectionStateChange.subscribe((state) => {
        if (state === 'connected') prepareKeys(pc);
        if (state === 'failed' || state === 'closed') this.close();
      });
    }
    const { pc } = this.source;
    await pc.setRemoteDescription({ type: 'offer', sdp });
    await this.#flushCandidates(key, pc);
    await pc.setLocalDescription(await pc.createAnswer());
    enlargeBuffers(pc);
    return pc.localDescription.sdp;
  }

  #sourceTrack(track, transceiver) {
    const source = this.source;
    if (!source || source[track.kind]) return;
    source[track.kind] = { track, transceiver };
    if (track.kind !== 'video') return;
    if (this.idleMs) track.onReceiveRtp.subscribe(() => { this.lastPacket = Date.now(); });
    // The first packet tells which codec the source really picked.
    const { unSubscribe } = track.onReceiveRtp.subscribe(() => {
      unSubscribe();
      this.log(`[Relay] Receiving ${track.codec?.mimeType ?? 'video'}`);
      this.bitrateTimer = setInterval(() => this.#updateBitrate(), 1000);
      this.#updateBitrate();
      this.markLive(true);
      this.onLive?.();
    });
  }

  requestKeyframe() {
    if (this.closed || this.keyframeTimer) return;
    const wait = this.lastKeyframeRequest + KEYFRAME_INTERVAL_MS - Date.now();
    this.keyframeTimer = setTimeout(() => {
      this.keyframeTimer = null;
      this.lastKeyframeRequest = Date.now();
      const video = this.source?.video;
      if (video?.track.ssrc) video.transceiver.receiver.sendRtcpPLI(video.track.ssrc).catch(() => {});
    }, Math.max(0, wait));
  }

  /** Tells the source how much to send: a fair share, and less while most viewers lose packets. */
  #updateBitrate() {
    if (this.idleMs && Date.now() - this.lastPacket > this.idleMs) return this.close();
    const viewers = [...this.viewers.values()];
    const share = Math.max(MIN_BITRATE, Math.min(MAX_BITRATE, UPLOAD_BUDGET / Math.max(1, viewers.length)));
    // One person on weak Wi-Fi must not lower the quality for everybody.
    const struggling = viewers.filter((v) => v.loss > HIGH_LOSS).length;
    const factor = viewers.length && struggling * 2 >= viewers.length ? 0.8 : 1.1;
    this.bitrateLimit = Math.max(MIN_BITRATE, Math.min(share, this.bitrateLimit * factor));
    const ssrc = this.source?.video?.track.ssrc;
    if (ssrc) this.source.video.transceiver.receiver.dtlsTransport.sendRtcp([bitrateLimitPacket(this.bitrateLimit, ssrc)]).catch(() => {});
  }

  // ── Viewers ───────────────────────────────────────────────────────────────
  /** Takes a viewer's offer and returns the answer, once the source is sending. */
  offerFromViewer(key, sdp) { return this.#inOrder(key, () => this.#viewerOffer(key, sdp)); }

  async #viewerOffer(key, sdp) {
    let timer;
    const live = await Promise.race([this.live, new Promise((r) => { timer = setTimeout(r, SOURCE_WAIT_MS, false); })]);
    clearTimeout(timer);
    if (!live || this.closed) throw new Error('Nothing is being shared');

    const fingerprint = fingerprintOf(sdp);
    let viewer = this.viewers.get(key);
    // A reloaded page is a new connection from the same person.
    if (viewer && viewer.fingerprint !== fingerprint) {
      this.#dropViewer(key, viewer);
      viewer = null;
    }
    if (!viewer) {
      if (this.viewers.size >= MAX_VIEWERS) throw new Error('This room is full');
      viewer = this.#createViewer(key, fingerprint);
    }
    const { pc } = viewer;
    await pc.setRemoteDescription({ type: 'offer', sdp });
    await this.#flushCandidates(key, pc);
    await pc.setLocalDescription(await pc.createAnswer());
    enlargeBuffers(pc);
    return pc.localDescription.sdp;
  }

  #createViewer(key, fingerprint) {
    const { video, audio } = this.source;
    const pc = connection([video.track.codec], this.localAddresses);
    const viewer = { pc, fingerprint, loss: 0 };
    this.viewers.set(key, viewer);
    for (const item of [video, audio]) {
      if (!item) continue;
      const { sender } = pc.addTransceiver(item.track, { direction: 'sendonly' });
      sender.streamId = 'nearcast';
      if (item !== video) continue;
      sender.onKeyFrameRequest.subscribe(() => this.requestKeyframe());
      sender.onRtcp.subscribe((packet) => {
        if (packet.type !== RtcpRrPacket.type) return;
        const report = packet.reports.find((r) => r.ssrc === sender.ssrc);
        if (report) viewer.loss = viewer.loss * 0.6 + (report.fractionLost / 256) * 0.4;
      });
    }
    pc.connectionStateChange.subscribe((state) => {
      if (state === 'connected') {
        prepareKeys(pc);
        this.requestKeyframe();
      }
      if (state === 'failed') this.#dropViewer(key, viewer);
    });
    return viewer;
  }

  #dropViewer(key, viewer) {
    if (this.viewers.get(key) === viewer) this.viewers.delete(key);
    viewer.pc.close().catch(() => {});
  }

  // ── Shared ────────────────────────────────────────────────────────────────
  #inOrder(key, task) {
    const run = (this.queues.get(key) ?? Promise.resolve()).catch(() => {}).then(task);
    this.queues.set(key, run);
    const forget = () => { if (this.queues.get(key) === run) this.queues.delete(key); };
    run.then(forget, forget);
    return run;
  }

  async addCandidate(key, candidate, isSource) {
    const pc = isSource ? this.source?.pc : this.viewers.get(key)?.pc;
    if (!pc?.remoteDescription || this.queues.has(key)) {
      const list = this.candidates.get(key) ?? [];
      if (list.length < MAX_CANDIDATES) list.push(candidate);
      this.candidates.set(key, list);
      return;
    }
    await pc.addIceCandidate(candidate).catch(() => {});
  }

  async #flushCandidates(key, pc) {
    const list = this.candidates.get(key) ?? [];
    this.candidates.delete(key);
    for (const candidate of list) await pc.addIceCandidate(candidate).catch(() => {});
  }

  removeViewer(key) {
    this.candidates.delete(key);
    const viewer = this.viewers.get(key);
    if (viewer) this.#dropViewer(key, viewer);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.keyframeTimer);
    clearInterval(this.bitrateTimer);
    this.markLive(false);
    for (const { pc } of this.viewers.values()) pc.close().catch(() => {});
    this.source?.pc.close().catch(() => {});
    this.viewers.clear();
    this.candidates.clear();
    this.onEnded?.();
  }
}

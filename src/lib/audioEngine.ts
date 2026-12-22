/**
 * audioEngine.ts — Singleton Audio Management Engine
 *
 * Centralizes all WebRTC remote audio playback, volume normalization, and muting.
 * Eliminates memory leaks and hardware sink exhaustion by managing a single lifecycle
 * for all audio elements and AudioContext nodes.
 */

export class AudioEngine {
  private static instance: AudioEngine | null = null;
  private audioElements: Map<string, HTMLAudioElement> = new Map();
  private audioContext: AudioContext | null = null;

  private constructor() {
    this.setupAutoplayUnlock();
  }

  public static getInstance(): AudioEngine {
    if (!AudioEngine.instance) {
      AudioEngine.instance = new AudioEngine();
    }
    return AudioEngine.instance;
  }

  /**
   * Browser autoplay policy requires user interaction before audio can play unhindered.
   * Attach once to window interaction events to unlock all current and future audio playback.
   */
  private setupAutoplayUnlock(): void {
    if (typeof window === 'undefined') return;

    const unlock = () => {
      // Resume AudioContext if initialized
      if (this.audioContext && this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {});
      }

      // Resume all attached peer audio sinks (crucial on mobile when new peers join)
      this.audioElements.forEach((audio) => {
        if (audio.paused && audio.srcObject) {
          audio.play().catch(() => {});
        }
      });
    };

    window.addEventListener('click', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
  }

  /**
   * Lazily get or create a shared AudioContext singleton.
   */
  public getAudioContext(): AudioContext {
    if (!this.audioContext || this.audioContext.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioContext = new AudioCtx({ latencyHint: 'interactive' });
    }
    return this.audioContext;
  }

  /**
   * Attach or update an incoming peer audio stream.
   * Mounts the HTMLAudioElement directly into the DOM document for iOS Safari/Android WebRTC compliance.
   */
  public attachPeerStream(peerId: string, stream: MediaStream): void {
    // Only proceed if there are audio tracks in the stream
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    let audio = this.audioElements.get(peerId);

    if (!audio) {
      audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.style.display = 'none';

      // iOS WebKit strictly requires media elements playing WebRTC to be attached to the DOM
      let container = document.getElementById('nearcast-audio-sinks');
      if (!container && typeof document !== 'undefined') {
        container = document.createElement('div');
        container.id = 'nearcast-audio-sinks';
        container.style.display = 'none';
        document.body.appendChild(container);
      }
      container?.appendChild(audio);

      this.audioElements.set(peerId, audio);
    }

    if (audio.srcObject !== stream) {
      audio.srcObject = stream;
      audio.play().catch((err) => {
        console.debug(`[AudioEngine] Autoplay waiting for gesture for peer ${peerId.slice(0, 6)}:`, err.message);
      });
    }
  }

  /**
   * Detach and clean up an audio element for a disconnected or stopped peer.
   * Clears srcObject and halts playback to release audio hardware immediately.
   */
  public detachPeerStream(peerId: string): void {
    const audio = this.audioElements.get(peerId);
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      this.audioElements.delete(peerId);
      console.log(`[AudioEngine] Detached audio for peer ${peerId.slice(0, 6)}`);
    }
  }

  /**
   * Set volume for a specific peer (0.0 to 1.0).
   */
  public setPeerVolume(peerId: string, volume: number): void {
    const audio = this.audioElements.get(peerId);
    if (audio) {
      audio.volume = Math.max(0, Math.min(1, volume));
    }
  }

  /**
   * Mute or unmute playback from a specific peer.
   */
  public setPeerMuted(peerId: string, muted: boolean): void {
    const audio = this.audioElements.get(peerId);
    if (audio) {
      audio.muted = muted;
    }
  }

  /**
   * Sync active peer IDs against current active streams to prune dead audio streams.
   */
  public pruneInactivePeers(activePeerIds: Set<string>): void {
    this.audioElements.forEach((_, peerId) => {
      if (!activePeerIds.has(peerId)) {
        this.detachPeerStream(peerId);
      }
    });
  }

  /**
   * Halt all audio playback and release resources (e.g. on leaving room).
   */
  public reset(): void {
    this.audioElements.forEach((audio) => {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
    });
    this.audioElements.clear();

    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    console.log('[AudioEngine] Engine reset: all audio sinks released');
  }
}

export const audioEngine = AudioEngine.getInstance();

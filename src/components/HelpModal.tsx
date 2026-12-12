import { Cpu, QrCode, Signal, Wifi, X, Zap } from 'lucide-react';

interface HelpModalProps {
  onClose: () => void;
}

/**
 * Full-screen help and setup guide modal.
 * Contains hotspot instructions, Wi-Fi bridging guide, encoder tips, and QR pairing instructions.
 */
export function HelpModal({ onClose }: HelpModalProps) {
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-content" style={{ position: 'relative', maxWidth: '560px', maxHeight: 'calc(100dvh - 3rem)', overflowY: 'auto' }}>
        <button className="btn btn-icon" onClick={onClose} style={{ position: 'absolute', top: '16px', right: '16px', width: '32px', height: '32px' }}>
          <X size={16} />
        </button>

        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 1.25rem 0', color: 'var(--text-primary)' }}>Fluxcast Setup Guide</h2>

        <h3 style={{ fontSize: '0.95rem', fontWeight: 600, margin: '1rem 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Wifi size={16} color="var(--brand-light)" /> Getting Connected
        </h3>
        <p>Both devices must be on the <strong>same Wi-Fi network</strong> or connected via a <strong>mobile hotspot</strong>.</p>
        <ol>
          <li>Start the signaling server: <code style={{ background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.8rem' }}>npm run server</code></li>
          <li>Open the app in your browser on the host machine (<code style={{ background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.8rem' }}>npm run dev</code>)</li>
          <li>On the viewer device, open the URL shown in the QR code</li>
        </ol>
        <div className="tip-card">
          <strong>💡 One command:</strong> Run <code style={{ background: 'rgba(0,0,0,0.2)', padding: '2px 5px', borderRadius: '3px' }}>npm run start-all</code> to launch both the server and frontend simultaneously.
        </div>

        <h3><Signal size={18} /> Using a Mobile Hotspot</h3>
        <p>If there's no router available, any device can create a hotspot:</p>
        <div className="tip-card">
          <strong>📱 Phone Hotspot:</strong> Settings → Mobile Hotspot → Enable. Connect your laptop to this Wi-Fi. Start server on the laptop and share!
        </div>
        <div className="tip-card">
          <strong>💻 Laptop Hotspot (Windows):</strong> Settings → Network → Mobile Hotspot → Turn on. Connect your phone to this network, then scan the QR.
        </div>

        <h3><Zap size={18} /> Wi-Fi Signal Bridging</h3>
        <p>If one device has a weak signal, use the stronger device as a bridge:</p>
        <ol>
          <li><strong>Device A</strong> (strong signal) enables its mobile hotspot</li>
          <li><strong>Device B</strong> (weak signal) connects to Device A's hotspot</li>
          <li>Device A acts as a relay, giving Device B a stronger local connection</li>
        </ol>
        <div className="warning-card">
          <strong>⚠️ Note:</strong> Enabling hotspot is done through OS settings. The web app cannot toggle it automatically — a future native mobile app version will deep-link directly to the settings page.
        </div>

        <h3><Cpu size={18} /> Encoder Selection &amp; NVENC</h3>
        <p>The host can manually choose a video encoder from the dashboard:</p>
        <ul>
          <li><strong>Auto</strong> — Selects the best available (recommended)</li>
          <li><strong>H.264</strong> — Widest compatibility, good quality</li>
          <li><strong>VP9</strong> — Better compression, slightly higher CPU</li>
          <li><strong>AV1</strong> — Best quality per bit, requires modern hardware</li>
          <li><strong>HEVC</strong> — Excellent for gaming, hardware-accelerated on NVIDIA GPUs</li>
        </ul>
        <div className="tip-card">
          <strong>🎮 For Gaming:</strong> Use <strong>H.264</strong> or <strong>HEVC</strong> at 1080p/60fps. If you have an NVIDIA GPU, NVENC is used automatically — check "Stats for Nerds" for the <span className="hw-tag nvenc" style={{ display: 'inline' }}>NVENC</span> badge.
        </div>

        <h3><QrCode size={18} /> QR Code Pairing</h3>
        <p>The host displays a QR code on the dashboard. Viewers can:</p>
        <ol>
          <li>Tap the <strong>Scan QR</strong> button on the join screen</li>
          <li>Point the camera at the host's QR code</li>
          <li>The app auto-connects to the stream</li>
        </ol>

        <div style={{ marginTop: '24px', textAlign: 'center' }}>
          <button className="btn btn-primary" onClick={onClose}>Got it →</button>
        </div>
      </div>
    </div>
  );
}

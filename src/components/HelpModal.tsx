import { Cpu, Lightbulb, Laptop, QrCode, Signal, Smartphone, TriangleAlert, Wifi, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface HelpModalProps {
  onClose: () => void;
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="help-section">
      <h3 className="help-heading">
        <span className="help-heading-icon">{icon}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

/**
 * Setup guide: connecting devices, hotspots, signal bridging, quality tips and QR pairing.
 * Header and footer stay fixed; only the body scrolls.
 */
export function HelpModal({ onClose }: HelpModalProps) {
  useEscapeKey(onClose);

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-content help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <header className="help-header">
          <h2 id="help-title" className="help-title">Setup Guide</h2>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close" style={{ width: 32, height: 32 }}>
            <X size={16} />
          </button>
        </header>

        <div className="help-body">
          <Section icon={<Wifi size={16} />} title="Getting connected">
            <p>All devices must be on the <strong>same Wi-Fi network</strong>, or connected to the same <strong>mobile hotspot</strong>.</p>
            <ol className="help-list">
              <li>Open Nearcast on the computer that will share its screen.</li>
              <li>In the lobby, press <strong>Show QR</strong>.</li>
              <li>Scan the code with the other device's camera to open Nearcast there.</li>
            </ol>
          </Section>

          <Section icon={<Signal size={16} />} title="No router? Use a hotspot">
            <div className="tip-card help-callout">
              <Smartphone size={15} className="help-callout-icon" />
              <span><strong>Phone hotspot:</strong> Settings → Mobile Hotspot → On. Connect the computer to it, then share as usual.</span>
            </div>
            <div className="tip-card help-callout">
              <Laptop size={15} className="help-callout-icon" />
              <span><strong>Windows hotspot:</strong> Settings → Network → Mobile Hotspot → On. Connect the phone to it, then scan the QR code.</span>
            </div>
          </Section>

          <Section icon={<Wifi size={16} />} title="Weak Wi-Fi signal">
            <p>Let the device with the stronger signal act as a bridge:</p>
            <ol className="help-list">
              <li><strong>Device A</strong> (strong signal) turns on its mobile hotspot.</li>
              <li><strong>Device B</strong> (weak signal) joins Device A's hotspot.</li>
              <li>The two devices now talk directly over a short, strong link.</li>
            </ol>
            <div className="warning-card help-callout">
              <TriangleAlert size={15} className="help-callout-icon" />
              <span>Hotspots are turned on in your device's settings. Nearcast cannot switch them on for you.</span>
            </div>
          </Section>

          <Section icon={<Cpu size={16} />} title="Picture quality">
            <ul className="help-list">
              <li><strong>Resolution</strong>: 720p suits most networks; use 1080p on a fast, nearby connection.</li>
              <li><strong>Frame rate</strong>: 30 FPS for documents and slides, 60 FPS for video and games.</li>
              <li>Nearcast picks the best video codec your devices both support, and uses hardware encoding (such as NVIDIA NVENC) when available.</li>
            </ul>
            <div className="tip-card help-callout">
              <Lightbulb size={15} className="help-callout-icon" />
              <span>Open the stats overlay on the video (bar-chart button) to check bitrate, frame rate and the active encoder.</span>
            </div>
          </Section>

          <Section icon={<QrCode size={16} />} title="QR pairing">
            <ol className="help-list">
              <li>On the host, press <strong>Show QR</strong> in the lobby.</li>
              <li>If the computer has several networks, pick the one the phone is on.</li>
              <li>Scan with the phone's camera app and open the link.</li>
            </ol>
          </Section>
        </div>

        <footer className="help-footer">
          <button className="btn btn-primary" onClick={onClose} autoFocus>Got it</button>
        </footer>
      </div>
    </div>
  );
}

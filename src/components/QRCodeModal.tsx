import { useState, useEffect } from 'react';
import QRCode from 'react-qr-code';
import { X, Wifi, Copy, Check, AlertTriangle } from 'lucide-react';
import { SIGNALING_SERVER } from '../lib/webrtcConfig';

interface NetworkInfo {
  ips: string[];
  port: number;
  protocol: string;
}

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QRCodeModal({ isOpen, onClose }: QRCodeModalProps) {
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [selectedIp, setSelectedIp] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);

    fetch(`${SIGNALING_SERVER}/api/network-info`)
      .then((r) => r.json())
      .then((data: NetworkInfo) => {
        setNetworkInfo(data);
        // Pre-select the IP that matches the current page's host, if available
        const currentHostIp = window.location.hostname;
        const matched = data.ips.find((ip) => ip === currentHostIp) ?? data.ips[0];
        setSelectedIp(matched || '');
      })
      .catch(() => {
        setError('Could not reach the signaling server. Make sure it is running.');
      });
  }, [isOpen]);

  if (!isOpen) return null;

  // The QR code points to the frontend (Vite, port 5173) on the selected IP
  const appUrl = selectedIp
    ? `https://${selectedIp}:5173`
    : window.location.origin;

  const handleCopy = () => {
    navigator.clipboard.writeText(appUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="glass-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '380px',
          padding: '2rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1.5rem',
          position: 'relative',
        }}
      >
        <button
          className="btn btn-icon"
          onClick={onClose}
          style={{ position: 'absolute', top: '1rem', right: '1rem' }}
        >
          <X size={18} />
        </button>

        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '0.5rem' }}>
            <Wifi size={22} color="var(--accent-color)" />
            <h3 style={{ margin: 0 }}>Join on Your Phone</h3>
          </div>
          <p className="subtitle" style={{ margin: 0, fontSize: '0.85rem' }}>
            Scan with your phone's camera to open the app on your device.
          </p>
        </div>

        {/* HTTPS warning */}
        <div
          style={{
            background: 'rgba(251, 191, 36, 0.08)',
            border: '1px solid rgba(251, 191, 36, 0.2)',
            borderRadius: '10px',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            fontSize: '0.8rem',
            color: 'var(--warning-color)',
            width: '100%',
          }}
        >
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
          <span>
            First time? Your browser will warn about an "unsafe" certificate.
            Tap <strong>Advanced → Proceed</strong> — this is safe on your local network.
          </span>
        </div>

        {error ? (
          <p style={{ color: 'var(--danger-color)', textAlign: 'center', fontSize: '0.9rem' }}>{error}</p>
        ) : networkInfo ? (
          <>
            {networkInfo.ips.length > 1 && (
              <div style={{ width: '100%' }}>
                <label className="label" style={{ marginBottom: '6px', display: 'block' }}>
                  Select Network Interface
                </label>
                <select
                  className="dropdown-select"
                  value={selectedIp}
                  onChange={(e) => setSelectedIp(e.target.value)}
                  style={{ width: '100%' }}
                >
                  {networkInfo.ips.map((ip) => (
                    <option key={ip} value={ip}>
                      {ip}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* QR Code */}
            <div
              style={{
                background: 'white',
                padding: '16px',
                borderRadius: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <QRCode value={appUrl} size={200} />
            </div>

            {/* URL + Copy */}
            <div style={{ width: '100%', display: 'flex', gap: '8px' }}>
              <input
                readOnly
                type="text"
                className="text-input"
                value={appUrl}
                style={{ flex: 1, fontSize: '0.85rem', cursor: 'text' }}
              />
              <button className="btn btn-primary" onClick={handleCopy} style={{ padding: '0 14px' }}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
          </>
        ) : (
          <div style={{ padding: '2rem', opacity: 0.6 }}>Loading network info…</div>
        )}
      </div>
    </div>
  );
}

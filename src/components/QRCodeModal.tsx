import { useState, useEffect, Component, type ReactNode, type ComponentType } from 'react';
import QRCode from 'react-qr-code';
import { X, Wifi, Copy, Check, AlertTriangle } from 'lucide-react';
import { SIGNALING_SERVER } from '../lib/webrtcConfig';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface NetworkInfo {
  ips: string[];
  port: number;
  protocol: string;
}

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Robust CJS/ESM interop across Vite 8, Rolldown, Electron, and browser environments
const QRCodeComponent: ComponentType<any> | null = (() => {
  const raw: any = QRCode;
  if (!raw) return null;
  // If it's already a valid React component (forwardRef object with $$typeof, class, or function)
  if (raw.$$typeof || typeof raw === 'function') {
    return raw;
  }
  // If wrapped in .default by CJS bundler interop
  if (raw.default && (raw.default.$$typeof || typeof raw.default === 'function')) {
    return raw.default;
  }
  // If wrapped in .QRCode
  if (raw.QRCode && (raw.QRCode.$$typeof || typeof raw.QRCode === 'function')) {
    return raw.QRCode;
  }
  return raw.default || raw;
})();

interface QRCodeErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface QRCodeErrorBoundaryState {
  hasError: boolean;
}

class QRCodeErrorBoundary extends Component<QRCodeErrorBoundaryProps, QRCodeErrorBoundaryState> {
  constructor(props: QRCodeErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): QRCodeErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: any) {
    console.warn('[QRCodeModal] QR rendering failed:', error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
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
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: NetworkInfo) => {
        const ips = Array.isArray(data?.ips) && data.ips.length > 0 ? data.ips : ['127.0.0.1'];
        setNetworkInfo({ ips, port: data?.port || 3001, protocol: data?.protocol || 'https' });
        // Pre-select the IP that matches the current page's host, if available
        const currentHostIp = window.location.hostname;
        const matched = ips.find((ip) => ip === currentHostIp) ?? ips[0];
        setSelectedIp(matched || '127.0.0.1');
      })
      .catch((err) => {
        console.warn('[QRCodeModal] Failed to fetch network-info, falling back to local address:', err);
        const fallbackHost = (window.location.hostname && window.location.hostname !== 'localhost') ? window.location.hostname : '127.0.0.1';
        setNetworkInfo({ ips: [fallbackHost], port: 3001, protocol: 'https' });
        setSelectedIp(fallbackHost);
      });
  }, [isOpen]);

  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  // The QR code points to the frontend using the active protocol and port on the selected IP
  const isHttps = window.location.protocol === 'https:';
  const protocol = isHttps ? 'https:' : 'http:';
  const port = window.location.port ? `:${window.location.port}` : (isHttps ? '' : ':5173');
  const host = selectedIp || (window.location.hostname && window.location.hostname !== 'localhost' ? window.location.hostname : '127.0.0.1');
  const appUrl = `${protocol}//${host}${port}`;

  const handleCopy = () => {
    if (!appUrl) return;
    navigator.clipboard.writeText(appUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      // Fallback if clipboard API is restricted
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div
      className="modal-overlay"
      style={{ zIndex: 10000 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '380px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1.25rem',
          position: 'relative',
        }}
      >
        <button
          type="button"
          className="btn btn-icon"
          onClick={onClose}
          style={{ position: 'absolute', top: '1rem', right: '1rem' }}
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '0.4rem' }}>
            <Wifi size={20} color="var(--brand-light)" />
            <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Connect from Mobile</h3>
          </div>
          <p className="subtitle" style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Scan with your phone camera to open Nearcast on your mobile device.
          </p>
        </div>

        {/* HTTPS warning — only shown if running over HTTPS */}
        {isHttps && (
          <div
            style={{
              background: 'var(--warning-tint)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              fontSize: '0.78rem',
              color: 'var(--warning)',
              width: '100%',
            }}
          >
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>
              First time? Your browser will show a self-signed certificate notice.
              Tap <strong>Advanced → Proceed</strong> to connect over LAN.
            </span>
          </div>
        )}

        {error ? (
          <p style={{ color: 'var(--danger-color)', textAlign: 'center', fontSize: '0.9rem' }}>{error}</p>
        ) : networkInfo ? (
          <>
            {Array.isArray(networkInfo.ips) && networkInfo.ips.length > 1 && (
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
                minWidth: '232px',
                minHeight: '232px',
              }}
            >
              {QRCodeComponent ? (
                <QRCodeErrorBoundary
                  fallback={
                    <div
                      style={{
                        width: '200px',
                        height: '200px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '12px',
                        textAlign: 'center',
                        color: '#334155',
                        gap: '8px',
                      }}
                    >
                      <Wifi size={24} color="var(--brand)" />
                      <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Mobile URL Ready</span>
                      <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        Scan preview unavailable. Copy link below to open on mobile.
                      </span>
                    </div>
                  }
                >
                  <QRCodeComponent value={appUrl} size={200} />
                </QRCodeErrorBoundary>
              ) : (
                <div style={{ width: 200, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#334155' }}>
                  Loading QR Code…
                </div>
              )}
            </div>

            {/* URL + Copy */}
            <div style={{ width: '100%', display: 'flex', gap: '8px' }}>
              <input
                readOnly
                type="text"
                className="text-input"
                value={appUrl}
                style={{ flex: 1, fontSize: '0.85rem', cursor: 'text' }}
                onClick={(e) => (e.target as HTMLInputElement).select()}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleCopy}
                style={{ padding: '0 14px' }}
                title="Copy link to clipboard"
              >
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

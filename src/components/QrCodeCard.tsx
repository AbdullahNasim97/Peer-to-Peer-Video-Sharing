import { QrCode } from 'lucide-react';

interface QrCodeCardProps {
  joinUrl: string;
}

/**
 * Displays a QR code image + the raw join URL below it.
 * Uses the public api.qrserver.com API — no library dependency.
 */
export function QrCodeCard({ joinUrl }: QrCodeCardProps) {
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(joinUrl)}&bgcolor=ffffff&color=000000&margin=0`;

  return (
    <div className="glass-panel dashboard-card">
      <div className="qr-section" style={{ borderTop: 'none', paddingTop: 0 }}>
        <h4>
          <QrCode size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
          Scan to Connect
        </h4>
        <div className="qr-wrapper">
          <img src={qrSrc} alt="Join URL QR Code" width={140} height={140} />
        </div>
        <div className="qr-url">{joinUrl}</div>
      </div>
    </div>
  );
}

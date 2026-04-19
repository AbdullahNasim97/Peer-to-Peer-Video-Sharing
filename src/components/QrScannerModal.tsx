import { Scanner } from '@yudiel/react-qr-scanner';
import { X } from 'lucide-react';

interface QrScannerModalProps {
  onScan: (results: any[]) => void;
  onClose: () => void;
}

/**
 * Full-screen overlay that opens the device camera and scans a QR code.
 */
export function QrScannerModal({ onScan, onClose }: QrScannerModalProps) {
  return (
    <div className="scanner-overlay">
      <div className="scanner-container">
        <Scanner
          onScan={onScan}
          onError={(err: any) => console.error('[QR Scanner]', err)}
          styles={{ container: { width: '100%', height: '100%' } }}
          components={{ audio: false }}
        />
      </div>
      <div className="scanner-guide">
        <p>Point your camera at the host's QR code</p>
        <button className="btn" onClick={onClose}>
          <X size={16} /> Cancel
        </button>
      </div>
    </div>
  );
}

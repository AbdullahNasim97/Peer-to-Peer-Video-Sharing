import { useState, useEffect, type ComponentType } from 'react';
import * as QRModule from 'react-qr-code';
import { Wifi, Copy, Check, AlertTriangle } from 'lucide-react';
import { SIGNALING_SERVER } from '../lib/webrtcConfig';
import { copyText } from '../utils/clipboard';
import { Dialog } from './Dialog';

type QRComponent = ComponentType<{ value: string; size?: number }>;

// The package is CommonJS; depending on the bundler the component is the
// default export or one level deeper.
const QRCode = ((): QRComponent => {
  const first = QRModule.default as unknown as QRComponent & { default?: QRComponent };
  return first.default ?? first;
})();

const pageHost = () => {
  const { hostname } = window.location;
  return hostname && hostname !== 'localhost' ? hostname : '127.0.0.1';
};

export function QRCodeModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return isOpen ? <QRCodeDialog onClose={onClose} /> : null;
}

function QRCodeDialog({ onClose }: { onClose: () => void }) {
  const [ips, setIps] = useState<string[] | null>(null);
  const [selectedIp, setSelectedIp] = useState('');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    let active = true;
    fetch(`${SIGNALING_SERVER}/api/network-info`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data: { ips?: string[] }) => (data.ips?.length ? data.ips : [pageHost()]))
      .catch(() => [pageHost()])
      .then((found) => {
        if (!active) return;
        setIps(found);
        // Prefer the address this page was opened on.
        setSelectedIp(found.find((ip) => ip === window.location.hostname) ?? found[0]);
      });
    return () => { active = false; };
  }, []);

  // Same protocol and port as this page, on the chosen network address.
  const { protocol, port } = window.location;
  const appUrl = `${protocol}//${selectedIp}${port ? `:${port}` : ''}`;

  const handleCopy = async () => {
    setCopyState((await copyText(appUrl)) ? 'copied' : 'failed');
    setTimeout(() => setCopyState('idle'), 2000);
  };

  return (
    <Dialog title="Connect a phone or tablet" icon={<Wifi size={18} aria-hidden="true" />} onClose={onClose}>
      <div className="qr-body">
        <p className="dialog-text">Scan with the device's camera to open Nearcast there. It must be on the same network.</p>

        {protocol === 'https:' && (
          <div className="warning-card help-callout">
            <AlertTriangle size={15} className="help-callout-icon" />
            <span>First time? The browser warns about the certificate. Tap <strong>Advanced → Proceed</strong>.</span>
          </div>
        )}

        {ips === null ? (
          <div className="skeleton-card qr-skeleton" role="status" aria-label="Looking up network addresses" />
        ) : (
          <>
            {ips.length > 1 && (
              <label className="qr-network">
                <span className="form-label">Network</span>
                <select className="dropdown-select" value={selectedIp} onChange={(e) => setSelectedIp(e.target.value)}>
                  {ips.map((ip) => <option key={ip} value={ip}>{ip}</option>)}
                </select>
              </label>
            )}
            <div className="qr-frame"><QRCode value={appUrl} size={200} /></div>
            <div className="qr-link">
              <input
                readOnly
                type="text"
                className="text-input"
                value={appUrl}
                aria-label="Link to open on the other device"
                onClick={(e) => e.currentTarget.select()}
              />
              <button type="button" className="btn btn-primary" onClick={handleCopy} aria-label="Copy link">
                {copyState === 'copied' ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <p className="dialog-note" role="status">
              {copyState === 'copied' ? 'Link copied.' : copyState === 'failed' ? 'Could not copy. Select the link and copy it.' : ''}
            </p>
          </>
        )}
      </div>
    </Dialog>
  );
}

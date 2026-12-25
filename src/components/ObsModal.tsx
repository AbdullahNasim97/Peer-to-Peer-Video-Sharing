import { useEffect, useState } from 'react';
import { Video, Copy, Check } from 'lucide-react';
import { useSignaling } from '../context/SignalingContext';
import { SIGNALING_SERVER } from '../lib/webrtcConfig';
import { copyText } from '../utils/clipboard';
import { Dialog } from './Dialog';

function CopyField({ label, value }: { label: string; value: string | null }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="form-group">
      <span className="form-label">{label}</span>
      {value === null ? <div className="skeleton-line tall" /> : (
        <div className="qr-link">
          <input readOnly type="text" className="text-input" value={value} aria-label={label} onClick={(e) => e.currentTarget.select()} />
          <button
            type="button"
            className="btn btn-primary"
            aria-label={`Copy ${label.toLowerCase()}`}
            onClick={async () => {
              if (!(await copyText(value))) return;
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
        </div>
      )}
    </div>
  );
}

/** Tells the host what to enter in OBS so its picture appears in this room. */
export function ObsModal({ onClose }: { onClose: () => void }) {
  const { socket } = useSignaling();
  const [server, setServer] = useState<string | null>(null);
  const [key, setKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    socket?.emit('obs-key', ({ key: k }: { key: string }) => { if (active) setKey(k); });
    const { hostname } = new URL(SIGNALING_SERVER);
    const host = hostname === 'localhost' ? '127.0.0.1' : hostname;
    // OBS does not accept our self-made certificate, so it uses the plain local address.
    fetch(`${SIGNALING_SERVER}/api/network-info`)
      .then((r) => r.json())
      .then(({ httpPort }: { httpPort: number }) => { if (active) setServer(`http://${host}:${httpPort}/whip`); })
      .catch(() => { if (active) setServer(`http://${host}:3002/whip`); });
    return () => { active = false; };
  }, [socket]);

  return (
    <Dialog title="Share from OBS" icon={<Video size={18} aria-hidden="true" />} onClose={onClose}>
      <p className="dialog-text">In OBS, open <strong>Settings → Stream</strong>, set Service to <strong>WHIP</strong>, and paste these two:</p>
      <CopyField label="Server" value={server} />
      <CopyField label="Bearer Token" value={key} />
      <p className="dialog-text">In <strong>Settings → Output</strong>, choose an H.264 encoder and set Keyframe Interval to <strong>1 s</strong>, so new viewers see the picture quickly.</p>
      <p className="dialog-text">Then press <strong>Start Streaming</strong> in OBS. The picture appears in this room by itself. Keep the token private: anyone who has it can stream here.</p>
    </Dialog>
  );
}

import { useEffect, useState } from 'react';
import { ExternalLink, Monitor } from 'lucide-react';
import { SIGNALING_SERVER } from '../lib/webrtcConfig';

interface Computer {
  name: string;
  ip: string;
  httpPort: number;
}

/** Other computers on this network that run Nearcast. Each has its own rooms. */
export function NearbyComputers() {
  const [computers, setComputers] = useState<Computer[]>([]);

  useEffect(() => {
    let active = true;
    const load = () => fetch(`${SIGNALING_SERVER}/api/computers`)
      .then((r) => (r.ok ? r.json() : { computers: [] }))
      .then((d: { computers?: Computer[] }) => { if (active) setComputers(d.computers ?? []); })
      .catch(() => {});
    load();
    const soon = setTimeout(load, 2500); // answers from the first announcement
    const timer = setInterval(load, 10_000);
    return () => { active = false; clearTimeout(soon); clearInterval(timer); };
  }, []);

  if (computers.length === 0) return null;
  return (
    <div className="nearby-computers">
      <span className="form-label">Other Computers With Nearcast</span>
      {computers.map((c) => (
        <a key={`${c.ip}:${c.httpPort}`} className="nearby-computer" href={`http://${c.ip}:${c.httpPort}/`} target="_blank" rel="noreferrer">
          <Monitor size={15} aria-hidden="true" />
          <span className="nearby-name">{c.name}</span>
          <span className="nearby-open">See its rooms <ExternalLink size={12} aria-hidden="true" /></span>
        </a>
      ))}
    </div>
  );
}

/**
 * discovery.ts — finds computers running Nearcast on the same Wi-Fi.
 *
 * Asks every address of the phone's own network for Nearcast's info page.
 * Only private (home or office) networks are asked, and only when the person
 * is looking for a computer.
 */
import { RTCPeerConnection } from 'react-native-webrtc';

const PORT = 3002;
const PARALLEL = 48;
/** How long to wait for an answer: the second round is for busy phones and slow Wi-Fi. */
const TIMEOUTS_MS = [1200, 3000];

export interface FoundComputer {
  name: string;
  url: string;
}

const isPrivate = (ip: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

/** The phone's own addresses, read from a connection that is never used. */
async function ownAddresses(): Promise<string[]> {
  const pc: any = new RTCPeerConnection({ iceServers: [] });
  const found = new Set<string>();
  try {
    pc.createDataChannel('address');
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 2500);
      pc.onicecandidate = (event: any) => {
        const ip = event.candidate?.candidate?.match(/ (\d+\.\d+\.\d+\.\d+) \d+ typ host/)?.[1];
        if (ip && isPrivate(ip)) found.add(ip);
        if (!event.candidate) {
          clearTimeout(timer);
          resolve();
        }
      };
      pc.createOffer({}).then((offer: any) => pc.setLocalDescription(offer)).catch(() => resolve());
    });
  } finally {
    pc.close();
  }
  return [...found];
}

async function ask(ip: string, timeoutMs: number): Promise<FoundComputer | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`http://${ip}:${PORT}/api/network-info`, { signal: controller.signal });
    const info = await res.json();
    if (info?.app !== 'nearcast') return null;
    return { name: String(info.name || ip).slice(0, 40), url: `http://${ip}:${PORT}` };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Reports each computer as soon as it answers. Stops early when `isCancelled` says so. */
export async function findComputers(onFound: (computer: FoundComputer) => void, isCancelled: () => boolean): Promise<void> {
  const own = await ownAddresses();
  const networks = [...new Set(own.map((ip) => ip.replace(/\d+$/, '')))].slice(0, 3);
  const targets = networks.flatMap((net) => Array.from({ length: 254 }, (_, i) => `${net}${i + 1}`))
    .filter((ip) => !own.includes(ip));
  let found = false;
  for (const timeoutMs of TIMEOUTS_MS) {
    if (found || isCancelled()) return;
    let next = 0;
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      while (next < targets.length && !isCancelled()) {
        const computer = await ask(targets[next++], timeoutMs);
        if (!computer || isCancelled()) continue;
        found = true;
        onFound(computer);
      }
    }));
  }
}

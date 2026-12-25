/**
 * server/utils/discovery.js — lets Nearcast computers on one network see each other.
 *
 * Each one announces itself by UDP broadcast now and then. An announcement holds
 * only the computer's name and ports, nothing about rooms or people.
 */
import crypto from 'crypto';
import dgram from 'dgram';
import os from 'os';

export const DISCOVERY_PORT = 3003;
const FORGET_AFTER = 3; // missed announcements
const MAX_COMPUTERS = 50;

const isPort = (v) => Number.isInteger(v) && v > 0 && v < 65536;

function broadcastAddresses() {
  return Object.values(os.networkInterfaces()).flat()
    .filter((i) => i && !i.internal && i.family === 'IPv4')
    .map((i) => {
      const mask = i.netmask.split('.').map(Number);
      return i.address.split('.').map((part, n) => (Number(part) & mask[n]) | (~mask[n] & 255)).join('.');
    });
}

export function createDiscovery({ name, httpPort, httpsPort, port = DISCOVERY_PORT, intervalMs = 10_000, targets = broadcastAddresses }) {
  const id = crypto.randomBytes(8).toString('hex');
  const seen = new Map(); // id -> { name, ip, httpPort, httpsPort, at }
  const message = Buffer.from(JSON.stringify({ app: 'nearcast', id, name, httpPort, httpsPort }));
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  let timer = null;
  let closed = false;

  const announce = () => {
    for (const address of new Set(targets())) socket.send(message, port, address, () => {});
  };

  socket.on('message', (data, { address }) => {
    if (data.length > 512) return;
    let info;
    try { info = JSON.parse(data); } catch { return; }
    if (info?.app !== 'nearcast' || info.id === id || typeof info.id !== 'string' || info.id.length > 32 || !isPort(info.httpPort)) return;
    const isNew = !seen.has(info.id);
    if (isNew && seen.size >= MAX_COMPUTERS) return;
    seen.set(info.id, {
      name: String(info.name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 40) || address,
      ip: address, httpPort: info.httpPort, httpsPort: isPort(info.httpsPort) ? info.httpsPort : null, at: Date.now(),
    });
    if (isNew && !closed) announce(); // so a newcomer does not wait for our next turn
  });
  // Another program may own the port. Everything else works without this.
  socket.on('error', () => { clearInterval(timer); });
  socket.bind(port, () => {
    try { socket.setBroadcast(true); } catch { return; }
    announce();
    timer = setInterval(announce, intervalMs);
    timer.unref?.();
  });
  socket.unref();

  return {
    list() {
      const oldest = Date.now() - intervalMs * FORGET_AFTER - 1000;
      for (const [key, c] of seen) if (c.at < oldest) seen.delete(key);
      return [...seen.values()].map(({ at: _at, ...computer }) => computer);
    },
    close() {
      closed = true;
      clearInterval(timer);
      try { socket.close(); } catch { /* never opened */ }
    },
  };
}

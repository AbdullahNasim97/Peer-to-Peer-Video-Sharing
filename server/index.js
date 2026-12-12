/**
 * server/index.js — Signaling server entry point.
 *
 * Uses HTTPS + Socket.io. A self-signed certificate is generated on first run
 * via the `selfsigned` package and stored in /server/certs/ so it persists
 * across restarts (avoids browser re-trust on every restart).
 *
 * Note: You only need to trust the certificate once on each device that
 * connects. On mobile, open https://<IP>:3001 and accept the cert warning
 * before using the app.
 */
import https from 'https';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import selfsigned from 'selfsigned';
import express from 'express';
import { Server } from 'socket.io';
import cors from 'cors';

import { getAllLocalNetworkIps, logAvailableAddresses } from './utils/network.js';
import { registerSignalingHandlers } from './routes/signaling.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CERT_DIR = path.join(__dirname, 'certs');
const CERT_FILE = path.join(CERT_DIR, 'cert.pem');
const KEY_FILE = path.join(CERT_DIR, 'key.pem');
const PORT = 3001;

// ── Generate/load self-signed certificate ──────────────────────────────────
async function getCertificate() {
  if (fs.existsSync(CERT_FILE) && fs.existsSync(KEY_FILE)) {
    console.log('[SSL] Loaded existing certificate from', CERT_DIR);
    return {
      cert: fs.readFileSync(CERT_FILE),
      key: fs.readFileSync(KEY_FILE),
    };
  }

  console.log('[SSL] Generating self-signed certificate...');
  const ips = getAllLocalNetworkIps();
  const attrs = [{ name: 'commonName', value: 'fluxcast.local' }];
  const opts = {
    days: 365,
    extensions: [
      {
        name: 'subjectAltName',
        altNames: [
          { type: 2, value: 'localhost' }, // DNS
          { type: 2, value: 'fluxcast.local' }, // DNS
          ...ips.map((ip) => ({ type: 7, ip })), // IP SANs for all LAN IPs
        ],
      },
    ],
  };

  const pems = await selfsigned.generate(attrs, opts);
  fs.mkdirSync(CERT_DIR, { recursive: true });
  fs.writeFileSync(CERT_FILE, pems.cert);
  fs.writeFileSync(KEY_FILE, pems.private);
  console.log('[SSL] Certificate generated and saved to', CERT_DIR);
  return { cert: pems.cert, key: pems.private };
}

const { cert, key } = await getCertificate();

// ── Express app ────────────────────────────────────────────────────────────
const app = express();
app.use(cors({ origin: '*', methods: ['GET', 'POST'] }));
app.use(express.json());

// Network info endpoint — tells the frontend which IPs the server is on
app.get('/api/network-info', (_req, res) => {
  const ips = getAllLocalNetworkIps();
  res.json({ ips, port: PORT, protocol: 'https' });
});

// ── HTTPS server ───────────────────────────────────────────────────────────
const server = https.createServer({ cert, key }, app);

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  // Increase ping/pong frequency to detect dead connections faster
  pingTimeout: 10000,
  pingInterval: 5000,
});

io.on('connection', (socket) => {
  registerSignalingHandlers(socket, io);
});

server.listen(PORT, '0.0.0.0', () => {
  logAvailableAddresses(PORT, 'https');
  console.log('\n📱 On your phone/tablet, first visit: https://<IP>:' + PORT);
  console.log('   Accept the cert warning once, then open the app.\n');
});

// ── HTTP server (Zero-SSL for mobile app & local network) ────────────────────
const HTTP_PORT = 3002;
const httpServer = http.createServer(app);
io.attach(httpServer);

httpServer.listen(HTTP_PORT, '0.0.0.0', () => {
  logAvailableAddresses(HTTP_PORT, 'http');
  console.log(`📡 Mobile HTTP Signaling: http://192.168.100.102:${HTTP_PORT}\n`);
});

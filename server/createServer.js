/**
 * server/createServer.js — builds the signaling server.
 *
 * - HTTPS (self-signed) on `httpsPort` for browsers that need a secure context.
 * - Plain HTTP on `httpPort` for the mobile app and quick LAN access.
 * - Serves the built web app from `staticDir` when it exists, with long-lived
 *   caching for hashed assets and revalidation for index.html.
 */
import https from 'https';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import express from 'express';
import { Server } from 'socket.io';

import { getAllLocalNetworkIps, logAvailableAddresses } from './utils/network.js';
import { createDiscovery } from './utils/discovery.js';
import { createSignaling } from './routes/signaling.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CERT_MAX_AGE_DAYS = 300;

async function loadCertificate(certDir) {
  const certFile = path.join(certDir, 'cert.pem');
  const keyFile = path.join(certDir, 'key.pem');
  const ips = getAllLocalNetworkIps();

  if (fs.existsSync(certFile) && fs.existsSync(keyFile)) {
    const cert = fs.readFileSync(certFile);
    try {
      const x509 = new crypto.X509Certificate(cert);
      const ageDays = (Date.now() - new Date(x509.validFrom).getTime()) / 86_400_000;
      const coversAllIps = ips.every((ip) => x509.checkIP(ip));
      if (ageDays < CERT_MAX_AGE_DAYS && coversAllIps) {
        return { cert, key: fs.readFileSync(keyFile) };
      }
      console.log('[SSL] Certificate is old or missing a current LAN IP; generating a new one.');
    } catch {
      console.log('[SSL] Existing certificate unreadable; generating a new one.');
    }
  }

  const { default: selfsigned } = await import('selfsigned');
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'nearcast.local' }], {
    days: 365,
    extensions: [{
      name: 'subjectAltName',
      altNames: [
        { type: 2, value: 'localhost' },
        { type: 2, value: 'nearcast.local' },
        { type: 7, ip: '127.0.0.1' },
        ...ips.map((ip) => ({ type: 7, ip })),
      ],
    }],
  });
  fs.mkdirSync(certDir, { recursive: true });
  fs.writeFileSync(certFile, pems.cert);
  fs.writeFileSync(keyFile, pems.private);
  console.log('[SSL] Certificate saved to', certDir);
  return { cert: pems.cert, key: pems.private };
}

function buildApp({ staticDir, ports, signaling, nearby }) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/network-info', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ app: 'nearcast', name: os.hostname(), ips: getAllLocalNetworkIps(), ...ports });
  });

  /** Other Nearcast computers on this network. */
  app.get('/api/computers', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ computers: nearby() });
  });

  // OBS sends its stream here (the WHIP standard): offer in, answer out.
  const bearer = (req) => req.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? '';
  app.post('/whip', express.text({ type: () => true, limit: '100kb' }), async (req, res) => {
    const result = await signaling.startObs(bearer(req), req.body);
    if (result.status !== 201) return res.status(result.status).type('text/plain').send(result.message);
    res.status(201).set('Location', `/whip/${result.id}`).type('application/sdp').send(result.sdp);
  });
  app.delete('/whip/:id', (req, res) => {
    res.sendStatus(signaling.stopObs(bearer(req), req.params.id) ? 200 : 404);
  });

  if (staticDir && fs.existsSync(path.join(staticDir, 'index.html'))) {
    // Hashed build output never changes: cache for a year.
    app.use('/assets', express.static(path.join(staticDir, 'assets'), {
      immutable: true,
      maxAge: '365d',
      fallthrough: false,
    }));
    app.use(express.static(staticDir, {
      index: false,
      setHeaders: (res, file) => {
        res.set('Cache-Control', file.endsWith('.html') ? 'no-cache' : 'public, max-age=86400');
      },
    }));
    // Single-page app: every other GET returns index.html (revalidated each time).
    app.get(/^(?!\/socket\.io\/|\/api\/).*/, (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }
  return app;
}

function listen(server, port, host) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve(server.address().port);
    });
  });
}

/**
 * Starts the server. Pass `httpsPort: null` to skip HTTPS (tests do this).
 * Returns the bound ports and a close() function.
 */
export async function startServer({
  httpsPort = 3001,
  httpPort = 3002,
  host = '0.0.0.0',
  staticDir = path.join(__dirname, '..', 'dist'),
  certDir = path.join(__dirname, 'certs'),
  quiet = false,
  signalingOptions = {},
  /** Options for finding other computers; false = off. */
  discovery = host === '0.0.0.0' ? {} : false,
} = {}) {
  const ports = { httpsPort, httpPort };
  const io = new Server({
    cors: { origin: true, methods: ['GET', 'POST'] },
    pingTimeout: 10_000,
    pingInterval: 5_000,
    maxHttpBufferSize: 256 * 1024,
  });
  const signaling = createSignaling(io, { log: quiet ? () => {} : console.log, ...signalingOptions });
  const app = buildApp({ staticDir, ports, signaling, nearby: () => finder?.list() ?? [] });
  let finder = null;

  const servers = [];
  if (httpsPort !== null) {
    const { cert, key } = await loadCertificate(certDir);
    const httpsServer = https.createServer({ cert, key }, app);
    io.attach(httpsServer);
    ports.httpsPort = await listen(httpsServer, httpsPort, host);
    servers.push(httpsServer);
    if (!quiet) logAvailableAddresses(ports.httpsPort, 'https');
  }
  if (httpPort !== null) {
    const httpServer = http.createServer(app);
    io.attach(httpServer);
    ports.httpPort = await listen(httpServer, httpPort, host);
    servers.push(httpServer);
    if (!quiet) logAvailableAddresses(ports.httpPort, 'http');
  }

  if (discovery && ports.httpPort) finder = createDiscovery({ name: os.hostname(), ...ports, ...discovery });

  return {
    ...ports,
    io,
    signaling,
    async close() {
      finder?.close();
      signaling.close();
      io.close();
      await Promise.all(servers.map((s) => new Promise((r) => s.close(() => r()))));
    },
  };
}

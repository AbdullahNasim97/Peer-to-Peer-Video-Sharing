/**
 * server/index.js — starts the signaling server.
 *
 * Ports and the web app folder can be changed with environment variables:
 *   PORT (HTTPS, default 3001), HTTP_PORT (default 3002), STATIC_DIR.
 * On phones, open https://<IP>:<PORT> once and accept the certificate warning
 * if you need the microphone; http://<IP>:<HTTP_PORT> works for watching only.
 */
import { startServer } from './createServer.js';

const toPort = (value, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : fallback;
};

await startServer({
  httpsPort: toPort(process.env.PORT, 3001),
  httpPort: toPort(process.env.HTTP_PORT, 3002),
  ...(process.env.STATIC_DIR ? { staticDir: process.env.STATIC_DIR } : {}),
});

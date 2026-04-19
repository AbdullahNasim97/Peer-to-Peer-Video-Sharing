/**
 * server/index.js — Signaling server entry point.
 *
 * Creates the HTTP + Socket.io server and delegates all event handling
 * to the signaling router. Network utilities are imported separately.
 */
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

import { getLocalNetworkIp, logAvailableAddresses } from './utils/network.js';
import { registerSignalingHandlers } from './routes/signaling.js';

const PORT = 3001;
const hostIP = getLocalNetworkIp();

const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

io.on('connection', (socket) => {
  registerSignalingHandlers(socket, io, hostIP);
});

server.listen(PORT, '0.0.0.0', () => {
  logAvailableAddresses(PORT);
});

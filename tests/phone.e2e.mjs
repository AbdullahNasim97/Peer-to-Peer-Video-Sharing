// Phone app test: its real state, signaling and WebRTC code (mobile/src) runs in a
// browser tab, against the real server and the real web app. The phone's screens,
// Android permissions and native video are not covered.
//
// Run: npm run build && npm run test:phone
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { build } from 'vite';
import { startServer } from '../server/createServer.js';

const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p));
if (!CHROME) throw new Error('No Chrome or Edge found. Set CHROME_PATH.');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nearcast-e2e-'));
const server = await startServer({ httpsPort: null, httpPort: 0, host: '127.0.0.1', quiet: true });
const base = `http://127.0.0.1:${server.httpPort}/`;

const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--mute-audio',
  '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream=display-media-type=monitor',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  '--window-size=1440,900', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

const wsUrl = await new Promise((resolve, reject) => {
  let out = '';
  const timer = setTimeout(() => reject(new Error('Chrome did not start')), 30_000);
  chrome.stderr.on('data', (d) => {
    out += d;
    const m = out.match(/DevTools listening on (ws:\S+)/);
    if (m) { clearTimeout(timer); resolve(m[1]); }
  });
});
const ws = new WebSocket(wsUrl);
await new Promise((r) => { ws.onopen = r; });
ws.onclose = () => waiting.forEach((p) => p.reject(new Error('Chrome closed')));
let nextId = 0;
const waiting = new Map();
const problems = [];
const outside = new Set();
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) {
    const p = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
  } else if (m.method === 'Page.javascriptDialogOpening') {
    send('Page.handleJavaScriptDialog', { accept: true }, m.sessionId);
  } else if (m.method === 'Runtime.exceptionThrown') {
    problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    problems.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  } else if (m.method === 'Network.requestWillBeSent') {
    const { url } = m.params.request;
    if (/^https?:/.test(url) && !url.startsWith(base)) outside.add(url);
  }
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++nextId;
  waiting.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});

// chrome.exe may hand over to another process, so remember the real one for clean-up.
const browserPid = (await send('SystemInfo.getProcessInfo')).processInfo.find((p) => p.type === 'browser')?.id;

// Lets the test look at the page's peer connections.
const SPY = `(() => { const R = RTCPeerConnection; window.__pcs = [];
  window.RTCPeerConnection = class extends R { constructor(...a) { super(...a); window.__pcs.push(this); } };
  window.livePc = () => window.__pcs.find((p) => p.connectionState !== 'closed'); })();`;

async function openTab(url) {
  // Its own window, so no tab is treated as hidden.
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (method, params) => send(method, params, sessionId);
  await Promise.all([s('Page.enable'), s('Runtime.enable'), s('Network.enable'), s('Page.addScriptToEvaluateOnNewDocument', { source: SPY })]);
  const tab = {
    size: (width, height) => s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 }),
    go: (to) => s('Page.navigate', { url: to }),
    reload: () => s('Page.reload'),
    eval: async (expression) => {
      const r = await s('Runtime.evaluate', { expression: `(async () => (${expression}))()`, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    until: async (expression, what, ms = 15_000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        const v = await tab.eval(`!!(await (${expression}))`).catch(() => false);
        if (v) return v;
        await sleep(100);
      }
      throw new Error(`Timed out waiting for: ${what}`);
    },
    click: (text) => tab.until(`(() => { const b = [...document.querySelectorAll('button')].find((x) => !x.disabled && (x.getAttribute('aria-label') ?? x.textContent).trim().startsWith(${JSON.stringify(text)})); b?.click(); return !!b; })()`, `button "${text}"`),
    // Sets a React-controlled input or select.
    fill: (selector, value) => tab.until(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return false;
      const proto = e.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(e, ${JSON.stringify(value)});
      e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); return true; })()`, selector),
    shot: async (name) => {
      if (!process.env.SHOTS) return;
      const { data } = await s('Page.captureScreenshot', { format: 'png' });
      fs.mkdirSync(process.env.SHOTS, { recursive: true });
      fs.writeFileSync(path.join(process.env.SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
    },
  };
  await tab.size(1440, 900);
  await tab.go(url);
  return tab;
}

const FRAMES = `document.querySelector('video')?.getVideoPlaybackQuality().totalVideoFrames ?? 0`;
async function assertPlaying(tab) {
  await tab.until(`document.querySelector('video')?.videoWidth > 0`, 'video to arrive');
  const before = await tab.eval(FRAMES);
  await tab.until(`${FRAMES} > ${before} + 5`, 'video frames to advance');
}

let failed = 0;
async function step(name, fn) {
  const t = Date.now();
  try {
    await fn();
    console.log(`✔ ${name} (${Date.now() - t} ms)`);
  } catch (err) {
    failed += 1;
    console.log(`✖ ${name}\n    ${err.message}`);
  }
}

const bundle = await build({
  configFile: false, logLevel: 'error',
  resolve: {
    alias: { 'react-native-webrtc': path.resolve('tests/phone/webrtc-shim.js') },
    dedupe: ['react', 'react-dom', 'socket.io-client'],
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, minify: false, lib: { entry: path.resolve('tests/phone/harness.jsx'), formats: ['iife'], name: 'Phone' } },
});
const code = bundle[0].output[0].code;

/** A tab running the phone code; it has its own address so it keeps its own saved settings. */
async function openPhone(saved = {}) {
  const url = base.replace('127.0.0.1', 'localhost');
  const tab = await openTab(`${url}manifest.webmanifest`);
  await tab.until(`location.href.startsWith('${url}')`, 'the phone page');
  await tab.eval(`Object.entries(${JSON.stringify(saved)}).forEach(([k, v]) => localStorage.setItem(k, v))`);
  await tab.eval(`void (0, eval)(${JSON.stringify(code)})`);
  await tab.until('window.phone', 'the phone code to start');
  return tab;
}

const hostAudio = `(async () => { let n = 0; for (const pc of window.__pcs) if (pc.connectionState === 'connected') (await pc.getStats()).forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.totalAudioEnergy ?? 0; }); return n; })()`;
// Silence still measures about 1e-9.
const levelRises = async (tab) => {
  const before = await tab.eval(hostAudio);
  await sleep(1200);
  return (await tab.eval(hostAudio)) - before > 1e-5;
};

let host;
let phone;
try {
  await step('web host starts sharing in a locked room', async () => {
    host = await openTab(base);
    await host.fill('#display-name', 'Web Host');
    await host.click('Continue to Lobby');
    await host.fill('#host-room-name', 'Cozy Dining Room');
    await host.fill('input[type=password]', 'secret');
    await host.click('Start Broadcasting');
    await host.until(`document.body.innerText.includes('Ready to Broadcast')`, 'host room');
    await host.click('Share Screen');
  });
  await step('phone explains when it has no address', async () => {
    phone = await openPhone();
    await phone.eval(`phone.connectToServer('')`);
    await phone.until(`/QR code/.test(phone.errorMessage)`, 'the hint');
  });
  await step('a room asked for before connecting is joined afterwards; password is requested', async () => {
    await phone.eval(`(phone.connectToServer('${base}'), phone.joinRoom('Cozy Dining Room'))`);
    await phone.until(`phone.passwordRequest?.roomId === 'Cozy Dining Room' && !phone.passwordRequest.wrong`, 'password request');
    await phone.eval(`phone.joinRoom('Cozy Dining Room', 'nope')`);
    await phone.until(`phone.passwordRequest?.wrong`, 'wrong password');
    await phone.eval(`phone.joinRoom('Cozy Dining Room', 'secret')`);
    await phone.until(`phone.roomState && !phone.passwordRequest`, 'joining');
  });
  await step('phone plays the shared screen', () => assertPlaying(phone));
  await step('phone microphone starts off, then reaches the host', async () => {
    assert.equal(await phone.eval('phone.micEnabled'), false);
    assert.equal(await levelRises(host), false);
    await phone.eval('phone.toggleMic()');
    await phone.until('phone.micEnabled', 'mic on');
    await sleep(500);
    assert.equal(await levelRises(host), true);
  });
  await step('turning viewer mics off silences the phone', async () => {
    await host.click('Permissions');
    await host.until(`(() => { const c = document.querySelector('.setting-row input'); c?.click(); return !!c; })()`, 'the mic setting');
    await phone.until('!phone.micEnabled', 'mic off');
    await host.click('Done');
  });
  await step('phone chat is recognised as its own', async () => {
    await phone.eval(`phone.sendChatMessage('hi from phone')`);
    await phone.until(`phone.chatMessages.at(-1)?.senderId === phone.selfPublicId`, 'own message');
  });
  await step('phone keeps the picture when the host stops and shares again', async () => {
    await host.click('Stop Sharing');
    await phone.until('!phone.remoteVideoStream', 'the share to stop');
    await host.click('Share Screen');
    await assertPlaying(phone);
  });
  await step('unknown room gives an error but keeps the connection', async () => {
    await phone.eval('phone.leaveRoom()');
    await phone.eval(`phone.joinRoom('No Such Room')`);
    await phone.until(`phone.errorMessage === 'Room not found' && phone.status === 'connected'`, 'the error');
  });
  await step('phone hosts a room and a browser watches its screen', async () => {
    await phone.eval(`phone.createRoom('Phone Room')`);
    await phone.until(`phone.roomState?.id === 'Phone Room'`, 'the phone room');
    await host.click('End Session');
    await host.until(`(() => { const b = document.querySelector('[role=alertdialog] .btn-danger'); b?.click(); return !!b; })()`, 'the confirm button');
    await host.until(`document.querySelector('#host-room-name')`, 'the lobby');
    await host.eval(`void (location.hash = 'Phone%20Room')`);
    await host.until(`document.body.innerText.includes('Waiting for Broadcast')`, 'watching');
    assert.equal(await phone.eval('phone.startScreenShare()'), true);
    await assertPlaying(host);
    await phone.eval('phone.stopScreenShare()');
    await host.until(`!document.querySelector('video')`, 'the share to stop');
    await phone.eval('phone.startScreenShare()');
    await assertPlaying(host);
  });
  await step('no page errors', () => assert.deepEqual(problems, []));
} finally {
  await Promise.race([send('Browser.close').catch(() => {}), sleep(2000)]);
  for (let i = 0; i < 20; i++) {
    await sleep(150);
    try { process.kill(browserPid, i < 12 ? 0 : 'SIGKILL'); } catch { break; } // gone
  }
  await server.close();
  try {
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch (err) {
    console.log(`(could not remove the temporary profile ${profile}: ${err.code})`);
  }
}
console.log(failed ? `\n${failed} step(s) failed` : '\nAll steps passed');
process.exit(failed ? 1 : 0);

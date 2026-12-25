// Shared by the browser tests: starts the server and Chrome, opens tabs, reports steps.
//
// Needs Chrome or Edge; set CHROME_PATH if it is not in the usual place.
// Set SHOTS=<folder> to also save screenshots.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { startServer } from '../../server/createServer.js';

const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p));
if (!CHROME) throw new Error('No Chrome or Edge found. Set CHROME_PATH.');

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nearcast-e2e-'));
export const server = await startServer({
  httpsPort: null, httpPort: 0, host: '127.0.0.1', quiet: true,
  // The relay test moves shares to the relay earlier, to need fewer tabs.
  signalingOptions: process.env.RELAY_FROM ? { relayFromViewers: Number(process.env.RELAY_FROM) } : {},
});
export const base = `http://127.0.0.1:${server.httpPort}/`;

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
export const problems = [];
export const outside = new Set();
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

export async function openTab(url) {
  // Its own window, so no tab is treated as hidden.
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (method, params) => send(method, params, sessionId);
  await Promise.all([s('Page.enable'), s('Runtime.enable'), s('Network.enable'), s('Page.addScriptToEvaluateOnNewDocument', { source: SPY })]);
  const tab = {
    size: (width, height) => s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 }),
    go: (to) => s('Page.navigate', { url: to }),
    /** Makes matching addresses fail, to see what is shown while something loads. */
    block: (urls) => s('Network.setBlockedURLs', { urls }),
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
export async function assertPlaying(tab) {
  await tab.until(`document.querySelector('video')?.videoWidth > 0`, 'video to arrive');
  const before = await tab.eval(FRAMES);
  await tab.until(`${FRAMES} > ${before} + 5`, 'video frames to advance');
}

let failed = 0;
export async function step(name, fn) {
  const t = Date.now();
  try {
    await fn();
    console.log(`✔ ${name} (${Date.now() - t} ms)`);
  } catch (err) {
    failed += 1;
    console.log(`✖ ${name}\n    ${err.message}`);
  }
}

let code = null;
async function phoneCode() {
  const bundle = await build({
    configFile: false, logLevel: 'error',
    resolve: {
      alias: { 'react-native-webrtc': path.resolve('tests/phone/webrtc-shim.js') },
      dedupe: ['react', 'react-dom', 'socket.io-client'],
    },
    define: { 'process.env.NODE_ENV': '"production"' },
    build: { write: false, minify: false, lib: { entry: path.resolve('tests/phone/harness.jsx'), formats: ['iife'], name: 'Phone' } },
  });
  return bundle[0].output[0].code;
}

/** A tab running the phone code; it has its own address so it keeps its own saved settings. */
export async function openPhone(saved = {}) {
  code ??= await phoneCode();
  const url = base.replace('127.0.0.1', 'localhost');
  const tab = await openTab(`${url}manifest.webmanifest`);
  await tab.until(`location.href.startsWith('${url}')`, 'the phone page');
  await tab.eval(`Object.entries(${JSON.stringify(saved)}).forEach(([k, v]) => localStorage.setItem(k, v))`);
  await tab.eval(`void (0, eval)(${JSON.stringify(code)})`);
  await tab.until('window.phone', 'the phone code to start');
  return tab;
}

/** Closes everything and ends the process with the result. */
export async function finish() {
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
  console.log(failed ? `\n${failed} step(s) failed` : '\nAll steps passed');
  process.exit(failed ? 1 : 0);
}

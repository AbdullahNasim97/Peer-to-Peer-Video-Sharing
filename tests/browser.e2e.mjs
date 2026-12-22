// End-to-end test: two real browser tabs, a real WebRTC connection and a
// (fake-content) screen share, against the built app in dist/.
//
// Run: npm run build && npm run test:e2e
// Needs Chrome or Edge; set CHROME_PATH if it is not in the usual place.
// Set SHOTS=<folder> to also save screenshots.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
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

let host;
let viewer;
try {
  await step('host opens the app and creates a room', async () => {
    host = await openTab(base);
    await host.fill('#display-name', 'Host Person');
    await host.click('Continue to Lobby');
    await host.fill('#host-room-name', 'E2E Room');
    await host.shot('lobby-1440');
    await host.click('Start Broadcasting');
    await host.until(`document.body.innerText.includes('Ready to Broadcast')`, 'host room');
  });
  await step('viewer joins from a room link', async () => {
    viewer = await openTab(`${base}#E2E%20Room`);
    await viewer.until(`document.body.innerText.includes('Waiting for Broadcast')`, 'viewer room');
    await host.until(`livePc()?.connectionState === 'connected' || document.querySelectorAll('.participant-item').length === 2`, 'viewer in the People list');
  });
  await step('screen share reaches the viewer and plays', async () => {
    await host.click('Share Screen');
    await assertPlaying(viewer);
    await host.shot('host-live-1440');
    await viewer.shot('viewer-live-1440');
  });
  await step('sharing again and again does not grow the connection', async () => {
    const count = `livePc().getTransceivers().length`;
    const first = await host.eval(count);
    for (let i = 0; i < 3; i++) {
      await host.click('Stop Sharing');
      await viewer.until(`!document.querySelector('video')`, 'the share to stop');
      await host.click('Share Screen');
      await assertPlaying(viewer);
    }
    assert.equal(await host.eval(count), first);
  });
  await step('text mode switches the encoder to sharp', async () => {
    const read = `(() => { const s = livePc().getSenders().find((x) => x.track?.kind === 'video'); return [s.track.contentHint, s.getParameters().degradationPreference, s.getParameters().encodings[0].maxBitrate > 0].join(); })()`;
    assert.equal(await host.eval(read), 'motion,maintain-framerate,true');
    await host.fill('#host-content', 'text');
    await host.until(`${read} === 'detail,maintain-resolution,true'`, 'text settings');
    await assertPlaying(viewer);
  });
  await step('viewer can choose the playback delay', async () => {
    const read = `livePc().getReceivers().map((r) => r.jitterBufferTarget).join()`;
    await viewer.fill('select[aria-label="Playback delay"]', 'smooth');
    await viewer.until(`(${read}).split(',').every((v) => v === '200')`, 'smooth buffer');
    await viewer.fill('select[aria-label="Playback delay"]', 'low');
    await viewer.until(`(${read}).split(',').every((v) => v === '0')`, 'low buffer');
    await assertPlaying(viewer);
  });
  await step('viewer microphone reaches the host, and a host mute stops it', async () => {
    await viewer.click('Muted');
    await host.until(`(async () => [...(await livePc().getStats()).values()].some((r) => r.type === 'inbound-rtp' && r.kind === 'audio' && r.totalAudioEnergy > 0))()`, 'voice from the viewer');
    await host.click('Mute ');
    await viewer.until(`[...document.querySelectorAll('.btn-toggle')].some((b) => b.textContent.includes('Muted'))`, 'mic off after host mute');
    await host.click('Unmute ');
  });
  await step('turning viewer mics off disables the button', async () => {
    await host.click('Permissions');
    await host.shot('permissions');
    await host.eval(`document.querySelector('.setting-row input').click()`);
    await viewer.until(`document.body.innerText.includes('Mic Disabled')`, 'disabled mic button');
    await host.click('Done');
  });
  await step('chat works and stays yours after a reload', async () => {
    await viewer.fill('.chat-input', 'hello from the viewer');
    await viewer.click('Send message');
    await host.until(`document.querySelector('.chat-bubble.other')?.innerText.includes('hello from the viewer')`, 'chat on the host');
    await viewer.reload();
    await viewer.until(`document.querySelector('.chat-bubble.self')?.innerText.includes('hello from the viewer')`, 'own message after reload');
    await assertPlaying(viewer);
  });
  await step('phone and tablet layouts do not overflow', async () => {
    for (const [w, h] of [[375, 812], [768, 1024], [1024, 768]]) {
      for (const [who, tab] of [['host', host], ['viewer', viewer]]) {
        await tab.size(w, h);
        await sleep(300);
        await tab.shot(`${who}-live-${w}`);
        const over = await tab.eval(`document.documentElement.scrollWidth - innerWidth`);
        assert.ok(over <= 1, `${who} at ${w}px is ${over}px too wide`);
      }
    }
    await host.size(1440, 900);
    await viewer.size(1440, 900);
  });
  await step('ending the session returns the viewer to the lobby', async () => {
    await host.click('End Session');
    await host.until(`(() => { const b = document.querySelector('[role=alertdialog] .btn-danger'); b?.click(); return !!b; })()`, 'the confirm button');
    await viewer.until(`document.body.innerText.includes('No broadcasts on your network yet')`, 'viewer back in an empty lobby');
  });
  await step('lobby dialogs open', async () => {
    for (const [button, name] of [['Theme', 'themes'], ['Features', 'features'], ['Peers', 'peers'], ['Help', 'help'], ['Show QR', 'qr'], ['Rename', 'rename']]) {
      await viewer.click(button);
      await viewer.until(`document.querySelector('[role=dialog]')`, name);
      await sleep(350);
      await viewer.shot(`dialog-${name}`);
      await viewer.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
      await viewer.until(`!document.querySelector('[role=dialog]')`, `${name} to close`);
    }
  });
  await step('nothing is loaded from the internet, and there are no page errors', async () => {
    assert.ok(await viewer.eval(`[...document.fonts].some((f) => f.family.includes('Inter') && f.status === 'loaded')`), 'Inter font not loaded');
    assert.deepEqual([...outside], []);
    assert.deepEqual(problems, []);
  });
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

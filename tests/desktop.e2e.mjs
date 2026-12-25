// Tests the packaged Windows or Linux app: it starts its own server, shares a real screen
// and a browser on the same computer watches it over the plain HTTP port.
//
// Run: npm run electron:build && npm run test:desktop
// Close any running Nearcast first. The picture stays on this computer.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const isLinux = process.platform === 'linux';
const APP = path.resolve(isLinux ? 'dist-electron/linux-unpacked/nearcast' : 'dist-electron/win-unpacked/Nearcast.exe');
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'nearcast-desktop-'));

/** Starts a Chromium program and connects to its first page. */
async function launch(exe, name, args, pageUrl) {
  const dir = path.join(work, name);
  const child = spawn(exe, [`--user-data-dir=${dir}`, '--remote-debugging-port=0', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    port = log.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/)?.[1];
    await sleep(200);
  }
  if (!port) throw new Error(`${name} did not start:\n${log}`);
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json().catch(() => []);
    page = list.find((t) => t.type === 'page' && t.url.startsWith(pageUrl));
    if (!page) await sleep(200);
  }
  if (!page) throw new Error(`${name} did not open ${pageUrl}:\n${log}`);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => (${expression}))()`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expression, what, ms = 20_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) {
      if (await run(`!!(await (${expression}))`).catch(() => false)) return;
    }
    throw new Error(`Timed out waiting for: ${what}`);
  };
  return {
    child, run, until, send, log: () => log,
    click: (text) => until(`(() => { const b = [...document.querySelectorAll('button')].find((x) => !x.disabled && (x.getAttribute('aria-label') ?? x.textContent).trim().startsWith(${JSON.stringify(text)})); b?.click(); return !!b; })()`, `button "${text}"`),
    fill: (selector, value) => until(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return false;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${JSON.stringify(value)});
      e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`, selector),
  };
}

/** Runs code in the desktop app's main process. */
async function mainProcess(expression) {
  const url = app.log().match(/Debugger listening on (ws:\S+)/)?.[1];
  assert.ok(url, 'main process debugger');
  const ws = new WebSocket(url);
  await new Promise((r) => { ws.onopen = r; });
  const reply = new Promise((r) => { ws.onmessage = ({ data }) => r(JSON.parse(data)); });
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
  const { result } = await reply;
  ws.close();
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
  return result.result.value;
}

let failed = 0;
async function step(name, fn) {
  try {
    const note = await fn();
    console.log(`✔ ${name}${note ? `: ${note}` : ''}`);
  } catch (err) {
    failed += 1;
    console.log(`✖ ${name}\n    ${err.message}`);
  }
}

let app;
let viewer;
try {
  await step('the packaged app starts its server and opens the page', async () => {
    app = await launch(APP, 'app', ['--inspect=0', ...(isLinux ? ['--no-sandbox'] : [])], 'https://127.0.0.1:3001');
    await app.until(`document.querySelector('#display-name, #host-room-name')`, 'the lobby');
    assert.ok(fs.existsSync(path.join(work, 'app', 'certs', 'cert.pem')), 'certificate in the user data folder');
  });
  await step('the page cannot reach Node and has the desktop bridge', async () => {
    assert.equal(await app.run(`[typeof require, typeof process, Object.keys(window.electron).sort().join()].join()`), 'undefined,undefined,getSources,isDesktop,selectSource');
  });
  await step('the host creates a room', async () => {
    if (await app.run(`!!document.querySelector('#display-name')`)) {
      await app.fill('#display-name', 'Desktop Host');
      await app.click('Continue');
    }
    await app.fill('#host-room-name', 'Desktop Room');
    await app.click('Create Room');
    await app.until(`document.body.innerText.includes('Ready to share')`, 'host room');
  });
  await step('a browser joins over the HTTP port', async () => {
    viewer = await launch(CHROME, 'viewer', ['--headless=new', '--no-first-run', '--mute-audio', 'http://127.0.0.1:3002/#Desktop%20Room'], 'http://127.0.0.1:3002');
    await viewer.fill('#display-name', 'Viewer').catch(() => {});
    await viewer.until(`document.body.innerText.includes('Waiting for the host')`, 'viewer room');
  });
  await step('sharing a real screen reaches the viewer', async () => {
    await app.click('Share Screen');
    await app.until(`document.querySelector('.source-card')`, 'the source picker');
    await app.run(`[...document.querySelectorAll('.source-card')].find((c) => /screen/i.test(c.textContent)).click()`);
    await viewer.until(`document.querySelector('video')?.videoWidth > 0`, 'video to arrive');
    const frames = `document.querySelector('video').getVideoPlaybackQuality().totalVideoFrames`;
    const before = await viewer.run(frames);
    await viewer.until(`${frames} > ${before}`, 'frames to advance');
    return viewer.run(`(() => { const v = document.querySelector('video'); return v.videoWidth + 'x' + v.videoHeight + ', audio tracks: ' + v.srcObject.getAudioTracks().length; })()`);
  });
  await step('a chat link opens in the system browser, not in the app', async () => {
    // Recorded instead of really opened.
    await mainProcess(`{ const { shell } = process.mainModule.require('electron'); globalThis.opened = []; shell.openExternal = async (u) => { opened.push(u); }; }`);
    await app.fill('.chat-input', 'see https://example.com/page');
    await app.click('Send message');
    await app.until(`document.querySelector('.chat-text a')`, 'the link');
    await app.run(`document.querySelector('.chat-text a').click()`);
    await sleep(500);
    assert.equal(await mainProcess('opened.join()'), 'https://example.com/page');
    assert.equal(await mainProcess(`process.mainModule.require('electron').BrowserWindow.getAllWindows().length`), 1);
    assert.ok((await app.run('location.href')).startsWith('https://127.0.0.1:3001/'));
  });
  await step('closing the window in a room asks first, and "Stay" keeps the room', async () => {
    await mainProcess(`{ const { dialog } = process.mainModule.require('electron'); globalThis.asked = 0; globalThis.answer = 1; dialog.showMessageBoxSync = () => { asked += 1; return answer; }; }`);
    await mainProcess(`process.mainModule.require('electron').BrowserWindow.getAllWindows()[0].close()`);
    await sleep(800);
    assert.equal(await mainProcess('asked'), 1);
    assert.equal(await app.run(`document.querySelectorAll('.participant-item').length`), 2);
  });
} finally {
  const exited = (p, ms) => Promise.race([
    p.child.exitCode !== null || new Promise((r) => p.child.once('exit', () => r(true))),
    sleep(ms).then(() => false),
  ]);
  if (app) {
    await step('"Leave and close" stops the app and its server', async () => {
      await mainProcess(`answer = 0; setTimeout(() => process.mainModule.require('electron').BrowserWindow.getAllWindows()[0].close(), 100); 0`);
      assert.ok(await exited(app, 20_000), 'still running after 20 seconds');
      await assert.rejects(fetch('http://127.0.0.1:3002/api/network-info'));
    });
  }
  viewer?.send('Browser.close').catch(() => {});
  for (const p of [viewer, app]) {
    if (p && !(await exited(p, 5000))) p.child.kill();
  }
  await sleep(1000);
  if (failed && app) console.log(app.log().slice(-1500));
  try { fs.rmSync(work, { recursive: true, force: true, maxRetries: 3 }); } catch { console.log(`Left behind: ${work}`); }
}
console.log(failed ? `${failed} step(s) failed` : 'All steps passed');
process.exit(failed ? 1 : 0);

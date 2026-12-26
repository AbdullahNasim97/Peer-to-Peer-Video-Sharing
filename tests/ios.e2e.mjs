// Tests the real iPhone app in Apple's simulator: it joins a room, plays the
// shared picture and chats with a browser on the same Mac.
//
// Needs a Mac with Xcode, a started simulator with the app installed, and Maestro
// (it taps the app). Run: npm run build && node tests/ios.e2e.mjs
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
import { openTab, step, finish, base, sleep, problems } from './lib/browser.mjs';

const APP = 'com.nearcast.mobile';
const shots = process.env.SHOTS || 'screenshots';
fs.mkdirSync(shots, { recursive: true });
// Never blocking: the server and the browser connection live in this process.
const simctl = async (...args) => (await promisify(execFile)('xcrun', ['simctl', ...args])).stdout;
const shot = (name) => simctl('io', 'booted', 'screenshot', path.join(shots, `${name}.png`));

/** Runs taps in the app. */
async function tap(name, commands) {
  const file = path.join(os.tmpdir(), `${name}.yaml`);
  fs.writeFileSync(file, `appId: ${APP}\n---\n${commands.trim()}\n`);
  let log = '';
  const child = spawn('maestro', ['test', file], { env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: '1' } });
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  const code = await new Promise((r) => { child.on('close', r); });
  await shot(name);
  assert.equal(code, 0, log.slice(-1500));
}

/** Fills in the computer's address, as scanning the QR code would. */
async function saveAddress() {
  const dir = path.join((await simctl('get_app_container', 'booted', APP, 'data')).trim(), 'Library/Application Support', APP, 'RCTAsyncLocalStorage_V1');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ nearcast_server_url: base.replace(/\/$/, ''), nearcast_username: 'My iPhone' }));
}

let host;
try {
  await step('the app opens without an address and looks for computers', async () => {
    await simctl('launch', 'booted', APP);
    await sleep(4000);
    await shot('ios-1-searching');
    await tap('ios-2-first-start', `
- extendedWaitUntil:
    visible: ".*Find computers.*|.*Looking for computers.*"
    timeout: 20000
- assertNotVisible: ".*SHARE THIS PHONE.*"`);
    await simctl('terminate', 'booted', APP);
  });
  await step('a browser shares its screen', async () => {
    host = await openTab(base);
    await host.fill('#display-name', 'Living Room PC');
    await host.click('Continue');
    await host.fill('#host-room-name', 'Movie Night');
    await host.click('Create Room');
    await host.click('Share Screen');
  });
  await step('it connects and lists the room', async () => {
    await saveAddress();
    await simctl('privacy', 'booted', 'grant', 'microphone', APP);
    await simctl('launch', 'booted', APP);
    await tap('ios-3-rooms', `
- extendedWaitUntil:
    visible: ".*Movie Night.*"
    timeout: 30000`);
  });
  await step('it joins the room and plays the picture', async () => {
    await tap('ios-4-watching', `
- tapOn: ".*Movie Night.*"
- extendedWaitUntil:
    visible: "Leave"
    timeout: 20000`);
    await host.until(`document.querySelectorAll('.participant-item').length === 2`, 'the iPhone in the People list');
    // Decoded frames, as the phone reports them back to the sender.
    const played = `(async () => { let n = 0; for (const pc of window.__pcs) (await pc.getStats()).forEach((r) => { if (r.type === 'outbound-rtp' && r.kind === 'video') n += r.packetsSent; }); return n; })()`;
    const before = await host.eval(played);
    await host.until(`(await ${played}) > ${before} + 20`, 'video being sent to the iPhone');
    await sleep(3000);
    await shot('ios-5-picture');
  });
  await step('chat arrives complete', async () => {
    await tap('ios-6-chat', `
- tapOn: "Chat.*"
- tapOn: "Type a message.*"
- inputText: "Hello from the iPhone"
- pressKey: Enter`);
    await host.until(`[...document.querySelectorAll('.chat-text')].some((e) => e.textContent === 'Hello from the iPhone')`, 'the message');
  });
  await step('no page errors', () => assert.deepEqual(problems, []));
} finally {
  await finish();
}

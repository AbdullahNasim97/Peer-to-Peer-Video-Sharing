// End-to-end test: two real browser tabs, a real WebRTC connection and a
// (fake-content) screen share, against the built app in dist/.
//
// Run: npm run build && npm run test:e2e
// Needs Chrome or Edge; set CHROME_PATH if it is not in the usual place.
// Set SHOTS=<folder> to also save screenshots.
import assert from 'node:assert/strict';
import { openTab, assertPlaying, step, finish, base, sleep, problems, outside } from './lib/browser.mjs';

let host;
let viewer;
try {
  await step('host opens the app and creates a room', async () => {
    host = await openTab(base);
    await host.fill('#display-name', 'Host Person');
    await host.click('Continue');
    await host.fill('#host-room-name', 'E2E Room');
    await host.shot('lobby-1440');
    await host.click('Create Room');
    await host.until(`document.body.innerText.includes('Ready to share')`, 'host room');
  });
  await step('viewer joins from a room link', async () => {
    viewer = await openTab(`${base}#E2E%20Room`);
    await viewer.until(`document.body.innerText.includes('Waiting for the host')`, 'viewer room');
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
    await viewer.click('Mic Off');
    await host.until(`(async () => [...(await livePc().getStats()).values()].some((r) => r.type === 'inbound-rtp' && r.kind === 'audio' && r.totalAudioEnergy > 0))()`, 'voice from the viewer');
    await host.click('Mute ');
    await viewer.until(`[...document.querySelectorAll('.btn-toggle')].some((b) => b.textContent.includes('Mic Off'))`, 'mic off after host mute');
    await host.click('Unmute ');
  });
  await step('turning viewer mics off disables the button', async () => {
    await host.click('Permissions');
    await host.shot('permissions');
    await host.eval(`document.querySelector('.setting-row input').click()`);
    await viewer.until(`document.body.innerText.includes('Mic Not Allowed')`, 'disabled mic button');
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
    await viewer.until(`document.body.innerText.includes('No one is sharing yet')`, 'viewer back in an empty lobby');
  });
  await step('lobby dialogs open', async () => {
    for (const [button, name] of [['Theme', 'themes'], ['Features', 'features'], ['People', 'peers'], ['Help', 'help'], ['Show QR', 'qr'], ['Rename', 'rename']]) {
      await viewer.click(button);
      await viewer.until(`document.querySelector('[role=dialog]')`, name);
      await sleep(350);
      await viewer.shot(`dialog-${name}`);
      await viewer.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
      await viewer.until(`!document.querySelector('[role=dialog]')`, `${name} to close`);
    }
  });
  await step('something is shown at every stage of loading', async () => {
    const tab = await openTab('about:blank');
    await tab.block(['*/assets/*.js']);
    await tab.go(base);
    await tab.until(`document.querySelector('#root')?.innerText.trim()`, 'the start-up screen');
    await tab.shot('loading-start');
    await tab.block(['*socket.io*']);
    await tab.reload();
    await tab.until(`document.querySelectorAll('.skeleton-card').length === 3`, 'the room list placeholders');
    await sleep(1200); // the cards fade in
    await tab.shot('loading-lobby');
    await tab.eval(`void (location.hash = 'Some%20Room')`);
    await tab.reload();
    await tab.until(`document.querySelector('.room-skeleton')`, 'the room placeholder');
    await sleep(500);
    await tab.shot('loading-room');
    await tab.eval(`history.replaceState(null, '', location.pathname)`);
    await tab.block([]);
    await tab.reload();
    await tab.until(`document.body.innerText.includes('No one is sharing yet') && !document.querySelector('.skeleton-card')`, 'the real list');
  });
  await step('nothing is loaded from the internet, and there are no page errors', async () => {
    assert.ok(await viewer.eval(`[...document.fonts].some((f) => f.family.includes('Inter') && f.status === 'loaded')`), 'Inter font not loaded');
    assert.deepEqual([...outside], []);
    assert.deepEqual(problems, []);
  });
} finally {
  await finish();
}

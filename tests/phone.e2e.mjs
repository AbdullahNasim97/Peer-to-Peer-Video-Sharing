// Phone app test: its real state, signaling and WebRTC code (mobile/src) runs in a
// browser tab, against the real server and the real web app. The phone's screens,
// Android permissions and native video are not covered.
//
// Run: npm run build && npm run test:phone
import assert from 'node:assert/strict';
import { openTab, openPhone, assertPlaying, step, finish, base, sleep, problems } from './lib/browser.mjs';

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
    await host.click('Continue');
    await host.fill('#host-room-name', 'Cozy Dining Room');
    await host.fill('input[type=password]', 'secret');
    await host.click('Create Room');
    await host.until(`document.body.innerText.includes('Ready to share')`, 'host room');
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
    await host.until(`document.body.innerText.includes('Waiting for the host')`, 'watching');
    assert.equal(await phone.eval('phone.startScreenShare()'), true);
    await assertPlaying(host);
    await phone.eval('phone.stopScreenShare()');
    await host.until(`!document.querySelector('video')`, 'the share to stop');
    await phone.eval('phone.startScreenShare()');
    await assertPlaying(host);
  });
  await step('no page errors', () => assert.deepEqual(problems, []));
} finally {
  await finish();
}

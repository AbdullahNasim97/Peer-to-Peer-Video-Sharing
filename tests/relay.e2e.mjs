// Many viewers and OBS: the host sends one copy to the server's relay, which
// passes it on. Here a room moves to the relay from two viewers on.
//
// Run: npm run build && npm run test:relay
import assert from 'node:assert/strict';

process.env.RELAY_FROM = '2';
const { openTab, openPhone, assertPlaying, step, finish, base, sleep, problems } = await import('./lib/browser.mjs');

/** How many pictures this tab is sending right now. */
const sending = `(async () => { const read = async () => { const o = {}; for (const [i, pc] of window.__pcs.entries()) if (pc.connectionState === 'connected') (await pc.getStats()).forEach((r) => { if (r.type === 'outbound-rtp' && r.kind === 'video') o[i + r.id] = r.packetsSent; }); return o; };
  const a = await read(); await new Promise((r) => setTimeout(r, 1200)); const b = await read(); return Object.keys(b).filter((k) => b[k] > (a[k] ?? 0)).length; })()`;
/** Whether the picture this tab shows comes from someone other than `sender`: compares certificate fingerprints. */
const isRelayed = async (tab, sender) => {
  const source = await tab.eval(`(() => { const track = document.querySelector('video')?.srcObject?.getVideoTracks()[0];
    const pc = track && window.__pcs.find((p) => p.connectionState === 'connected' && p.getReceivers().some((r) => r.track === track));
    return pc?.remoteDescription.sdp.match(/a=fingerprint:(.+)/)[1].trim() ?? null; })()`);
  const own = await sender.eval(`window.__pcs.map((p) => p.localDescription?.sdp.match(/a=fingerprint:(.+)/)?.[1].trim())`);
  return source === null ? null : !own.includes(source);
};
const untilRelayed = async (tab, sender, what) => {
  for (const end = Date.now() + 15_000; Date.now() < end; await sleep(150)) {
    if (await isRelayed(tab, sender)) return;
  }
  throw new Error(`Timed out waiting for: ${what}`);
};
const watch = async (room) => {
  const tab = await openTab(`${base}#${encodeURIComponent(room)}`);
  await tab.until(`document.querySelector('.room-info-name')?.textContent === ${JSON.stringify(room)}`, `joining ${room}`);
  return tab;
};
const voice = `(async () => { let n = 0; for (const pc of window.__pcs) if (pc.connectionState === 'connected') (await pc.getStats()).forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.totalAudioEnergy ?? 0; }); return n; })()`;

let host; let a; let b; let phone; let obs;
try {
  await step('one viewer: the picture goes directly', async () => {
    host = await openTab(base);
    await host.fill('#display-name', 'Host');
    await host.click('Continue');
    await host.fill('#host-room-name', 'Big Room');
    await host.click('Create Room');
    await host.click('Share Screen');
    a = await watch('Big Room');
    await assertPlaying(a);
    assert.equal(await isRelayed(a, host), false);
  });
  await step('second viewer: everyone moves to the relay and keeps watching', async () => {
    b = await watch('Big Room');
    await untilRelayed(a, host, 'first viewer on the relay');
    await untilRelayed(b, host, 'second viewer on the relay');
    await Promise.all([assertPlaying(a), assertPlaying(b)]);
  });
  await step('the host now sends a single copy', async () => {
    await sleep(500);
    assert.equal(await host.eval(sending), 1);
  });
  await step('the phone app watches through the relay too', async () => {
    phone = await openPhone();
    await phone.eval(`(phone.connectToServer('${base}'), phone.joinRoom('Big Room'))`);
    await phone.until(`phone.roomState`, 'joining');
    await assertPlaying(phone);
    assert.equal(await host.eval(sending), 1);
  });
  await step('voices still go directly', async () => {
    const before = await host.eval(voice);
    await a.click('Mic Off');
    await host.until(`(await ${voice}) > ${before} + 1e-5`, 'voice from the viewer');
  });
  await step('a reloaded viewer sees the picture again', async () => {
    await b.reload();
    await untilRelayed(b, host, 'relay after the reload');
    await assertPlaying(b);
  });
  await step('stopping and sharing again works', async () => {
    await host.click('Stop Sharing');
    await a.until(`!document.querySelector('video')`, 'the share to stop');
    await host.click('Share Screen');
    await Promise.all([assertPlaying(a), assertPlaying(b), assertPlaying(phone)]);
    assert.equal(await host.eval(sending), 1);
  });
  await step('OBS cannot start while the host shares, or with a wrong key', async () => {
    await host.click('Use OBS');
    await host.until(`document.querySelectorAll('[role=dialog] input').length === 2`, 'the OBS address and key');
    await host.shot('obs-dialog');
    obs = await openTab(base);
    const [url, key] = await host.eval(`[...document.querySelectorAll('[role=dialog] input')].map((i) => i.value)`);
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/whip$/);
    // Sends a moving picture the way OBS does: one offer with all addresses in it.
    await obs.eval(`void (window.stream = async (key) => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'); let n = 0;
      setInterval(() => { g.fillStyle = 'hsl(' + (n++ * 3 % 360) + ',80%,45%)'; g.fillRect(0, 0, 1280, 720); }, 33);
      const pc = new RTCPeerConnection(); pc.addTransceiver(c.captureStream(30).getVideoTracks()[0], { direction: 'sendonly' });
      await pc.setLocalDescription();
      await new Promise((r) => { pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r(); setTimeout(r, 1500); });
      const res = await fetch(${JSON.stringify(url)}, { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/sdp' }, body: pc.localDescription.sdp });
      if (res.status === 201) { await pc.setRemoteDescription({ type: 'answer', sdp: await res.text() }); window.resource = res.headers.get('location'); } else pc.close();
      return res.status; })`);
    assert.equal(await obs.eval(`stream('wrong')`), 401);
    assert.equal(await obs.eval(`stream('${key}')`), 409);
    await host.click('Close');
    await host.click('Stop Sharing');
    await a.until(`!document.querySelector('video')`, 'the share to stop');
    assert.equal(await obs.eval(`stream('${key}')`), 201);
    obs.key = key;
  });
  await step('the OBS picture reaches the viewers, the phone and the host', async () => {
    await Promise.all([a, b, phone, host].map(assertPlaying));
    await host.until(`document.body.innerText.includes('OBS IS LIVE')`, 'the OBS label');
    await host.shot('obs-live');
  });
  await step('stopping in OBS ends the share', async () => {
    assert.equal(await obs.eval(`(await fetch(resource, { method: 'DELETE', headers: { authorization: 'Bearer ${obs.key}' } })).status`), 200);
    await Promise.all([a.until(`!document.querySelector('video')`, 'end for the viewer'), host.until(`document.body.innerText.includes('Ready to share')`, 'end for the host')]);
  });
  await step('a phone shares its screen through the relay', async () => {
    await phone.eval('phone.leaveRoom()');
    await phone.eval(`phone.createRoom('Phone Big Room')`);
    await phone.until(`phone.roomState?.id === 'Phone Big Room'`, 'the phone room');
    const viewers = await Promise.all([watch('Phone Big Room'), watch('Phone Big Room')]);
    assert.equal(await phone.eval('phone.startScreenShare()'), true);
    await Promise.all(viewers.map((v) => untilRelayed(v, phone, 'the relay')));
    await Promise.all(viewers.map(assertPlaying));
    await sleep(500);
    assert.equal(await phone.eval(sending), 1);
  });
  await step('no page errors', () => assert.deepEqual(problems.filter((p) => !/status of (401|409)/.test(p)), []));
} finally {
  await finish();
}

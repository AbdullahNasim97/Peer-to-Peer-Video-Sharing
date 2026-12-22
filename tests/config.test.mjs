// Unit tests for codec order and bitrate limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bitrateFor, sortCodecs, viewerBitrate, UPLOAD_BUDGET } from '../src/lib/webrtcConfig.ts';

test('higher resolution and frame rate get a higher bitrate', () => {
  assert.ok(bitrateFor(480, 30) < bitrateFor(720, 30));
  assert.ok(bitrateFor(720, 30) < bitrateFor(1080, 30));
  assert.ok(bitrateFor(1080, 15) < bitrateFor(1080, 30));
  assert.ok(bitrateFor(1080, 30) < bitrateFor(1080, 60));
});

test('viewers share the upload budget', () => {
  const target = bitrateFor(1080, 60);
  assert.equal(viewerBitrate(target, 0), target);
  assert.equal(viewerBitrate(target, 1), target);
  for (const n of [4, 8, 20]) assert.ok(viewerBitrate(target, n) * n <= UPLOAD_BUDGET);
  assert.equal(viewerBitrate(target, 1000), 1_000_000, 'never below a watchable minimum');
});

test('codec order: H.264 first by default, the chosen codec first otherwise', () => {
  const codecs = ['video/VP9', 'video/rtx', 'video/AV1', 'video/H264', 'video/VP8'].map((mimeType) => ({ mimeType }));
  assert.equal(sortCodecs(codecs, 'auto')[0].mimeType, 'video/H264');
  assert.equal(sortCodecs(codecs, 'av1')[0].mimeType, 'video/AV1');
  assert.equal(sortCodecs(codecs, 'auto').length, codecs.length);
  assert.equal(codecs[0].mimeType, 'video/VP9', 'the input list is not changed');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { LiveCamera } from '../src/live-camera.mjs';

function fakeStream(deviceId) {
  const track = Object.assign(new EventTarget(), {
    getSettings: () => ({ deviceId }),
    stop() { this.stopped = true; }
  });
  return { track, getTracks: () => [track], getVideoTracks: () => [track] };
}

test('live camera switches to the selected device without audio and releases the previous device', async () => {
  const streams = [fakeStream('front'), fakeStream('external')];
  const media = {
    async getUserMedia(constraints) {
      assert.equal(constraints.audio, false);
      assert.equal(constraints.video.aspectRatio.ideal, 16 / 9);
      const id = constraints.video.deviceId?.exact;
      assert.ok(!id || id === 'external');
      return streams[id ? 1 : 0];
    },
    async enumerateDevices() {
      return [{ kind: 'audioinput', deviceId: 'mic' }, ...streams.map(({ track }) =>
        ({ kind: 'videoinput', ...track.getSettings() }))];
    }
  };
  const video = { async play() {} };
  let status;
  const live = new LiveCamera({ media, video, update: message => { status = message; } });
  await live.start();
  assert.equal(live.device, 'front');
  assert.deepEqual(live.devices.map(item => item.deviceId), ['front', 'external']);
  await live.start('external');
  assert.equal(streams[0].track.stopped, true);
  assert.equal(video.srcObject, streams[1]);
  assert.equal(live.active, true);
  streams[1].track.dispatchEvent(new Event('ended'));
  assert.equal(video.srcObject, null);
  assert.equal(streams[1].track.stopped, true);
  assert.match(status, /disconnected/);
});

test('a late permission grant cannot start the camera after leaving the view', async () => {
  const stream = fakeStream('late');
  const video = { play() { assert.fail('A canceled stream must not play'); } };
  let grant;
  const media = { getUserMedia: () => new Promise(resolve => { grant = resolve; }) };
  const live = new LiveCamera({ media, video, update() {} });
  const start = live.start();
  live.stop();
  grant(stream);
  await start;
  assert.equal(stream.track.stopped, true);
  assert.equal(video.srcObject, null);
  assert.equal(live.active, false);
});

test('camera denial keeps the simulated view usable and explains how to retry', async () => {
  const video = {};
  const statuses = [];
  const media = { async getUserMedia() { throw new DOMException('Denied', 'NotAllowedError'); } };
  const live = new LiveCamera({ media, video, update: message => statuses.push(message) });
  await live.start();
  assert.equal(live.active, false);
  assert.equal(video.srcObject, null);
  assert.match(statuses.at(-1), /denied/);
});

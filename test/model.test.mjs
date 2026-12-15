import assert from 'node:assert/strict';
import test from 'node:test';
import {
  conflicts, dimensions, footprint, gear, looks, meter, newProject, parseProject,
  place, pose, resetItem, resizeRoom, roomLimits, setLook
} from '../src/model.mjs';

const roundTrip = project => parseProject(JSON.stringify(project, null, 2));
const [small, large] = [0, 1].map(i =>
  Object.fromEntries(Object.entries(roomLimits).map(([key, range]) => [key, range[i]])));

test('each look fits a fresh room and keeps its wall clearances when the room changes', () => {
  for (const look of Object.keys(looks)) {
    const project = newProject(look);
    for (const room of [dimensions, large, small, dimensions]) {
      resizeRoom(project, room);
      assert.deepEqual(conflicts(project), [], `${look} at ${room.width} cm wide`);
      assert.deepEqual(roundTrip(project), newProject(look, room));
    }
  }
});

test('the table moves the whole rig; changing height preserves framing and light angles', () => {
  const project = newProject();
  place(project, 'optic', { x: 252, y: 140 });
  const before = structuredClone(project.items);
  const { distance, key, fill, pitch } = meter(project);
  place(project, 'station', { x: before.station.x + 25, z: before.station.z - 32, travel: 48 });
  project.raised = true;
  for (const id of ['station', ...gear]) {
    const p = pose(project, id);
    assert.equal(p.x, before[id].x + 25);
    assert.equal(p.z, before[id].z - 32);
    assert.equal(p.y, before[id].y + 48);
  }
  assert.deepEqual(project.items.lounge, before.lounge);
  const after = meter(project);
  assert.equal(after.distance, distance);
  assert.equal(after.pitch, pitch);
  assert.deepEqual(after.key, key);
  assert.deepEqual(after.fill, fill);
  resetItem(project, 'optic');
  assert.equal(project.items.optic.x - project.items.station.x, newProject().items.optic.x - before.station.x);
});

test('resizing preserves custom placement; a new look replaces decor but not the rig', () => {
  const project = newProject();
  place(project, 'sidecar', { x: 108, z: 153, on: false });
  place(project, 'softA', { power: 66 });
  project.lens.focal = 49;
  resizeRoom(project, { width: 600, depth: 500, height: 300 });
  assert.deepEqual(project.items.sidecar, { x: 120, z: 170, rot: 0, size: 100, on: false });
  const before = structuredClone(project);
  setLook(project, 'grove');
  assert.deepEqual(project.items.sidecar, newProject('grove', project.room).items.sidecar);
  for (const id of ['station', ...gear]) assert.deepEqual(project.items[id], before.items[id]);
  assert.deepEqual(project.lens, before.lens);
  assert.deepEqual(roundTrip(project), project);
});

test('a rotated carpet at maximum scale still fits at integer coordinates in odd-sized rooms', () => {
  const project = newProject('press', { width: 481, depth: 393, height: 270 });
  for (const rot of [0, 51, 54, 90, 126, -51]) {
    place(project, 'textile', { size: 125, rot, x: 0, z: 900 });
    const { x, z } = project.items.textile;
    const { width, depth } = footprint(project, 'textile');
    assert.ok(x - width / 2 >= 2 && z + depth / 2 <= project.room.depth - 2);
    assert.deepEqual(roundTrip(project), project);
  }
});

test('out-of-range shape edits are bounded before positioning against a wall', () => {
  const project = newProject('sun', small);
  place(project, 'station', { x: 380, width: 740 });
  assert.deepEqual(roundTrip(project), project);
  const { x, width } = project.items.station;
  assert.ok(x + width / 2 <= small.width);
  place(project, 'textile', { rot: 459, x: 0 });
  assert.deepEqual(roundTrip(project), project);
  assert.equal(footprint(project, 'textile').width, footprint(newProject('sun', small), 'textile').width);
});

test('shrinking the table and lowering the ceiling keeps mounted equipment in range', () => {
  const project = newProject();
  place(project, 'station', { width: 236, depth: 96 });
  place(project, 'softA', { x: 0, z: 999, y: 206 });
  place(project, 'optic', { x: 999, z: 999 });
  place(project, 'station', { width: 155, depth: 69, travel: 50 });
  resizeRoom(project, small);
  project.raised = true;
  const table = pose(project, 'station');
  for (const id of ['optic', 'softA', 'softB']) {
    const item = pose(project, id);
    assert.ok(Math.abs(item.x - table.x) <= table.width / 2);
    assert.ok(Math.abs(item.z - table.z) <= table.depth / 2);
    assert.ok(item.y < small.height);
  }
  assert.deepEqual(roundTrip(project), project);
});

test('lighting reflects output and distance; disabled lights do not contribute', () => {
  const project = newProject();
  const initial = meter(project);
  place(project, 'softA', { power: project.items.softA.power / 2 });
  assert.equal(meter(project).ratio, initial.ratio / 2);
  place(project, 'softA', { y: project.items.softA.y + 15 });
  assert.ok(meter(project).ratio < initial.ratio / 2);
  place(project, 'softB', { on: false });
  assert.equal(meter(project).fill.level, 0);
  assert.equal(meter(project).ratio, null);
});

test('hidden furniture does not trigger overlap or doorway warnings', () => {
  const project = newProject();
  place(project, 'sidecar', { x: project.items.lounge.x, z: project.items.lounge.z });
  assert.match(conflicts(project).join(), /overlap/);
  place(project, 'sidecar', { x: project.room.width - 40, z: project.room.depth - 40 });
  assert.match(conflicts(project).join(), /doorway/);
  place(project, 'sidecar', { on: false });
  assert.deepEqual(conflicts(project), []);
});

test('layout import rejects malformed, extended, foreign and out-of-range data', () => {
  for (const text of ['{', 'null', '[]', ' '.repeat(32001)]) assert.throws(() => parseProject(text));
  for (const change of [
    p => { p.format = 'unrelated'; },
    p => { p.look = 'constructor'; },
    p => { p.extra = 'not a setting'; },
    p => { delete p.items.seat; },
    p => { p.items.optic.x = -1; },
    p => { p.items.softB.on = 'yes'; },
    p => { p.items.lounge.rot = 12.5; },
    p => { p.lens.focal = 0; },
    p => { p.room.height = 10; }
  ]) {
    const project = newProject();
    change(project);
    assert.throws(() => roundTrip(project), /not a supported/);
  }
});

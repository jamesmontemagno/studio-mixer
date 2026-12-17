import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addIdea, conflicts, dimensions, footprint, gear, looks, meter, mount, nearestWall, newProject,
  onWall, parseProject, place, pose, radians, removeIdea, resetItem, resizeRoom, roomLimits, setLook, snapToWall
} from '../src/model.mjs';
import { ideas, slots } from '../src/ideas.mjs';

const roundTrip = project => parseProject(JSON.stringify(project, null, 2));
const [small, large] = [0, 1].map(i =>
  Object.fromEntries(Object.entries(roomLimits).map(([key, range]) => [key, range[i]])));

function withoutAccents() {
  const project = newProject();
  for (const id of Object.keys(ideas)) delete project.items[id];
  return project;
}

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

test('looks have distinct preset pieces and switch them without dropping custom decor', () => {
  const signatures = Object.keys(looks).map(look =>
    Object.keys(newProject(look).items).filter(id => ideas[id]));
  assert.ok(signatures.every(ids => ids.length >= 3));
  assert.equal(new Set(signatures.map(ids => ids.sort().join())).size, signatures.length);

  const project = newProject();
  place(project, 'pothos', { rot: 25 });
  addIdea(project, 'petBed');
  setLook(project, 'dusk');
  assert.equal(project.items.clock, undefined);
  assert.equal(project.items.pothos.rot, 25);
  assert.ok(project.items.petBed.on && project.items.pegArcade.on);
  setLook(project, 'earth');
  removeIdea(project, 'opal');
  mount(project, 'pothos', 'pedestal');
  setLook(project, 'sun');
  assert.equal(project.items.oakStrip, undefined);
  assert.equal(project.items.pothos.slot, 'pedestal');
  assert.ok(project.items.plinth.on);
  assert.deepEqual(roundTrip(project), project);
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

test('the default camera frame clears the desk monitor in both positions', () => {
  const project = newProject();
  for (const raised of [false, true]) {
    project.raised = raised;
    const table = pose(project, 'station');
    const { camera, heading, pitch, vertical } = meter(project);
    const yaw = heading * radians;
    const drop = Math.tan((pitch + vertical / 2) * radians);
    // Test the far top corners of the monitor housing from StudioSet.desk().
    for (const x of [-34.5, 34.5]) {
      const forward = (camera.x - table.x - x) * Math.sin(yaw)
        + (camera.z - table.z - 17.5) * Math.cos(yaw);
      const clearance = camera.y - forward * drop - (table.y + 45);
      assert.ok(clearance >= 5, `${raised ? 'Standing' : 'Seated'} clearance: ${clearance.toFixed(2)} cm`);
    }
  }
});

test('a saved layout retains the previous default camera height', () => {
  const project = newProject();
  place(project, 'optic', { y: 128 });
  assert.equal(roundTrip(project).items.optic.y, 128);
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

test('turning the work table pivots its linked rig without changing subject distance', () => {
  const project = newProject();
  const { x, z } = project.items.station;
  const before = meter(project);
  place(project, 'station', { rot: 90 });
  for (const id of gear) {
    const raw = project.items[id], actual = pose(project, id);
    assert.equal(actual.x, x + raw.z - z);
    assert.equal(actual.z, z - raw.x + x);
  }
  assert.equal(meter(project).distance, before.distance);
  assert.ok(Math.abs(meter(project).key.azimuth - before.key.azimuth) < 1e-10);
  assert.deepEqual(roundTrip(project), project);
});

test('wall rotation changes clearance and carries attached accents without tipping them', () => {
  const project = newProject();
  addIdea(project, 'rail');
  mount(project, 'pothos', 'railLeft');
  place(project, 'rail', { x: 200, y: 180, rot: 90 });
  assert.equal(footprint(project, 'rail').width, ideas.rail.height);
  const p = pose(project, 'pothos');
  assert.equal(p.x, 197);
  assert.equal(p.y, 142);
  assert.equal(p.rot, 0);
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

test('ideas are optional in old files; add, hide, reuse and remove do not reset the rig', () => {
  const legacy = withoutAccents();
  legacy.format = 'paper-stage/1';
  for (const id of ['station', ...gear, 'printSet']) delete legacy.items[id].rot;
  legacy.items.creator = { x: 120, y: 170, size: 100, on: true };
  const project = roundTrip(legacy);
  assert.equal(project.format, newProject().format);
  for (const id of ['station', ...gear, 'printSet', 'creator']) assert.equal(project.items[id].rot, 0);
  place(project, 'station', { x: 234 });
  project.raised = true;
  const original = roundTrip(project);
  assert.equal(project.items.pegArcade, undefined);
  addIdea(project, 'pegArcade');
  place(project, 'pegArcade', { x: 450, z: 200, size: 85, rot: -40, on: false });
  addIdea(project, 'pegArcade');
  assert.deepEqual(project.items.pegArcade, { x: 450, z: 200, size: 85, rot: -40, on: true });
  removeIdea(project, 'pegArcade');
  assert.deepEqual(roundTrip(project), original);
});

test('a blocked first column does not shrink the row of acoustic panels', () => {
  const project = withoutAccents();
  const panels = ['panelA', 'panelB', 'panelC'];
  for (const id of panels) addIdea(project, id);
  let edge = project.items.printSet.x + footprint(project, 'printSet').width / 2;
  for (const id of panels) {
    const { x, y, size } = project.items[id];
    assert.equal(size, 100);
    assert.equal(y, project.items.panelA.y);
    assert.ok(x - ideas[id].width / 2 >= edge + 4);
    edge = x + ideas[id].width / 2;
  }
});

test('the full catalog survives a look change, standing, resize and a layout download', () => {
  const project = withoutAccents();
  const rig = meter(project);
  for (const id of Object.keys(ideas)) addIdea(project, id);
  assert.deepEqual(meter(project), rig);
  assert.deepEqual(conflicts(project), []);
  for (const [id, spec] of Object.entries(ideas)) {
    const p = pose(project, id);
    if (spec.kind === 'shelf') assert.ok(p.slot && p.y > 0, id);
    if (onWall(id)) assert.ok(p.z > 0 && p.y > spec.height * p.size / 200, id);
  }
  const panel = structuredClone(project.items.panelB);
  place(project, 'panelA', { x: 46, y: 105, size: 110 });
  assert.deepEqual(project.items.panelB, panel);
  for (const look of Object.keys(looks)) {
    setLook(project, look);
    project.raised = !project.raised;
    for (const room of [small, large, dimensions]) {
      resizeRoom(project, room);
      assert.deepEqual(roundTrip(project), project);
      for (const id of Object.keys(ideas)) {
        const p = pose(project, id);
        assert.ok(p.on && Number.isFinite(p.x + p.y + p.z), id);
      }
    }
  }
});

test('shelf accents follow their supports, release for fine positioning and survive host removal', () => {
  const project = newProject();
  for (const id of ['rail', 'pothos', 'stack']) addIdea(project, id);
  place(project, 'stacker', { x: 149, z: 150, rot: 90, size: 80 });
  const moved = pose(project, 'pothos');
  assert.equal(moved.y, slots.case4L.y * .8);
  assert.equal(moved.x, 149 + slots.case4L.z * .8);
  assert.equal(moved.z, 150 - slots.case4L.x * .8);
  place(project, 'pothos', { x: 249 });
  assert.equal(project.items.pothos.slot, undefined);
  assert.equal(project.items.pothos.rot, 90);
  assert.equal(project.items.pothos.y, Math.round(moved.y));
  mount(project, 'pothos', 'railMid');
  assert.throws(() => mount(project, 'stack', 'railMid'), /available surface/);
  mount(project, 'stack', 'railRight');
  place(project, 'rail', { y: 280, size: 125 });
  assert.ok(pose(project, 'pothos').y + ideas.pothos.height * 1.25 <= dimensions.height);
  removeIdea(project, 'rail');
  assert.equal(slots[project.items.pothos.slot].host, 'stacker');
  setLook(project, 'earth');
  assert.equal(slots[project.items.pothos.slot].host, 'lowboard');
  assert.deepEqual(roundTrip(project), project);
});

test('import validates each optional item, its placement kind and exclusive surface', () => {
  const base = newProject();
  for (const id of ['tinyMic', 'stack', 'creator', 'petBed']) addIdea(base, id);
  for (const change of [
    p => { p.items.unknownIdea = p.items.petBed; },
    p => { p.items.creator.z = 2; },
    p => { p.items.creator.y = 320; },
    p => { p.items.petBed.size = 550; },
    p => { p.items.stack.slot = 'constructor'; },
    p => { p.items.stack.slot = 'railRight'; },
    p => { p.items.stack.slot = p.items.tinyMic.slot; },
    p => { p.items.stacker.on = false; },
    p => { p.items.tinyMic.x = 175; },
    p => { p.items.tinyMic = { ...p.items.petBed, y: 319 }; }
  ]) {
    const project = structuredClone(base);
    change(project);
    assert.throws(() => roundTrip(project), /not a supported/);
  }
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

test('the work table can be pushed flush against the window wall, facing it, with the rig still in reach', () => {
  const project = newProject();
  const window = pose(project, 'window');
  place(project, 'station', snapToWall(project, 'station', { x: 120, z: window.z }));
  const table = project.items.station;
  assert.equal(table.rot, -90);
  const desk = footprint(project, 'station');
  assert.ok(table.x - desk.width / 2 <= 8, `desk edge ${table.x - desk.width / 2} cm from the window wall`);
  assert.ok(pose(project, 'optic').x < table.x && pose(project, 'seat').x > table.x);
  assert.ok(Math.abs(table.z - window.z) < 5);
  assert.deepEqual(roundTrip(project), project);
  place(project, 'station', snapToWall(project, 'station', { x: 270, z: 300, rot: 0 }));
  assert.equal(project.items.station.rot, 0);
});

test('furniture snaps its back to the nearest wall only when pushed within reach', () => {
  const project = newProject();
  assert.deepEqual(snapToWall(project, 'stacker', { x: 250, z: 200, rot: 0 }), { x: 250, z: 200, rot: 0 });
  place(project, 'stacker', snapToWall(project, 'stacker', { x: 30, z: 200, rot: 0 }));
  const { x, rot } = project.items.stacker;
  assert.equal(rot, 90);
  assert.equal(x, Math.ceil(footprint(project, 'stacker').width / 2 + 2));
  place(project, 'stacker', snapToWall(project, 'stacker', { x: 30, z: 10, rot: 90 }));
  assert.equal(project.items.stacker.rot, 0);
  assert.equal(project.items.stacker.z, Math.ceil(footprint(project, 'stacker').depth / 2 + 2));
  for (const id of ['textile', 'dog', 'softA']) {
    assert.deepEqual(snapToWall(project, id, { x: 0, z: 0 }), { x: 0, z: 0 });
  }
});

test('the window, door and wall features slide along and between walls; the doorway follows the door', () => {
  const project = newProject();
  place(project, 'sidecar', { x: 150, z: 60 });
  assert.deepEqual(conflicts(project), []);
  place(project, 'door', nearestWall(project.room, 150, -40));
  assert.deepEqual(project.items.door, { wall: 'back', along: 150, on: true });
  assert.match(conflicts(project).join(), /Side table may block the doorway/);
  place(project, 'door', { along: 9999 });
  assert.equal(project.items.door.along, project.room.width - 52);
  place(project, 'sidecar', { x: 135, z: project.room.depth * .25 });
  place(project, 'window', { wall: 'back', along: project.room.width - 160 });
  assert.match(conflicts(project).join(), /Window and Door may overlap/);
  place(project, 'window', { y: 9999 });
  assert.equal(project.items.window.y, project.room.height - 112 - 6);
  resizeRoom(project, small);
  assert.ok(project.items.window.along + 156 <= small.width);
  assert.deepEqual(roundTrip(project), project);
  resetItem(project, 'door');
  assert.deepEqual(project.items.door, newProject('sun', small).items.door);
});

test('layouts saved before movable architecture open with the default window, door, panels and dog', () => {
  const project = newProject('earth');
  place(project, 'station', { x: 250 });
  const older = structuredClone(project);
  older.format = 'paper-stage/2';
  for (const id of ['dog', 'window', 'door', 'featureWall', 'sidePanels', 'frontPanels']) delete older.items[id];
  const opened = roundTrip(older);
  assert.deepEqual(opened, project);
  const moved = structuredClone(project);
  moved.items.window.wall = 'ceiling';
  assert.throws(() => roundTrip(moved), /not a supported/);
  const partial = structuredClone(project);
  delete partial.items.dog;
  assert.throws(() => roundTrip(partial), /not a supported/);
});

import { freeSlots, ideas, slots } from './ideas.mjs';

// Centimeters, measured from the left end of the backdrop. +Z points into the room.
export const dimensions = { width: 540, depth: 450, height: 320 };
export const roomLimits = { width: [480, 760], depth: [390, 650], height: [270, 410] };
export const lensLimits = { focal: [20, 85], pan: [-20, 20], tilt: [-15, 15] };
export const storageKey = 'studio-mixer:paper-stage:3';
export const legacyStorageKeys = ['studio-mixer:paper-stage:2', 'studio-mixer:paper-stage:1'];
export const radians = Math.PI / 180;
export const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

export const looks = {
  sun: {
    name: 'Sunroom', description: 'Warm oak, a tangerine lamp and trailing greenery.',
    wall: '#eadcca', side: '#f4ede1', timber: '#b98052', fabric: '#297a76',
    rug: '#e2c6a1', slat: '#b66b3d', bulb: '#ffc072',
    swatches: ['#f4e8cc', '#ff632c', '#f3ab25', '#166c68', '#183a38']
  },
  dusk: {
    name: 'Ultraviolet', description: 'Indigo walls, a retro arcade and an amber light bar.',
    wall: '#44466c', side: '#8a90ad', timber: '#815553', fabric: '#ab87db',
    rug: '#737899', slat: '#282c45', bulb: '#ff89bb',
    swatches: ['#201d50', '#ba90ff', '#fa7e9b', '#5876ef', '#ffd6b3']
  },
  grove: {
    name: 'Greenhouse', description: 'A leafy diptych, rice-paper lighting and a sea-glass vase.',
    wall: '#89a18b', side: '#e4e3ce', timber: '#d0a16e', fabric: '#e1a63a',
    rug: '#d6d4b9', slat: '#4a695b', bulb: '#ffe79f',
    swatches: ['#f8efd6', '#f7ab33', '#87aa74', '#176453', '#164136']
  },
  press: {
    name: 'Paper pop', description: 'A graphic triptych, vinyl display and a record crate.',
    wall: '#ecdfb9', side: '#f6f2e7', timber: '#dbaa6f', fabric: '#375cca',
    rug: '#d4c5ac', slat: '#db5330', bulb: '#ffce69',
    swatches: ['#fff4dc', '#f94730', '#f8c32e', '#254acc', '#1a2728']
  },
  earth: {
    name: 'Soft clay', description: 'A sunset study, oak slats and an opal lamp on a plinth.',
    wall: '#cc8a72', side: '#efceae', timber: '#996348', fabric: '#e1b094',
    rug: '#f1d8b5', slat: '#8d5343', bulb: '#ffe0a3',
    swatches: ['#f6e7d4', '#bd5337', '#df976f', '#8d5548', '#4d3430']
  }
};

export const objects = {
  station:  { name: 'Work table', width: 192, depth: 82 },
  seat:     { name: 'Seat & eye mark', width: 58, depth: 58 },
  optic:    { name: 'Studio camera', width: 22, depth: 18 },
  softA:    { name: 'Key light', width: 42, depth: 25 },
  softB:    { name: 'Fill light', width: 42, depth: 25 },
  printSet: { name: 'Wall prints', width: 176, depth: 4, height: 112 },
  lowboard: { name: 'Record console', width: 181, depth: 42 },
  stacker:  { name: 'Open bookcase', width: 84, depth: 39 },
  fronds:   { name: 'Floor palm', width: 52, depth: 52 },
  beacon:   { name: 'Globe light', width: 35, depth: 35 },
  lounge:   { name: 'Lounge chair', width: 86, depth: 87 },
  sidecar:  { name: 'Side table', width: 46, depth: 46 },
  textile:  { name: 'Woven carpet', width: 330, depth: 242 },
  dog:      { name: 'Studio dog', width: 44, depth: 88 },
  // Architecture slides along any wall. Floor fixtures stand on the floor; the rest hang at a center height.
  window:      { name: 'Window', kind: 'fixture', width: 312, depth: 21, height: 224 },
  door:        { name: 'Door', kind: 'fixture', width: 104, depth: 13, height: 222, floor: true },
  featureWall: { name: 'Slat feature wall', kind: 'fixture', width: 152, depth: 6, floor: true },
  sidePanels:  { name: 'Side wall panels', kind: 'fixture', width: 232, depth: 10, height: 127 },
  frontPanels: { name: 'Front wall panels', kind: 'fixture', width: 248, depth: 11, height: 134 },
  ...ideas
};
export const gear = ['seat', 'optic', 'softA', 'softB'];
const lights = ['softA', 'softB'];
export const onWall = id => id === 'printSet' || objects[id].kind === 'wall';
export const isFixture = id => objects[id]?.kind === 'fixture';
export const walls = { back: 'Backdrop wall', left: 'Left wall', right: 'Right wall', front: 'Front wall' };
const architecture = ['dog', 'window', 'door', 'featureWall', 'sidePanels', 'frontPanels'];
const rotation = [-180, 180];
export const wrap = degrees => ((Math.round(degrees) % 360) + 540) % 360 - 180;

const wallLength = (room, wall) => wall === 'back' || wall === 'front' ? room.width : room.depth;

// Each wall's inner face, with rotation turning a fixture's local +X along the wall and +Z into the room.
function wallPoint(room, wall, along) {
  if (wall === 'back') return { x: along, z: 0, rot: 0 };
  if (wall === 'front') return { x: along, z: room.depth, rot: 180 };
  if (wall === 'left') return { x: 0, z: along, rot: 90 };
  return { x: room.width, z: along, rot: -90 };
}

export function fixtureHeight(project, id) {
  return objects[id].height ?? project.room.height;
}

// Projects a floor point onto the closest wall so a fixture can be dragged from one wall to another.
export function nearestWall(room, x, z) {
  const gaps = { back: z, front: room.depth - z, left: x, right: room.width - x };
  const wall = Object.keys(gaps).reduce((a, b) => gaps[b] < gaps[a] ? b : a);
  return { wall, along: Math.round(wall === 'back' || wall === 'front' ? x : z) };
}

const accents = {
  sun: [['citrus', .74, .24], ['pothos', 'case4L'], ['clock', .77, 212]],
  dusk: [['pegArcade', .87, .33], ['amber', .42, 226], ['games', 'consoleLeft']],
  grove: [['paper', .38, .23], ['seaGlass', 'consoleRight'], ['pipePot', 'case4R']],
  press: [['crate', .76, .31], ['vinyl', .52, 244], ['tinyMic', 'consoleLeft']],
  earth: [['plinth', .63, .22], ['opal', 'pedestal'], ['sunset', .70, 171], ['oakStrip', .94, 139]]
};

function maxCarpet(room) {
  const { width, depth } = objects.textile;
  // The diagonal must fit about a whole-centimeter center with a 2 cm gap on each side.
  const halfSpan = Math.floor(Math.min(room.width, room.depth) / 2) - 2;
  return Math.min(125, Math.floor(200 * halfSpan / Math.hypot(width, depth)));
}

function furnishing(x, z, rot = 0, size = 100) {
  return { x: Math.round(x), z: Math.round(z), rot, size, on: true };
}

function decorate(look, room) {
  const { width: w, depth: d } = room;
  const west = look === 'sun' || look === 'press';
  const center = Math.round(w / 2);
  const prints = { sun: 18, dusk: -42, grove: -7, press: 10, earth: -32 };
  const set = {
    printSet: { x: center + prints[look], y: 151, rot: 0, size: look === 'press' ? 112 : 100, on: true },
    lowboard: furnishing(center + (west ? 5 : -17), 31),
    stacker: furnishing(west ? 77 : w - 77, 32),
    fronds: furnishing(west ? w - 66 : 62, look === 'grove' ? 75 : 55, west ? -13 : 15),
    beacon: furnishing(west ? w - 119 : 116, 35),
    lounge: furnishing(74, d * 0.46, 56, 92),
    sidecar: furnishing(135, d * 0.25),
    textile: furnishing(center, d * 0.57, 0, Math.min(100, maxCarpet(room))),
    featureWall: { wall: 'back', along: west ? 76 : w - 76, on: true }
  };
  if (look === 'dusk') Object.assign(set.beacon, { x: w - 149, z: 54 });
  if (look === 'grove') Object.assign(set.beacon, { on: false });
  if (look === 'press') Object.assign(set.fronds, { x: w - 59, z: 86, size: 90 });
  if (look === 'earth') {
    Object.assign(set.stacker, { on: false });
    Object.assign(set.fronds, { x: w - 77, z: 62, size: 118 });
    Object.assign(set.beacon, { x: 84, z: 57, size: 110 });
  }
  return set;
}

export function newProject(look = 'sun', room = dimensions) {
  const project = baseProject(look, room);
  addAccents(project);
  return project;
}

function baseProject(look, room) {
  const x = Math.round(room.width / 2);
  const z = Math.round(room.depth * 0.70);
  return {
    format: 'paper-stage/3', look, room: { ...room }, raised: false,
    lens: { focal: 35, pan: 0, tilt: 0 },
    items: {
      station: { x, z, width: 192, depth: 82, y: 76, travel: 40, rot: 0 },
      seat: { x: x - 9, z: z - 94, y: 127, rot: 0 },
      optic: { x: x + 14, z: z + 28, y: 136, rot: 0 },
      softA: { x: x - 87, z: z - 9, y: 168, power: 78, kelvin: 4700, rot: 0, on: true },
      softB: { x: x + 87, z: z + 3, y: 149, power: 43, kelvin: 5500, rot: 0, on: true },
      ...decorate(look, room),
      dog: { x: room.width - 80, z: Math.round(room.depth * 0.57), rot: 22, on: true },
      window: { wall: 'left', along: Math.round(room.depth / 2 + 12), y: Math.round(room.height * 0.52), on: true },
      door: { wall: 'right', along: room.depth - 65, on: true },
      sidePanels: { wall: 'right', along: Math.round(room.depth / 2 - 40), y: 162, on: true },
      frontPanels: { wall: 'front', along: Math.round(room.width / 2), y: 159, on: true }
    }
  };
}

export function setLook(project, look) {
  for (const [id] of [...accents[project.look]].reverse()) {
    const item = project.items[id];
    if (!item?.preset) continue;
    if (Object.values(project.items).some(p => p.slot && slots[p.slot].host === id)) delete item.preset;
    else delete project.items[id];
  }
  project.look = look;
  Object.assign(project.items, decorate(look, project.room));
  rehomeAccents(project);
  addAccents(project);
}

function addAccents(project) {
  const { width, depth } = project.room;
  for (const [id, position, along] of accents[project.look]) {
    if (project.items[id]) continue;
    if (typeof position === 'string') {
      if (!freeSlots(project, id).includes(position)) continue;
      mount(project, id, position);
    } else {
      project.items[id] = onWall(id) ? { x: width * position, y: along, rot: 0, size: 100, on: true }
        : furnishing(width * position, depth * along, ideas[id].rot);
      constrain(project, id);
    }
    project.items[id].preset = true;
  }
}

function span(w, d, rot = 0, size = 100) {
  const turn = Math.abs(rot) % 180;
  const scale = size / 100;
  const cos = turn === 90 ? 0 : Math.abs(Math.cos(turn * radians)), sin = Math.sin(turn * radians);
  return { width: (w * cos + d * sin) * scale, depth: (d * cos + w * sin) * scale };
}

export function footprint(project, id) {
  const item = pose(project, id), spec = objects[id];
  if (onWall(id)) return { width: wallSpan(id, item).width, depth: spec.depth * item.size / 100 };
  return span(item.width ?? spec.width, item.depth ?? spec.depth, item.rot, item.size);
}

function wallSpan(id, item) {
  const { width, height } = objects[id];
  return span(width, height, item.rot, item.size);
}

export function turn(x, z, degrees) {
  const c = Math.cos(degrees * radians), s = Math.sin(degrees * radians);
  return { x: x * c + z * s, z: z * c - x * s };
}

// Desk-local outline of everything the table carries: desk corners, the furthest the seat,
// light posts and camera post can sit, each with a clearance radius.
function rigOutline(station) {
  const half = station.width / 2, edge = station.depth / 2;
  const seat = Math.ceil(Math.hypot(objects.seat.width, objects.seat.depth) / 2), post = 8;
  const points = [];
  for (const side of [-1, 1]) {
    points.push([side * half, -edge, 0], [side * half, edge, 0]);
    points.push([side * (half - 4), 5 - edge, post], [side * (half - 4), edge - 5, post]);
    points.push([side * (half - 16), edge - 4, post]);
    for (const dz of [-132, -73]) points.push([side * 53, dz, seat]);
  }
  return points;
}

export function limits(project, id) {
  const { width, depth, height } = project.room;
  const station = project.items.station, item = project.items[id];
  const { x, z } = station;
  const half = station.width / 2;
  if (id === 'station') {
    const outline = rigOutline(station).map(([px, pz, r]) => ({ ...turn(px, pz, station.rot), r }));
    const reach = (axis, sign) => Math.round(Math.max(...outline.map(p => sign * p[axis] + p.r)) * 1e6) / 1e6 + 2;
    return {
      x: [reach('x', -1), width - reach('x', 1)],
      z: [reach('z', -1), depth - reach('z', 1)],
      width: [154, 236], depth: [68, 96], y: [67, 85], travel: [22, 50], rot: rotation
    };
  }
  if (isFixture(id)) {
    const spec = objects[id], span = spec.width / 2;
    const ranges = { along: [span, wallLength(project.room, item.wall) - span] };
    if (!spec.floor) ranges.y = [spec.height / 2 + 20, height - spec.height / 2 - 6];
    return ranges;
  }
  if (id === 'dog') {
    const box = footprint(project, id);
    return { x: [box.width / 2 + 2, width - box.width / 2 - 2], z: [box.depth / 2 + 2, depth - box.depth / 2 - 2], rot: rotation };
  }
  if (id === 'seat') return { x: [x - 53, x + 53], z: [z - 132, z - 73], y: [108, 149], rot: rotation };
  if (id === 'optic') return {
    x: [x - half + 16, x + half - 16], z: [z + 3, z + station.depth / 2 - 4], y: [104, 177], rot: rotation
  };
  if (lights.includes(id)) return {
    x: id === 'softA' ? [x - half + 4, x - 38] : [x + 38, x + half - 4],
    z: [z - station.depth / 2 + 5, z + station.depth / 2 - 5],
    y: [112, Math.min(206, height - station.travel - 19)], power: [0, 100], kelvin: [2700, 7000], rot: rotation
  };
  const spec = objects[id], box = footprint(project, id);
  const ranges = { x: [box.width / 2 + 2, width - box.width / 2 - 2], size: [65, 125] };
  if (onWall(id)) {
    const halfHeight = wallSpan(id, item).depth / 2;
    const top = id === 'rail' ? Math.max(halfHeight,
      (Math.abs(Math.sin(item.rot * radians)) * spec.width / 2
        + Math.abs(Math.cos(item.rot * radians)) * slots.railMid.y + slots.railMid.height) * item.size / 100) : halfHeight;
    return { ...ranges, y: [halfHeight + 10, height - top - 8], rot: rotation };
  }
  if (spec.kind === 'shelf') {
    ranges.y = [0, height - spec.height * pose(project, id).size / 100];
    ranges.size = [30, 160];
    if (item.slot) {
      const slot = slots[item.slot], local = span(spec.width, spec.depth, item.rot);
      const fit = Math.min(slot.width / local.width, slot.depth / local.depth, slot.height / spec.height);
      ranges.size = [50, Math.min(125, Math.floor(100 * fit))];
    }
  }
  if (id === 'textile') ranges.size[1] = maxCarpet(project.room);
  return { ...ranges, z: [box.depth / 2 + 2, depth - box.depth / 2 - 2], rot: rotation };
}

function constrain(project, id) {
  const item = project.items[id];
  const fit = (field, [lo, hi]) => {
    item[field] = clamp(Math.round(item[field]), Math.ceil(lo), Math.floor(hi));
  };
  // Position limits depend on the final shape, not the raw edit.
  if (item.slot) {
    fit('rot', rotation);
    fit('size', limits(project, id).size);
    return;
  }
  const axes = ['x', 'y', 'z'];
  for (const [field, range] of Object.entries(limits(project, id))) {
    if (!axes.includes(field)) fit(field, range);
  }
  const bounds = limits(project, id);
  for (const axis of axes) if (bounds[axis]) fit(axis, bounds[axis]);
}

export function place(project, id, patch) {
  let item = project.items[id];
  if (item.slot && ('x' in patch || 'y' in patch || 'z' in patch)) {
    // Fine positioning releases the piece at its current world transform.
    item = pose(project, id);
    delete item.slot;
    item.rot = (item.rot + 540) % 360 - 180;
    project.items[id] = item;
  }
  const { x, z } = item;
  delete item.preset;
  Object.assign(item, patch);
  constrain(project, id);
  if (patch.on === false) rehomeAccents(project);
  if (id !== 'station') return;
  for (const linked of gear) {
    const part = project.items[linked];
    part.x += item.x - x;
    part.z += item.z - z;
    constrain(project, linked);
  }
}

export function mount(project, id, key, source = project.items[id]) {
  if (key === 'free' || key === 'floor') {
    place(project, id, { y: key === 'floor' ? 0 : pose(project, id).y });
    if (key === 'floor' && project.items[id].on) findSpace(project, id);
    return;
  }
  if (ideas[id].kind !== 'shelf' || !freeSlots(project, id).includes(key)) {
    throw Error('Choose an available surface for this piece.');
  }
  const { rot = 0, size = 100, on = true } = source ?? {};
  project.items[id] = { slot: key, rot, size, on };
  constrain(project, id);
}

export function addIdea(project, id) {
  const spec = ideas[id], { width, depth } = project.room;
  if (project.items[id]) {
    if (!project.items[id].on) place(project, id, { on: true });
    return;
  }
  if (spec.kind === 'shelf') {
    const open = freeSlots(project);
    if (open.length) {
      mount(project, id, open.includes(spec.preferred) ? spec.preferred : open[0]);
      return;
    }
  }
  const mirror = project.items.stacker.on && project.items.stacker.x > width / 2;
  const item = onWall(id) ? { x: width * (mirror ? 1 - spec.across : spec.across), y: spec.y, rot: 0, size: 100, on: true }
    : furnishing(width * (spec.across ?? .5), depth * (spec.along ?? .2), spec.rot);
  if (spec.kind === 'shelf') item.y = 0;
  project.items[id] = item;
  constrain(project, id);
  findSpace(project, id);
}

function rehomeAccents(project) {
  for (const [id, item] of Object.entries(project.items)) {
    if (!item.slot || project.items[slots[item.slot].host]?.on) continue;
    const { on, rot, size, preset } = item;
    delete project.items[id];
    addIdea(project, id);
    Object.assign(project.items[id], { on, rot, size });
    if (preset) project.items[id].preset = true;
    constrain(project, id);
  }
}

export function removeIdea(project, id) {
  if (!Object.hasOwn(ideas, id)) throw Error('Only Ideas can be removed.');
  delete project.items[id];
  rehomeAccents(project);
}

export function resetItem(project, id) {
  const fresh = newProject(project.look, project.room);
  if (ideas[id]) {
    delete project.items[id];
    const preset = fresh.items[id];
    if (preset?.slot && freeSlots(project, id).includes(preset.slot)) {
      mount(project, id, preset.slot, preset);
      project.items[id].preset = true;
    }
    else if (preset && !preset.slot) project.items[id] = preset;
    else addIdea(project, id);
    rehomeAccents(project);
    return;
  }
  if (gear.includes(id)) place(fresh, 'station', project.items.station);
  place(project, id, fresh.items[id]);
}

export function resizeRoom(project, room) {
  const scale = { x: room.width / project.room.width, z: room.depth / project.room.depth };
  const from = newProject(project.look, project.room).items;
  const to = newProject(project.look, room).items;
  project.room = { ...room };
  for (const [id, item] of Object.entries(project.items)) {
    if (gear.includes(id) || item.slot) continue;
    // Keep preset pieces anchored to the walls, but scale custom moves with the floor.
    const patch = {};
    if (isFixture(id)) {
      const was = from[id], stretch = item.wall === 'back' || item.wall === 'front' ? scale.x : scale.z;
      patch.along = item.wall === was.wall && item.along === was.along ? to[id].along : item.along * stretch;
      if ('y' in item) patch.y = item.y === was.y ? to[id].y : item.y;
    }
    for (const axis of ['x', 'z']) {
      if (axis in item) patch[axis] = item[axis] === from[id]?.[axis] ? to[id][axis] : item[axis] * scale[axis];
    }
    if (item.preset && onWall(id)) patch.y = to[id].y;
    if (id === 'textile' && item.size === from[id].size) patch.size = to[id].size;
    const preset = item.preset;
    place(project, id, patch);
    if (preset) item.preset = true;
  }
}

export function slotPose(project, key) {
  const slot = slots[key], host = pose(project, slot.host);
  const scale = host.size / 100, rot = host.rot ?? 0;
  if (onWall(slot.host)) {
    const offset = turn(slot.x, slot.y, -rot);
    return { x: host.x + offset.x * scale, y: host.y + offset.z * scale,
      z: host.z + slot.z * scale, rot: 0, scale };
  }
  const offset = turn(slot.x, slot.z, rot);
  return {
    x: host.x + offset.x * scale, y: host.y + slot.y * scale,
    z: host.z + offset.z * scale, rot, scale
  };
}

export function pose(project, id) {
  const p = project.items[id];
  if (p.slot) {
    const { x, y, z, rot, scale } = slotPose(project, p.slot);
    return { ...p, x, y, z, rot: p.rot + rot, size: p.size * scale };
  }
  if (ideas[id]?.kind === 'wall') return { ...p, z: 5 + ideas[id].depth * p.size / 200 };
  if (isFixture(id)) return { ...p, ...wallPoint(project.room, p.wall, p.along), y: p.y ?? 0 };
  const rise = project.raised && (gear.includes(id) || id === 'station') ? project.items.station.travel : 0;
  if (gear.includes(id)) {
    const table = project.items.station;
    const offset = turn(p.x - table.x, p.z - table.z, table.rot);
    return { ...p, x: table.x + offset.x, z: table.z + offset.z, y: p.y + rise,
      rot: id === 'seat' ? p.rot + table.rot : p.rot };
  }
  return { ...p, y: (p.y ?? 0) + rise };
}

export function meter(project) {
  const eye = pose(project, 'seat'), camera = pose(project, 'optic');
  const { focal, pan, tilt } = project.lens;
  const azimuth = p => Math.atan2(p.x - eye.x, p.z - eye.z) / radians;
  const distance = p => Math.hypot(p.x - eye.x, p.z - eye.z);
  const heading = azimuth(camera);
  function light(id) {
    const p = pose(project, id), range = Math.hypot(distance(p), p.y - eye.y);
    return {
      azimuth: (azimuth(p) - heading + 540) % 360 - 180, elevation: Math.atan2(p.y - eye.y, distance(p)) / radians,
      range, level: p.on ? p.power / (range * range) : 0
    };
  }
  const key = light('softA'), fill = light('softB');
  return {
    eye, camera, key, fill, ratio: fill.level ? key.level / fill.level : null,
    distance: Math.hypot(distance(camera), camera.y - eye.y),
    heading: heading + pan, pitch: Math.atan2(camera.y - eye.y + 8, distance(camera)) / radians + tilt,
    horizontal: 2 * Math.atan(18 / focal) / radians,
    vertical: 2 * Math.atan(18 * 9 / (16 * focal)) / radians
  };
}

function floorBoxes(project) {
  return Object.keys(project.items).filter(id => !['optic', ...lights, 'textile'].includes(id) && !onWall(id)
    && !isFixture(id) && project.items[id].on !== false && !(id === 'seat' && project.raised)
    && !project.items[id].slot && !(ideas[id]?.kind === 'shelf' && project.items[id].y > 0))
    .map(id => ({ id, ...pose(project, id), ...footprint(project, id) }));
}

const overlaps = (a, b, gap = 0) => Math.abs(a.x - b.x) * 2 < a.width + b.width + gap * 2
  && Math.abs(a.z - b.z) * 2 < a.depth + b.depth + gap * 2;

// Keep a clear swing area 100 cm into the room in front of the door.
function doorway(project) {
  const door = project.items.door;
  if (!door?.on) return null;
  const { x, z } = pose(project, 'door'), across = objects.door.width + 2, swing = 100;
  if (door.wall === 'back' || door.wall === 'front') {
    return { x, z: door.wall === 'back' ? swing / 2 : z - swing / 2, width: across, depth: swing };
  }
  return { x: door.wall === 'left' ? swing / 2 : x - swing / 2, z, width: swing, depth: across };
}

const inDoorway = (box, project) => {
  const area = doorway(project);
  return !!area && overlaps(box, area);
};

function fixtureBox(project, id) {
  const { along, y } = pose(project, id), spec = objects[id], height = fixtureHeight(project, id);
  const bottom = spec.floor ? 0 : y - height / 2;
  return { along, bottom, top: bottom + height, width: spec.width };
}

// Only a new piece searches for space. Never nudge a visitor's existing layout.
function findSpace(project, id) {
  const wall = onWall(id), axis = wall ? 'y' : 'z', item = project.items[id];
  const boxes = wall ? Object.entries(project.items)
    .filter(([key, p]) => p.on && (onWall(key) || (['stacker', 'lowboard'].includes(key) && p.z < 60)))
    .map(([key, p]) => {
      const height = onWall(key) ? wallSpan(key, p).depth : (key === 'lowboard' ? 96 : 210) * p.size / 100;
      return { id: key, x: p.x, z: p.y ?? height / 2, width: footprint(project, key).width, depth: height };
    }) : floorBoxes(project);
  const target = boxes.find(box => box.id === id);
  const clear = box => (wall || !inDoorway(box, project))
    && !boxes.some(other => other !== target && overlaps(box, other, 4));
  if (clear(target)) return;
  const bounds = limits(project, id);
  let closest = Infinity;
  for (let x = Math.ceil(bounds.x[0]); x <= bounds.x[1]; x += 5) {
    for (let z = Math.ceil(bounds[axis][0]); z <= bounds[axis][1]; z += 5) {
      const score = (x - target.x) ** 2 + (z - target.z) ** 2;
      if (score < closest && clear({ ...target, x, z })) {
        closest = score;
        item.x = x;
        item[axis] = z;
      }
    }
  }
  if (wall && closest === Infinity && item.size > 65) {
    item.size = Math.max(65, item.size - 15);
    return findSpace(project, id);
  }
}

export function conflicts(project) {
  const issues = [];
  const boxes = floorBoxes(project);
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      if (overlaps(a, b)) {
        issues.push(`${objects[a.id].name} and ${objects[b.id].name} may overlap.`);
      }
    }
    if (inDoorway(a, project)) {
      issues.push(`${objects[a.id].name} may block the doorway.`);
    }
  }
  const fixtures = Object.keys(project.items).filter(id => isFixture(id) && project.items[id].on);
  for (const [i, a] of fixtures.entries()) {
    for (const b of fixtures.slice(i + 1)) {
      if (project.items[a].wall !== project.items[b].wall) continue;
      const p = fixtureBox(project, a), q = fixtureBox(project, b);
      if (Math.abs(p.along - q.along) * 2 < p.width + q.width && p.bottom < q.top && q.bottom < p.top) {
        issues.push(`${objects[a].name} and ${objects[b].name} may overlap.`);
      }
    }
  }
  return issues;
}

const facing = { back: 0, left: 90, right: -90, front: 180 };

// Pieces that back onto a wall. The work table instead faces the wall so you sit looking at it.
export const snaps = id => id === 'station' || (!!objects[id] && !gear.includes(id) && !onWall(id)
  && !isFixture(id) && !['textile', 'dog'].includes(id) && ideas[id]?.kind !== 'shelf');

// Turns a piece pushed within reach of a wall to face it and moves it flush.
export function snapToWall(project, id, patch, reach = 20) {
  if (!snaps(id)) return patch;
  const probe = structuredClone(project);
  place(probe, id, patch);
  const item = probe.items[id], bounds = limits(probe, id);
  const gaps = { back: item.z - bounds.z[0], front: bounds.z[1] - item.z, left: item.x - bounds.x[0], right: bounds.x[1] - item.x };
  const wall = Object.keys(gaps).reduce((a, b) => gaps[b] < gaps[a] ? b : a);
  if (gaps[wall] > reach) return patch;
  const axis = wall === 'back' || wall === 'front' ? 'z' : 'x';
  return { ...patch, rot: wrap(facing[wall] + (id === 'station' ? 180 : 0)),
    [axis]: wall === 'back' || wall === 'left' ? -Infinity : Infinity };
}

// Only known numeric settings and fixed choices can cross the file/storage boundary.
export function parseProject(text) {
  if (typeof text !== 'string' || text.length > 32000) throw Error('Choose a Studio mixer layout file.');
  const project = JSON.parse(text);
  const invalid = () => { throw Error('This is not a supported Studio mixer layout.'); };
  function checkShape(value, sample) {
    if (typeof sample !== 'object') {
      if (typeof value !== typeof sample || (typeof sample === 'number' && !Number.isInteger(value))) invalid();
      return;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).length !== Object.keys(sample).length) invalid();
    for (const [key, child] of Object.entries(sample)) {
      if (!Object.hasOwn(value, key)) invalid();
      checkShape(value[key], child);
    }
  }
  function inRange(value, ranges) {
    for (const [key, [min, max]] of Object.entries(ranges)) {
      if (value[key] < min || value[key] > max) invalid();
    }
  }
  const sample = baseProject('sun', dimensions);
  const legacy = project?.format === 'paper-stage/1';
  // Files from before movable architecture omit the dog, window, door and wall features.
  const older = legacy || project?.format === 'paper-stage/2';
  const added = older ? architecture.filter(id => !Object.hasOwn(project?.items ?? {}, id)) : [];
  for (const id of added) delete sample.items[id];
  const taken = new Set();
  for (const [id, spec] of Object.entries(ideas)) {
    if (!project?.items || !Object.hasOwn(project.items, id)) continue;
    const item = project.items[id];
    if (spec.kind === 'shelf' && item?.slot !== undefined) {
      const key = item.slot;
      if (typeof key !== 'string' || !Object.hasOwn(slots, key) || taken.has(key)
        || project.items[slots[key].host]?.on !== true) invalid();
      taken.add(key);
      sample.items[id] = { slot: '', rot: 0, size: 100, on: true };
    } else if (onWall(id)) sample.items[id] = { x: 0, y: 0, rot: 0, size: 100, on: true };
    else {
      sample.items[id] = furnishing(0, 0);
      if (spec.kind === 'shelf') sample.items[id].y = 0;
    }
    if (Object.hasOwn(item ?? {}, 'preset')) {
      if (legacy || item.preset !== true || !Object.hasOwn(accents, project.look)
        || !accents[project.look].some(([key]) => key === id)) invalid();
      sample.items[id].preset = true;
    }
  }
  // Older v1 files omit rotation for wall pieces and the linked rig.
  const legacyRotation = legacy ? ['station', ...gear, ...Object.keys(sample.items).filter(onWall)] : [];
  for (const id of legacyRotation) delete sample.items[id].rot;
  checkShape(project, sample);
  if ((!older && project.format !== sample.format) || !Object.hasOwn(looks, project.look)) invalid();
  project.format = sample.format;
  inRange(project.room, roomLimits);
  inRange(project.lens, lensLimits);
  for (const id of legacyRotation) project.items[id].rot = 0;
  const defaults = baseProject(project.look, project.room).items;
  for (const id of added) project.items[id] = defaults[id];
  for (const id of architecture) {
    if (isFixture(id) && !Object.hasOwn(walls, project.items[id].wall)) invalid();
  }
  for (const [id, item] of Object.entries(project.items)) {
    const bounds = limits(project, id);
    inRange(item, item.slot ? { rot: bounds.rot, size: bounds.size } : bounds);
  }
  return project;
}

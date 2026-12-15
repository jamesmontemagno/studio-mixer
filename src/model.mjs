// Centimeters, measured from the left end of the backdrop. +Z points into the room.
export const dimensions = { width: 540, depth: 450, height: 320 };
export const roomLimits = { width: [480, 760], depth: [390, 650], height: [270, 410] };
export const lensLimits = { focal: [20, 85], pan: [-20, 20], tilt: [-15, 15] };
export const storageKey = 'studio-mixer:paper-stage:1';
export const radians = Math.PI / 180;
export const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

export const looks = {
  sun: {
    name: 'Sunroom', description: 'Warm oak, a sunset print and a splash of teal.',
    wall: '#eadcca', side: '#f4ede1', timber: '#b98052', fabric: '#297a76',
    rug: '#e2c6a1', slat: '#b66b3d', bulb: '#ffc072',
    swatches: ['#f4e8cc', '#ff632c', '#f3ab25', '#166c68', '#183a38']
  },
  dusk: {
    name: 'Ultraviolet', description: 'Indigo walls, electric lilac and a glowing orb.',
    wall: '#44466c', side: '#8a90ad', timber: '#815553', fabric: '#ab87db',
    rug: '#737899', slat: '#282c45', bulb: '#ff89bb',
    swatches: ['#201d50', '#ba90ff', '#fa7e9b', '#5876ef', '#ffd6b3']
  },
  grove: {
    name: 'Greenhouse', description: 'A leafy diptych, soft linen and olive velvet.',
    wall: '#89a18b', side: '#e4e3ce', timber: '#d0a16e', fabric: '#e1a63a',
    rug: '#d6d4b9', slat: '#4a695b', bulb: '#ffe79f',
    swatches: ['#f8efd6', '#f7ab33', '#87aa74', '#176453', '#164136']
  },
  press: {
    name: 'Paper pop', description: 'A graphic triptych with cobalt and citrus.',
    wall: '#ecdfb9', side: '#f6f2e7', timber: '#dbaa6f', fabric: '#375cca',
    rug: '#d4c5ac', slat: '#db5330', bulb: '#ffce69',
    swatches: ['#fff4dc', '#f94730', '#f8c32e', '#254acc', '#1a2728']
  },
  earth: {
    name: 'Soft clay', description: 'Sculptural shapes in sand, rust and chalk.',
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
  textile:  { name: 'Woven carpet', width: 330, depth: 242 }
};
export const gear = ['seat', 'optic', 'softA', 'softB'];
const lights = ['softA', 'softB'];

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
    printSet: { x: center + prints[look], y: 151, size: look === 'press' ? 112 : 100, on: true },
    lowboard: furnishing(center + (west ? 5 : -17), 31),
    stacker: furnishing(west ? 77 : w - 77, 32),
    fronds: furnishing(west ? w - 66 : 62, look === 'grove' ? 75 : 55, west ? -13 : 15),
    beacon: furnishing(west ? w - 119 : 116, 35),
    lounge: furnishing(74, d * 0.46, 56, 92),
    sidecar: furnishing(135, d * 0.25),
    textile: furnishing(center, d * 0.57, 0, Math.min(100, maxCarpet(room)))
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
  const x = Math.round(room.width / 2);
  const z = Math.round(room.depth * 0.70);
  return {
    format: 'paper-stage/1', look, room: { ...room }, raised: false,
    lens: { focal: 35, pan: 0, tilt: 0 },
    items: {
      station: { x, z, width: 192, depth: 82, y: 76, travel: 40 },
      seat: { x: x - 9, z: z - 94, y: 127 },
      optic: { x: x + 14, z: z + 28, y: 128 },
      softA: { x: x - 87, z: z - 9, y: 168, power: 78, kelvin: 4700, on: true },
      softB: { x: x + 87, z: z + 3, y: 149, power: 43, kelvin: 5500, on: true },
      ...decorate(look, room)
    }
  };
}

export function setLook(project, look) {
  project.look = look;
  Object.assign(project.items, decorate(look, project.room));
}

export function footprint(project, id) {
  const item = project.items[id], spec = objects[id];
  const turn = Math.abs(item.rot ?? 0) % 180;
  const scale = (item.size ?? 100) / 100;
  const cos = turn === 90 ? 0 : Math.abs(Math.cos(turn * radians)), sin = Math.sin(turn * radians);
  const w = item.width ?? spec.width, d = item.depth ?? spec.depth;
  return { width: (w * cos + d * sin) * scale, depth: (d * cos + w * sin) * scale };
}

export function limits(project, id) {
  const { width, depth, height } = project.room;
  const station = project.items.station, item = project.items[id];
  const { x, z } = station;
  const half = station.width / 2;
  if (id === 'station') return {
    x: [half + 42, width - half - 42], z: [186, depth - 72],
    width: [154, 236], depth: [68, 96], y: [67, 85], travel: [22, 50]
  };
  if (id === 'seat') return { x: [x - 53, x + 53], z: [z - 132, z - 73], y: [108, 149] };
  if (id === 'optic') return {
    x: [x - half + 16, x + half - 16], z: [z + 3, z + station.depth / 2 - 4], y: [104, 177]
  };
  if (lights.includes(id)) return {
    x: id === 'softA' ? [x - half + 4, x - 38] : [x + 38, x + half - 4],
    z: [z - station.depth / 2 + 5, z + station.depth / 2 - 5],
    y: [112, Math.min(206, height - station.travel - 19)], power: [0, 100], kelvin: [2700, 7000]
  };
  const box = footprint(project, id);
  const ranges = { x: [box.width / 2 + 2, width - box.width / 2 - 2], size: [65, 125] };
  if (id === 'printSet') {
    const r = objects.printSet.height * item.size / 200;
    return { ...ranges, y: [r + 10, height - r - 8] };
  }
  if (id === 'textile') ranges.size[1] = maxCarpet(project.room);
  return { ...ranges, z: [box.depth / 2 + 2, depth - box.depth / 2 - 2], rot: [-180, 180] };
}

function constrain(project, id) {
  const item = project.items[id];
  const fit = (field, [lo, hi]) => {
    item[field] = clamp(Math.round(item[field]), Math.ceil(lo), Math.floor(hi));
  };
  // Position limits depend on the final shape, not the raw edit.
  const axes = ['x', 'y', 'z'];
  for (const [field, range] of Object.entries(limits(project, id))) {
    if (!axes.includes(field)) fit(field, range);
  }
  const bounds = limits(project, id);
  for (const axis of axes) if (bounds[axis]) fit(axis, bounds[axis]);
}

export function place(project, id, patch) {
  const item = project.items[id], { x, z } = item;
  Object.assign(item, patch);
  constrain(project, id);
  if (id !== 'station') return;
  for (const linked of gear) {
    const part = project.items[linked];
    part.x += item.x - x;
    part.z += item.z - z;
    constrain(project, linked);
  }
}

export function resetItem(project, id) {
  const fresh = newProject(project.look, project.room);
  if (gear.includes(id)) place(fresh, 'station', project.items.station);
  place(project, id, fresh.items[id]);
}

export function resizeRoom(project, room) {
  const scale = { x: room.width / project.room.width, z: room.depth / project.room.depth };
  const from = newProject(project.look, project.room).items;
  const to = newProject(project.look, room).items;
  project.room = { ...room };
  for (const [id, item] of Object.entries(project.items)) {
    if (gear.includes(id)) continue;
    // Keep preset pieces anchored to the walls, but scale custom moves with the floor.
    const patch = {};
    for (const axis of ['x', 'z']) {
      if (axis in item) patch[axis] = item[axis] === from[id][axis] ? to[id][axis] : item[axis] * scale[axis];
    }
    if (id === 'textile' && item.size === from[id].size) patch.size = to[id].size;
    place(project, id, patch);
  }
}

export function pose(project, id) {
  const p = project.items[id];
  const rise = project.raised && (gear.includes(id) || id === 'station') ? project.items.station.travel : 0;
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
      azimuth: azimuth(p) - heading, elevation: Math.atan2(p.y - eye.y, distance(p)) / radians,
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

export function conflicts(project) {
  const items = Object.keys(objects).filter(id => !['optic', ...lights, 'printSet', 'textile'].includes(id)
    && project.items[id].on !== false && !(id === 'seat' && project.raised));
  const issues = [];
  const boxes = items.map(id => ({ id, ...project.items[id], ...footprint(project, id) }));
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      if (Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.z - b.z) * 2 < a.depth + b.depth) {
        issues.push(`${objects[a.id].name} and ${objects[b.id].name} may overlap.`);
      }
    }
    if (a.x + a.width / 2 > project.room.width - 100 && a.z + a.depth / 2 > project.room.depth - 118) {
      issues.push(`${objects[a.id].name} may block the doorway.`);
    }
  }
  return issues;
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
  const sample = newProject();
  checkShape(project, sample);
  if (project.format !== sample.format || !Object.hasOwn(looks, project.look)) invalid();
  inRange(project.room, roomLimits);
  inRange(project.lens, lensLimits);
  for (const id of Object.keys(objects)) inRange(project.items[id], limits(project, id));
  return project;
}

import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { gear, isFixture, looks, meter, objects, onWall, pose, radians, slotPose } from './model.mjs';
import { ideas, slots } from './ideas.mjs';
import { placeDog } from './dog.mjs';
import { buildProp } from './props.mjs';
import { artwork, carpet, display, planks, shortFur, sky, softSpot, timber } from './surfaces.mjs';

const chalk = '#f6f0df', coal = '#24252a', bronze = '#bc8f43';
const halfTurn = Math.PI, quarter = halfTurn / 2;
const up = new T.Vector3(0, 1, 0);

function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}

function paint(canvas) {
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function leafGeometry() {
  const vertices = [], indices = [];
  for (let j = 0; j <= 15; j++) {
    const t = j / 15;
    const width = Math.sin(Math.PI * t) ** .72 * (.11 + t * .14);
    const y = .27 * Math.sin(t * 3.3) - .15 * t * t;
    vertices.push(-width, y - width * .48, t, 0, y, t, width, y - width * .35, t);
    const i = j * 3;
    if (j) indices.push(i - 3, i, i - 2, i, i + 1, i - 2, i - 2, i + 1, i - 1, i + 1, i + 2, i - 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// The scene is built entirely from primitives and original canvas surfaces.
export class StudioSet {
  constructor(project) {
    this.root = new T.Group();
    this.theme = looks[project.look];
    this.look = project.look;
    this.room = { ...project.room };
    this.solids = new Map();
    this.cube = new T.BoxGeometry(1, 1, 1);
    this.ball = new T.SphereGeometry(.5, 24, 16);
    this.tube = new T.CylinderGeometry(.5, .5, 1, 24);
    this.leaf = leafGeometry();
    this.wood = new T.MeshStandardMaterial({ color: this.theme.timber, map: paint(timber()), roughness: .78 });
    this.blur = paint(softSpot());
    this.milk = new T.MeshBasicMaterial({ color: '#fff5d8' });
    this.items = {};
    this.models = {};
    this.dressing = [];
    this.poles = {};
    this.lamps = {};
    for (const id of Object.keys(objects)) {
      if (ideas[id]) continue;
      this.items[id] = group(this.root);
      this.items[id].userData.id = id;
    }
    this.shell();
    this.backdrop();
    this.seating();
    this.desk();
    this.rig();
    this.lighting();
    placeDog(this, this.items.dog, paint(shortFur()));
    for (const g of [...Object.values(this.walls), ...Object.values(this.items), this.desktop]) {
      this.batch(g);
    }
    for (const { parent, piece } of this.dressing) parent.add(piece);
    this.update(project);
  }

  prop(id) {
    if (!this.models[id]) {
      const part = group(this.root);
      part.userData.id = id;
      part.visible = false;
      const model = group(part);
      buildProp(this, model, id);
      this.batch(model);
      const { kind, width, depth } = ideas[id];
      if (kind !== 'wall') this.shadow(part, 0, kind === 'floor' ? 1.6 : .1, 0, width * 1.45, depth * 1.55);
      this.items[id] = part;
      this.models[id] = model;
    }
    return this.models[id];
  }

  // Batch the original shelf dressing separately so an accent can take its place.
  furnish(parent, keys, build) {
    const piece = new T.Group();
    build(piece);
    this.batch(piece);
    this.dressing.push({ parent, piece, keys });
  }

  material(color) {
    if (color.isMaterial) return color;
    if (!this.solids.has(color)) this.solids.set(color, new T.MeshStandardMaterial({ color, roughness: .82 }));
    return this.solids.get(color);
  }

  mesh(g, geo, color, x, y, z, width = 1, height = 1, depth = 1) {
    const part = new T.Mesh(geo, this.material(color));
    part.position.set(x, y, z);
    part.scale.set(width, height, depth);
    part.castShadow = !part.material.transparent && !part.material.isMeshBasicMaterial;
    part.receiveShadow = true;
    g.add(part);
    return part;
  }

  box(g, color, x, y, z, w, h, d, radius = 0) {
    return radius
      ? this.mesh(g, new RoundedBoxGeometry(w, h, d, 2, radius), color, x, y, z)
      : this.mesh(g, this.cube, color, x, y, z, w, h, d);
  }

  oval(g, color, x, y, z, w, h, d = w) {
    return this.mesh(g, this.ball, color, x, y, z, w, h, d);
  }

  cylinder(g, color, x, y, z, radius, height) {
    return this.mesh(g, this.tube, color, x, y, z, radius * 2, height, radius * 2);
  }

  link(g, color, start, end, radius) {
    const a = new T.Vector3(...start), b = new T.Vector3(...end);
    const mid = a.clone().lerp(b, .5);
    const part = this.cylinder(g, color, ...mid.toArray(), radius, a.distanceTo(b));
    part.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
    return part;
  }

  plane(g, mat, x, y, z, w, h, horizontal = false) {
    const plane = this.mesh(g, new T.PlaneGeometry(w, h), mat, x, y, z);
    if (horizontal) plane.rotation.x = -quarter;
    plane.castShadow = false;
    return plane;
  }

  picture(g, canvas, x, y, z, w, h, lit = false) {
    const Material = lit ? T.MeshBasicMaterial : T.MeshStandardMaterial;
    return this.plane(g, new Material({ map: paint(canvas) }), x, y, z, w, h);
  }

  shadow(g, x, y, z, w, d, opacity = .35) {
    const mat = new T.MeshBasicMaterial({
      map: this.blur, color: '#3c2417', transparent: true, opacity, depthWrite: false
    });
    const spot = this.plane(g, mat, x, y, z, w, d, true);
    spot.userData.pass = true;
    return spot;
  }

  // Repeated slats, books and keys share one draw call per primitive in each moving part.
  batch(g) {
    const buckets = new Map();
    g.updateWorldMatrix(true, true);
    g.traverse(part => {
      if (!part.isMesh || part.isInstancedMesh || part.material.map || part.material.isMeshBasicMaterial
        || ![this.cube, this.tube, this.ball].includes(part.geometry) || !part.castShadow) return;
      if (!buckets.has(part.geometry)) buckets.set(part.geometry, []);
      buckets.get(part.geometry).push(part);
    });
    const inverse = g.matrixWorld.clone().invert();
    for (const [geometry, parts] of buckets) {
      if (parts.length < 4) continue;
      const batch = new T.InstancedMesh(geometry, this.material('#ffffff'), parts.length);
      batch.castShadow = batch.receiveShadow = true;
      parts.forEach((part, index) => {
        batch.setMatrixAt(index, new T.Matrix4().multiplyMatrices(inverse, part.matrixWorld));
        batch.setColorAt(index, part.material.color);
        part.removeFromParent();
      });
      g.add(batch);
    }
  }

  lighting() {
    const { width, depth } = this.room;
    const center = new T.Object3D();
    center.position.set(width / 2, 0, depth / 2);
    const dark = this.look === 'dusk';
    const sun = new T.DirectionalLight(dark ? '#c3bdff' : '#fff1d8', dark ? 1.56 : 2.32);
    sun.position.set(-242, 810, depth + 235);
    sun.target = center;
    sun.castShadow = true;
    const r = Math.hypot(width, depth) * .62;
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 2200 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -.00018;
    sun.shadow.normalBias = .48;
    sun.shadow.radius = 3;
    const ambient = new T.HemisphereLight(dark ? '#e9e4ff' : '#fffdf9', dark ? '#b2a2cb' : '#f0d8c4', dark ? 1.44 : 1.97);
    const bounce = new T.DirectionalLight('#dceaff', .78);
    bounce.position.set(width + 75, 390, -94);
    bounce.target = center;
    this.root.add(center, sun, ambient, bounce);
  }

  shell() {
    const { width: w, depth: d, height: h } = this.room;
    const t = this.theme, base = group(this.root, w / 2, 0, d / 2);
    this.shadow(base, 0, -22, 0, w * 1.76, d * 1.7, .32);
    this.box(base, '#b6aea1', 0, -13, 0, w + 21, 15, d + 21, 3);
    this.box(base, '#f6f2e7', 0, -5, 0, w + 22, 10, d + 22, 1);
    this.plane(base, new T.MeshStandardMaterial({ map: paint(planks()) }), 0, .12, 0, w, d, true);
    this.ceiling = this.box(base, '#fffaf2', 0, h + 2, 0, w + 10, 4, d + 10);
    this.ceiling.castShadow = false;
    const makeWall = (x, z, yaw, length, color) => {
      const wall = group(this.root, x, 0, z);
      wall.rotation.y = yaw;
      this.box(wall, color, 0, h / 2, -5, length + 10, h, 10).castShadow = false;
      this.box(wall, '#fff9ee', 0, h + .6, -5, length + 11, 1.2, 11).castShadow = false;
      this.box(wall, '#f8f3e9', 0, 5, 1, length, 10, 2);
      return wall;
    };
    const back = makeWall(w / 2, 0, 0, w, t.wall);
    const left = makeWall(0, d / 2, quarter, d, t.side);
    const right = makeWall(w, d / 2, -quarter, d, t.side);
    const front = makeWall(w / 2, d, halfTurn, w, t.side);
    this.walls = { back, left, right, front };
    const slats = this.items.featureWall;
    this.box(slats, '#503d36', 0, h / 2, 1.3, 152, h, 2.6);
    for (let i = 0; i < 23; i++) this.box(slats, t.slat, i * 6.55 - 72, h / 2, 3.1, 4.7, h, 2.9);
    for (const sign of [-1, 1]) this.box(slats, bronze, sign * 76, h / 2, 3.5, 2, h, 3);
    const window = group(this.items.window, 0, 0, 2);
    this.box(window, chalk, 0, 0, 0, 240, 186, 5);
    this.plane(window, new T.MeshBasicMaterial({ map: paint(sky()) }), 0, 0, 3, 222, 171);
    for (const pos of [-112, -40, 40, 112]) this.box(window, '#fffcf4', pos, 0, 5, 4, 176, 5);
    for (const y of [-87, 31, 87]) this.box(window, chalk, 0, y, 5, 230, 4, 6);
    this.box(window, chalk, 0, -94, 7, 250, 6, 21);
    this.box(window, coal, 0, 110, 11, 312, 3, 4);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        this.oval(window, i % 2 ? '#e9decb' : '#f5ecdd', sign * (104 + i * 8), -6, 14, 15, 243, 12);
        this.box(window, '#e8dcc8', sign * (105 + i * 8), -4, 12, 8, 226, 7);
      }
    }
    for (let i = 0; i < 4; i++) {
      this.box(this.items.sidePanels, i === 1 ? t.fabric : t.slat, i * 61 - 91.5, 0, 5, 49, 127, 10, 4);
    }
    const door = group(this.items.door, 0, 0, 1);
    this.box(door, chalk, 0, 111, 2, 104, 222, 6);
    this.box(door, this.wood, 0, 106, 6, 92, 212, 4);
    this.box(door, coal, -29, 99, 13, 16, 3, 5);
    // Plan marks the opening just outside the wall line.
    this.doorMark = this.box(this.items.door, chalk, 0, 5, -4.5, 94, 2, 9);
    this.doorMark.castShadow = false;
    for (let i = -1; i <= 1; i++) {
      this.box(this.items.frontPanels, '#dccbb5', i * 87, 0, 7, 74, 134, 11, 4);
    }
    this.planEdge = group(base);
    for (const sign of [-1, 1]) {
      this.box(this.planEdge, coal, 0, 2, sign * (d / 2 + 4), w + 16, 4, 8);
      this.box(this.planEdge, coal, sign * (w / 2 + 4), 2, 0, 8, 4, d);
    }
  }

  books(g, x, y, z, count, height) {
    const inks = [...this.theme.swatches, '#c47052', chalk, '#769699'];
    for (let i = 0; i < count; i++) {
      const h = height * (.68 + ((i * 13 + count) % 11) * .03);
      this.box(g, inks[(i * 5 + count) % inks.length], x + i * 4.1, y + h / 2, z, 3.8, h, 17);
      this.box(g, chalk, x + i * 4.1, y + h * .75, z + 8.55, 2.8, 1.1, .3);
    }
  }

  vase(g, x, y, z, color, scale) {
    const pot = group(g, x, y, z);
    pot.scale.setScalar(scale);
    this.oval(pot, color, 0, 11, 0, 20, 22);
    this.cylinder(pot, color, 0, 22, 0, 4.9, 12);
    this.cylinder(pot, coal, 0, 28.2, 0, 3.8, .5);
    this.cylinder(pot, color, 0, 1.5, 0, 6.2, 3);
  }

  palm(g, x, y, z, scale, color) {
    const planter = group(g, x, y, z);
    planter.scale.setScalar(scale);
    this.mesh(planter, new T.CylinderGeometry(23, 17, 44, 32), color, 0, 22, 0);
    this.cylinder(planter, color, 0, 43, 0, 24, 5);
    this.cylinder(planter, '#47362b', 0, 45.4, 0, 21.5, 1);
    const colors = ['#265742', '#54894a', '#3b744a', '#5c934e', '#204f39'].map(c =>
      new T.MeshStandardMaterial({ side: T.DoubleSide, color: c, roughness: .74 }));
    for (let i = 0; i < 18; i++) {
      const branch = group(planter);
      branch.rotation.y = i * 2.4;
      const h = 66 + i * 5.1, spread = 35 - i * 1.5, am = 41 + i % 4 * 6;
      this.link(branch, '#456537', [0, 35, 0], [0, h, spread], 1.25);
      const leaf = this.mesh(branch, this.leaf, colors[i % colors.length], 0, h, spread, am, am, am);
      leaf.rotation.x = .07 - .06 * i;
    }
  }

  backdrop() {
    const { printSet, stacker, fronds, lowboard, beacon, textile } = this.items;
    const t = this.theme;
    const art = artwork(this.look);
    const panels = this.look === 'press' ? 3 : ['grove', 'dusk'].includes(this.look) ? 2 : 1;
    const w = (176 - 7 * (panels - 1)) / panels;
    for (let i = 0; i < panels; i++) {
      const x = (i - (panels - 1) / 2) * (w + 7);
      this.box(printSet, coal, x, 0, 0, w, 112, 4);
      this.box(printSet, chalk, x, 0, 2.1, w - 3.6, 108.4, .5);
      const map = paint(art);
      map.repeat.x = 1 / panels;
      map.offset.x = i / panels;
      this.plane(printSet, new T.MeshStandardMaterial({ map }), x, 0, 2.45, w - 12, 98);
    }
    this.shadow(stacker, 0, 1.6, 1, 121, 74);
    this.box(stacker, t.slat, 0, 105, -17, 82, 204, 3);
    for (const side of [-1, 1]) this.box(stacker, this.wood, side * 40, 105, 0, 4, 210, 39);
    for (let i = 0; i <= 5; i++) this.box(stacker, this.wood, 0, 5 + i * 40.5, 0, 80, 3.5, 39);
    this.furnish(stacker, ['case1L', 'case1R'], g => this.books(g, -34, 7, 6, 15, 30));
    this.furnish(stacker, ['case2R'], g => {
      this.box(g, '#efd9ad', 14, 60, 4, 36, 25, 24, 1);
      this.box(g, coal, 14, 62, 16.4, 10, 2, 1);
    });
    this.furnish(stacker, ['case3L'], g => this.books(g, -32, 88, 6, 8, 32));
    this.furnish(stacker, ['case3R'], g => this.vase(g, 21, 88, 3, chalk, 1.12));
    this.furnish(stacker, ['case4L'], g => this.palm(g, -19, 128.4, 4, .21, t.swatches[1]));
    this.furnish(stacker, ['case4R'], g => this.books(g, 9, 129, 2, 6, 25));
    this.furnish(stacker, ['case5L'], g => this.vase(g, -21, 169, 3, t.swatches[2], 1.07));
    this.furnish(stacker, ['case5L', 'case5R'], g => this.vase(g, 0, 169, 6, chalk, .72));
    this.furnish(stacker, ['case5R'], g => this.books(g, 13, 169, 6, 5, 28));
    this.shadow(lowboard, 0, 1.6, 1, 240, 90);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) this.cylinder(lowboard, coal, side * 79, 9, end * 16, 1.8, 18);
      this.box(lowboard, this.wood, side * 58, 39, 0, 64, 48, 41, 1);
      for (let i = 0; i < 17; i++) this.box(lowboard, t.slat, side * (28 + i * 3.7), 39, 21, 2.5, 46, 1.7);
      this.cylinder(lowboard, bronze, side * 33, 40, 22, 1.8, 5).rotation.x = quarter;
    }
    this.box(lowboard, coal, 0, 37, -12, 56, 48, 12);
    for (const y of [14, 38, 63]) this.box(lowboard, this.wood, 0, y, 0, 181, 3.4, 43, .8);
    this.furnish(lowboard, ['lower-left', 'lower-right'], g => this.books(g, -22, 16, 5, 11, 22));
    this.furnish(lowboard, ['upper-left', 'upper-right'], g => {
      this.box(g, coal, 0, 46, 5, 44, 12, 26);
      this.box(g, '#b7ae9f', 0, 46, 18, 44, 11, 1);
      for (const x of [-16, 14]) this.cylinder(g, coal, x, 46, 19, 3, 2).rotation.x = quarter;
      this.box(g, this.milk, -2, 46, 19, 12, 2, 1);
    });
    this.furnish(lowboard, ['consoleFarLeft', 'consoleLeft'], g => {
      this.cylinder(g, bronze, -66, 66, 0, 11, 3);
      this.cylinder(g, bronze, -66, 77, 0, 2, 23);
      this.mesh(g, new T.SphereGeometry(18, 32, 16, 0, Math.PI * 2, 0, quarter),
        t.swatches[1], -66, 87, 0);
      this.oval(g, this.milk, -66, 87, 0, 32, 4);
    });
    this.furnish(lowboard, ['consoleFarRight'], g => this.vase(g, 67, 65, 0, t.swatches[3], 1.16));
    this.furnish(lowboard, ['consoleFarRight', 'consoleRight'], g => this.vase(g, 47, 65, 6, chalk, .72));
    this.palm(fronds, 0, 0, 0, 1, this.look === 'sun' ? '#ca603f' : chalk);
    this.shadow(fronds, 0, 1.6, 0, 75, 64);
    this.shadow(beacon, 0, 1.6, 0, 66, 53);
    this.cylinder(beacon, coal, 0, 2, 0, 16, 4);
    this.cylinder(beacon, bronze, 0, 75, 0, 1.6, 147);
    this.cylinder(beacon, coal, 0, 147, 0, 5, 8);
    this.oval(beacon, new T.MeshBasicMaterial({ color: '#fff3c9' }), 0, 161, 0, 31, 31);
    const glow = new T.PointLight(t.bulb, 4800, 145);
    glow.position.set(0, 161, 0);
    beacon.add(glow);
    this.box(textile, t.rug, 0, .65, 0, 330, .87, 242, .4);
    this.plane(textile, new T.MeshStandardMaterial({ map: paint(carpet(t)) }), 0, 1.13, 0, 330, 242, true);
  }

  seating() {
    const { lounge, sidecar, seat } = this.items, t = this.theme;
    this.shadow(lounge, 0, 1.6, 1, 126, 125);
    for (const sign of [-1, 1]) {
      for (const end of [-1, 1]) {
        this.link(lounge, t.slat, [sign * 34, 1, 32 * end], [sign * 30, 26, end * 28], 3.3);
      }
      this.box(lounge, t.fabric, sign * 36, 42, 0, 14, 43, 86, 6);
    }
    this.box(lounge, t.fabric, 0, 29, 0, 74, 20, 80, 6);
    this.box(lounge, t.fabric, 0, 41, 6, 64, 16, 72, 7);
    this.box(lounge, t.fabric, 0, 61, -31, 78, 62, 21, 10).rotation.x = -.12;
    const pillow = this.box(lounge, t.swatches[2], 6, 62, -11, 40, 36, 17, 8);
    pillow.rotation.set(-.2, -.16, .21);
    this.shadow(sidecar, 0, 1.6, 0, 76, 68);
    this.cylinder(sidecar, t.slat, 0, 25, 0, 14, 50);
    this.cylinder(sidecar, this.wood, 0, 50, 0, 23, 4);
    this.furnish(sidecar, ['sideTable'], g => this.palm(g, 0, 52, 0, .18, chalk));
    this.shadow(seat, 0, 1.6, 0, 91, 91);
    this.chair = group(seat);
    for (let i = 0; i < 5; i++) {
      const wheel = group(this.chair);
      wheel.rotation.y = i * Math.PI * .4;
      this.link(wheel, coal, [0, 13, 0], [0, 7, 26], 2);
      this.oval(wheel, coal, 0, 4.5, 26, 5, 7, 7);
    }
    this.cylinder(this.chair, coal, 0, 24, 0, 4, 39);
    this.box(this.chair, '#393d43', 0, 48, 0, 53, 11, 54, 5);
    this.box(this.chair, coal, 0, 77, -24, 50, 62, 12, 6).rotation.x = -.12;
    this.box(this.chair, '#464b4e', 0, 80, -19, 45, 49, 8, 4).rotation.x = -.12;
    for (const sign of [-1, 1]) {
      this.link(this.chair, coal, [sign * 23, 42, 2], [sign * 28, 67, 3], 2.5);
      this.box(this.chair, coal, sign * 28, 68, 3, 7, 4, 27, 2);
    }
    this.form = group(this.root);
    const lathe = (color, depth, profile) => {
      const points = profile.map(([r, h]) => new T.Vector2(r, h));
      this.mesh(this.form, new T.LatheGeometry(points, 56), color, 0, 0, 0, 1, 1, depth);
    };
    lathe('#bcb9b3', 1.12, [
      [0, -12.1], [3.6, -11.8], [5, -10.8], [6.2, -8.7], [7.6, -5], [8.1, -1],
      [8.2, 3], [7.8, 6], [6.6, 8.8], [5, 10.5], [2.8, 11.6], [0, 12]
    ]);
    lathe('#aaa8a3', 1.04, [[7, -19.8], [5, -16], [4.9, -8]]);
    lathe('#516570', .56, [
      [23, -72], [25, -46], [26, -34], [25.6, -29], [24.6, -26], [22, -23.5],
      [18, -22], [11, -20.6], [8, -19], [6, -18.6], [0, -18.6]
    ]);
    this.cylinder(this.form, '#354651', 0, -19.2, 0, 7.6, 1.5).scale.z = 12.2;
    this.form.userData.id = 'seat';
  }

  desk() {
    const { station } = this.items;
    const t = this.theme;
    this.shadow(station, 0, 1.6, 0, 255, 121, .27);
    this.supports = [-1, 1].map(() => {
      const leg = group(station);
      this.box(leg, coal, 0, 4, 0, 12, 6, 70, 1.5);
      this.box(leg, coal, 0, 30, 0, 11, 53, 14, .6);
      const riser = this.box(leg, '#3c4043', 0, 45, 0, 9, 1, 12);
      return { leg, riser };
    });
    this.desktop = group(this.root);
    this.desktop.userData.id = 'station';
    this.top = this.box(this.desktop, this.wood, 0, -2.6, 0, 192, 5.2, 82, 2.5);
    this.box(this.desktop, '#3a4446', -8, .6, -7, 85, 1, 39, .48);
    this.box(this.desktop, '#242731', 0, 2, 23, 38, 3.6, 18, 1);
    this.box(this.desktop, coal, 0, 18, 24, 6, 31, 5);
    this.box(this.desktop, coal, 0, 24.5, 20, 69, 41, 5, 2);
    const monitor = this.plane(this.desktop, new T.MeshBasicMaterial({ map: paint(display(this.look)) }), 0, 24.8, 17.4, 65, 36.5);
    monitor.rotation.y = halfTurn;
    this.box(this.desktop, '#414348', 0, 24, 22.6, 19, 12, 2, 1);
    this.box(this.desktop, '#d5d3c7', 1, 2, -10, 45, 2.1, 15, 1);
    for (let i = 0; i < 14; i++) {
      for (let j = 0; j < 5; j++) {
        this.box(this.desktop, i === 13 ? t.swatches[1] : chalk, i * 3.1 - 19, 3.5, -15.5 + j * 2.7, 2.7, 1.3, 2.25);
      }
    }
    this.oval(this.desktop, '#dfddd3', -34, 2.7, -13, 6.5, 4, 10);
    this.box(this.desktop, t.swatches[3], 54, 1.6, -13, 22, 3, 29, .9).rotation.y = .22;
    this.cylinder(this.desktop, chalk, 65, 6, 9, 5.2, 12);
    this.cylinder(this.desktop, '#583f2c', 65, 12, 9, 4.6, .5);
    this.mesh(this.desktop, new T.TorusGeometry(3.7, .9, 9, 24), chalk, 70, 6, 9);
    this.palm(this.desktop, -53, 0, 12, .15, t.swatches[1]);
    const arm = group(this.desktop, -67, 0, -23);
    this.link(arm, coal, [0, 0, 0], [1, 46, -14], 1.8);
    this.link(arm, coal, [1, 46, -14], [38, 38, -28], 1.5);
    this.link(arm, coal, [38, 38, -28], [42, 32, -28], 1.8);
    this.cylinder(arm, bronze, 38, 38, -28, 2.3, 4).rotation.x = quarter;
    const mic = group(arm, 47, 30, -28);
    mic.rotation.z = -.38;
    this.cylinder(mic, coal, 0, 0, 0, 3.8, 14).rotation.z = quarter;
    this.cylinder(mic, bronze, 5, 0, 0, 3.9, .48).rotation.z = quarter;
    this.box(mic, '#393a40', 10, 0, 0, 8.7, 9, 9, 3.4);
  }

  rig() {
    for (const id of ['optic', 'softA', 'softB']) {
      const post = group(this.root);
      post.userData.id = id;
      this.poles[id] = this.cylinder(post, coal, 0, 0, 0, 1.35, 1);
      const device = this.items[id];
      if (id === 'optic') {
        this.box(device, coal, 0, 0, -9, 20, 12, 9, 1.5);
        this.box(device, coal, 0, 6, -8, 8, 5, 7, 1);
        this.box(device, '#455260', 0, 0, -13.7, 14, 8, 1);
        this.cylinder(device, '#17191c', 0, 0, -2, 5.7, 10).rotation.x = quarter;
        this.cylinder(device, '#2d505c', 0, 0, 3.3, 4.9, 1).rotation.x = quarter;
        this.oval(device, '#ff683c', 8, 3, -14, 1.2, 1.2);
      } else {
        this.box(device, '#25262b', 0, 0, 0, 41, 30, 5, 2);
        this.box(device, '#37383b', 0, 0, -3, 21, 14, 5, 1);
        for (let i = 0; i < 10; i++) this.box(device, '#1b1c20', i * 1.7 - 7.6, 2, -5.6, .8, 6, .6);
        this.box(device, '#ee9e57', 0, -3, -5.7, 7, 2, .4);
        const diffuser = new T.MeshBasicMaterial();
        this.box(device, diffuser, 0, 0, 2.6, 38, 27, 1, .5);
        const lamp = new T.SpotLight(0xffffff, 0, 590, .83, .72);
        lamp.position.z = 4;
        device.add(lamp);
        this.root.add(lamp.target);
        this.lamps[id] = { lamp, diffuser };
      }
    }
  }

  update(project) {
    const table = pose(project, 'station'), eye = pose(project, 'seat');
    const { heading, pitch, camera } = meter(project);
    const occupied = new Set();
    for (const [id, p] of Object.entries(project.items)) {
      if (!ideas[id] || !p.on) continue;
      this.prop(id);
      if (p.slot) occupied.add(p.slot);
      else if (ideas[id].kind === 'shelf') {
        for (const [key, slot] of Object.entries(slots)) {
          if (!project.items[slot.host]?.on) continue;
          const pos = slotPose(project, key);
          if (Math.abs(pos.y - p.y) < 4 && Math.hypot(p.x - pos.x, p.z - pos.z) < 30 * pos.scale) occupied.add(key);
        }
      }
    }
    for (const { piece, keys } of this.dressing) piece.visible = !keys.some(key => occupied.has(key));
    for (const [id, part] of Object.entries(this.items)) {
      if (!project.items[id]) {
        part.visible = false;
        continue;
      }
      const item = pose(project, id);
      const raised = ideas[id] || id === 'printSet' || isFixture(id) || (gear.includes(id) && id !== 'seat');
      part.position.set(item.x, raised ? item.y : 0, item.z ?? 7);
      part.rotation.set(0, onWall(id) ? 0 : item.rot * radians, onWall(id) ? item.rot * radians : 0);
      part.scale.setScalar((item.size ?? 100) / 100);
      part.visible = item.on !== false;
    }
    this.supports.forEach(({ leg, riser }, i) => {
      leg.position.x = (i - .5) * (table.width - 32);
      riser.scale.y = table.y - 46;
      riser.position.y = (table.y + 44) / 2;
    });
    this.desktop.position.set(table.x, table.y, table.z);
    this.desktop.rotation.y = table.rot * radians;
    this.top.scale.set(table.width / 192, 1, table.depth / 82);
    this.items.seat.visible = !project.raised;
    this.form.position.set(eye.x, eye.y, eye.z);
    this.form.rotation.y = Math.atan2(camera.x - eye.x, camera.z - eye.z);
    for (const [id, pole] of Object.entries(this.poles)) {
      const device = this.items[id], point = device.position;
      if (id === 'optic') device.lookAt(point.x - Math.sin(heading * radians),
        point.y - Math.tan(pitch * radians), point.z - Math.cos(heading * radians));
      else device.lookAt(eye.x, eye.y, eye.z);
      pole.position.set(point.x, (point.y + table.y) / 2, point.z);
      pole.scale.y = point.y - table.y;
      pole.visible = device.visible;
      if (id === 'optic') {
        device.rotateZ(-project.items.optic.rot * radians);
        continue;
      }
      const { lamp, diffuser } = this.lamps[id];
      const { power, kelvin } = project.items[id];
      device.rotateOnWorldAxis(T.Object3D.DEFAULT_UP, project.items[id].rot * radians);
      lamp.target.position.set(eye.x, eye.y, eye.z);
      lamp.target.position.sub(point).applyAxisAngle(T.Object3D.DEFAULT_UP, project.items[id].rot * radians).add(point);
      lamp.color.set('#ffaf61').lerp(new T.Color('#fff7ef'), Math.min(1, (kelvin - 2700) / 2500));
      if (kelvin > 5200) lamp.color.lerp(new T.Color('#b9d8ff'), (kelvin - 5200) / 1800);
      lamp.intensity = power * 390;
      diffuser.color.copy(lamp.color).multiplyScalar(.18 + power / 85);
    }
  }

  cut(mode, angle, subject, project) {
    const room = mode === 'room', plan = mode === 'plan';
    this.planEdge.visible = plan;
    this.ceiling.visible = !room && !plan;
    this.walls.back.visible = !plan && (!room || Math.cos(angle) >= 0);
    this.walls.front.visible = !plan && (!room || Math.cos(angle) < 0);
    this.walls.left.visible = !plan && (!room || Math.sin(angle) >= 0);
    this.walls.right.visible = !plan && (!room || Math.sin(angle) < 0);
    for (const [id, part] of Object.entries(this.items)) {
      const item = project.items[id];
      if (item && (onWall(id) || (item.slot && onWall(slots[item.slot].host)))) {
        part.visible = item.on && (plan || this.walls.back.visible);
      }
      if (item && isFixture(id)) part.visible = item.on && (plan || this.walls[item.wall].visible);
    }
    this.doorMark.visible = plan;
    this.form.visible = mode === 'camera' && subject;
    this.items.optic.visible = mode !== 'camera';
    this.poles.optic.visible = mode !== 'camera';
  }

  dispose() {
    const resources = new Set(this.solids.values());
    this.root.traverse(node => {
      if (node.geometry) resources.add(node.geometry);
      if (node.material) resources.add(node.material);
      if (node.material?.map) resources.add(node.material.map);
      if (node.isInstancedMesh || node.isLight) resources.add(node);
    });
    for (const item of resources) item.dispose();
  }
}

import * as T from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const smooth = T.MathUtils.smoothstep;
const noise = new ImprovedNoise();
const ink = new T.Color('#1c1b20'), slate = new T.Color('#242833'), silver = new T.Color('#aab5c4');
const tan = new T.Color('#bb855d'), honey = new T.Color('#dfb793'), cream = new T.Color('#eee2d5');
const freckles = [[11.9, -3], [13.5, -2.5], [15, -2.15], [13, -4], [14.45, -3.51], [15.82, -3.12]];

// Cross sections run from tail to nose: depth, half-width, underside, crown, optional lateral offset.
function loft(sections, shape, sides = 40, steps = 4) {
  const spline = new T.CubicInterpolant(sections.map((_, i) => i), sections.flat(), sections[0].length);
  const rings = (sections.length - 1) * steps;
  const width = Math.max(...sections.map(row => row[1]));
  const first = sections[0], last = sections.at(-1);
  const positions = [], colors = [], uv = [], indices = [];
  const p = new T.Vector3(), color = new T.Color();
  let previous = 0;
  for (let j = 0; j <= rings; j++) {
    const [z, radius, low, high, center = 0] = spline.evaluate(j / steps);
    const cap = smooth(z, last[0] - width, last[0]) + smooth(z, first[0], first[0] + width) - 1;
    const end = cap < 0 ? first : last;
    const start = positions.length / 3, pole = j === 0 || j === rings;
    for (let i = 0; i <= (pole ? 0 : sides); i++) {
      const angle = i * 2 * Math.PI / sides, up = pole ? 0 : -Math.cos(angle);
      p.set(center + radius * Math.sin(angle), (low + high + up * (high - low)) / 2, z);
      // Unwrap along the coat, switching to a planar projection at each end to avoid pinched fur.
      const u = T.MathUtils.lerp((Math.PI - angle) * radius, p.x - center, Math.abs(cap));
      const v = T.MathUtils.lerp(z, end[0] + Math.sign(cap) * (width + end[2] - p.y), Math.abs(cap));
      uv.push(u / 28, v / 28);
      shape(p, color, up);
      positions.push(p.x, p.y, p.z);
      colors.push(color.r, color.g, color.b);
    }
    if (!j) continue;
    for (let i = 0; i < sides; i++) {
      const a = previous + i, b = start + i;
      if (j === 1) indices.push(previous, b + 1, b);
      else if (j === rings) indices.push(a, a + 1, start);
      else indices.push(a, a + 1, b + 1, a, b + 1, b);
    }
    previous = start;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function ticking({ x, y, z }) {
  return noise.noise(x * .49, y * .54, z * .37) + .65 * noise.noise(x * 1.7, y * 1.5, z * 1.2);
}

// Bake the short, tapered tufts into one mesh while the dog is still at the origin.
function guardHairs(studio, dog, fur) {
  const vertices = [], normals = [], colors = [];
  const p = new T.Vector3(), n = new T.Vector3(), along = new T.Vector3(), across = new T.Vector3();
  const color = new T.Color();
  dog.updateMatrixWorld();
  dog.traverse(mesh => {
    if (mesh.material !== fur) return;
    const a = mesh.geometry.attributes;
    for (let i = 0; i < a.position.count; i++) {
      p.fromBufferAttribute(a.position, i).applyMatrix4(mesh.matrixWorld);
      n.fromBufferAttribute(a.normal, i).transformDirection(mesh.matrixWorld);
      if (p.y < 3 || n.y < -.76 || (p.y > 20 && p.z > 24)) continue;
      const speck = noise.noise(p.x * 4.3, p.y * 3.9, p.z * 4.8);
      const length = (.63 + .44 * speck) * (p.y < 12 ? .62 : 1);
      along.set(speck, p.y > 40 ? 1.5 : -.87, p.z > 18 && p.y < 12 ? 1 : -.75);
      along.projectOnPlane(n).normalize();
      across.crossVectors(along, n).multiplyScalar(length * .095);
      along.multiplyScalar(length).addScaledVector(n, length * .29);
      vertices.push(p.x - across.x, p.y - across.y, p.z - across.z,
        p.x + across.x, p.y + across.y, p.z + across.z, p.x + along.x, p.y + along.y, p.z + along.z);
      color.fromBufferAttribute(a.color, i).multiplyScalar(1 + speck);
      for (let k = 0; k < 3; k++) {
        normals.push(n.x, n.y, n.z);
        colors.push(color.r, color.g, color.b);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const hair = new T.MeshStandardMaterial({ vertexColors: true, roughness: .97 });
  studio.mesh(dog, geo, hair, 0, 0, 0).castShadow = false;
}

function buildBody(studio, dog, fur) {
  const torso = loft([
    [-39, 0, 10, 10], [-37, 8, 3, 18], [-32, 12, .6, 22], [-23, 13, 1, 23],
    [-14, 12.5, 1.2, 23], [-6, 13.4, .4, 25], [1, 14.3, .1, 29], [8, 13.4, .1, 34],
    [14, 12, .5, 36], [19, 10, 3, 33], [23, 7.4, 9, 28], [25, 0, 19, 19]
  ], (p, c) => {
    const n = ticking(p), x = Math.abs(p.x);
    c.copy(slate).lerp(silver, smooth(n, -.46, 1.14));
    c.lerp(ink, .71 * smooth(p.y, 11, 23) * (1 - smooth(p.z + n, 3, 16)));
    const bib = smooth(p.z + n, 18, 23) * (1 - smooth(x + 2 * n, 1.2, 4 + p.y * .2));
    c.lerp(cream, bib * smooth(p.y + 3 * n, 9, 23));
    c.multiplyScalar(.65 + .35 * smooth(p.y, 1, 7));
  }, 64, 6);
  studio.mesh(dog, torso, fur, 0, 0, 0);

  const tail = loft([
    [-42, 0, 5, 5, -8], [-40, 6.5, 1, 9, -8], [-36, 8, .3, 10, -11],
    [-30, 5, .4, 9, -16], [-22, 3.8, .6, 7, -19], [-16, 2.6, 1, 5.3, -20],
    [-13, 1.7, 1.2, 4, -19.4], [-12, 0, 2.7, 2.7, -19]
  ], (p, c) => c.copy(slate).lerp(silver, smooth(ticking(p), -.25, 1) * (1 - smooth(p.z, -30, -18))));
  studio.mesh(dog, tail, fur, 0, 0, 0);

  for (const side of [-1, 1]) {
    const haunch = loft([
      [-36, 0, 8, 8], [-33, 5, .6, 16], [-26, 7.2, .2, 19], [-20, 6.6, .2, 16],
      [-16, 5, .2, 9], [-12, 4.2, .1, 5.6], [-8, 3.1, .1, 4], [-6.5, 0, 1.8, 1.8]
    ], (p, c) => {
      p.x += side * (9 + 3.6 * smooth(p.z, -36, -20));
      p.y = Math.max(0, p.y);
      const n = ticking(p);
      c.copy(slate).lerp(silver, smooth(n, -.55, 1.24)).lerp(tan, smooth(p.z - p.y + n, -22, -14));
    });
    studio.mesh(dog, haunch, fur, 0, 0, 0);

    const foreleg = loft([
      [1, 0, 12, 12], [6, 5.8, 1, 22], [12, 6, .1, 20],
      [17, 5.4, .1, 14], [21, 4.5, .1, 9], [27, 3.9, .1, 7],
      [33, 3.6, .1, 6], [36, 3.7, .1, 5], [39, 4.7, .1, 5.1],
      [42, 4.7, .1, 4.3], [44, 3.6, .1, 3.5], [45.1, 0, 1.5, 1.5]
    ], (p, c) => {
      const toes = smooth(p.z, 38, 44) * smooth(p.y, .3, 1.75);
      const groove = (.5 + .5 * Math.cos(p.x * 2.9)) ** 2 * toes;
      p.y = Math.max(0, p.y * (1 - groove * .3));
      p.z -= groove;
      p.x += side * (8.5 + smooth(p.z, 1, 41) * 3.4);
      const n = ticking(p);
      c.copy(slate).lerp(silver, smooth(n, -.6, 1.05));
      c.lerp(tan, smooth(p.z + 8 * n, 21, 31)).lerp(honey, smooth(p.z + 4 * n, 31, 42));
      c.lerp(slate, smooth(n, .38, .75) * .86);
      c.multiplyScalar((1 - .6 * groove) * (.68 + .32 * smooth(p.y, .1, 2)));
    }, 56, 5);
    studio.mesh(dog, foreleg, fur, 0, 0, -side * .8);
    for (const toe of [-3.25, -1.08, 1.08, 3.25]) {
      const nail = studio.oval(dog, '#302a2c', side * 11.9 + toe, .69,
        44.72 - .12 * toe * toe - side * .8, .88, .91, 1.55);
      nail.rotation.set(.3, toe * .04, 0);
    }
    studio.shadow(dog, side * 11, .04, 29, 17, 42, .52);
    studio.shadow(dog, side * 11.9, .04, 41 - side * .8, 14, 14, .47);
    studio.shadow(dog, side * 12, .04, -20, 23, 38, .4);
  }
  studio.shadow(dog, 0, .03, -6, 54, 99, .48);
}

function face(p, c, up) {
  const x = Math.abs(p.x), { y, z } = p, n = ticking(p);
  const socket = ((x - 5.4) / 2.6) ** 2 + ((y - 1.7) / 2.15) ** 2;
  const brow = ((x - 5.1) / 1.95) ** 2 + ((y - 4.38 + .14 * (x - 5.1)) / .96) ** 2;
  const front = smooth(z, 0, 5);
  p.z += front * (.46 * Math.exp(-brow) - .43 * Math.exp(-socket));
  p.x *= 1 - .16 * up * smooth(z, 6, 11);
  const patch = ((x - 7.1) / 5) ** 2 + ((y - 1.7 - .1 * (x - 7)) / 4.56) ** 2;
  c.copy(slate).lerp(silver, smooth(n, -.62, 1.16));
  c.lerp(silver, front * (1 - smooth(x + n, 1.2, 6)) * .63);
  c.lerp(tan, smooth(z + n, -2, 5) * (1 - smooth(y + n, -2, .7)));
  c.lerp(cream, smooth(-y + n, 4.8, 9));
  c.lerp(ink, smooth(z, -3, 2) * (1 - smooth(z, 9.5, 12)) * (1 - smooth(patch + n * .25, .7, 1.34)));
  c.lerp(honey, front * (1 - smooth(brow + .36 * n, .42, 1.55)) * .84);
  c.lerp(cream, smooth(z, 8, 17) * smooth(-y + n, .4, 5.4) * .84);
  if (z > 11 && z < 17) {
    for (const [depth, height] of freckles) {
      c.lerp(ink, .86 * (1 - smooth(Math.hypot(z - depth, y - height), .12, .45)));
    }
  }
  const lip = T.MathUtils.lerp(smooth(-up, .4, .73), smooth(-y, 5.28, 5.95), smooth(z, 9, 17));
  c.lerp(ink, smooth(z, 4.6, 7.4) * lip);
}

function ear(side) {
  return loft([
    [0, 0, 0, 0], [1.3, 3.8, -1.8, 2.4], [4.5, 4.5, -2.7, 2.6],
    [7.8, 3.8, -2.1, 2.2], [11, 2.6, -1.55, 1.65], [13.7, 1.15, -.8, 1], [14.6, 0, 0, 0]
  ], (p, c, up) => {
    const { x, y, z: h } = p;
    const hollow = smooth(h, 2, 5) * (1 - smooth(h, 10, 13.5));
    const cup = smooth(up, .56, 1) * hollow;
    p.set(-x + side * h * .15, h, y - 2.9 * cup - h * .07);
    const n = ticking(p);
    c.copy(ink).lerp(silver, (1 - smooth(h, 1, 9)) * smooth(n, -.2, 1.2) * .6);
    c.lerp(tan, smooth(up + .12 * n, .61, .92) * hollow * (.4 - cup * .36));
  }, 48, 6);
}

function eye(side) {
  const iris = new T.Color('#623a28'), pupil = new T.Color('#0d0c0f');
  return loft([
    [-.7, 0, 0, 0], [-.2, 1.8, -1.5, 1.5], [.2, 1.94, -1.56, 1.56],
    [.56, 1.62, -1.35, 1.37], [.87, 1, -.93, .93], [1, 0, 0, 0]
  ], (p, c) => {
    const d = Math.hypot(p.x + side * .2, p.y - .03);
    p.y *= 1 - .052 * p.x * p.x;
    c.copy(pupil).lerp(iris, smooth(d, .79, 1.02) * (1 - smooth(d, 1.12, 1.42)) * smooth(-p.y, -1, .8));
    c.lerp(silver, smooth(p.y, -.16, .89) * .15);
  }, 48);
}

function nose(p, c, up) {
  p.x *= 1 + .24 * up;
  const x = Math.abs(p.x);
  const hole = Math.hypot((x - 1.78) / .79, (p.y + 2.04 - .34 * (x - 1.78)) / .58);
  const nostril = (1 - smooth(hole, .42, 1.16)) * smooth(p.z, 17.5, 19);
  const crease = (1 - smooth(x, 0, .18)) * smooth(-p.y, 1.7, 3.9);
  p.z -= nostril * .48 + crease * .12;
  c.copy(slate).multiplyScalar((1 - .93 * nostril) * (1 - .69 * crease) * (1 + ticking(p) * .38));
}

function buildHead(studio, dog, fur) {
  const head = new T.Group();
  head.position.set(0, 34.4, 17.5);
  head.rotation.set(-.15, -.24, .045, 'YXZ');
  dog.add(head);
  const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .53 });
  const glass = new T.MeshStandardMaterial({ vertexColors: true, roughness: .22 });
  const glint = new T.MeshBasicMaterial({ color: '#fff9ef' });
  const skull = loft([
    [-11, 0, 0, 0], [-9.5, 6, -5, 5], [-7, 9, -7.6, 8], [-3, 10.4, -9.3, 10],
    [1, 10.9, -9.7, 10.2], [4.9, 10.2, -8.4, 8.7], [6.6, 9.3, -6.8, 7.2],
    [7.8, 8, -5.8, 5.55], [8.75, 7.1, -5.75, 3.85], [9.7, 6.5, -5.9, 2.2],
    [11.7, 6.12, -6.2, 1.1], [14.4, 5.75, -6.65, .28], [16.3, 5.29, -6.6, -.4],
    [17.5, 4.58, -6.38, -1], [18.45, 3, -5.95, -1.78], [18.95, 0, -4.6, -4.6]
  ], face, 88, 6);
  studio.mesh(head, skull, fur, 0, 0, 0);

  for (const side of [-1, 1]) {
    const pinna = studio.mesh(head, ear(side), fur, side * 7, 4.1, -1.2);
    pinna.rotation.set(-.08, side * .24, side === -1 ? .065 : -.015);
    const eyeMesh = studio.mesh(head, eye(side), glass, side * 5.4, 1.7, 8.06, .89, .88, .84);
    eyeMesh.rotation.set(-.38, side * .4, 0, 'YXZ');
    studio.oval(eyeMesh, glint, -.41, .48, .95, .64, .55, .2);
    studio.oval(eyeMesh, glint, .33, .28, .99, .2, .18, .08);
  }

  studio.mesh(head, loft([
    [15.3, 0, -1.5, -1.5], [16.4, 2.6, -4, .32], [17.8, 3.18, -4.45, .38],
    [19, 3.1, -4.3, -.02], [19.8, 2.37, -3.79, -.54], [20.05, 0, -2.1, -2.1]
  ], nose, 56, 6), skin, 0, -.15, -.32);

  smile(studio, head, fur, skin);
}

function smile(studio, head, fur, skin) {
  const gums = new T.Color('#291319'), pink = new T.Color('#e77789');
  const jaw = loft([
    [0, 0, -5, -5], [3, 7.7, -9.6, -2.3], [5.5, 7.15, -10.3, -4.1],
    [7.7, 6.4, -10.84, -6.7], [10, 5.7, -11.44, -8.35], [13, 5.3, -11.76, -8.96],
    [15.5, 4.85, -11.6, -8.86], [17.2, 3.4, -11.07, -8.8], [17.95, 0, -9.7, -9.7]
  ], (p, c, up) => {
    c.copy(tan).lerp(ink, smooth(p.z, 4, 7)).lerp(cream, smooth(-up, -.13, .37));
  }, 48);
  studio.mesh(head, jaw, fur, 0, 0, 0);
  const mouth = loft([
    [4.4, 0, -5, -5], [5.6, 6.85, -7.6, -3.3], [7, 6.24, -8.9, -4.3],
    [8.7, 5.21, -9.7, -4.4], [11, 4.12, -10, -4.7], [15, 3.05, -9.9, -5.2], [16.7, 0, -7, -7]
  ], (p, c, up) => c.copy(gums).multiplyScalar(.3 + smooth(p.z, 6, 13) * (1 - up)));
  studio.mesh(head, mouth, new T.MeshBasicMaterial({ vertexColors: true }), 0, 0, 0);
  const tongue = loft([
    [9, 0, -7, -7], [11, 3.3, -9.1, -6.4], [14, 3.69, -9.9, -6.4], [16, 3.54, -9.8, -6.99],
    [17.65, 3.35, -10, -7.5], [18.85, 2.76, -10.22, -8.04], [19.5, 1.71, -9.98, -8.63], [19.8, 0, -9.4, -9.4]
  ], (p, c, up) => {
    const groove = Math.exp(-p.x * p.x * 3) * smooth(up, 0, .75) * (1 - smooth(p.z, 17, 19.8));
    p.y += .037 * p.x * p.x * smooth(p.z, 14, 18) - .24 * groove;
    p.x += smooth(p.z, 12, 20) * .28;
    c.copy(gums).lerp(pink, smooth(p.z, 10, 18)).multiplyScalar(1 - .27 * groove);
  });
  studio.mesh(head, tongue, skin, 0, 0, 0);
  for (const side of [-1, 1]) {
    studio.oval(head, '#f6e5c6', side * 3.96, -9.48, 15.15, .81, 2.41, 1).rotation.z = -side * .21;
    studio.oval(head, '#e7d3ad', side * 4, -5.56, 12.7, .87, 2.01, 1.12).rotation.x = -.25;
  }
}

export function placeDog(studio, map) {
  const { width, depth } = studio.room;
  const dog = new T.Group();
  dog.name = 'Studio dog';
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const fur = new T.MeshStandardMaterial({
    map, bumpMap: map, bumpScale: .024, vertexColors: true, roughness: .93
  });
  fur.color.setScalar(1.9);
  buildBody(studio, dog, fur);
  buildHead(studio, dog, fur);
  guardHairs(studio, dog, fur);
  studio.batch(dog);
  dog.traverse(part => {
    if (part.isMesh) part.userData.pass = true;
  });
  dog.position.set(width - 80, .16, depth * .57);
  dog.rotation.y = .38;
  studio.root.add(dog);
}

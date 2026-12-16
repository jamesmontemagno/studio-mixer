import * as T from 'three';
import { marquee, miniature } from './surfaces.mjs';

const ink = '#212438', navy = '#194754', mint = '#73d5bc', teal = '#138787';
const cream = '#fff2d1', gold = '#efb241', orange = '#f35a29', pink = '#ed8a99';
const oak = '#c58953', toast = '#825033', sage = '#518951', leaf = '#245e48';
const quarter = Math.PI / 2;
const colors = [teal, gold, orange, cream, pink, navy];

function face(s, g, color, x, y, z, r, thickness = .5) {
  s.cylinder(g, color, x, y, z, r, thickness).rotation.x = quarter;
}

function ring(s, g, color, x, y, z, r, tube) {
  return s.mesh(g, new T.TorusGeometry(r, tube, 6, 40), color, x, y, z);
}

function profile(s, g, color, points) {
  s.mesh(g, new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), 36), color, 0, 0, 0);
}

function frame(s, g, x, y, z, width, height, sunset) {
  s.box(g, toast, x, y, z, width, height, 3, .5);
  s.box(g, cream, x, y, z + 1.5, width * .94, height * .95, .4);
  s.picture(g, miniature(sunset), x, y, z + 1.74, width * .81, height * .82);
}

function record(s, g, x, y, z, radius, label) {
  face(s, g, ink, x, y, z, radius);
  for (const r of [.55, .77, .91]) ring(s, g, '#444153', x, y, z + .25, radius * r, .12);
  face(s, g, label, x, y, z + .3, radius * .38, .2);
  face(s, g, cream, x, y, z + .5, .75, .3);
}

function pegArcade(s, g) {
  s.box(g, ink, 0, 4, -2, 57, 8, 46, 1);
  s.box(g, navy, 0, 36, -2, 63, 60, 50, 2);
  s.box(g, teal, 0, 37, 23, 54, 48, 1, 1);
  s.box(g, ink, 0, 46, 24, 20, 21, 2, 1);
  for (const side of [-1, 1]) {
    s.box(g, gold, side * 4.5, 48, 25.5, 5, 9, 1);
    s.box(g, ink, side * 4.5, 49, 26.1, 1, 6, .4);
    s.box(g, orange, side * 4.5, 40, 26, 4, 3, 1);
    for (let i = 0; i < 5; i++) s.box(g, navy, side * 17, 20 + i * 2.1, 24, 10, 1, 1);
  }
  s.box(g, navy, 0, 103, -8, 64, 80, 39, 3);
  s.box(g, orange, 0, 105, 12, 60, 70, 4, 2);
  s.box(g, ink, 0, 105, 14, 54, 64, 2, 1);
  for (let row = 0; row < 6; row++) {
    const count = 6 - row % 2;
    for (let col = 0; col < count; col++) {
      face(s, g, row % 2 ? gold : mint, (col - (count - 1) / 2) * 8, 127 - row * 7, 16, 1.18, 2);
    }
  }
  for (const [x, y, color] of [[-4, 117, orange], [12, 96, pink], [16, 131, gold]]) {
    s.oval(g, color, x, y, 17, 5, 5);
  }
  for (let i = 0; i < 5; i++) s.box(g, colors[i], (i - 2) * 10, 80, 16, 8, 7, 2);
  s.box(g, orange, 0, 67, 0, 65, 7, 56, 2);
  s.box(g, gold, 0, 69, 20, 59, 3, 15, 1);
  s.cylinder(g, ink, -18, 75, 22, 1.5, 10);
  s.oval(g, orange, -18, 81, 22, 7, 7);
  for (const x of [9, 17]) s.cylinder(g, x === 9 ? teal : orange, x, 72, 22, 3, 3);
  s.box(g, ink, 0, 150, -4, 65, 22, 47, 3);
  s.picture(g, marquee(), 0, 150, 19.6, 58, 14, true);
  for (const side of [-1, 1]) {
    for (const [i, color] of [orange, gold, mint].entries()) {
      s.box(g, color, side * 32, 96 + i * 7, -8, .8, 5, 40).rotation.x = -.49;
    }
  }
}

function petBed(s, g) {
  s.oval(g, '#a34738', 0, 6, 0, 77, 12, 57);
  const rim = ring(s, g, '#d87652', 0, 12, 0, 30, 9);
  rim.rotation.x = quarter;
  rim.scale.y = .74;
  s.oval(g, '#ffe0a9', 0, 11, 0, 51, 10, 35);
  for (const side of [-1, 1]) {
    for (const z of [-2, 2]) s.oval(g, cream, side * 7 - 6, 18, z, 5.2, 5.2);
  }
  s.box(g, cream, -6, 18, 0, 14, 4, 5, 1.7);
  s.box(g, navy, 8, 11, 28.3, 9, 6, 1, .5);
  face(s, g, cream, 8, 11, 29, 1.65);
}

function citrus(s, g) {
  s.cylinder(g, toast, 0, 1, 0, 17, 2);
  s.cylinder(g, orange, 0, 3, 0, 18, 3);
  s.cylinder(g, gold, 0, 62, 0, 2, 119);
  s.cylinder(g, orange, 0, 100, 0, 4, 23);
  s.oval(g, s.milk, 0, 117, 0, 44, 10);
  profile(s, g, orange, [[0, 116], [23, 116], [23, 121], [22, 126], [19, 131], [14, 135], [7, 137], [0, 137]]);
  s.cylinder(g, gold, 0, 137, 0, 3, 2);
  s.cylinder(g, toast, 13, 105, 0, .32, 20);
  s.oval(g, orange, 13, 94, 0, 3, 4);
}

function paper(s, g) {
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    s.link(g, ink, [0, 25, 0], [16 * Math.sin(a), .65, 16 * Math.cos(a)], .82);
  }
  const silk = new T.MeshStandardMaterial({ color: '#fff3cb', emissive: '#ffb656', emissiveIntensity: .52 });
  s.oval(g, silk, 0, 65, 0, 42, 94);
  for (let n = -10; n <= 10; n++) {
    const h = n * 4.5;
    ring(s, g, '#d5ae78', 0, 65 + h, 0, 20.93 * Math.sqrt(1 - (h / 47) ** 2), .39).rotation.x = quarter;
  }
  for (const y of [19, 111]) s.cylinder(g, ink, 0, y, 0, 7, 2);
}

function plinth(s, g) {
  const birch = new T.MeshStandardMaterial({ map: s.wood.map, color: '#e4b87f' });
  s.box(g, toast, 0, 2, 0, 39, 4, 39, 1);
  s.box(g, birch, 0, 36, 0, 43, 65, 43, 2);
  s.box(g, oak, 0, 68, 0, 41, 3, 41);
  s.box(g, birch, 0, 70.5, 0, 44, 3, 44, 1);
}

function crate(s, g) {
  s.box(g, toast, 0, 1.4, 0, 44, 2.8, 40);
  for (const sign of [-1, 1]) {
    for (const z of [-17, 17]) s.box(g, toast, sign * 20, 13, z, 4, 26, 4);
    for (let i = 0; i < 3; i++) {
      s.box(g, oak, 0, 5 + i * 8.5, sign * 19, 45, 6.7, 2);
      s.box(g, oak, sign * 21.5, 5 + i * 8.5, 0, 2, 6.7, 36);
      face(s, g, toast, sign * 20, 5 + i * 8.5, 20.1, .75);
    }
  }
  for (let i = 0; i < 9; i++) {
    s.box(g, colors[i % colors.length], 0, 21, i * 3.6 - 14, 34, 34, 1.5).rotation.z = .07 * Math.sin(i * 2);
  }
  record(s, g, 0, 21, 16.2, 15.5, pink);
}

function vinyl(s, g) {
  for (const [i, color] of [orange, teal, gold].entries()) {
    const x = (i - 1) * 35;
    s.box(g, ink, x, 0, -2, 33, 46, 3, 1);
    s.box(g, cream, x, 0, -.35, 30, 43, .4);
    record(s, g, x, 6, .4, 13.2, color);
    s.box(g, color, x, -9, 1, 27, 20, 1);
    face(s, g, cream, x - 4, -8, 1.7, 6);
    s.box(g, navy, x + 5, -12, 2.1, 5, 13, .5).rotation.z = -.48;
  }
}

function pictureLedge(s, g) {
  s.box(g, oak, 0, -20.5, 0, 116, 5, 32, 1);
  s.box(g, oak, 0, -13, -14.4, 116, 16, 3);
  s.box(g, oak, 0, -17, 15, 116, 6, 2);
  frame(s, g, -27, 2, -9, 38, 40, false);
  frame(s, g, -2, -4, -3, 25, 28, true);
}

function rail(s, g) {
  s.box(g, ink, 0, 1.5, 0, 120, 3, 32, .65);
  s.box(g, oak, 0, 1.6, 15.8, 119, 2.6, .5);
  for (const x of [-52, 52]) {
    s.box(g, ink, x, 0, -15, 4, 20, 2);
    s.link(g, gold, [x, -9, -14], [x, 0, 13], 1.1);
    s.cylinder(g, gold, x, 6, 15, .8, 7);
  }
  s.link(g, gold, [-52, 9, 15], [52, 9, 15], .8);
}

function clock(s, g) {
  face(s, g, ink, 0, 0, -.7, 23, 4.6);
  face(s, g, cream, 0, 0, 1.45, 21);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    s.box(g, navy, Math.sin(a) * 18, Math.cos(a) * 18, 1.9, 1.3, i % 3 ? 2.2 : 4, .4).rotation.z = -a;
  }
  s.link(g, ink, [0, 0, 2], [-9, 5, 2], 1.3);
  s.link(g, ink, [0, 0, 2], [11, 10, 2], .87);
  s.link(g, orange, [2, 4, 2.5], [-7, -14, 2.5], .5);
  face(s, g, orange, 0, 0, 2.7, 2);
}

function creator(s, g) {
  s.box(g, ink, 0, 0, -1, 41, 53, 3, 1.2);
  s.box(g, gold, 0, 0, .55, 37, 49, .5);
  s.box(g, navy, 0, 0, .9, 35, 47, .5);
  ring(s, g, gold, 0, 6, 1.3, 12.4, .45);
  for (let i = 0; i < 4; i++) {
    s.box(g, i % 2 ? '#f5a234' : '#ffe3a3', 0, 6, 1.6 + i * .14, 4, i % 2 ? 15 : 20, .6, .3).rotation.z = i * Math.PI / 4;
  }
  face(s, g, cream, 0, 6, 2.25, 3);
  for (const y of [-12, -16]) s.box(g, gold, 0, y, 1.3, y === -12 ? 21 : 13, 1, .3);
}

function amber(s, g) {
  s.box(g, toast, 0, 0, -1, 101, 9, 5, 1);
  s.box(g, new T.MeshBasicMaterial({ color: '#ff9839' }), 0, 0, 1.6, 98, 7, 3, 1);
  s.box(g, s.milk, 0, 0, 3, 95, 3, 1, .5);
  for (const side of [-1, 1]) s.box(g, ink, side * 49, 0, 0, 4, 9, 7, 1);
}

function oakStrip(s, g) {
  s.box(g, toast, 0, 0, -2, 37, 196, 2);
  for (let i = -3; i <= 3; i++) s.box(g, i % 2 ? '#d79659' : '#e1aa73', i * 5.4, 0, 1, 4.1, 196, 4);
}

function acoustic(s, g, color) {
  s.box(g, '#363c43', 0, 0, -3, 39, 101, 2, .9);
  s.box(g, color, 0, 0, .7, 42, 104, 6.6, 3);
  for (const x of [-17, 17]) s.box(g, '#656972', x, 0, 4, .19, 94, .12);
  s.box(g, ink, 10, -48, 4, 6, 2.5, .25);
}

function seaGlass(s, g) {
  const sea = new T.MeshStandardMaterial({ color: '#3fb8ac', roughness: .21, transparent: true, opacity: .88 });
  profile(s, g, sea, [[0, 0], [6, 0], [8.4, 5], [8.5, 12], [7.3, 16], [3, 22], [3, 30], [2.5, 30], [2.5, 23]]);
  ring(s, g, mint, 0, 30, 0, 3, .8).rotation.x = quarter;
  s.link(g, '#c6fff2', [-4, 6, 7.4], [-4, 12, 7.4], .34);
}

function opal(s, g) {
  s.cylinder(g, teal, 0, 4, 0, 7.5, 8);
  s.cylinder(g, gold, 0, 8, 0, 8, 1.2);
  const glass = new T.MeshStandardMaterial({ color: '#fff3db', emissive: '#ffdfac', emissiveIntensity: .39 });
  s.oval(g, glass, 0, 18, 0, 22, 22);
  face(s, g, gold, 0, 4, 7.5, 1.5, 1);
}

function succulent(s, g) {
  profile(s, g, '#ce6750', [[0, 0], [6, 0], [8, 9], [0, 9]]);
  s.cylinder(g, cream, 0, 7, 0, 8.2, 2);
  s.cylinder(g, toast, 0, 9, 0, 7.8, 1);
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4, r = 6 - i * .3;
    const blade = s.oval(g, [sage, mint, leaf][i % 3], r * Math.sin(a), 12 + i * .24, r * Math.cos(a), 4, 3.6, 11 - i * .2);
    blade.rotation.set(-.4 - i * .055, a, 0, 'YXZ');
  }
}

function pothos(s, g) {
  s.cylinder(g, cream, 0, 3, 0, 6, 6);
  s.cylinder(g, '#d7784c', 0, 12, 0, 8.5, 15);
  for (const y of [7, 16]) s.cylinder(g, gold, 0, y, 0, 8.6, 1.2);
  for (const [i, length] of [4, 2, 5, 3, 4, 2, 5].entries()) {
    const x = (i - 3) * 3.1;
    let prev = [0, 18, 0];
    for (let k = 0; k < length; k++) {
      const pos = [x * (k ? 1 : .67) + Math.sin(k * 3 + i), 24 + Math.sin(i) - 1.15 * k ** 2, k ? 8.6 : 0];
      s.link(g, leaf, prev, pos, .38);
      s.oval(g, [sage, leaf, '#97bc55'][(k + i) % 3], ...pos, 4.9, 6.8, 2.7).rotation.z = .82 * Math.cos(i + k * 3);
      prev = pos;
    }
  }
}

function pipePot(s, g) {
  for (const side of [-1, 1]) {
    const x = side * 6, top = side > 0 ? 13 : 19;
    s.cylinder(g, teal, x, (top + 4) / 2, 0, 5, top - 4);
    s.cylinder(g, mint, x, top, 0, 6, 4);
    s.cylinder(g, toast, x, top + 2, 0, 4.7, .6);
    for (const j of [-1, 0, 1]) {
      s.oval(g, j ? sage : leaf, x + 3.4 * j, top + 4.5, 0, 3.4, 9, 4).rotation.z = -.7 * j;
    }
    s.oval(g, teal, x, 5, 0, 10, 10);
  }
  s.link(g, teal, [-6, 5, 0], [6, 5, 0], 5);
}

function stack(s, g) {
  for (const [i, color] of [navy, orange, gold, teal].entries()) {
    const w = 27 - i * 1.6, x = i % 2 ? -1 : 0, y = i * 4 + 2;
    s.box(g, cream, x, y, 0, w - 1, 3, 19);
    for (const side of [-1, 1]) s.box(g, color, x, y + side * 1.65, 0, w, .6, 20);
    s.box(g, color, x, y, 9.8, w, 3.9, 1);
    s.box(g, cream, x - 2, y, 10.4, 10, .7, .3);
    s.box(g, pink, x + w / 2 - .6, y, 4, 2, .45, 3);
  }
}

function uprightBooks(s, g, count, width, height) {
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * width, h = height - i * 7 % 6;
    s.box(g, colors[i % colors.length], x, h / 2, 0, width - .2, h, 14);
    s.box(g, '#ffeac2', x, h, 0, width - .8, .12, 12.9);
    for (const y of [2.5, h - 4, h - 6]) s.box(g, i % 3 === 0 ? gold : navy, x, y, 7.12, width - .8, .65, .28);
  }
}

function bookends(s, g) {
  uprightBooks(s, g, 5, 3.4, 23);
  for (const sign of [-1, 1]) {
    s.box(g, cream, sign * 12, 8, 0, 6.7, 16, 16, 1.5);
    for (let i = 0; i < 17; i++) {
      s.box(g, colors[i % 6], sign * (10.2 + i * 2.3 % 3.5), 1.8 + i * 4.9 % 12, 8, 1, .8, .2).rotation.z = i;
    }
  }
}

function games(s, g) {
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 3.5;
    s.box(g, i % 2 ? navy : teal, x, 11.5, -3.5, 3.2, 23, 14);
    s.box(g, colors[i % 6], x, 10, 3.6, 3, 17, .4);
    s.box(g, cream, x, 21, 3.6, 2.1, 1, .6);
  }
  s.box(g, cream, 0, 6, 8, 21, 9, 5.5, 2.6);
  for (const x of [-8, 8]) s.oval(g, cream, x, 4.6, 8, 7.5, 9.2, 6);
  for (const r of [0, quarter]) s.box(g, ink, -6, 6, 10.8, 5, 1.5, .6).rotation.z = r;
  face(s, g, orange, 5, 5, 11, 1.3);
  face(s, g, teal, 8, 7.5, 11, 1.3);
}

function awards(s, g) {
  for (const [x, h] of [[-7, 26], [7, 19]]) {
    s.box(g, ink, x, 2, 0, 14, 4, 13, .6);
    s.box(g, gold, x, 2, 6.7, 10, 2, .4);
    const glass = new T.MeshStandardMaterial({
      color: x < 0 ? '#7ce5ed' : '#79a4ed', roughness: .1, transparent: true, opacity: .72, flatShading: true
    });
    s.mesh(g, new T.OctahedronGeometry(1), glass, x, 4 + h * .42, 0, 7, h * .58, 6);
    s.box(g, cream, x, 4 + h * .42, 5.8, 4, 4, .4).rotation.z = .78;
  }
}

function tinyMic(s, g) {
  s.cylinder(g, ink, 0, 1, 0, 7.2, 2);
  s.cylinder(g, gold, 0, 6, 0, 1.5, 11);
  s.box(g, teal, 0, 11, 0, 16, 2, 2);
  for (const x of [-7.4, 7.4]) {
    s.box(g, teal, x, 15.5, 0, 1.6, 11, 2, .6);
    s.link(g, gold, [x, 20, 0], [x * .65, 20, 0], 1.5);
  }
  s.box(g, '#bdd6cf', 0, 21, 0, 11, 16, 9, 4);
  for (let i = 0; i < 6; i++) s.box(g, ink, 0, 17 + i * 1.55, 4.38, 8, .85, .4);
  s.box(g, gold, 0, 21, 4.6, 1, 11, .25);
}

function bouquet(s, g) {
  s.oval(g, teal, 8, 6, 0, 12, 12);
  s.cylinder(g, teal, 8, 10, 0, 3, 6);
  for (const j of [-1, 0, 1]) {
    const x = 8 + j * 4.5, y = j === 0 ? 25 : 19 + j;
    s.link(g, leaf, [8, 8, 0], [x, y, 0], .34);
    s.oval(g, j ? pink : gold, x, y, 0, 5.5, 6);
  }
  s.cylinder(g, cream, -7, 9.5, 0, 4.8, 12);
  s.mesh(g, new T.ConeGeometry(4.9, 8, 24), orange, -7, 19.5, 0);
  face(s, g, navy, -7, 10, 4.6, 2.8);
  for (const x of [-12, -2]) s.box(g, orange, x, 4, 0, 4, 8, 5, 1).rotation.z = x < -7 ? -.3 : .3;
}

function plush(s, g) {
  s.cylinder(g, ink, -9, 2, 0, 5.5, 4);
  s.oval(g, gold, -9, 21, 0, 5.5, 5.5);
  s.oval(g, gold, -9, 14, 0, 5, 11);
  for (const side of [-1, 1]) {
    s.link(g, gold, [-9, 13, 0], [-9 + side * 2.5, 4, 0], 1.2);
    s.link(g, gold, [-9, 15, 0], [-9 + side * 5, 21, 0], 1);
    s.oval(g, oak, 6.5 + side * 5, 18.8, 0, 5, 5);
    s.oval(g, oak, 6.5 + side * 5.5, 3.5, 4, 6, 7, 7);
    s.oval(g, ink, 6.5 + side * 2.7, 15.2, 5.25, 1.35, 1.35);
  }
  s.oval(g, oak, 6.5, 7.5, 0, 13, 15, 11);
  s.oval(g, oak, 6.5, 14.5, 0, 14, 12, 12);
  s.oval(g, cream, 6.5, 13, 5.1, 7, 4, 4);
  s.oval(g, ink, 6.5, 14, 7, 2.3, 1.7);
  s.cylinder(g, orange, 6.5, 10.5, 0, 6, 1.7);
}

function lantern(s, g) {
  frame(s, g, -5, 12, -3, 22, 24, false);
  for (const y of [1.5, 15]) s.cylinder(g, navy, 10, y, 0, 6, 2.5);
  s.cylinder(g, s.milk, 10, 8, 0, 4.7, 12);
  for (const x of [6, 14]) s.cylinder(g, navy, x, 8, 3.7, .5, 12);
  ring(s, g, gold, 10, 16, 0, 4.4, .7);
}

const builders = {
  pegArcade, petBed, citrus, paper, plinth, crate, vinyl, pictureLedge, rail, clock, creator, amber, oakStrip,
  sunset: (s, g) => frame(s, g, 0, 0, -.5, 58, 74, true),
  panelA: (s, g) => acoustic(s, g, '#777f89'),
  panelB: (s, g) => acoustic(s, g, '#90959b'),
  panelC: (s, g) => acoustic(s, g, '#686e79'),
  seaGlass, opal, succulent, pothos, pipePot, stack, bookends, games, awards, tinyMic, bouquet, plush, lantern,
  favorites: (s, g) => uprightBooks(s, g, 7, 4, 29)
};

export function buildProp(studio, group, id) {
  builders[id](studio, group);
}

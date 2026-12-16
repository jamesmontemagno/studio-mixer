import { looks } from './model.mjs';

const tau = Math.PI * 2;

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function sheet(width, height, color) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
  }
  return ctx;
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fill();
}

function grain(ctx, amount) {
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  const rng = random(102);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const delta = (rng() - 0.5) * amount;
    for (let channel = 0; channel < 3; channel++) pixels.data[i + channel] += delta;
  }
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas;
}

const prints = new Map();
export function artwork(look) {
  if (prints.has(look)) return prints.get(look);
  const [paper, a, b, c, d] = looks[look].swatches;
  const ctx = sheet(1000, 630, paper);
  function path(color, curve) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(curve));
  }
  if (look === 'sun') {
    disc(ctx, 663, 230, 174, a);
    path(b, 'M0 60 Q120 44 244 189 T502 302 Q709 320 1000 245 V630 H0Z');
    path('#de4b27', 'M0 222 Q139 168 367 322 T777 310 Q880 252 1000 262 V630 H0Z');
    path(c, 'M0 278 C405 225 411 687 1000 298 V630 H0Z');
    path(d, 'M0 377 C218 351 334 558 606 536 C812 517 916 391 1000 427 V630 H0Z');
    ctx.lineWidth = 4;
    ctx.strokeStyle = paper;
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(0, i * 16);
      ctx.stroke(new Path2D('M-30 423 Q155 384 330 558 T810 680'));
      ctx.restore();
    }
    for (const [x, y] of [[349, 167], [413, 122], [282, 115]]) {
      ctx.strokeStyle = d;
      ctx.lineWidth = 7;
      ctx.stroke(new Path2D(`M${x - 25} ${y} q17 -3 25 10 q8 -16 28 -18`));
    }
  } else if (look === 'dusk') {
    const gradient = ctx.createLinearGradient(0, 0, 0, 630);
    gradient.addColorStop(0, paper);
    gradient.addColorStop(1, '#542878');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1000, 630);
    for (let i = 0; i < 12; i++) {
      ctx.lineWidth = 7;
      ctx.strokeStyle = i < 5 ? c : a;
      ctx.beginPath();
      ctx.arc(300, 460, 105 + i * 19, Math.PI, tau);
      ctx.lineTo(405 + i * 19, 650);
      ctx.stroke();
    }
    disc(ctx, 720, 235, 150, b);
    disc(ctx, 720, 235, 95, d);
    for (let i = 0; i < 9; i++) {
      path(i % 2 ? a : c, `M610 ${535 - i * 9} L1000 ${354 - i * 9} v10 L610 ${545 - i * 9}Z`);
    }
    disc(ctx, 222, 347, 25, d);
    disc(ctx, 810, 512, 38, b);
  } else if (look === 'grove') {
    disc(ctx, 340, 216, 157, a);
    path(b, 'M534 630 V255 A190 190 0 0 1 914 255 V630Z');
    path('#e6aa7a', 'M0 500 Q180 302 427 449 T1000 364 V630 H0Z');
    for (const [x, y, angle, color] of [[88, 681, -.21, c], [235, 675, .47, d], [793, 755, -.35, c], [851, 714, .32, d]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.fillRect(-4, -504, 9, 560);
      for (let i = 0; i < 7; i++) {
        ctx.save();
        ctx.translate(0, -80 - i * 61);
        ctx.scale(i % 2 ? -1 : 1, 1);
        path(color, 'M0 0 Q-3 -117 143 -138 Q149 -25 0 0Z');
        ctx.restore();
      }
      ctx.restore();
    }
  } else if (look === 'press') {
    const inks = [a, b, d, c, a, b, c, d, a, b, c, a, d, c, b];
    for (let i = 0; i < 15; i++) {
      ctx.save();
      ctx.translate(100 + i % 5 * 200, 105 + Math.floor(i / 5) * 210);
      ctx.rotate(Math.PI * (i % 4) / 2);
      if (i % 3 === 0) {
        disc(ctx, 0, 0, 97, inks[i]);
        disc(ctx, 0, 0, 40, paper);
      } else if (i % 3 === 1) {
        path(inks[i], 'M-100 100 V-100 H100Z');
      } else {
        path(inks[i], 'M-100 100 V0 A100 100 0 0 1 100 0 V100Z');
      }
      ctx.restore();
    }
  } else {
    disc(ctx, 765, 150, 94, a);
    path(b, 'M0 486 Q182 185 470 489 L834 282 Q930 236 1000 277 V630 H0Z');
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.lineWidth = 22;
      ctx.strokeStyle = i < 3 ? c : a;
      ctx.moveTo(60 + i * 38, 633);
      ctx.arc(311, 331, 251 - i * 38, Math.PI, tau);
      ctx.lineTo(562 - i * 38, 633);
      ctx.stroke();
    }
    path(d, 'M377 635 C583 601 722 320 1000 433 V640Z');
    path(paper, 'M678 635 Q870 482 1000 535 V635Z');
  }
  prints.set(look, grain(ctx, 19));
  return ctx.canvas;
}

export function miniature(sunset) {
  const ctx = sheet(360, 420, sunset ? '#fa9963' : '#a5dee0');
  disc(ctx, sunset ? 172 : 273, 130, sunset ? 103 : 50, '#ffe4a3');
  const shapes = sunset ? [
    ['#dc4251', 'M0 170 Q84 136 183 197 T360 201 V420 H0Z'],
    ['#97295b', 'M0 253 Q139 281 227 199 T360 153 V420 H0Z'],
    ['#36265e', 'M0 249 Q140 214 292 318 L360 341 V420 H0Z']
  ] : [
    ['#56889a', 'M0 240 111 50 210 217 264 155 360 273 V420 H0Z'],
    ['#fff3da', 'M61 136 111 50 161 134 113 109 97 133 87 110Z'],
    ['#184758', 'M0 154 95 228 148 216 246 274 360 191 V420 H0Z'],
    ['#57aea8', 'M0 284 H360 V420 H0Z']
  ];
  for (const [fill, path] of shapes) {
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(path));
  }
  ctx.fillStyle = '#ffeac4';
  for (let i = 0; i < 6; i++) {
    const w = 80 - i * 9;
    ctx.fillRect((sunset ? 160 : 267) - w / 2 + i % 2 * 15, 307 + i * 14, w, 4);
  }
  return grain(ctx, 13);
}

export function marquee() {
  const ctx = sheet(600, 140, '#ffe49b');
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#f45d3d', '#ed9541', '#249387'][i];
      ctx.fillRect(sign > 0 ? 450 : 0, 30 + i * 29, 150, 21);
    }
  }
  ctx.textAlign = 'center';
  ctx.font = '1000 134px system-ui';
  ctx.fillStyle = '#184554';
  ctx.fillText('PEG', 300, 117, 251);
  return ctx.canvas;
}

export function planks() {
  const ctx = sheet(1536, 1280, '#c39f7d');
  const rng = random(749);
  for (let y = 0; y < 1280; y += 64) {
    for (let x = -Math.round(rng() * 482); x < 1536; x += 485) {
      ctx.fillStyle = `hsl(${32 + rng() * 6} 47% ${73 + rng() * 10}%)`;
      ctx.fillRect(x, y, 484, 63);
      for (let j = 0; j < 56; j++) {
        ctx.fillStyle = rng() > .5 ? '#fff8e822' : '#875c3312';
        ctx.fillRect(x + rng() * 170, y + rng() * 60, rng() * 301, .8 + rng());
      }
    }
  }
  return grain(ctx, 8);
}

export function timber() {
  const ctx = sheet(768, 384, '#fbf8f2');
  const rng = random(184);
  for (let i = 0; i < 560; i++) {
    const y = rng() * 384;
    ctx.strokeStyle = `rgba(106,55,22,${rng() * .12})`;
    ctx.lineWidth = rng() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(230, y + rng() * 14, 450, y - rng() * 15, 768, y);
    ctx.stroke();
  }
  return grain(ctx, 11);
}

let coat;
export function shortFur() {
  if (coat) return coat;
  const ctx = sheet(512, 512, '#bcbcbc');
  const rng = random(193);
  ctx.lineCap = 'round';
  for (let i = 0; i < 10500; i++) {
    const x = rng() * 512, y = rng() * 512;
    const slope = .32 * Math.sin(x * .073 + y * .04) + rng() * .42 - .21;
    ctx.strokeStyle = rng() < .54 ? '#ffffff83' : '#19191960';
    ctx.lineWidth = .5 + rng();
    ctx.beginPath();
    for (let j = 0; j < 3; j++) {
      const u = x + rng() * 5, v = y + rng() * 7, length = 3 + rng() * 10;
      ctx.moveTo(u, v);
      ctx.lineTo(u + slope * length + rng() * 2 - 1, v - length);
    }
    ctx.stroke();
  }
  coat = grain(ctx, 30);
  return coat;
}

export function carpet(theme) {
  const ctx = sheet(990, 726, theme.rug);
  const rng = random(491);
  for (let i = 0; i < 1050; i++) {
    ctx.fillStyle = i % 2 ? '#fff6ee26' : '#5d49361c';
    ctx.fillRect(i * .96, 0, .75, 726);
    ctx.fillRect(0, i * .72, 990, .65);
  }
  ctx.lineWidth = 4;
  for (const gap of [21, 29, 49]) {
    ctx.strokeStyle = gap === 49 ? theme.fabric : '#fff1d8';
    ctx.strokeRect(gap, gap, 990 - gap * 2, 726 - gap * 2);
  }
  ctx.globalAlpha = .24;
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = rng() < .45 ? '#fff9d5' : theme.fabric;
    const y = 82 + 33 * i;
    for (let j = 0; j < 19; j++) ctx.fillRect(78 + j * 45, y, 20, 4);
  }
  return grain(ctx, 30);
}

export function display(look) {
  const ctx = sheet(640, 360, '#1d2332');
  ctx.drawImage(artwork(look), 145, 18, 342, 214);
  const colors = looks[look].swatches;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = colors[i % 5];
    ctx.fillRect(20, 28 + i * 24, i % 2 ? 61 : 89, 8);
    ctx.fillRect(510, 29 + i * 24, 20 + (i * 27) % 92, 10);
    ctx.fillRect(22 + i * 74, 263 + (i % 3) * 26, 70, 22);
  }
  ctx.fillStyle = '#dedfe6';
  ctx.fillRect(378, 244, 2, 105);
  return ctx.canvas;
}

export function sky() {
  const ctx = sheet(512, 512);
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, '#a6d7eb');
  gradient.addColorStop(.74, '#fff7d9');
  gradient.addColorStop(1, '#d5dcb8');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  const rng = random(514);
  for (let i = 0; i < 31; i++) {
    ctx.fillStyle = i % 2 ? '#bbcdc6' : '#d5dad1';
    ctx.fillRect(i * 19 - 21, 300 + rng() * 90, 38, 260);
  }
  for (let i = 0; i < 22; i++) {
    disc(ctx, i * 23, 480 - rng() * 50, 54 + rng() * 44, i % 2 ? '#8ca687' : '#abc09a');
  }
  return ctx.canvas;
}

export function softSpot() {
  const ctx = sheet(256, 256);
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, '#fffffffe');
  gradient.addColorStop(.45, '#ffffffad');
  gradient.addColorStop(1, '#ffffff00');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return ctx.canvas;
}

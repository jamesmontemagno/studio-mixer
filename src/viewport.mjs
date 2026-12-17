import * as T from 'three';
import {
  clamp, fixtureHeight, gear, isFixture, meter, nearestWall, objects, onWall, pose, radians, slotPose, snaps, snapToWall,
  turn, wrap
} from './model.mjs';
import { freeSlots, ideas, slots } from './ideas.mjs';
import { StudioSet } from './set.mjs';

const unit = (x, y, z) => new T.Vector3(x, y, z);
const floor = new T.Plane(unit(0, 1, 0), 0);
const rear = new T.Plane(unit(0, 0, 1), -7);

export class Viewport {
  constructor(surface, project, handlers) {
    this.surface = surface;
    this.handlers = handlers;
    this.canvas = surface.querySelector('#scene');
    this.overlay = surface.querySelector('#overlay');
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.world = new T.Scene();
    this.parallel = new T.OrthographicCamera(-1, 1, 1, -1, .2, 5000);
    this.lens = new T.PerspectiveCamera(50, 1, 1, 3800);
    this.ray = new T.Raycaster();
    this.mode = 'room';
    this.subject = true;
    this.guides = { room: false, plan: true, camera: false, walk: false };
    this.keys = new Set();
    this.sync(project);
    this.home();
    this.listen();
    new ResizeObserver(() => this.resize()).observe(surface);
    this.resize();
  }

  sync(project) {
    const replace = !this.set || this.set.look !== project.look
      || Object.keys(project.room).some(key => this.set.room[key] !== project.room[key]);
    this.project = project;
    if (this.located && this.located !== this.selected) this.home();
    if (replace) {
      if (this.set) {
        this.world.remove(this.set.root);
        this.set.dispose();
      }
      this.set = new StudioSet(project);
      this.world.add(this.set.root);
    } else {
      this.set.update(project);
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.request();
  }

  modeTo(mode) {
    this.keys.clear();
    this.mode = mode;
    this.surface.dataset.view = mode;
    this.renderer.shadowMap.needsUpdate = true;
    this.home();
    this.resize();
  }

  home() {
    const { width, depth } = this.project.room;
    this.located = null;
    this.zoom = 1;
    this.shift = { x: 0, y: 0 };
    this.angle = 32 * radians;
    this.elevation = 32 * radians;
    this.walk = { x: width * .82, z: depth * .84, y: 166, heading: .58, pitch: -.13 };
    this.request();
  }

  resize() {
    let width = this.surface.clientWidth, height = this.surface.clientHeight;
    if (width < 1 || height < 1) return;
    const gap = 12;
    if (this.mode === 'camera') {
      const available = this.surface.dataset.live === 'split' ? (width - 24 - gap) / 2 : width - 24;
      width = Math.floor(Math.min(available, (height - 10) * 16 / 9) / 16) * 16;
      height = width * 9 / 16;
    }
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.surface.style.setProperty('--frame-width', `${this.width}px`);
    this.surface.style.setProperty('--frame-height', `${this.height}px`);
    this.surface.style.setProperty('--frame-gap', `${gap}px`);
    const scale = Math.min(2, Math.max(window.devicePixelRatio, 1));
    this.renderer.setPixelRatio(scale);
    this.renderer.setSize(this.width, this.height);
    this.overlay.width = this.canvas.width;
    this.overlay.height = this.canvas.height;
    this.overlay.style.width = `${this.width}px`;
    this.overlay.style.height = `${this.height}px`;
    this.request();
  }

  adjustZoom(factor) {
    this.zoom = clamp(this.zoom * factor, .65, 10);
    this.request();
  }

  locate(id) {
    const p = pose(this.project, id), spec = ideas[id];
    this.located = id;
    this.angle = .19;
    this.elevation = p.slot && (slots[p.slot].host === 'stacker' || slots[p.slot].height < 25) ? .1 : .32;
    const view = this.viewpoint();
    const fit = Math.min((view.right - view.left) / (spec.width + spec.depth * .3),
      (view.top - view.bottom) / (spec.height + spec.depth * .4));
    this.zoom = clamp(50 * fit / p.size, 1, 10);
    this.viewpoint().updateMatrixWorld();
    const center = unit(p.x, p.y + (onWall(id) ? 0 : spec.height * p.size / 200), p.z).project(view);
    this.shift = { x: -center.x * this.width / 2, y: center.y * this.height / 2 };
    this.request();
  }

  // Photograph the real models together in one offscreen pass, with no extra WebGL contexts.
  portraits(cards) {
    const scene = new T.Scene();
    const key = new T.DirectionalLight('#fff6e6', 2.25);
    key.position.set(-3, 5, 4);
    scene.add(new T.HemisphereLight('#fffcf7', '#e3d9df', 1.95), key);
    const cols = 5, { width: w, height: h } = cards[0].querySelector('canvas');
    const width = w * cols, height = h * Math.ceil(cards.length / cols);
    const camera = new T.OrthographicCamera(0, width, height, 0, 1, 1600);
    camera.position.z = 800;
    const target = new T.WebGLRenderTarget(width, height, { samples: 4, colorSpace: T.SRGBColorSpace });
    const sheet = document.createElement('canvas');
    sheet.width = width;
    sheet.height = height;
    const ctx = sheet.getContext('2d'), pixels = ctx.createImageData(width, height);
    const borrowed = [];
    try {
      cards.forEach((card, i) => {
        const id = card.dataset.idea, model = this.set.prop(id);
        const stand = new T.Group();
        borrowed.push([model.parent, model]);
        stand.add(model);
        stand.rotation.set(onWall(id) ? .12 : .23, onWall(id) ? -.24 : -.41, 0);
        const box = new T.Box3().setFromObject(stand), size = box.getSize(unit());
        const scale = Math.min((w - 48) / size.x, (h - 24) / size.y);
        stand.scale.setScalar(scale);
        stand.position.set((i % cols + .5) * w, (Math.floor(i / cols) + .5) * h, 0)
          .sub(box.getCenter(unit()).multiplyScalar(scale));
        scene.add(stand);
      });
      this.renderer.setRenderTarget(target);
      this.renderer.render(scene, camera);
      this.renderer.readRenderTargetPixels(target, 0, 0, width, height, new Uint8Array(pixels.data.buffer));
    } finally {
      this.renderer.setRenderTarget(null);
      target.dispose();
      for (const [parent, model] of borrowed) parent.add(model);
    }
    ctx.putImageData(pixels, 0, 0);
    cards.forEach((card, i) => {
      const thumb = card.querySelector('canvas').getContext('2d');
      thumb.setTransform(1, 0, 0, -1, 0, h);
      thumb.drawImage(sheet, i % cols * w, Math.floor(i / cols) * h, w, h, 0, 0, w, h);
    });
  }

  request() {
    if (!this.frame) this.frame = requestAnimationFrame(time => {
      this.frame = null;
      if (this.keys.size && this.mode === 'walk') this.move(time);
      this.render();
    });
  }

  viewpoint() {
    const { width: w, depth: d, height: h } = this.project.room;
    const { mode, angle, elevation } = this;
    if (mode === 'camera' || mode === 'walk') {
      const lens = this.lens;
      lens.aspect = this.width / this.height;
      if (mode === 'camera') {
        const { camera, heading, pitch, vertical } = meter(this.project);
        lens.fov = vertical;
        lens.position.set(camera.x, camera.y, camera.z);
        lens.rotation.set(-pitch * radians, heading * radians, camera.rot * radians, 'YXZ');
      } else {
        const p = this.walk;
        lens.fov = 66;
        lens.position.set(clamp(p.x, 12, w - 12), p.y, clamp(p.z, 12, d - 12));
        lens.rotation.set(p.pitch, p.heading, 0, 'YXZ');
      }
      lens.updateProjectionMatrix();
      return lens;
    }
    const plan = mode === 'plan', view = this.parallel;
    const s = Math.sin(angle), c = Math.cos(angle);
    const across = plan ? w + 55 : (w + 22) * Math.abs(c) + (d + 22) * Math.abs(s);
    const tall = plan ? d + 55 : (h + 22) * Math.cos(elevation)
      + ((w + 22) * Math.abs(s) + (d + 22) * Math.abs(c)) * Math.sin(elevation);
    const scale = Math.min(this.width / across, this.height / tall) * .925 * this.zoom;
    const { x, y } = this.shift;
    view.left = (-this.width / 2 - x) / scale;
    view.right = (this.width / 2 - x) / scale;
    view.top = (this.height / 2 + y) / scale;
    view.bottom = (-this.height / 2 + y) / scale;
    const aim = unit(w / 2, (h - 20) / 2, d / 2);
    if (plan) {
      view.up.set(0, 0, -1);
      view.position.set(w / 2, 1800, d / 2);
    } else {
      view.up.copy(T.Object3D.DEFAULT_UP);
      view.position.set(s * Math.cos(elevation), Math.sin(elevation), c * Math.cos(elevation))
        .multiplyScalar(1800).add(aim);
    }
    view.lookAt(aim);
    view.updateProjectionMatrix();
    return view;
  }

  render() {
    if (!this.width || !this.height) return;
    const { mode, angle, project } = this;
    const quadrant = Math.floor(angle / (Math.PI / 2));
    if (this.quadrant !== quadrant) this.renderer.shadowMap.needsUpdate = true;
    this.quadrant = quadrant;
    this.set.cut(mode, angle, this.subject, project);
    this.camera = this.viewpoint();
    this.renderer.render(this.world, this.camera);
    this.drawOverlay();
  }

  drawOverlay() {
    const { overlay, width: w, height: h, mode, project } = this;
    const ctx = overlay.getContext('2d');
    ctx.setTransform(overlay.width / w, 0, 0, overlay.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.grip = null;
    this.rotor = null;
    const guides = this.guides[mode];
    const screen = (x, y, z) => {
      const p = unit(x, y, z).project(this.camera);
      return [(p.x + 1) * w / 2, (1 - p.y) * h / 2];
    };
    function path(points, color, lineWidth = 1.5, fill = '') {
      ctx.beginPath();
      points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    }
    function tag([x, y], text, color = '#222729') {
      ctx.font = '600 12px system-ui';
      const size = ctx.measureText(text).width + 18;
      x = clamp(x, size / 2 + 4, w - size / 2 - 4);
      y = clamp(y, 14, h - 14);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x - size / 2, y - 12, size, 24, 7);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'white';
      ctx.fillText(text, x, y + 4);
      return { x, y, width: size };
    }
    if (mode === 'camera' || mode === 'walk') {
      if (guides) {
        for (const f of [1 / 3, 2 / 3]) {
          path([[f * w, 0], [f * w, h]], '#ffffffb8', 1);
          path([[0, f * h], [w, f * h]], '#ffffffb8', 1);
        }
        path([[w / 2 - 9, h / 2], [w / 2 + 9, h / 2]], '#ff7135', 2);
        path([[w / 2, h / 2 - 9], [w / 2, h / 2 + 9]], '#ff7135', 2);
      }
      return;
    }
    const top = mode === 'plan';
    if (guides) {
      const { eye, camera, heading, horizontal, key, fill } = meter(project);
      const point = p => screen(p.x, p.y, p.z);
      const apex = point(camera);
      const ends = [-1, 1].map(sign => {
        const rad = (heading + sign * horizontal / 2) * radians;
        const len = Math.min(camera.z / Math.max(.01, Math.cos(rad)),
          (Math.sin(rad) > 0 ? camera.x : project.room.width - camera.x) / Math.max(.01, Math.abs(Math.sin(rad))));
        return screen(camera.x - Math.sin(rad) * len, eye.y, camera.z - Math.cos(rad) * len);
      });
      path([apex, ...ends, apex], '#183f5e99', 1.3, '#367dbb20');
      ctx.setLineDash([5, 4]);
      path([point(eye), apex], '#183f5e');
      for (const [id, name, stats] of [['softA', 'Key', key], ['softB', 'Fill', fill]]) {
        const p = pose(project, id);
        if (!p.on) continue;
        const xy = point(p);
        path([point(eye), xy], '#945218', 2);
        tag([xy[0], xy[1] + 22], `${name} ${Math.round(Math.abs(stats.azimuth))}°`, '#794b22');
      }
      ctx.setLineDash([]);
      const [ex, ey] = point(eye);
      ctx.beginPath();
      ctx.arc(ex, ey, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff5e28';
      ctx.fill();
      if (top) {
        tag(screen(project.room.width / 2, 0, -30), `${project.room.width} cm`);
        tag(screen(-34, 0, project.room.depth / 2), `${project.room.depth} cm`);
      }
    }
    const id = this.selected;
    if (!id || !this.set.items[id]?.visible) return;
    const p = pose(project, id);
    const width = (p.width ?? objects[id].width) * (p.size ?? 100) / 100;
    const depth = (p.depth ?? objects[id].depth) * (p.size ?? 100) / 100;
    const wall = onWall(id);
    const pts = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]) {
      const x = i * (width / 2 + 3), z = j * (depth / 2 + 3);
      const rot = gear.includes(id) && id !== 'seat' ? 0 : p.rot;
      if (isFixture(id)) {
        // Fixtures outline their face on the wall, or their footprint from above.
        const height = fixtureHeight(project, id), middle = objects[id].floor ? height / 2 : p.y;
        const offset = turn(x, depth / 2 + (top ? z : 0), rot);
        pts.push(screen(p.x + offset.x, top ? 2 : middle + j * (height / 2 + 3), p.z + offset.z));
      } else if (wall) {
        const offset = turn(x, j * (objects[id].height * p.size / 200 + 3), -rot);
        pts.push(screen(p.x + offset.x, p.y + offset.z, p.z + (top ? z : depth / 2)));
      } else {
        const offset = turn(x, z, rot);
        pts.push(screen(p.x + offset.x, p.y + 2, p.z + offset.z));
      }
    }
    path(pts, '#fffef8', 4.5);
    path(pts, '#fd5523', 2.3, '#ff66280c');
    if (!gear.includes(id) && !wall && !isFixture(id) && !project.items[id].slot) {
      const tip = turn(0, depth / 2 + 34, p.rot);
      const center = screen(p.x, p.y + 2, p.z), handle = screen(p.x + tip.x, p.y + 2, p.z + tip.z);
      ctx.setLineDash([4, 3]);
      path([center, handle], '#fd5523', 1.5);
      ctx.setLineDash([]);
      const [hx, hy] = handle;
      ctx.beginPath();
      ctx.arc(hx, hy, 11, 0, 2 * Math.PI);
      ctx.fillStyle = '#fffef8';
      ctx.fill();
      ctx.strokeStyle = '#fd5523';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx, hy, 5.5, -.35 * Math.PI, 1.25 * Math.PI);
      ctx.stroke();
      path([[hx + 5.6, hy - 6.5], [hx + 4.7, hy - 2.1], [hx + .6, hy - 3.6]], '#fd5523', 2);
      this.rotor = { x: hx, y: hy };
    }
    if (this.drop) {
      for (const point of this.drop.points) {
        const active = point.key === this.drop.key;
        ctx.beginPath();
        ctx.arc(point.x, point.y, active ? 8 : 4, 0, 2 * Math.PI);
        ctx.fillStyle = active ? '#ff642c' : '#186860';
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    if (ideas[id]) {
      const [x, y] = screen(p.x, p.y + objects[id].height * p.size / (onWall(id) ? 200 : 100), p.z);
      this.grip = tag([x, (top ? Math.min(...pts.map(pt => pt[1])) : y) - 19],
        this.drop?.key ? slots[this.drop.key].label : objects[id].name);
    } else if (!top || !guides) tag([pts[0][0], pts[0][1] - 19], objects[id].name);
  }

  dropTargets(id, x, y, z) {
    const aim = unit(x, y, z).project(this.camera);
    const points = [];
    for (const key of freeSlots(this.project, id)) {
      if (!this.set.items[slots[key].host].visible) continue;
      const p = slotPose(this.project, key);
      const q = unit(p.x, p.y, p.z).project(this.camera);
      const distance = Math.hypot((aim.x - q.x) * this.width / 2, (aim.y - q.y) * this.height / 2);
      points.push({ key, x: (1 + q.x) * this.width / 2, y: (1 - q.y) * this.height / 2,
        distance: Math.round(distance * 100) / 100, rise: Math.abs(p.y - y) });
    }
    // In Plan every row of the bookcase projects to the same point.
    points.sort((a, b) => a.distance - b.distance || a.rise - b.rise);
    return { points, key: points[0]?.distance < 16 ? points[0].key : null };
  }

  rayAt(event) {
    const box = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new T.Vector2((event.clientX - box.left) / box.width * 2 - 1,
      1 - (event.clientY - box.top) / box.height * 2), this.camera);
    return this.ray;
  }

  pick(event) {
    if (this.grip && ideas[this.selected]) {
      const rect = this.canvas.getBoundingClientRect();
      if (Math.abs(event.clientX - rect.left - this.grip.x) <= this.grip.width / 2
        && Math.abs(event.clientY - rect.top - this.grip.y) <= 14) return this.selected;
    }
    const hits = this.rayAt(event).intersectObject(this.set.root);
    let first = null;
    for (const hit of hits) {
      let id, skip = hit.object.userData.pass;
      for (let part = hit.object; part; part = part.parent) {
        if (!part.visible) { skip = true; break; }
        if (part.userData.id) id = part.userData.id;
      }
      if (skip || !id) continue;
      if (id === this.selected && ideas[id]) return id;
      first ??= id;
    }
    return first;
  }

  listen() {
    const el = this.canvas;
    const touches = new Map();
    let action, pinch;
    const separation = () => {
      const [a, b] = [...touches.values()];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      if (!this.camera) return;
      el.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, e);
      if (touches.size > 1) {
        this.drop = null;
        if (action?.moving) this.handlers.end();
        action = null;
        pinch = separation();
        return;
      }
      const pan = e.shiftKey || e.button === 2;
      const box = el.getBoundingClientRect();
      const spin = !pan && !!this.rotor
        && Math.hypot(e.clientX - box.left - this.rotor.x, e.clientY - box.top - this.rotor.y) <= 16;
      const id = pan ? null : spin ? this.selected : this.pick(e);
      const editing = ['room', 'plan'].includes(this.mode);
      const part = id && pose(this.project, id);
      let plane = floor;
      if (spin) plane = new T.Plane(unit(0, 1, 0), -(part.y + 2));
      else if (id && isFixture(id)) {
        const middle = objects[id].floor ? fixtureHeight(this.project, id) / 2 : part.y;
        plane = new T.Plane(unit(0, 1, 0), -middle);
      } else if (id && onWall(id) && this.mode === 'room') plane = rear;
      const start = id && editing && this.rayAt(e).ray.intersectPlane(plane, unit());
      action = { x: e.clientX, y: e.clientY, pan, id, plane, start, spin, part, source: this.project.items[id] };
    });
    el.addEventListener('pointermove', e => {
      if (!touches.has(e.pointerId)) {
        if (this.rotor && e.pointerType === 'mouse') {
          const box = el.getBoundingClientRect();
          el.style.cursor = Math.hypot(e.clientX - box.left - this.rotor.x, e.clientY - box.top - this.rotor.y) <= 16
            ? 'grab' : '';
        }
        return;
      }
      touches.set(e.pointerId, e);
      if (touches.size === 2 && ['room', 'plan'].includes(this.mode)) {
        const next = separation();
        this.adjustZoom(next / Math.max(pinch, 1));
        pinch = next;
        return;
      }
      if (!action) return;
      const dx = e.clientX - action.x, dy = e.clientY - action.y;
      if (!action.drag && Math.hypot(dx, dy) < 4) return;
      action.drag = true;
      if (this.mode === 'camera') return;
      if (action.start) {
        const current = this.rayAt(e).ray.intersectPlane(action.plane, unit());
        if (!current) return;
        if (!action.moving) {
          this.handlers.select(action.id);
          this.handlers.begin();
          action.moving = true;
        }
        const delta = current.sub(action.start);
        if (action.spin) {
          const rot = Math.atan2(current.x + action.start.x - action.part.x, current.z + action.start.z - action.part.z) / radians;
          this.handlers.drag(action.id, { rot: wrap(e.shiftKey ? rot : Math.round(rot / 15) * 15) });
          return;
        }
        if (isFixture(action.id)) {
          this.handlers.drag(action.id, nearestWall(this.project.room, action.part.x + delta.x, action.part.z + delta.z));
          return;
        }
        let patch = { x: action.part.x + delta.x };
        if (action.plane === rear) patch.y = action.part.y + delta.y;
        else if (!onWall(action.id)) patch.z = action.part.z + delta.z;
        if (gear.includes(action.id)) {
          const offset = turn(delta.x, delta.z, -this.project.items.station.rot);
          patch.x = action.source.x + offset.x;
          patch.z = action.source.z + offset.z;
        }
        // Snapping is recomputed from the starting turn so pulling away from a wall restores it.
        if (snaps(action.id)) {
          patch.rot = action.part.rot;
          if (!e.altKey) patch = snapToWall(this.project, action.id, patch);
        }
        if (ideas[action.id]?.kind === 'shelf') {
          this.drop = this.dropTargets(action.id, patch.x, action.part.y, patch.z);
        }
        this.handlers.drag(action.id, patch);
        return;
      }
      action.x = e.clientX;
      action.y = e.clientY;
      if (this.mode === 'walk') {
        this.walk.heading -= dx * .005;
        this.walk.pitch = clamp(this.walk.pitch - dy * .005, -1.3, 1.3);
      } else if (action.pan || this.mode === 'plan') {
        this.shift.x += dx;
        this.shift.y += dy;
      } else {
        this.angle -= dx * .008;
        this.elevation = clamp(this.elevation + dy * .006, .07, 1.48);
      }
      this.request();
    });
    const finish = e => {
      touches.delete(e.pointerId);
      if (action?.moving) {
        const key = this.drop?.key;
        this.drop = null;
        this.handlers.end(action.id, e.type === 'pointerup' ? key : null, action.source);
      } else if (action?.id && !action.drag && e.type === 'pointerup') this.handlers.select(action.id);
      action = null;
    };
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    el.addEventListener('wheel', e => {
      if (!['room', 'plan'].includes(this.mode)) return;
      e.preventDefault();
      this.adjustZoom(Math.exp(-e.deltaY * .001));
    }, { passive: false });
    window.addEventListener('blur', () => this.keys.clear());
  }

  walkKey(key, down) {
    if (down && this.mode === 'walk') {
      if (!this.keys.size) this.lastMove = performance.now();
      this.keys.add(key);
      this.request();
    } else this.keys.delete(key);
  }

  move(time) {
    const direction = (a, b) => Number(this.keys.has(a)) - Number(this.keys.has(b));
    const dt = clamp((time - this.lastMove) / 1000, 0, .07);
    this.lastMove = time;
    const p = this.walk, room = this.project.room;
    const forward = direction('w', 's') * dt * 155, side = direction('d', 'a') * dt * 155;
    const c = Math.cos(p.heading), s = Math.sin(p.heading);
    p.x = clamp(p.x - s * forward + c * side, 12, room.width - 12);
    p.z = clamp(p.z - c * forward - s * side, 12, room.depth - 12);
    p.y = clamp(p.y + direction('e', 'q') * dt * 105, 38, room.height - 18);
    this.request();
  }

  async image() {
    this.render();
    const copy = document.createElement('canvas');
    copy.width = this.canvas.width;
    copy.height = this.canvas.height;
    const ctx = copy.getContext('2d');
    ctx.fillStyle = '#eeede9';
    ctx.fillRect(0, 0, copy.width, copy.height);
    ctx.drawImage(this.canvas, 0, 0);
    return new Promise((resolve, reject) => copy.toBlob(blob =>
      blob ? resolve(blob) : reject(Error('The image could not be created.')), 'image/png'));
  }
}

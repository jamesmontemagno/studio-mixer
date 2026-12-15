import * as T from 'three';
import { clamp, meter, objects, pose, radians } from './model.mjs';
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
    if (this.mode === 'camera') {
      width = Math.min(width - 24, (height - 10) * 16 / 9);
      height = width * 9 / 16;
    }
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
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
    this.zoom = clamp(this.zoom * factor, .65, 3.5);
    this.request();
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
        lens.rotation.set(-pitch * radians, heading * radians, 0, 'YXZ');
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
    if (!id || !this.set.items[id].visible) return;
    const p = pose(project, id);
    const width = (p.width ?? objects[id].width) * (p.size ?? 100) / 100;
    const depth = (p.depth ?? objects[id].depth) * (p.size ?? 100) / 100;
    const pts = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]) {
      const angle = (p.rot ?? 0) * radians;
      const x = i * (width / 2 + 3), z = j * (depth / 2 + 3);
      pts.push(id === 'printSet' && !top
        ? screen(p.x + x, p.y + j * (56 * p.size / 100 + 3), 10)
        : screen(p.x + x * Math.cos(angle) + z * Math.sin(angle), p.y + 2, (p.z ?? 7) + z * Math.cos(angle) - x * Math.sin(angle)));
    }
    path(pts, '#fffef8', 4.5);
    path(pts, '#fd5523', 2.3, '#ff66280c');
    if (!top || !guides) tag([pts[0][0], pts[0][1] - 19], objects[id].name);
  }

  rayAt(event) {
    const box = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new T.Vector2((event.clientX - box.left) / box.width * 2 - 1,
      1 - (event.clientY - box.top) / box.height * 2), this.camera);
    return this.ray;
  }

  pick(event) {
    const hits = this.rayAt(event).intersectObject(this.set.root);
    for (const hit of hits) {
      let id, skip = hit.object.userData.pass;
      for (let part = hit.object; part; part = part.parent) {
        if (!part.visible) { skip = true; break; }
        if (part.userData.id) id = part.userData.id;
      }
      if (!skip && id) return id;
    }
    return null;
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
      if (this.mode === 'camera' || !this.camera) return;
      el.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, e);
      if (touches.size > 1) {
        if (action?.moving) this.handlers.end();
        action = null;
        pinch = separation();
        return;
      }
      const pan = e.shiftKey || e.button === 2;
      const id = pan || this.mode === 'walk' ? null : this.pick(e);
      const movable = id && (this.mode === 'plan' || this.selected === id);
      const plane = id === 'printSet' && this.mode === 'room' ? rear : floor;
      const start = movable && this.rayAt(e).ray.intersectPlane(plane, unit());
      action = { x: e.clientX, y: e.clientY, pan, id, plane, start, part: id && { ...this.project.items[id] } };
    });
    el.addEventListener('pointermove', e => {
      if (!touches.has(e.pointerId)) return;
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
      if (action.start) {
        const current = this.rayAt(e).ray.intersectPlane(action.plane, unit());
        if (!current) return;
        if (!action.moving) {
          this.handlers.select(action.id);
          this.handlers.begin();
          action.moving = true;
        }
        const delta = current.sub(action.start);
        const patch = { x: action.part.x + delta.x };
        if (action.plane === rear) patch.y = action.part.y + delta.y;
        else if ('z' in action.part) patch.z = action.part.z + delta.z;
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
      if (action?.moving) this.handlers.end();
      else if (action?.id && !action.drag && e.type === 'pointerup') this.handlers.select(action.id);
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

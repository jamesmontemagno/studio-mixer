import { Viewport } from './viewport.mjs';
import { icon } from './icons.mjs';
import { LiveCamera } from './live-camera.mjs';
import { angle, buildInspector, distance, fieldBounds, filterIdeas, ideaCards, lookCards, updateInspector } from './inspector.mjs';
import {
  addIdea, clamp, conflicts, gear, isFixture, legacyStorageKeys, lensLimits, limits, meter, mount, newProject, parseProject, place,
  removeIdea, resetItem, resizeRoom, roomLimits, setLook, storageKey, wrap
} from './model.mjs';

const el = id => document.getElementById(id);
const all = selector => document.querySelectorAll(selector);
const action = name => document.querySelector(`[data-do="${name}"]`);
const pressed = (btn, active) => btn.setAttribute('aria-pressed', String(active));
const past = [], future = [];
let project = newProject(), alternate = null, side = 'A', before = null;
let tab = 'looks', chosen = 'station', device = 'optic', view, menu, noticeTimer;
let ideasTop = 0;
let live, liveMode = 'split';
const target = () => tab === 'rig' ? device : chosen;

function notify(message) {
  clearTimeout(noticeTimer);
  el('notice').textContent = message;
  el('notice').hidden = false;
  noticeTimer = setTimeout(() => { el('notice').hidden = true; }, 4000);
}

function storageStatus(available) {
  el('status').textContent = available ? 'Saved on this device' : 'Session only · download to keep';
  el('status').classList.toggle('temporary', !available);
  el('save-note').textContent = available
    ? 'Saved in this browser. Download a layout to take it with you.'
    : 'Local storage is unavailable. Download your layout before closing.';
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(project));
    storageStatus(true);
  } catch {
    if (!el('status').classList.contains('temporary')) notify('Browser storage unavailable. Download a layout to keep your work.');
    storageStatus(false);
  }
}

function restore() {
  try {
    const text = localStorage.getItem(storageKey);
    if (text) {
      project = parseProject(text);
      storageStatus(true);
    } else {
      const legacy = legacyStorageKeys.map(key => localStorage.getItem(key)).find(Boolean);
      if (legacy) project = parseProject(legacy);
      persist();
    }
  } catch {
    storageStatus(false);
    notify('The saved layout could not be loaded. Starting with a temporary studio.');
  }
}

function redraw() {
  const stats = meter(project);
  el('area').textContent = `${project.room.width / 100} × ${project.room.depth / 100} m`;
  el('lens-stat').textContent = `${project.lens.focal} mm`;
  el('distance-stat').textContent = distance(stats.distance);
  el('key-stat').textContent = stats.key.level ? angle(stats.key.azimuth) : 'Off';
  el('fill-stat').textContent = stats.fill.level ? angle(stats.fill.azimuth) : 'Off';
  el('ratio-stat').textContent = stats.ratio ? `${stats.ratio.toFixed(1)} : 1` : '—';
  for (const btn of all('[data-position]')) pressed(btn, (btn.dataset.position === 'stand') === project.raised);
  for (const btn of all('[data-do="undo"]')) btn.disabled = !past.length;
  for (const btn of all('[data-do="redo"]')) btn.disabled = !future.length;
  const issues = conflicts(project);
  el('warning').hidden = !issues.length;
  el('warning').textContent = issues.join(' ');
  el('compare-label').textContent = alternate ? `Layout ${side}` : 'Compare';
  document.querySelector('.compare').classList.toggle('pinned', !!alternate);
  el('compare-note').textContent = alternate
    ? `Viewing ${side}. Download each layout to keep both before reloading or closing this tab.`
    : 'Pin layout A, edit layout B, then switch between the two in this tab.';
  action('pin').hidden = !!alternate;
  action('swap').hidden = action('unpin').hidden = !alternate;
  el('swap-label').textContent = `Switch to layout ${side === 'A' ? 'B' : 'A'}`;
  updateInspector(project, tab, target(), stats);
  view.selected = tab === 'place' || tab === 'rig' ? target() : null;
  view.sync(project);
}

function showPanel(next, item, scroll = true) {
  if (tab === 'ideas') ideasTop = el('inspector').scrollTop;
  tab = next;
  if (item && next === 'place') chosen = item;
  if (item && next === 'rig') device = item;
  if (!project.items[chosen]) {
    chosen = 'station';
    if (tab === 'place') tab = 'ideas';
  }
  if (tab === 'ideas' && !el('idea-list').childElementCount) view.portraits(ideaCards());
  buildInspector(project, tab, target());
  redraw();
  if (scroll) el('inspector').scrollTop = tab === 'ideas' ? ideasTop : 0;
}

function snapshot() {
  return JSON.stringify({ project, alternate, side });
}

function begin() {
  before ??= snapshot();
}

function end(rebuild = false) {
  if (before !== null && before !== snapshot()) {
    past.push(before);
    if (past.length > 60) past.shift();
    future.length = 0;
    persist();
  }
  before = null;
  if (rebuild) showPanel(tab);
  else redraw();
}

function edit(change) {
  begin();
  const previous = project, look = project.look, ids = Object.keys(project.items).join();
  change();
  end(project !== previous || project.look !== look || Object.keys(project.items).join() !== ids || !project.items[chosen]);
}

function history(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  ({ project, alternate, side } = JSON.parse(from.pop()));
  before = null;
  persist();
  showPanel(tab, target(), false);
}

function switchView(mode) {
  if (mode !== 'camera' && view.mode === 'camera') {
    if (menu?.dataset.menu === 'live-menu') closeMenu();
    live.stop();
  }
  view.modeTo(mode);
  for (const btn of all('button[data-view]')) pressed(btn, btn.dataset.view === mode);
  pressed(action('guides'), view.guides[mode]);
  pressed(action('subject'), view.subject);
  el('zoom').hidden = mode === 'camera';
  el('walk-pad').hidden = mode !== 'walk';
  el('lens-tools').hidden = mode !== 'camera';
  const hints = {
    room: ['mouse', 'Drag pieces to move', 'Drag space to orbit'],
    plan: ['move', 'Drag pieces to place', 'Drag floor to pan'],
    camera: ['camera', '16:9', 'Camera preview'],
    walk: ['walk', 'WASD to move', 'Drag to look']
  };
  const [symbol, first, second] = hints[mode];
  el('hint').innerHTML = `${icon(symbol)}${first}<span></span>${second}`;
  el('scene').setAttribute('aria-label', `${mode} view. ${first}. ${second}. Use Place to edit without dragging.`);
}

function showLiveMode() {
  for (const button of all('[data-live-mode]')) pressed(button, button.dataset.liveMode === liveMode);
  el('live-opacity-control').hidden = liveMode !== 'overlay';
  el('live-frame').hidden = !live.active;
  const surface = el('surface');
  const mode = live.active ? liveMode : '';
  if (surface.dataset.live !== mode) {
    surface.dataset.live = mode;
    view.resize();
  }
}

function updateLive(message, pending) {
  const select = el('live-device');
  const previous = live.active ? live.device : select.value;
  select.replaceChildren(new Option('Default camera', ''), ...live.devices.map((camera, i) =>
    new Option(camera.label || `Camera ${i + 1}`, camera.deviceId)));
  if (live.devices.some(camera => camera.deviceId === previous)) select.value = previous;
  select.disabled = !!pending || !live.devices.length;
  el('live-status').textContent = message;
  action('live-start').hidden = live.active || !!pending;
  action('live-stop').hidden = !live.active && !pending;
  showLiveMode();
}

function focusView(enabled) {
  document.body.classList.toggle('focus', enabled);
  pressed(action('expand'), enabled);
  action('expand').innerHTML = icon(enabled ? 'shrink' : 'expand');
  action('expand').title = enabled ? 'Exit focus view (F)' : 'Focus view (F)';
}

function closeMenu() {
  if (!menu) return;
  el(menu.dataset.menu).hidden = true;
  menu.setAttribute('aria-expanded', 'false');
  menu = null;
}

function toggleMenu(button) {
  const same = menu === button;
  closeMenu();
  if (same) return;
  menu = button;
  menu.setAttribute('aria-expanded', 'true');
  el(menu.dataset.menu).hidden = false;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function openFile() {
  const file = el('file').files[0];
  if (!file) return;
  let next;
  try {
    if (file.size > 32000) throw Error('Choose a Studio mixer JSON layout under 32 KB.');
    next = parseProject(await file.text());
  } catch (error) {
    notify(error instanceof SyntaxError ? 'The file is not valid JSON.' : error.message);
    return;
  } finally {
    el('file').value = '';
  }
  edit(() => { project = next; });
  view.home();
  notify('Layout opened. Undo returns to your previous set.');
}

function editDimensions() {
  el('room-fields').innerHTML = Object.entries(roomLimits).map(([key, [min, max]]) =>
    `<div class="row"><label for="room-${key}">${key[0].toUpperCase() + key.slice(1)}
      <small>${min}–${max}</small></label>
      <span class="value"><input type="number" name="${key}" required id="room-${key}" min="${min}" max="${max}"
        value="${project.room[key]}">cm</span></div>`).join('');
  el('space').showModal();
}

const commands = {
  undo: () => history(past, future),
  redo: () => history(future, past),
  'room-size': editDimensions,
  help: () => el('help').showModal(),
  close: () => document.querySelector('dialog[open]').close(),
  reset: () => el('confirm').showModal(),
  'confirm-reset': () => {
    el('confirm').close();
    edit(() => { project = newProject(); });
    showPanel('looks');
    switchView('room');
  },
  restore: () => { edit(() => setLook(project, project.look)); showPanel(tab, target(), false); },
  ideas: () => showPanel('ideas'),
  locate: () => {
    switchView('room');
    view.locate(chosen);
  },
  remove: () => edit(() => removeIdea(project, chosen)),
  'reset-item': () => edit(() => {
    resetItem(project, target());
    if (target() === 'optic') project.lens = newProject().lens;
  }),
  visibility: () => edit(() => place(project, target(), { on: !project.items[target()].on })),
  guides: () => {
    view.guides[view.mode] = !view.guides[view.mode];
    pressed(action('guides'), view.guides[view.mode]);
    view.request();
  },
  expand: () => focusView(!document.body.classList.contains('focus')),
  subject: () => {
    view.subject = !view.subject;
    pressed(action('subject'), view.subject);
    view.sync(project);
  },
  home: () => view.home(),
  in: () => view.adjustZoom(1.18),
  out: () => view.adjustZoom(1 / 1.18),
  'live-start': () => live.start(el('live-device').value),
  'live-stop': () => live.stop(),
  pin: () => {
    edit(() => { alternate = structuredClone(project); side = 'B'; });
    notify('A pinned. Edit B, then use Compare to switch.');
  },
  swap: () => edit(() => {
    [project, alternate] = [alternate, project];
    side = side === 'A' ? 'B' : 'A';
  }),
  unpin: () => edit(() => { alternate = null; side = 'A'; }),
  download: () => download(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), `studio-${project.look}.json`),
  open: () => el('file').click(),
  picture: async () => {
    try {
      const blob = await view.image();
      download(blob, `studio-${project.look}-${view.mode}.png`);
    } catch (error) {
      notify(`Image export failed: ${error.message}`);
    }
  }
};

// R and Shift+R turn the selected piece to the next 15° step.
function rotateSelected(step) {
  const id = view.selected;
  if (!id || isFixture(id) || gear.includes(id) || !limits(project, id).rot) return;
  const rot = project.items[id].rot ?? 0;
  const next = step > 0 ? Math.floor(rot / 15) * 15 + 15 : Math.ceil(rot / 15) * 15 - 15;
  edit(() => place(project, id, { rot: wrap(next) }));
}

function changeField(input) {
  const field = input.dataset.field, id = target();
  const { min, max, offset, value } = fieldBounds(project, id, field);
  if (!Number.isFinite(input.valueAsNumber)) {
    input.value = value;
    notify(`Enter a number between ${min} and ${max}.`);
    return;
  }
  begin();
  const next = clamp(Math.round(input.valueAsNumber), min, max);
  if (input.type === 'number') input.value = next;
  if (Object.hasOwn(lensLimits, field)) project.lens[field] = next;
  else place(project, id, { [field]: next - offset });
  redraw();
}

function bind() {
  document.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button?.dataset.menu) { toggleMenu(button); return; }
    if (!e.target.closest('.popover') || (button && menu?.dataset.menu !== 'live-menu')) closeMenu();
    if (!button) return;
    const data = button.dataset;
    if (data.do) commands[data.do]();
    if (data.view) switchView(data.view);
    if (data.liveMode) { liveMode = data.liveMode; showLiveMode(); }
    if (data.tab) showPanel(data.tab);
    if (data.filter) {
      filterIdeas(project, data.filter === 'placed' && button.getAttribute('aria-pressed') === 'true' ? 'all' : data.filter);
      el('inspector').scrollTop = 0;
    }
    if (data.idea) {
      if (!project.items[data.idea]?.on) edit(() => addIdea(project, data.idea));
      showPanel('place', data.idea);
      if (!e.detail) el('piece').focus({ preventScroll: true });
    }
    if (data.position) edit(() => { project.raised = data.position === 'stand'; });
    if (data.look && data.look !== project.look) edit(() => setLook(project, data.look));
    if (data.rig) showPanel('rig', data.rig);
    if (data.place) showPanel('place', data.place);
  });
  el('dimensions').addEventListener('submit', e => {
    e.preventDefault();
    const room = {};
    for (const [key, value] of new FormData(e.currentTarget)) room[key] = Number(value);
    edit(() => resizeRoom(project, room));
    el('space').close();
    view.home();
  });
  el('file').addEventListener('change', openFile);
  el('live-device').addEventListener('change', e => { if (live.active) live.start(e.target.value); });
  el('live-opacity').addEventListener('input', e => {
    el('surface').style.setProperty('--live-opacity', e.target.valueAsNumber / 100);
    e.target.style.setProperty('--progress', `${e.target.value}%`);
  });
  window.addEventListener('pagehide', () => live.stop());
  el('inspector').addEventListener('input', e => {
    if (e.target.type === 'range') changeField(e.target);
  });
  el('inspector').addEventListener('change', e => {
    if (e.target.id === 'piece') showPanel('place', e.target.value);
    if (e.target.id === 'spot') edit(() => mount(project, chosen, e.target.value));
    if (e.target.id === 'wall') edit(() => place(project, chosen, { wall: e.target.value }));
    if (!e.target.dataset.field) return;
    if (e.target.type === 'number') changeField(e.target);
    end();
  });
  for (const button of all('[data-key]')) {
    button.addEventListener('pointerdown', e => {
      button.setPointerCapture(e.pointerId);
      view.walkKey(button.dataset.key, true);
    });
    button.addEventListener('lostpointercapture', () => view.walkKey(button.dataset.key, false));
  }
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase();
    if (key === 'escape') {
      if (menu) { menu.focus(); closeMenu(); }
      else focusView(false);
      return;
    }
    if (e.target.matches('input,select,textarea') || e.altKey) return;
    if (e.ctrlKey || e.metaKey) {
      if (['z', 'y', 's'].includes(key)) {
        e.preventDefault();
        if (key === 's') commands.download();
        else if (key === 'y' || e.shiftKey) commands.redo();
        else commands.undo();
      }
      return;
    }
    if (view.mode === 'walk' && ['w', 'a', 's', 'd', 'q', 'e'].includes(key)) {
      e.preventDefault();
      view.walkKey(key, true);
      return;
    }
    if (e.repeat) return;
    if (key === 'g') commands.guides();
    if (key === 'f') commands.expand();
    if (key === 'r' && view.mode !== 'walk') rotateSelected(e.shiftKey ? -15 : 15);
    if (key === '?') commands.help();
    if (/^[1-4]$/.test(key)) switchView(['room', 'plan', 'camera', 'walk'][Number(key) - 1]);
  });
  document.addEventListener('keyup', e => view.walkKey(e.key.toLowerCase(), false));
}

function problem(text) {
  el('problem').hidden = false;
  el('problem').textContent = text;
}

function start() {
  for (const node of all('[data-icon]')) node.outerHTML = icon(node.dataset.icon);
  restore();
  lookCards();
  if (!el('scene').getContext('webgl2', { alpha: true, antialias: true })) {
    problem('3D needs WebGL 2. Enable graphics acceleration in a current browser and reopen the file.');
    return;
  }
  el('scene').addEventListener('webglcontextlost', () => problem('Graphics interrupted. Reload the page to restore your studio.'));
  view = new Viewport(el('surface'), project, {
    select: id => showPanel('place', id),
    begin,
    end(id, slot, source) {
      if (slot) mount(project, id, slot, source);
      end();
    },
    drag(id, patch) { place(project, id, patch); redraw(); }
  });
  live = new LiveCamera({ media: navigator.mediaDevices, video: el('live-video'), update: updateLive });
  live.stop();
  bind();
  switchView('room');
  showPanel('looks');
}

start();

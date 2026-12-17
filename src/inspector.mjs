import { gear, isFixture, lensLimits, limits, looks, objects, pose, walls } from './model.mjs';
import { freeSlots, ideas, slots } from './ideas.mjs';
import { artwork } from './surfaces.mjs';
import { icon } from './icons.mjs';

const el = id => document.getElementById(id);
const press = (node, active) => node.setAttribute('aria-pressed', String(active));
export const distance = cm => `${(cm / 100).toFixed(2)} m`;
export const angle = value => `${Math.round(Math.abs(value))}°${Math.abs(value) < .5 ? '' : value < 0 ? ' L' : ' R'}`;
const unit = { rot: '°', pan: '°', tilt: '°', focal: 'mm', power: '%', kelvin: 'K', size: '%' };
const labels = {
  x: 'From left wall', z: 'From backdrop', y: 'Height', rot: 'Rotation', size: 'Scale', along: 'Along wall',
  width: 'Width', depth: 'Depth', travel: 'Standing lift', power: 'Power', kelvin: 'Temperature',
  focal: 'Focal length', pan: 'Pan trim', tilt: 'Tilt trim'
};

export function lookCards() {
  el('look-list').innerHTML = Object.entries(looks).map(([id, look]) =>
    `<button data-look="${id}" class="look" title="${look.description}" aria-label="${look.name}" aria-pressed="false">
      <canvas width="320" height="202" aria-hidden="true"></canvas>
      <span class="look-copy"><strong>${look.name}</strong>
        <span class="swatches" aria-hidden="true">${look.swatches.map(c => `<b style="background:${c}"></b>`).join('')}</span>
      </span><span class="tick">${icon('check')}</span></button>`).join('');
  for (const button of document.querySelectorAll('[data-look]')) {
    button.querySelector('canvas').getContext('2d').drawImage(artwork(button.dataset.look), 0, 0, 320, 202);
  }
}

export function ideaCards() {
  el('idea-title').textContent = `${Object.keys(ideas).length} ideas`;
  el('idea-list').innerHTML = Object.entries(ideas).map(([id, spec]) =>
    `<button data-idea="${id}" class="idea ${spec.kind}">
      <span class="portrait"><canvas width="240" height="156" aria-hidden="true"></canvas></span>
      <strong>${spec.name}</strong><span class="badge" aria-hidden="true"></span>
    </button>`).join('');
  return document.querySelectorAll('[data-idea]');
}

export function filterIdeas(project, filter = document.querySelector('[data-filter][aria-pressed="true"]').dataset.filter) {
  const count = Object.keys(project.items).filter(id => ideas[id]).length;
  el('placed-count').textContent = `${count} placed`;
  el('placed-count').parentElement.disabled = count === 0;
  if (!count && filter === 'placed') filter = 'all';
  for (const button of document.querySelectorAll('[data-filter]')) press(button, button.dataset.filter === filter);
  for (const card of document.querySelectorAll('[data-idea]')) {
    const id = card.dataset.idea, item = project.items[id], spec = ideas[id];
    card.hidden = filter === 'placed' ? !item : filter !== 'all' && filter !== spec.kind;
    const state = !item ? 'add' : item.on ? 'edit' : 'show';
    if (card.dataset.state === state) continue;
    card.dataset.state = state;
    card.querySelector('.badge').innerHTML = icon(!item ? 'plus' : item.on ? 'check' : 'hidden');
    card.title = `${!item ? 'Add' : item.on ? 'Edit' : 'Show'} ${spec.name}`;
    card.setAttribute('aria-label', card.title);
  }
}

export function fieldBounds(project, id, field) {
  const lens = Object.hasOwn(lensLimits, field);
  const [lo, hi] = lens ? lensLimits[field] : limits(project, id)[field];
  const offset = field === 'y' && project.raised && (gear.includes(id) || id === 'station')
    ? project.items.station.travel : 0;
  const item = project.items[id];
  const value = lens ? project.lens[field] : item[field] ?? Math.round(pose(project, id)[field]);
  return { min: Math.ceil(lo) + offset, max: Math.floor(hi) + offset, value: value + offset, offset };
}

function fields(title, names, id) {
  return `<div class="parameters"><h3>${title}</h3>${names.map(field => {
    let label = field === 'y' && id === 'seat' ? 'Eye height' : labels[field];
    if (field === 'rot' && id === 'optic') label = 'Camera roll';
    if (field === 'rot' && ['softA', 'softB'].includes(id)) label = 'Swivel from subject';
    if (gear.includes(id) && field === 'x') label = 'Side position on rig';
    if (gear.includes(id) && field === 'z') label = 'Depth position on rig';
    if (field === 'y' && ideas[id]) label = ideas[id].kind === 'wall' ? 'Center height' : 'Base height';
    if (field === 'y' && isFixture(id)) label = 'Center height';
    return `<div class="field"><div class="row"><label for="value-${field}">${label}</label>
        <span class="value"><input type="number" id="value-${field}" data-field="${field}" step="1">
          ${unit[field] ?? 'cm'}</span></div>
        <input type="range" aria-label="${label} slider" data-field="${field}" step="1"></div>`;
  }).join('')}</div>`;
}

function switches(project, id) {
  return `<div class="row obj-meta">${'on' in project.items[id]
    ? '<button class="toggle" data-do="visibility"></button>'
    : '<p id="summary"></p>'}
    <button data-do="reset-item">${icon('reset')}Reset</button>
    ${ideas[id] ? `<button data-do="remove">${icon('close')}Remove</button>` : ''}</div>`;
}

export function buildInspector(project, tab, id) {
  for (const section of ['looks', 'ideas', 'place', 'rig']) el(section).hidden = section !== tab;
  for (const btn of document.querySelectorAll('[data-tab]')) press(btn, btn.dataset.tab === tab);
  el('place').replaceChildren();
  el('rig').replaceChildren();
  if (tab === 'place') {
    const ranges = limits(project, id);
    const available = keys => keys.filter(key => Object.hasOwn(ranges, key));
    const size = available(['width', 'depth', 'travel', 'size', 'rot']);
    const kind = ideas[id]?.kind;
    const hint = {
      wall: 'Drag along the backdrop in Room.',
      floor: 'Drag across the floor in Room or Plan.',
      shelf: 'Drag to a dot or choose a surface below.'
    };
    const intro = isFixture(id) ? 'Drag along the walls in Room or Plan. Drag toward another wall to move it there.'
      : hint[kind] ?? 'Drag pieces in Room or Plan. Push one against a wall to turn it flush; hold Alt to place freely. R rotates.';
    const options = Object.keys(objects).filter(key => project.items[key]).map(key =>
      `<option value="${key}" ${id === key ? 'selected' : ''}>${objects[key].name}</option>`).join('');
    el('place').innerHTML = `<div class="row"><h2>Place objects</h2>
        <button class="more-ideas" data-do="ideas">${icon('spark')}${kind ? 'More ideas' : 'Add ideas'}</button></div>
      <p class="intro">${intro}</p>
      <div class="row pick-piece"><select id="piece" aria-label="Object to place">${options}</select>
        ${kind ? `<button data-do="locate" title="Zoom to this piece in Room">${icon('fit')}Find</button>` : ''}</div>
      ${switches(project, id)}
      ${isFixture(id) ? `<label class="surface-label" for="wall">Wall</label>
        <select id="wall">${Object.entries(walls).map(([key, name]) => `<option value="${key}">${name}</option>`).join('')}</select>` : ''}
      ${kind === 'shelf' ? `<label class="surface-label" for="spot">Surface</label>
        <select id="spot"><option value="free">Free position</option><option value="floor">Floor</option>
          ${freeSlots(project, id).map(key => `<option value="${key}">${slots[key].label}</option>`).join('')}</select>
        <p class="surface-note">Attached pieces move with the surface. Edit a position to release.</p>` : ''}
      ${fields('Position', available(['along', 'x', 'z', 'y']), id)}
      ${size.length ? fields(id === 'station' ? 'Table setup' : 'Adjust', size, id) : ''}
      ${id === 'station' ? '<p class="info">Moving or rotating the table also moves the chair, camera and lights. Standing lift raises the entire rig.</p>' : ''}
      ${id === 'seat' ? '<p class="info">The chair is tucked away when standing. The eye mark still controls framing.</p>' : ''}
      ${['optic', 'softA', 'softB'].includes(id) ? `<button class="jump" data-rig="${id}">Edit in Rig ${icon('right')}</button>` : ''}
      <button class="jump" data-do="room-size">${icon('frame')}Room dimensions</button>`;
  } else if (tab === 'rig') {
    const lens = id === 'optic';
    el('rig').innerHTML = `<h2>Camera &amp; lights</h2>
      <div class="segmented switcher" role="group" aria-label="Rig component">
        ${[['optic', 'Lens'], ['softA', 'Key'], ['softB', 'Fill']].map(([key, label]) =>
          `<button data-rig="${key}" aria-pressed="${key === id}">${label}</button>`).join('')}
      </div>${switches(project, id)}<div class="inline" id="readout"></div>
      ${lens ? fields('Framing', [...Object.keys(lensLimits), 'rot'], id)
        : fields('Light output & aim', ['power', 'kelvin', 'rot'], id)}
      ${fields('Position', ['x', 'z', 'y'], id)}
      <p class="info">${lens ? '36 mm sensor width, 16:9 crop. Pan and tilt adjust automatic aim. Positive tilt points down.'
        : 'Angles are relative to the camera and eye mark. The ratio estimates relative light from power and distance.'}</p>`;
  }
}

export function updateInspector(project, tab, id, stats) {
  if (tab === 'ideas') return filterIdeas(project);
  if (tab === 'looks') {
    for (const button of document.querySelectorAll('[data-look]')) press(button, button.dataset.look === project.look);
    return;
  }
  const item = project.items[id];
  if (el('spot')) el('spot').value = item.slot ?? (item.y === 0 ? 'floor' : 'free');
  if (el('wall')) el('wall').value = item.wall;
  if (ideas[id]) el('place').querySelector('[data-do="locate"]').disabled = !item.on;
  const visible = document.querySelector('.toggle');
  if (visible) {
    press(visible, item.on);
    visible.textContent = ideas[id] ? (item.on ? 'Hide' : 'Show') : (item.on ? 'Visible' : 'Hidden');
  } else if (el('summary')) {
    el('summary').textContent = id === 'station' ? 'Linked equipment' : objects[id].name;
  }
  if (tab === 'rig') {
    const info = id === 'softA' ? stats.key : stats.fill;
    const entries = id === 'optic'
      ? [['To subject', distance(stats.distance)], ['Field of view', `${stats.horizontal.toFixed(1)}°`], ['Tilt', `${stats.pitch.toFixed(1)}°`]]
      : [['To subject', distance(info.range)], ['Side angle', angle(info.azimuth)], ['Above eye', `${info.elevation.toFixed(1)}°`]];
    el('readout').innerHTML = entries.map(([label, value]) => `<span>${label}<strong>${value}</strong></span>`).join('');
  }
  for (const input of document.querySelectorAll('[data-field]')) {
    const { min, max, value } = fieldBounds(project, id, input.dataset.field);
    input.min = min;
    input.max = max;
    input.disabled = min === max;
    if (input !== document.activeElement || input.type === 'range') input.value = value;
    input.style.setProperty('--progress', min === max ? '0%' : `${100 * (value - min) / (max - min)}%`);
  }
}

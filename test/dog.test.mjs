import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { placeDog } from '../src/dog.mjs';
import { conflicts, dimensions, footprint, looks, newProject, onWall, place, pose, roomLimits } from '../src/model.mjs';
import { StudioSet } from '../src/set.mjs';

function dogBounds(room) {
  // Use the real mesh helpers without a browser canvas for the room artwork.
  const studio = Object.assign(Object.create(StudioSet.prototype), {
    room, root: new T.Group(), solids: new Map(), ball: new T.SphereGeometry(.5), blur: new T.Texture()
  });
  const project = newProject('sun', room), p = pose(project, 'dog');
  const holder = new T.Group();
  studio.root.add(holder);
  holder.userData.id = 'dog';
  holder.position.set(p.x, 0, p.z);
  holder.rotation.y = p.rot * Math.PI / 180;
  placeDog(studio, holder, new T.Texture());
  studio.root.updateMatrixWorld();
  const bounds = new T.Box3();
  studio.root.traverse(part => {
    if (part.isMesh && !part.material.transparent) bounds.expandByObject(part, true);
  });
  studio.dispose();
  assert.ok(!bounds.isEmpty());
  return bounds;
}

test('the studio dog rests on the floor clear of the doorway and preset furniture', () => {
  const extremes = [0, 1].map(i =>
    Object.fromEntries(Object.entries(roomLimits).map(([key, range]) => [key, range[i]])));
  for (const room of [dimensions, ...extremes]) {
    const { min, max } = dogBounds(room);
    assert.ok(min.y >= .12 && min.y < 1);
    assert.ok(min.x >= 0 && max.x <= room.width && min.z >= 0 && max.z <= room.depth - 118);
    for (const look of Object.keys(looks)) {
      const project = newProject(look, room);
      for (const [id, item] of Object.entries(project.items)) {
        if (item.on === false || onWall(id) || item.slot || ['textile', 'dog'].includes(id) || item.wall) continue;
        const { x, z } = pose(project, id);
        const { width, depth } = footprint(project, id);
        assert.ok(max.x <= x - width / 2 || min.x >= x + width / 2 ||
          max.z <= z - depth / 2 || min.z >= z + depth / 2, `${look}: overlaps ${id}`);
      }
    }
  }
});

test('the dog footprint covers its mesh so it can be moved and warns when it overlaps', () => {
  const { min, max } = dogBounds(dimensions);
  const project = newProject();
  const { x, z } = pose(project, 'dog'), { width, depth } = footprint(project, 'dog');
  assert.ok(min.x >= x - width / 2 - 2 && max.x <= x + width / 2 + 2);
  assert.ok(min.z >= z - depth / 2 - 2 && max.z <= z + depth / 2 + 2);
  place(project, 'dog', { x: project.items.lounge.x, z: project.items.lounge.z });
  assert.match(conflicts(project).join(), /Studio dog/);
});

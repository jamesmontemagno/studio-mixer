import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { placeDog } from '../src/dog.mjs';
import { dimensions, footprint, looks, newProject, onWall, pose, roomLimits } from '../src/model.mjs';
import { StudioSet } from '../src/set.mjs';

function dogBounds(room) {
  // Use the real mesh helpers without a browser canvas for the room artwork.
  const studio = Object.assign(Object.create(StudioSet.prototype), {
    room, root: new T.Group(), solids: new Map(), ball: new T.SphereGeometry(.5), blur: new T.Texture()
  });
  placeDog(studio, new T.Texture());
  studio.root.updateMatrixWorld();
  const bounds = new T.Box3();
  studio.root.traverse(part => {
    if (!part.isMesh) return;
    assert.ok(part.userData.pass, 'Scenery must not intercept furniture selection');
    if (!part.material.transparent) bounds.expandByObject(part, true);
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
        if (item.on === false || onWall(id) || item.slot || id === 'textile') continue;
        const { x, z } = pose(project, id);
        const { width, depth } = footprint(project, id);
        assert.ok(max.x <= x - width / 2 || min.x >= x + width / 2 ||
          max.z <= z - depth / 2 || min.z >= z + depth / 2, `${look}: overlaps ${id}`);
      }
    }
  }
});

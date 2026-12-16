// Shared animal machinery: the base class, the manager that keeps every animal alive
// whether or not anyone is watching, and forgiving selection.

import * as THREE from 'three';

const v = new THREE.Vector3();
const v2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const m4 = new THREE.Matrix4();

export class Animal {
  constructor(id, species) {
    this.id = id;
    this.species = species;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.radius = species.radius;
    this.scale = 1;
    this.alive = true;
    this.controlled = false; // true while a visitor inhabits it
    this.watched = false; // true while selected in any way
    this.near = false;
    this.state = 'idle';
    this.object = null;
    this.anatomy = null; // an Anatomy, for the detailed subjects
    this.targetChoice = null; // { prompt, candidates: Animal[] } while the animal waits for the visitor to pick a target
    this.activeRange = 130;
    this.drawRange = 110;
    this._yaw = 0;
  }

  /** Compass heading (radians) used by the follow camera. */
  heading() {
    const s = this.vel.x * this.vel.x + this.vel.z * this.vel.z;
    if (s > 1e-4) this._yaw = Math.atan2(this.vel.x, this.vel.z);
    return this._yaw;
  }

  focusPoint(out) {
    return out.copy(this.pos);
  }

  /** One line on what the animal is doing right now. */
  doing() {
    return this.state;
  }

  update(dt, world) {}
  /** Coarse update used far from the visitor. Defaults to the full update. */
  updateFar(dt, world) { this.update(dt, world); }
  render(world, camera) {}
  /** Actions available right now while inhabited: [{ id, label, key, hold }] */
  actions(world) { return []; }
  act(id, world) {}
  control(input, dt, world, camYaw) {}
  /** One line on how to steer while inhabited. */
  controlHint() { return ''; }
  /** Things to try in anatomy view: [{ id, label, on }] */
  demos(world) { return []; }
  demo(id, world) {}
  /** Called when the visitor picks one of `targetChoice.candidates`. */
  chooseTarget(animal, world) {}
  onInhabit(world) {}
  onRelease(world) {}
  save() { return [this.pos.x, this.pos.y, this.pos.z, this.vel.x, this.vel.y, this.vel.z]; }
  load(a) {
    if (!Array.isArray(a) || a.length < 6 || !a.every(Number.isFinite)) return;
    this.pos.set(a[0], a[1], a[2]); this.vel.set(a[3], a[4], a[5]);
  }
}

/** Orient a quaternion so +Z faces `dir` with the back up (no roll). */
export function lookQuat(quat, dir, up = UP) {
  m4.lookAt(v.set(0, 0, 0), v2.copy(dir).multiplyScalar(-1), up);
  return quat.setFromRotationMatrix(m4);
}

export class AnimalManager {
  constructor(scene) {
    this.scene = scene;
    this.list = []; // individually simulated animals
    this.groups = []; // shoals and swarms that own many members
    this.byId = new Map();
    this.frame = 0;
    this.hits = [];
  }

  add(animal) {
    this.list.push(animal);
    this.byId.set(animal.id, animal);
    if (animal.object) this.scene.add(animal.object);
    return animal;
  }

  addGroup(group) {
    this.groups.push(group);
    if (group.object) this.scene.add(group.object);
    return group;
  }

  /** Find an animal or a shoal member by its saved id. */
  find(id) {
    if (this.byId.has(id)) return this.byId.get(id);
    const hash = id.indexOf('#');
    if (hash > 0) {
      const g = this.groups.find((gr) => gr.id === id.slice(0, hash));
      const i = parseInt(id.slice(hash + 1), 10);
      if (g && Number.isInteger(i) && i >= 0 && i < g.count) return g.member(i);
    }
    return null;
  }

  update(dt, world, camera) {
    this.frame++;
    const cp = camera.position;
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (!a.alive) continue;
      const d2 = a.pos.distanceToSquared(cp);
      const wasNear = a.near;
      a.near = d2 < a.activeRange * a.activeRange || a.watched;
      if (dt > 0) {
        if (a.near) a.update(dt, world);
        // Far away, each animal still lives, on a slower, staggered tick.
        else if ((this.frame + i) % 24 === 0) a.updateFar(Math.min(dt * 24, 1.5), world);
      }
      if (a.object) {
        const vis = d2 < a.drawRange * a.drawRange || a.watched;
        if (a.object.visible !== vis) a.object.visible = vis;
        if (vis) a.render(world, camera);
      } else if (a.near || wasNear) a.render(world, camera);
    }
    for (const g of this.groups) g.update(dt, world, camera, this.frame);
  }

  /**
   * Everything under the pointer, nearest first. Small and distant animals get a generous
   * minimum target size so they stay easy to pick.
   */
  pick(camera, px, py, width, height, minPx = 22) {
    const hits = this.hits;
    hits.length = 0;
    const focal = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    const test = (pos, radius, getRef, maxDist) => {
      v.copy(pos).applyMatrix4(camera.matrixWorldInverse);
      const z = -v.z;
      if (z < 0.03 || z > maxDist) return;
      const sx = width / 2 + (v.x / z) * focal, sy = height / 2 - (v.y / z) * focal;
      // Anything drawn large enough to see can be picked: about a pixel across or more.
      const seen = (radius / z) * focal;
      if (seen < 0.5) return;
      const rpx = Math.max(seen, minPx);
      const d = Math.hypot(sx - px, sy - py);
      if (d <= rpx) hits.push({ ref: getRef(), dist: z, off: d / rpx });
    };
    for (const a of this.list) {
      if (!a.alive || !a.near || (a.object && !a.object.visible)) continue;
      if (a.hitPoints) {
        // Long animals expose several points along their body.
        let best = null;
        const before = hits.length;
        a.hitPoints((p, r) => test(p, r, () => a, a.drawRange));
        if (hits.length > before) {
          for (let i = before; i < hits.length; i++) if (!best || hits[i].off < best.off) best = hits[i];
          hits.length = before;
          hits.push(best);
        }
      } else test(a.pos, a.radius, () => a, a.drawRange);
    }
    for (const g of this.groups) g.pick(test);
    // Rank by how well the pointer is centred, then by distance.
    hits.sort((p, q) => (p.off + p.dist * 0.01) - (q.off + q.dist * 0.01));
    // Fog hides distant animals; do not offer what cannot be seen.
    return hits;
  }

  saveState(ids) {
    const out = {};
    for (const a of this.list) out[a.id] = a.save();
    for (const g of this.groups) out[g.id] = g.save();
    return out;
  }

  loadState(data) {
    if (!data || typeof data !== 'object') return;
    for (const a of this.list) if (data[a.id]) { try { a.load(data[a.id]); } catch { /* keep default */ } }
    for (const g of this.groups) if (data[g.id]) { try { g.load(data[g.id]); } catch { /* keep default */ } }
  }
}

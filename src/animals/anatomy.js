// Anatomy controls shared by the three detailed subjects: slide through tissue layers,
// isolate one structure, and open a soft cutaway. Every structure of one animal shares the
// same peel, cut and detail uniforms, so the whole body answers together.

import * as THREE from 'three';
import { damp } from '../core/rng.js';

export class Anatomy {
  constructor() {
    this.shared = {
      uPeel: { value: 0 },
      uCutPlane: { value: new THREE.Vector4(0, 0, 1, 0) },
      uCutOn: { value: 0 },
      uDetail: { value: 0 },
    };
    this.structures = [];
    this.peel = 0; // slider target, 0..1
    this.cut = false;
    this.isolated = null;
    this.detail = 0; // 0 far away, 1 when the camera is close enough for fine structure
  }

  /**
   * Register a structure and get the uniforms its materials need.
   * info: { name, note, layer (0.12 outermost .. 1.1 deepest), focus:[x,y,z], view (orbit distance in body radii), illustrative }
   */
  add(id, info) {
    const st = { id, ...info, uIso: { value: 1 }, uLayer: { value: info.layer } };
    this.structures.push(st);
    this.structures.sort((a, b) => a.layer - b.layer);
    return { ...this.shared, uLayer: st.uLayer, uIso: st.uIso };
  }

  /** Uniforms for a material that belongs to an already registered structure. */
  uniformsFor(id) {
    const st = this.structures.find((s) => s.id === id);
    return { ...this.shared, uLayer: st.uLayer, uIso: st.uIso };
  }

  get(id) { return this.structures.find((s) => s.id === id) || null; }

  isolate(id) { this.isolated = this.isolated === id ? null : id; }

  setCutNormal(x, y, z, w = 0) { this.shared.uCutPlane.value.set(x, y, z, w); }

  /** Back to the whole animal. */
  reset() { this.peel = 0; this.cut = false; this.isolated = null; }

  update(dt) {
    const s = this.shared;
    s.uPeel.value = damp(s.uPeel.value, this.peel * 1.02, 9, dt);
    s.uCutOn.value = damp(s.uCutOn.value, this.cut ? 1 : 0, 6, dt);
    s.uDetail.value = damp(s.uDetail.value, this.detail, 4, dt);
    for (const st of this.structures) {
      const want = this.isolated == null || this.isolated === st.id ? 1 : 0.05;
      st.uIso.value = damp(st.uIso.value, want, 7, dt);
    }
  }

  /** True when everything is back to normal and no update is needed. */
  get resting() {
    const s = this.shared;
    return this.peel === 0 && !this.cut && this.isolated == null && s.uPeel.value < 0.002 && s.uCutOn.value < 0.002;
  }
}

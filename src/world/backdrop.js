// Open water with nothing in it: a shell around the visitor that shows only the light
// scattered along each line of sight.

import * as THREE from 'three';
import { oceanMaterial } from '../core/shading.js';

export class Backdrop {
  constructor(scene) {
    const geo = new THREE.IcosahedronGeometry(1, 3);
    this.material = oceanMaterial({ name: 'backdrop', unlit: true, side: THREE.BackSide, depthWrite: false });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.scale.setScalar(1400);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    scene.add(this.mesh);
  }

  update(camera) {
    this.mesh.position.copy(camera.position);
  }
}

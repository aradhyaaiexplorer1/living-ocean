// The swell on the CPU, matching GLSL_SWELL, so drifting animals ride the same surge that
// bends the kelp and carries the particles.

import { U } from '../core/shading.js';

/** Water velocity (m/s) of the swell at a point. */
export function swellVel(x, y, z, t, out) {
  const s = U.uSwell.value;
  const ph = s.w * t - (s.x * x + s.y * z) * 0.05;
  const a = s.z * Math.exp(-Math.max(-y, 0) * 0.045);
  const ds = s.w * Math.cos(ph) + 0.35 * 2.3 * s.w * Math.cos(ph * 2.3 + 1.7 + z * 0.021);
  out.x = s.x * ds * a;
  out.y = -0.18 * s.w * Math.sin(ph) * a;
  out.z = s.y * ds * a;
  return out;
}

// helper injected by eval: aim the dev camera at an animal
window.__look = (a, dist, az, el, fov) => {
  const f = a.focusPoint ? a.focusPoint(new (a.pos.constructor)()) : a.pos;
  const ce = Math.cos(el);
  const p = [f.x + Math.sin(az) * ce * dist, f.y + Math.sin(el) * dist, f.z + Math.cos(az) * ce * dist];
  const d = [f.x - p[0], f.y - p[1], f.z - p[2]];
  const s = window.__dev.state;
  s.pos = p; s.yaw = Math.atan2(-d[0], -d[2]); s.pitch = Math.asin(d[1] / dist); if (fov) s.fov = fov;
};

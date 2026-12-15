// Settings and the saved dive. Everything stays in this browser (localStorage).
// A damaged or outdated save never blocks a dive: it is set aside and a fresh one begins.

const KEY = 'living-ocean.save.v1';
const BAD_KEY = 'living-ocean.save.damaged';
export const SAVE_VERSION = 1;

export const DEFAULT_KEYS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  down: 'KeyQ', up: 'KeyE', fast: 'ShiftLeft',
  lamp: 'KeyF', hide: 'KeyH', depth: 'KeyG', pause: 'KeyP',
  slower: 'BracketLeft', faster: 'BracketRight', realtime: 'Backslash',
  release: 'KeyX', action1: 'Space', action2: 'KeyC', action3: 'KeyV', action4: 'KeyB',
  settings: 'Escape',
};

export const KEY_LABELS = {
  forward: 'Swim forward', back: 'Swim back', left: 'Swim left', right: 'Swim right',
  down: 'Descend', up: 'Rise', fast: 'Travel faster',
  lamp: 'Lamp', hide: 'Hide overlays', depth: 'Depth picker', pause: 'Pause time',
  slower: 'Slow time', faster: 'Speed time up', realtime: 'Real time',
  release: 'Release animal', action1: 'Animal action 1', action2: 'Animal action 2', action3: 'Animal action 3', action4: 'Animal action 4',
  settings: 'Menu',
};

export function defaultSettings() {
  return {
    keys: { ...DEFAULT_KEYS },
    sensitivity: 1,
    invertY: false,
    reducedMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    quality: 'auto',
    volume: 0.6,
    labels: false,
  };
}

function storage() {
  try {
    const s = window.localStorage;
    const probe = '__lo_probe';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Returns { save, problem }. `problem` explains why a stored save was not used. */
export function loadSave() {
  const s = storage();
  if (!s) return { save: null, problem: 'This browser is not letting the page store a save, so dives will not be remembered.' };
  let raw = null;
  try {
    raw = s.getItem(KEY);
    if (!raw) return { save: null, problem: null };
    const d = JSON.parse(raw);
    if (!d || d.v !== SAVE_VERSION) throw new Error('version');
    if (!d.cam || !Array.isArray(d.cam.pos) || d.cam.pos.length !== 3 || !d.cam.pos.every(isNum) || !isNum(d.cam.yaw) || !isNum(d.cam.pitch)) throw new Error('camera');
    if (!d.clock || !isNum(d.clock.time)) throw new Error('clock');
    if (d.cam.pos[1] > 0 || d.cam.pos[1] < -11050) throw new Error('camera depth');
    if (d.clock.time < 0) throw new Error('clock');
    d.cam.pitch = Math.min(1.5, Math.max(-1.5, d.cam.pitch));
    d.settings = mergeSettings(d.settings);
    d.bookmarks = Array.isArray(d.bookmarks) ? d.bookmarks.filter((b) => b && typeof b.id === 'string' && typeof b.species === 'string' && typeof b.name === 'string').slice(0, 60).map((b) => ({ id: b.id, species: b.species, name: b.name.slice(0, 60) })) : [];
    d.animals = d.animals && typeof d.animals === 'object' ? d.animals : {};
    return { save: d, problem: null };
  } catch (e) {
    try { if (raw) s.setItem(BAD_KEY, raw.slice(0, 200000)); s.removeItem(KEY); } catch { /* ignore */ }
    return { save: null, problem: 'The last dive could not be read, so it was set aside. A fresh dive is ready.' };
  }
}

export function mergeSettings(saved) {
  const d = defaultSettings();
  if (!saved || typeof saved !== 'object') return d;
  const out = { ...d };
  if (saved.keys && typeof saved.keys === 'object') {
    for (const k of Object.keys(DEFAULT_KEYS)) if (typeof saved.keys[k] === 'string') out.keys[k] = saved.keys[k];
  }
  if (isNum(saved.sensitivity)) out.sensitivity = Math.min(3, Math.max(0.2, saved.sensitivity));
  if (typeof saved.invertY === 'boolean') out.invertY = saved.invertY;
  if (typeof saved.reducedMotion === 'boolean') out.reducedMotion = saved.reducedMotion;
  if (['auto', 'low', 'medium', 'high'].includes(saved.quality)) out.quality = saved.quality;
  if (isNum(saved.volume)) out.volume = Math.min(1, Math.max(0, saved.volume));
  if (typeof saved.labels === 'boolean') out.labels = saved.labels;
  return out;
}

export function writeSave(data) {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(KEY, JSON.stringify({ v: SAVE_VERSION, ...data }));
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  const s = storage();
  try { s?.removeItem(KEY); } catch { /* ignore */ }
}

export function loadSettingsOnly() {
  const { save } = loadSave();
  return save ? save.settings : defaultSettings();
}

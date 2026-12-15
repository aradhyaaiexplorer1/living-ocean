// Keyboard, mouse and trackpad. Actions are looked up through remappable bindings.
// Looking: drag with the primary button (a click without a drag selects instead), or
// two-finger scroll on a trackpad while holding Alt. Wheel zooms when attached to an animal.

const DRAG_THRESHOLD = 5;

export class Input {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.settings = settings;
    this.down = new Set();
    this.pressed = new Set(); // actions that went down this frame
    this.lookDX = 0; this.lookDY = 0;
    this.wheel = 0;
    this.pointer = { x: 0, y: 0, inside: false };
    this.clicks = []; // {x, y}
    this.probeAt = 0;
    this.dragging = false;
    this._btn = false; this._moved = 0; this._sx = 0; this._sy = 0;
    this.enabled = true;
    this.capture = null; // function(code) used while rebinding a key
    this.anyKeyAt = 0;
    this.lastInputAt = 0;

    addEventListener('keydown', (e) => this._key(e, true));
    addEventListener('keyup', (e) => this._key(e, false));
    addEventListener('blur', () => { this.down.clear(); this._btn = false; this.dragging = false; });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      canvas.focus({ preventScroll: true });
      this._btn = true; this._moved = 0; this._sx = e.clientX; this._sy = e.clientY; this._button = e.button;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this.lastInputAt = performance.now();
    });
    canvas.addEventListener('pointermove', (e) => {
      this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.pointer.inside = true;
      if (this._btn) {
        this._moved += Math.abs(e.movementX) + Math.abs(e.movementY);
        if (this._moved > DRAG_THRESHOLD) this.dragging = true;
        if (this.dragging) { this.lookDX += e.movementX; this.lookDY += e.movementY; }
      }
    });
    const end = (e) => {
      if (!this._btn) return;
      this._btn = false;
      if (!this.dragging && this._button === 0) this.clicks.push({ x: e.clientX, y: e.clientY });
      this.dragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', () => { this._btn = false; this.dragging = false; });
    canvas.addEventListener('pointerleave', () => { this.pointer.inside = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const k = e.deltaMode === 1 ? 32 : 1;
      if (e.altKey) { this.lookDX -= e.deltaX * k * 0.6; this.lookDY -= e.deltaY * k * 0.6; }
      else this.wheel += e.deltaY * k;
      this.lastInputAt = performance.now();
    }, { passive: false });
  }

  _key(e, isDown) {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (this.capture && isDown) {
      e.preventDefault();
      const fn = this.capture; this.capture = null; fn(e.code);
      return;
    }
    if (e.metaKey || e.ctrlKey) return;
    const code = e.code === 'ShiftRight' ? 'ShiftLeft' : e.code;
    if (isDown) {
      if (!this.down.has(code)) {
        for (const [action, c] of Object.entries(this.settings.keys)) if (c === code) this.pressed.add(action);
        this.anyKeyAt = performance.now();
        // For measuring response: the first fresh key press since the last drawn frame.
        if (this.probeAt === 0) this.probeAt = e.timeStamp > 0 ? e.timeStamp : performance.now();
      }
      this.down.add(code);
      this.lastInputAt = performance.now();
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
    } else this.down.delete(code);
  }

  held(action) {
    return this.enabled && this.down.has(this.settings.keys[action]);
  }

  /** True once per key press. */
  hit(action) {
    return this.pressed.has(action);
  }

  /** Movement intent in camera space: x right, y up, z forward. */
  move(out) {
    out.x = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    out.y = (this.held('up') ? 1 : 0) - (this.held('down') ? 1 : 0);
    out.z = (this.held('forward') ? 1 : 0) - (this.held('back') ? 1 : 0);
    return out;
  }

  get moving() {
    return this.held('forward') || this.held('back') || this.held('left') || this.held('right') || this.held('up') || this.held('down');
  }

  endFrame() {
    this.pressed.clear();
    this.lookDX = 0; this.lookDY = 0; this.wheel = 0;
    this.clicks.length = 0;
  }
}

export function keyName(code) {
  if (!code) return '—';
  const map = { Space: 'Space', ShiftLeft: 'Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', Escape: 'Esc', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace' };
  if (map[code]) return map[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}

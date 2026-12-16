// Everything drawn over the ocean. Overlays stay quiet: they appear when relevant, can all
// be hidden with one key, and never take the camera away.

import * as THREE from 'three';
import { SITES, ZONES } from '../world/geography.js';
import { KEY_LABELS, DEFAULT_KEYS } from '../core/store.js';
import { keyName } from '../core/input.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k);
  return e;
};
const fmtDepth = (d) => `${Math.round(d).toLocaleString('en-GB')} m`;
const tmp = new THREE.Vector3();
const RULER_MAX = 11000;
const rulerPos = (d) => Math.sqrt(Math.min(Math.max(d, 0), RULER_MAX) / RULER_MAX);
const rulerDepth = (f) => f * f * RULER_MAX;

export class UI {
  constructor(app, root) {
    this.app = app;
    this.root = root;
    this.modalOpen = false;
    this.cache = {};
    this._build();
    this.onSelection();
    this.refreshDepth();
    // A focused button would swallow Space and the arrow keys; hand focus back to the water.
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && !b.closest('.modal')) b.blur();
    });
    root.addEventListener('change', (e) => { if (e.target.matches('input[type=range]') && !e.target.closest('.modal')) e.target.blur(); });
  }

  // ------------------------------------------------------------------ build
  _build() {
    const app = this.app, r = this.root;
    r.textContent = '';

    // Start: two quiet choices over the live scene.
    this.start = h('div', { class: 'start', role: 'dialog', 'aria-label': 'Begin' },
      h('h1', { text: 'A living ocean' }),
      h('p', { class: 'sub', text: 'on your own time' }),
      h('div', { class: 'choices' },
        app.saved ? h('button', { class: 'choice', id: 'btn-resume', onclick: () => app.begin('resume') }, 'Resume the last dive', h('small', { text: this._saveLine() })) : null,
        h('button', { class: 'choice', id: 'btn-free', onclick: () => app.begin('free'), text: 'Explore freely' }),
        h('button', { class: 'choice', id: 'btn-tour', onclick: () => app.begin('tour'), text: 'Show me around' }),
      ),
      app.saveProblem ? h('p', { class: 'notice', id: 'save-notice', text: app.saveProblem }) : null,
    );

    // Depth and place.
    this.depthEl = h('div', { class: 'depth', id: 'hud-depth' });
    this.placeEl = h('div', { class: 'place', id: 'hud-place' });
    this.hudTL = h('div', { class: 'hud tl' }, this.depthEl, this.placeEl);

    // Time.
    this.timeLabel = h('span', { class: 'time-label', id: 'time-label' });
    this.clockEl = h('span', { class: 'clock', id: 'time-clock' });
    const tb = (id, label, glyph, fn) => h('button', { class: 'icon', id, title: label, 'aria-label': label, onclick: fn, text: glyph });
    this.pauseBtn = tb('btn-pause', 'Pause or resume time', '❙❙', () => { app.clock.paused = !app.clock.paused; });
    this.hudTR = h('div', { class: 'hud tr', role: 'group', 'aria-label': 'Time' },
      tb('btn-slower', 'Slow time', '−', () => app.clock.slower()),
      this.pauseBtn,
      tb('btn-faster', 'Speed time up', '+', () => app.clock.faster()),
      h('button', { class: 'pill', id: 'btn-realtime', title: 'Return to real time', onclick: () => app.clock.realTime(), text: '1×' }),
      this.timeLabel, this.clockEl,
    );

    // Tools.
    this.lampBtn = h('button', { class: 'pill', id: 'btn-lamp', onclick: () => { app.env.lampOn = !app.env.lampOn; } });
    this.depthBtn = h('button', { class: 'pill', id: 'btn-depth', onclick: () => this.toggleDepth() });
    this.menuBtn = h('button', { class: 'pill', id: 'btn-menu', onclick: () => this.openSettings() });
    this.hudBL = h('div', { class: 'hud bl' }, this.lampBtn, this.depthBtn, this.menuBtn);

    this.panel = h('div', { class: 'panel', id: 'animal-panel', role: 'region', 'aria-label': 'Animal' });
    this.anat = h('div', { class: 'anat', id: 'anatomy-panel', role: 'region', 'aria-label': 'Anatomy' });
    this.chooser = h('div', { class: 'chooser', id: 'chooser', role: 'menu' });
    this.targets = h('div', { class: 'targets', id: 'targets' });
    this.depthPanel = h('div', { class: 'depthpanel', id: 'depth-panel', role: 'dialog', 'aria-label': 'Depth picker' });
    this.settings = h('div', { class: 'modal', id: 'settings', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu' });
    this.tourEl = h('div', { class: 'tour', id: 'tour' });
    this.toastEl = h('div', { class: 'toast', id: 'toast', role: 'status' });
    this.hint = h('div', { class: 'hint', id: 'hint' });
    this.aboutCard = h('aside', { class: 'about-card', id: 'about', hidden: true });

    r.append(this.start, this.hudTL, this.hudTR, this.hudBL, this.panel, this.anat, this.targets, this.chooser, this.depthPanel, this.aboutCard, this.tourEl, this.hint, this.toastEl, this.settings);
    for (const e of [this.hudTL, this.hudTR, this.hudBL, this.panel, this.anat, this.depthPanel, this.chooser, this.settings, this.tourEl]) e.hidden = true;
    this._labels();
  }

  _saveLine() {
    const s = this.app.saved;
    if (!s) return '';
    const d = Math.max(0, -s.cam.pos[1]);
    const zone = ZONES.find((z) => d >= z.top && d < z.bottom) || ZONES[ZONES.length - 1];
    return `${fmtDepth(d)}, ${zone.name.toLowerCase()} zone`;
  }

  _labels() {
    const k = this.app.settings.keys;
    this.depthBtn.textContent = `Depths  ${keyName(k.depth)}`;
    this.menuBtn.textContent = `Menu  ${keyName(k.settings)}`;
    this.cache.lamp = null;
  }

  onBegin(how) {
    this.start.classList.add('gone');
    setTimeout(() => { this.start.hidden = true; }, 700);
    for (const e of [this.hudTL, this.hudTR, this.hudBL]) e.hidden = false;
    if (how === 'free') {
      const k = this.app.settings.keys;
      this.showHint(`${['forward', 'left', 'back', 'right'].map((a) => keyName(k[a])).join(' ')} swim · drag to look · ${keyName(k.down)} / ${keyName(k.up)} sink and rise · ${keyName(k.fast)} faster · click an animal to stay with it`, 9);
    }
  }

  showHint(text, seconds = 6) {
    this.hint.textContent = text;
    this.hint.classList.add('on');
    clearTimeout(this._hintT);
    this._hintT = setTimeout(() => this.hint.classList.remove('on'), seconds * 1000);
  }

  toast(text, seconds = 6) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('on');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => this.toastEl.classList.remove('on'), seconds * 1000);
  }

  setHidden(hidden) {
    this.root.classList.toggle('hide-all', hidden);
    if (hidden) {
      this.hideChooser();
      // One line that fades, so nobody is stranded without controls.
      this.root.classList.add('hide-note');
      this.hint.textContent = `${keyName(this.app.settings.keys.hide)} brings the controls back`;
      this.hint.classList.add('on');
      clearTimeout(this._hintT);
      this._hintT = setTimeout(() => { this.hint.classList.remove('on'); this.root.classList.remove('hide-note'); }, 2600);
    } else { this.hint.classList.remove('on'); this.root.classList.remove('hide-note'); }
  }

  /** Close the top-most open panel. Returns true if something was closed. */
  closeTop() {
    if (this.modalOpen) { this.closeSettings(); return true; }
    if (!this.chooser.hidden) { this.hideChooser(); return true; }
    if (!this.depthPanel.hidden) { this.depthPanel.hidden = true; return true; }
    if (!this.depthPanel.hidden) { this.depthPanel.hidden = true; return true; }
    return false;
  }

  // ------------------------------------------------------------------ animal panel
  onSelection() {
    const app = this.app, a = app.selected, p = this.panel;
    p.textContent = '';
    this.anat.textContent = '';
    this.targets.textContent = '';
    this.cache.actions = null; this.cache.doing = null; this.cache.demos = null; this.cache.tc = null;
    this.aboutCard.textContent = '';
    this.aboutCard.hidden = true;
    if (!a) { p.hidden = true; this.anat.hidden = true; return; }
    p.hidden = false;
    const mode = app.mode;
    const sp = a.species;
    const k = app.settings.keys;
    const btn = (id, label, fn, on) => h('button', { class: 'pill' + (on ? ' on' : ''), id, onclick: fn, 'aria-pressed': on ? 'true' : null, text: label });
    this.doingEl = h('span', { class: 'doing', id: 'animal-doing' });
    const row = h('div', { class: 'row' });
    // Only what applies to this animal, here and now.
    if (mode !== 'observe') row.append(btn('btn-observe', 'Observe', () => app.select(a, 'observe')));
    if (mode !== 'follow') row.append(btn('btn-follow', 'Follow', () => app.select(a, 'follow')));
    if (sp.inhabit && mode !== 'inhabit') row.append(btn('btn-inhabit', 'Inhabit', () => app.select(a, 'inhabit')));
    if (a.anatomy && mode !== 'anatomy') row.append(btn('btn-anatomy', 'Explore anatomy', () => app.select(a, 'anatomy')));
    row.append(btn('btn-release', `Release  ${keyName(k.release)}`, () => app.release()));
    const marked = app.isBookmarked(a);
    const tools = h('div', { class: 'row small' },
      h('button', { class: 'link', id: 'btn-bookmark', onclick: () => app.toggleBookmark(), text: marked ? 'Remove bookmark' : 'Bookmark this one' }),
      h('button', { class: 'link', id: 'btn-about', 'aria-expanded': String(!!app.settings.labels), onclick: () => { app.settings.labels = !app.settings.labels; this.onSelection(); }, text: app.settings.labels ? 'Hide name' : 'What is this?' }),
    );
    const modeWord = { observe: 'Observing', follow: 'Following', inhabit: 'Inhabiting', anatomy: 'Anatomy' }[mode] || '';
    p.append(h('div', { class: 'status' }, h('span', { class: 'mode', text: modeWord }), this.doingEl), row);
    if (mode === 'inhabit') {
      this.actionsEl = h('div', { class: 'row actions', id: 'actions' });
      this.hintEl = h('div', { class: 'ctl-hint', text: a.controlHint() });
      p.append(this.actionsEl, this.hintEl);
    }
    p.append(tools);
    if (app.settings.labels) {
      // Off to one side, so the animal itself stays in clear water.
      this.aboutCard.hidden = false;
      this.aboutCard.append(
        h('div', { class: 'name' }, sp.name, ' ', h('i', { text: sp.latin })),
        h('p', { text: sp.notes }),
        h('p', { class: 'fine', text: `Lives: ${sp.range}.` }),
        sp.illustrative ? h('p', { class: 'fine', text: `Reconstruction: ${sp.illustrative}` }) : null,
        h('p', { class: 'fine', text: `Sources: ${sp.sources.join('; ')}.` }),
      );
    }
    if (mode === 'anatomy') this._buildAnatomy(a); else this.anat.hidden = true;
  }

  _buildAnatomy(a) {
    const app = this.app, an = a.anatomy, el = this.anat;
    el.hidden = false;
    const slider = h('input', { type: 'range', id: 'layer-slider', min: '0', max: '1000', value: String(Math.round(an.peel * 1000)), 'aria-label': 'Tissue layers, outside to inside', oninput: (e) => { an.peel = e.target.value / 1000; } });
    const n = an.structures.length;
    const i = app.structureIndex ?? -1;
    const st = i >= 0 ? an.structures[i] : null;
    const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, an.structures.map((_, j) => h('span', { class: j === i ? 'dot on' : 'dot' })));
    el.append(
      h('label', { class: 'lab', for: 'layer-slider', text: 'Layers' }), slider,
      h('div', { class: 'row' },
        h('button', { class: 'pill' + (an.cut ? ' on' : ''), id: 'btn-cut', 'aria-pressed': String(an.cut), onclick: () => app.toggleCut(), text: 'Cutaway' }),
      ),
      h('div', { class: 'lab', text: 'One structure at a time' }),
      h('div', { class: 'row stepper' },
        h('button', { class: 'icon', id: 'btn-prev-structure', 'aria-label': 'Previous structure', onclick: () => app.stepStructure(-1), text: '‹' }),
        dots,
        h('button', { class: 'icon', id: 'btn-next-structure', 'aria-label': 'Next structure', onclick: () => app.stepStructure(1), text: '›' }),
        st ? h('button', { class: 'link', id: 'btn-whole', onclick: () => app.stepStructure(0), text: 'Whole animal' }) : null,
      ),
    );
    this.demosEl = h('div', { class: 'row demos', id: 'demos' });
    el.append(this.demosEl);
    el.append(h('button', { class: 'link', id: 'btn-names', 'aria-expanded': String(!!app.settings.labels), onclick: () => { app.settings.labels = !app.settings.labels; this.onSelection(); }, text: app.settings.labels ? 'Hide names' : 'Names and notes' }));
    if (app.settings.labels) {
      if (st) {
        el.append(h('div', { class: 'about', id: 'structure-note' },
          h('div', { class: 'name', text: `${st.name}  ${i + 1} / ${n}` }),
          h('p', { text: st.note }),
          st.illustrative ? h('p', { class: 'fine', text: `Reconstruction: ${st.illustrative}` }) : null,
        ));
      } else {
        el.append(h('div', { class: 'about', id: 'structure-note' },
          h('p', { class: 'fine', text: 'Outside to inside: ' + an.structures.map((s) => s.name.toLowerCase()).join(', ') + '.' }),
          a.species.illustrative ? h('p', { class: 'fine', text: `Reconstruction: ${a.species.illustrative}` }) : null,
        ));
      }
    }
  }

  _liveAnimal() {
    const app = this.app, a = app.selected;
    if (!a) return;
    const doing = a.doing();
    if (doing !== this.cache.doing && this.doingEl) { this.cache.doing = doing; this.doingEl.textContent = doing; }
    if (app.mode === 'inhabit' && this.actionsEl) {
      const acts = a.actions(app.world);
      const key = acts.map((x) => `${x.id}:${x.label}:${x.disabled ? 1 : 0}`).join('|');
      if (key !== this.cache.actions) {
        this.cache.actions = key;
        this.actionsEl.textContent = '';
        for (const act of acts) {
          this.actionsEl.append(h('button', { class: 'pill act', 'data-action': act.id, disabled: !!act.disabled, onclick: () => a.act(act.id, app.world) },
            act.label, h('kbd', { text: keyName(app.settings.keys[act.key]) })));
        }
      }
      const tc = a.targetChoice;
      const tkey = tc ? tc.prompt + tc.candidates.length : '';
      if (tkey !== this.cache.tc) {
        this.cache.tc = tkey;
        this.hintEl.textContent = tc ? `${tc.prompt}: click a ring. A dashed ring at the edge marks one that is out of view.` : a.controlHint();
        this.targets.textContent = '';
        if (tc) for (const c of tc.candidates) {
          const m = h('button', { class: 'target', 'aria-label': `Choose ${c.species.name}`, onclick: () => { a.chooseTarget(c, app.world); this.onSelection(); } });
          m._animal = c;
          this.targets.append(m);
        }
      }
      for (const m of this.targets.children) {
        // A candidate out of view keeps its ring, held at the edge of the screen on its side,
        // so there is always something to click and a direction to turn.
        const s = app.project(m._animal.pos, tmp);
        let x, y;
        if (s) { x = s.x; y = s.y; } else {
          tmp.copy(m._animal.pos).applyMatrix4(app.camera.matrixWorldInverse);
          const l = Math.hypot(tmp.x, tmp.y);
          x = innerWidth / 2 + (l > 1e-4 ? tmp.x / l : 0) * 1e5; y = innerHeight / 2 - (l > 1e-4 ? tmp.y / l : -1) * 1e5;
        }
        const cx = Math.min(innerWidth - 30, Math.max(30, x)), cy = Math.min(innerHeight - 30, Math.max(96, y));
        m.classList.toggle('edge', cx !== x || cy !== y);
        m.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
      }
    }
    if (app.mode === 'anatomy' && this.demosEl) {
      const demos = a.demos(app.world);
      const key = demos.map((d) => `${d.id}:${d.label}:${d.on ? 1 : 0}`).join('|');
      if (key !== this.cache.demos) {
        this.cache.demos = key;
        this.demosEl.textContent = '';
        for (const d of demos) this.demosEl.append(h('button', { class: 'pill' + (d.on ? ' on' : ''), 'data-demo': d.id, 'aria-pressed': d.on == null ? null : String(!!d.on), onclick: () => a.demo(d.id, app.world), text: d.label }));
      }
    }
  }

  keyLabel(code) { return keyName(code); }
  /** Keep the layer slider in step when something else moves the layers (the tour). */
  syncLayer(v) { const el = this.anat.querySelector('#layer-slider'); if (el) el.value = String(Math.round(v * 1000)); }

  // ------------------------------------------------------------------ overlap chooser
  showChooser(animals, x, y) {
    const c = this.chooser, app = this.app;
    c.textContent = '';
    c.append(h('div', { class: 'lab', text: 'Which one?' }));
    for (const a of animals) {
      const d = a.pos.distanceTo(app.rig.pos);
      c.append(h('button', { class: 'opt', role: 'menuitem', onclick: () => { this.hideChooser(); app.select(a); } },
        h('span', { text: a.shoal && a.shoal.count > 1 ? `One of the ${a.species.name.toLowerCase()} group` : a.species.name }),
        h('small', { text: `${a.doing()} · ${d < 10 ? d.toFixed(1) : Math.round(d)} m` })));
    }
    c.hidden = false;
    const w = 240, hh = 44 + animals.length * 46;
    c.style.left = `${Math.min(Math.max(8, x + 14), innerWidth - w - 8)}px`;
    c.style.top = `${Math.min(Math.max(8, y - 20), innerHeight - hh - 8)}px`;
  }
  hideChooser() { this.chooser.hidden = true; }

  // ------------------------------------------------------------------ depth picker
  toggleDepth() {
    this.depthPanel.hidden = !this.depthPanel.hidden;
    if (!this.depthPanel.hidden) this.refreshDepth();
  }

  refreshDepth() {
    const app = this.app, el = this.depthPanel;
    el.textContent = '';
    // The scale is stretched near the surface so the sunlit layer is not a sliver.
    const ruler = h('div', { class: 'ruler', id: 'depth-ruler', title: 'Click any depth to travel there', onclick: (e) => {
      const r = ruler.getBoundingClientRect();
      app.travelToDepth(rulerDepth((e.clientY - r.top) / r.height));
      this.depthPanel.hidden = true;
    } });
    for (const z of ZONES) {
      const top = rulerPos(z.top) * 100, bot = rulerPos(Math.min(z.bottom, RULER_MAX)) * 100;
      ruler.append(h('div', { class: `zone z-${z.id}`, style: `top:${top}%;height:${bot - top}%` }, h('span', { text: z.name }), h('small', { text: `${z.top.toLocaleString('en-GB')} m` })));
    }
    this.rulerMark = h('div', { class: 'mark' });
    ruler.append(this.rulerMark);
    const list = h('div', { class: 'sites' });
    for (const s of SITES) {
      list.append(h('button', { class: 'opt', 'data-site': s.id, onclick: () => { app.travelToSite(s); this.depthPanel.hidden = true; } },
        h('span', { text: s.name }), h('small', { text: `${fmtDepth(-s.pos[1])} · ${s.note}` })));
    }
    if (app.bookmarks.length) {
      list.append(h('div', { class: 'lab', text: 'Bookmarked animals' }));
      for (const b of app.bookmarks) {
        list.append(h('div', { class: 'bm' },
          h('button', { class: 'opt', 'data-bookmark': b.id, onclick: () => { app.visitBookmark(b.id); this.depthPanel.hidden = true; } }, h('span', { text: b.name })),
          h('button', { class: 'icon', 'aria-label': `Remove bookmark ${b.name}`, onclick: () => { app.bookmarks.splice(app.bookmarks.indexOf(b), 1); this.refreshDepth(); this.onSelection(); }, text: '×' })));
      }
    }
    el.append(h('div', { class: 'lab', text: 'Travel to a depth or a place' }), h('div', { class: 'cols' }, ruler, list),
      h('p', { class: 'fine', text: 'Any movement key stops the journey where you are.' }));
  }

  // ------------------------------------------------------------------ settings
  openSettings() {
    const app = this.app, s = app.settings, el = this.settings;
    this.modalOpen = true;
    app.input.enabled = false;
    el.hidden = false;
    el.textContent = '';
    const range = (id, label, min, max, step, value, fn) => h('label', { class: 'field' }, h('span', { text: label }),
      h('input', { type: 'range', id, min, max, step, value: String(value), oninput: (e) => fn(parseFloat(e.target.value)) }));
    const check = (id, label, value, fn) => h('label', { class: 'field check' },
      h('input', { type: 'checkbox', id, checked: value, onchange: (e) => fn(e.target.checked) }), h('span', { text: label }));
    const keys = h('div', { class: 'keys', id: 'keys' });
    const drawKeys = () => {
      keys.textContent = '';
      for (const action of Object.keys(DEFAULT_KEYS)) {
        const b = h('button', { class: 'key', 'data-rebind': action, onclick: () => {
          b.textContent = 'Press a key…'; b.classList.add('on');
          app.input.capture = (code) => {
            if (code !== 'Escape' || action === 'settings') {
              // A key can do one thing: whatever held it before swaps to this action's old key.
              const old = s.keys[action];
              for (const other of Object.keys(s.keys)) if (other !== action && s.keys[other] === code) s.keys[other] = old;
              s.keys[action] = code === 'ShiftRight' ? 'ShiftLeft' : code;
            }
            drawKeys(); this._labels(); this.onSelection();
          };
        }, text: keyName(s.keys[action]) });
        keys.append(h('div', { class: 'keyrow' }, h('span', { text: KEY_LABELS[action] }), b));
      }
    };
    drawKeys();
    const quality = h('select', { id: 'set-quality', onchange: (e) => { s.quality = e.target.value; app.applySettings(); } },
      ['auto', 'low', 'medium', 'high'].map((q) => h('option', { value: q, selected: s.quality === q, text: q === 'auto' ? 'Automatic' : q[0].toUpperCase() + q.slice(1) })));
    this.benchOut = h('pre', { class: 'bench', id: 'bench-out', hidden: true });
    el.append(h('div', { class: 'sheet' },
      h('div', { class: 'head' }, h('h2', { text: 'Menu' }), h('button', { class: 'pill', id: 'btn-close-settings', onclick: () => this.closeSettings(), text: 'Back to the water' })),
      h('div', { class: 'grid' },
        h('section', {}, h('h3', { text: 'Comfort' }),
          range('set-sens', 'Look sensitivity', 0.2, 3, 0.05, s.sensitivity, (v) => { s.sensitivity = v; }),
          check('set-invert', 'Invert vertical look', s.invertY, (v) => { s.invertY = v; }),
          check('set-reduced', 'Reduced motion (journeys fade instead of flying)', s.reducedMotion, (v) => { s.reducedMotion = v; }),
          range('set-volume', 'Sound', 0, 1, 0.01, s.volume, (v) => { s.volume = v; app.applySettings(); }),
          h('label', { class: 'field' }, h('span', { text: 'Picture quality' }), quality),
          h('h3', { text: 'This dive' }),
          h('div', { class: 'row' },
            h('button', { class: 'pill', id: 'btn-tour-again', onclick: () => { this.closeSettings(); app.begin('tour'); }, text: 'Show me around' }),
            h('button', { class: 'pill', id: 'btn-clear', onclick: (e) => {
              if (e.target.dataset.sure) { app.forgetSave(); e.target.textContent = 'Saved dive cleared'; e.target.disabled = true; } else { e.target.dataset.sure = '1'; e.target.textContent = 'Clear it? Click again'; }
            }, text: 'Clear the saved dive' }),
          ),
          h('p', { class: 'fine', text: 'The clock, your position, these settings and bookmarked animals are saved in this browser every few seconds. Time does not pass while the page is closed.' }),
          h('h3', { text: 'Performance check' }),
          h('div', { class: 'row' },
            h('button', { class: 'pill', id: 'btn-bench', onclick: () => { this.closeSettings(); app.bench.run('standard'); }, text: 'Run the 90-second check' }),
            h('button', { class: 'pill', id: 'btn-soak', onclick: () => { this.closeSettings(); app.bench.run('soak'); }, text: 'Run the 30-minute check' }),
          ),
          this.benchOut,
        ),
        h('section', {}, h('h3', { text: 'Keys' }), keys,
          h('button', { class: 'link', id: 'btn-reset-keys', onclick: () => { Object.assign(s.keys, DEFAULT_KEYS); drawKeys(); this._labels(); }, text: 'Restore the default keys' }),
          h('p', { class: 'fine', text: 'Drag to look. On a trackpad, hold Alt and scroll with two fingers. Scroll to move closer to an animal you are with.' }),
        ),
      ),
      h('p', { class: 'fine credits', text: 'Built with three.js. Every model, texture and sound is generated in the browser. Science sources and reconstructions are listed in CREDITS.md.' }),
    ));
    if (app.bench.report) { this.benchOut.hidden = false; this.benchOut.textContent = app.bench.report; }
    el.querySelector('#btn-close-settings').focus();
  }

  closeSettings() {
    this.modalOpen = false;
    this.app.input.enabled = true;
    this.app.input.capture = null;
    this.settings.hidden = true;
    this.app.saveNow();
    this.app.canvas.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ tour caption
  setTour(text, step, total) {
    const el = this.tourEl;
    if (!text) { el.hidden = true; return; }
    el.hidden = false;
    el.textContent = '';
    el.append(h('p', { id: 'tour-text', text }),
      h('div', { class: 'row' },
        h('span', { class: 'fine', text: `${step} of ${total} · move to take over` }),
        h('button', { class: 'pill', id: 'btn-tour-stop', onclick: () => this.app.tour.stop(), text: 'Take over' })));
  }

  // ------------------------------------------------------------------ per frame
  update() {
    const app = this.app, c = this.cache;
    if (app.phase !== 'dive') return;
    const d = Math.round(app.depth());
    if (d !== c.depth) { c.depth = d; this.depthEl.textContent = fmtDepth(d); }
    const site = app.nearSite();
    const place = `${app.zone().name} zone${site ? ' · ' + site.name : ''}`;
    if (place !== c.place) { c.place = place; this.placeEl.textContent = place; }
    const cl = app.clock;
    const tl = cl.label();
    if (tl !== c.tl) { c.tl = tl; this.timeLabel.textContent = tl; this.pauseBtn.textContent = cl.paused ? '▶' : '❙❙'; this.pauseBtn.classList.toggle('on', cl.paused); }
    const hl = cl.hourLabel();
    if (hl !== c.hl) { c.hl = hl; this.clockEl.textContent = hl; }
    const lamp = app.env.lampOn;
    if (lamp !== c.lamp) { c.lamp = lamp; this.lampBtn.textContent = `Lamp ${lamp ? 'on' : 'off'}  ${keyName(app.settings.keys.lamp)}`; this.lampBtn.classList.toggle('on', lamp); this.lampBtn.setAttribute('aria-pressed', String(lamp)); }
    if (this.rulerMark && !this.depthPanel.hidden) this.rulerMark.style.top = `${rulerPos(app.depth()) * 100}%`;
    this._liveAnimal();
  }
}


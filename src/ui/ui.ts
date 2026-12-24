import { CAMS, type Cam, type Killer, type Side } from '../game/sim';
import { EPITAPHS } from '../game/script';
import type { Save } from '../game/save';

type Attrs = Record<string, string | boolean | ((e: Event) => void)>;

/** Small element builder. Text is always set as text, never parsed as markup. */
export function h(tag: string, attrs: Attrs = {}, ...kids: (Node | string)[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (typeof v === 'function') e.addEventListener(k, v);
    else if (typeof v === 'boolean') e.toggleAttribute(k, v);
    else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
}

const SVG = 'http://www.w3.org/2000/svg';
function s(tag: string, attrs: Record<string, string | number>, ...kids: Node[]): SVGElement {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...kids);
  return e;
}

export const CAM_NAMES: Record<Cam, string> = {
  stage: 'Main Stage', dining: 'Dining Hall', nursery: 'Nursery', vats: 'Dipping Room',
  west: 'West Gallery', east: 'East Passage', wardrobe: 'Wardrobe', flue: 'The Flue',
};

const CELLS: Record<Cam, [number, number, number, number, string]> = {
  stage: [92, 4, 116, 34, '1 Stage'],
  dining: [72, 46, 150, 50, '2 Dining Hall'],
  nursery: [4, 104, 86, 46, '3 Nursery'],
  vats: [206, 104, 90, 46, '4 Dipping'],
  west: [34, 158, 52, 66, '5 West'],
  east: [214, 158, 52, 66, '6 East'],
  wardrobe: [230, 46, 66, 50, '7 Wardr.'],
  flue: [122, 104, 56, 72, '8 Flue'],
};

const TOUCH = matchMedia('(pointer: coarse)').matches;
/** A button label with its key, which means nothing on a phone. */
const keyed = (text: string, key: string) => (TOUCH ? text : `${text} [${key}]`);

export interface HudHandlers {
  flip(): void;
  cam(c: Cam): void;
  flood(on: boolean): void;
  door(s: Side): void;
  hall(s: Side, on: boolean): void;
  lamp(): void;
  mute(): void;
  pause(): void;
}

export class UI {
  private readonly root = document.getElementById('ui')!;
  private screen: HTMLElement | null = null;
  private over: HTMLElement | null = null;
  private hud: HTMLElement | null = null;
  private parts!: Record<'clock' | 'power' | 'flip' | 'caption' | 'mute' | 'toast' | 'feed' | 'label' | 'flood' | 'hintL' | 'hintR' | 'pads', HTMLElement>;
  private readonly cells = {} as Record<Cam, SVGElement>;
  private pads: Partial<Record<'dl' | 'dr' | 'hl' | 'hr' | 'lm', HTMLElement>> = {};
  private toastTimer = 0;
  private shown = '';

  private show(el: HTMLElement | null): void {
    this.screen?.remove();
    this.screen = el;
    if (el) this.root.append(el);
    (el?.querySelector('button.choice:not(:disabled)') as HTMLElement | null)?.focus({ preventScroll: true });
  }

  /** A layer above whatever is showing: pause, settings, papers. */
  overlay(el: HTMLElement | null): void {
    this.over?.remove();
    this.over = el;
    if (el) this.root.append(el);
  }

  get overlaid(): boolean {
    return this.over !== null;
  }

  clear(): void {
    this.show(null);
  }

  loading(): (p: number, label: string) => void {
    const wax = h('i'), flame = h('b'), label = h('p', { class: 'dim', role: 'status' }, 'Lighting the house');
    this.show(h('div', { class: 'screen solid' }, h('div', { class: 'wick' }, wax, flame), label));
    return (p, text) => {
      const left = 100 - p * 88;
      wax.style.height = `${left}%`;
      flame.style.bottom = `${left}%`;
      if (label.textContent !== text) label.textContent = text;
    };
  }

  fatal(title: string, text: string): void {
    this.overlay(null);
    this.show(h('div', { class: 'screen solid' }, h('h2', {}, title), h('p', {}, text), h('button', { class: 'choice', click: () => location.reload() }, 'Reload')));
  }

  warning(go: () => void): void {
    this.show(h('div', { class: 'screen solid fade' },
      h('h2', {}, 'Before you sit down'),
      h('p', {}, 'This is a horror game. It has sudden loud sounds, flashing light, wax faces and the implied deaths of children.'),
      h('p', { class: 'dim' }, 'You will need to hear where things are, so please wear headphones. Flashing and camera shake can be reduced in Settings.'),
      h('button', { class: 'choice', click: go }, 'Take the night desk'),
    ));
  }

  title(save: Save, on: { start(hard: boolean): void; how(): void; settings(): void }): void {
    const record = save.wins
      ? save.bestCandles >= 5 ? 'All five candles have been lit. The house is quiet.' : `You have lasted the night. ${save.bestCandles} of 5 candles found.`
      : save.bestHour > 0 ? `You have lasted until ${save.bestHour} AM.` : 'St Lucy\u2019s Eve. One night only.';
    const pips = h('div', { class: 'pips', 'aria-hidden': 'true' }, ...Array.from({ length: 5 }, (_, i) => h('i', { class: i < save.bestCandles ? 'lit' : '' })));
    const hard = h('button', { class: 'choice', click: () => on.start(true) }, 'Midwinter', h('small', {}, save.wins ? 'The same night, less patient' : 'Last one night to unlock')) as HTMLButtonElement;
    hard.disabled = !save.wins;
    this.show(h('div', { class: 'screen title fade' },
      h('h1', {}, h('span', { class: 'lit' }, 'Lights Out'), h('span', {}, h('em', {}, 'at'), 'Tallow\u2019s')),
      h('button', { class: 'choice', click: () => on.start(false) }, 'Begin the night'),
      hard,
      h('button', { class: 'choice', click: on.how }, 'How to play'),
      h('button', { class: 'choice', click: on.settings }, 'Settings'),
      h('footer', {}, record, h('br'), save.wins || save.bestCandles ? pips : ''),
    ));
  }

  howTo(back: () => void): void {
    const k = (t: string) => h('kbd', {}, t);
    const row = (t: string, ...d: (Node | string)[]) => [h('dt', {}, t), h('dd', {}, ...d)];
    this.overlay(h('div', { class: 'screen veil on' }, h('div', { class: 'panel' },
      h('h2', {}, 'How to last until six'),
      h('dl', {}, ...(TOUCH ? [
        ...row('Look', 'Drag left or right.'),
        ...row('Doors', 'Tap the Door buttons.'),
        ...row('Hall lights', 'Hold the Light buttons.'),
        ...row('Monitor', 'Tap Monitor, then tap a room on the map.'),
        ...row('Light', 'Lamp switches the desk lamp. On the monitor, hold the picture for the floodlight.'),
      ] : [
        ...row('Look', 'Move the mouse to the edges, or use ', k('\u2190'), ' ', k('\u2192'), '.'),
        ...row('Doors', k('Q'), ' left, ', k('E'), ' right. Or click the red buttons.'),
        ...row('Hall lights', 'Hold ', k('A'), ' left, ', k('D'), ' right. Or hold the amber buttons.'),
        ...row('Monitor', k('Space'), ' to raise and lower. ', k('1'), '\u2013', k('8'), ' or the map to change camera.'),
        ...row('Light', k('F'), '. At the desk it switches the lamp. On the monitor, hold it (or hold the mouse on the picture) for the floodlight.'),
      ]),
        ...row('Power', 'The candle on your desk is your power. Everything you use burns it faster.'),
      ),
      h('dl', {},
        ...row('Mother Tallow', 'Comes to the right door. Never moves while watched. Hums as she walks. When the humming stops, she has arrived. The floodlight softens and slows her.'),
        ...row('Wick', 'Runs to the left door. Glance at him now and then. Staring, or the floodlight, will set him off. Listen for the match.'),
        ...row('Dame Gossamer', 'Follows electric light through the flue. When she is overhead, turn off everything and wait.'),
        ...row('The Snuffer', 'Kills any light near him. If a hall light will not come on, shut that door. The floodlight drives him back a room.'),
      ),
      h('button', { class: 'choice', click: back }, 'Back'),
    )));
  }

  settings(save: Save, change: () => void, back: () => void): void {
    const range = (label: string, key: 'volume' | 'sensitivity', min: number, max: number) =>
      h('label', {}, label, h('input', {
        type: 'range', min: String(min), max: String(max), step: '0.05', value: String(save.settings[key]),
        input: (e) => {
          save.settings[key] = Number((e.target as HTMLInputElement).value);
          change();
        },
      }));
    const check = (label: string, note: string, key: 'calm' | 'captions') =>
      h('label', {}, h('span', {}, label, h('small', {}, note)), h('input', {
        type: 'checkbox', checked: save.settings[key],
        change: (e) => {
          save.settings[key] = (e.target as HTMLInputElement).checked;
          change();
        },
      }));
    this.overlay(h('div', { class: 'screen veil on' }, h('div', { class: 'panel' },
      h('h2', {}, 'Settings'),
      range('Volume', 'volume', 0, 1),
      range('Look speed', 'sensitivity', 0.4, 1.8),
      check('Captions', 'Subtitles for every voice', 'captions'),
      check('Reduce flashing and shake', 'Softer jumpscares', 'calm'),
      h('button', { class: 'choice', click: back }, 'Back'),
    )));
  }

  pause(on: { resume(): void; how(): void; settings(): void; quit(): void }): void {
    this.overlay(h('div', { class: 'screen veil on' },
      h('h2', {}, 'Paused'),
      h('button', { class: 'choice', click: on.resume }, 'Back to the desk'),
      h('button', { class: 'choice', click: on.how }, 'How to play'),
      h('button', { class: 'choice', click: on.settings }, 'Settings'),
      h('button', { class: 'choice', click: on.quit }, 'Abandon the night'),
    ));
    (this.over!.querySelector('button') as HTMLElement).focus();
  }

  paper(doc: { title: string; body: readonly string[] }, close: () => void): void {
    this.overlay(h('div', { class: 'screen on', click: close },
      h('div', { class: 'paper' }, h('h2', {}, doc.title), ...doc.body.map((p) => h('p', {}, p)), h('button', { class: 'choice' }, 'Put it back')),
    ));
  }

  card(top: string, bottom: string): void {
    this.show(h('div', { class: 'screen solid fade' }, h('h2', {}, top), h('p', { class: 'dim' }, bottom)));
  }

  // ---- in play --------------------------------------------------------------

  buildHud(on: HudHandlers): void {
    this.destroyHud();
    const holdable = (el: HTMLElement, fn: (down: boolean) => void) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture((e as PointerEvent).pointerId);
        fn(true);
      });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => fn(false));
      return el;
    };
    const svg = s('svg', { viewBox: '0 0 300 252', role: 'group', 'aria-label': 'Camera map' });
    for (const [x1, y1, x2, y2] of [[150, 38, 150, 46], [80, 96, 60, 104], [214, 96, 240, 104], [60, 150, 60, 158], [240, 150, 240, 158], [222, 70, 230, 70], [262, 96, 262, 158], [86, 224, 102, 230], [214, 224, 198, 230], [150, 176, 150, 206]] as const)
      svg.append(s('line', { x1, y1, x2, y2, class: 'hall' }));
    for (const c of CAMS) {
      const [x, y, w, ht, name] = CELLS[c];
      const t = s('text', { x: x + w / 2, y: y + ht / 2 + 4 });
      t.textContent = name;
      const g = s('g', { class: `cell${c === 'flue' ? ' duct' : ''}`, 'data-cam': c }, s('rect', { x, y, width: w, height: ht }), t);
      g.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        on.cam(c);
      });
      this.cells[c] = g;
      svg.append(g);
    }
    const you = s('text', { x: 150, y: 232 });
    you.textContent = 'You';
    svg.append(s('g', { class: 'you' }, s('rect', { x: 102, y: 206, width: 96, height: 42 }), you));

    const label = h('div', { class: 'label' });
    const flood = holdable(h('button', { class: 'flood on' }, keyed('Hold: floodlight', 'F')), on.flood);
    const feed = h('div', { class: 'feed', hidden: true }, label, flood, h('div', { class: 'map' }, svg));
    const pad = (cls: 'dl' | 'dr' | 'hl' | 'hr' | 'lm', text: string, press?: () => void, hold?: (d: boolean) => void) => {
      const b = h('button', { class: `pad on ${cls}` }, text);
      if (hold) holdable(b, hold);
      else b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        press!();
      });
      this.pads[cls] = b;
      return b;
    };
    const pads = h('div', { class: 'pads' },
      pad('dl', 'Door', () => on.door('L')), pad('hl', 'Light', undefined, (d) => on.hall('L', d)),
      pad('dr', 'Door', () => on.door('R')), pad('hr', 'Light', undefined, (d) => on.hall('R', d)),
      pad('lm', 'Lamp', () => on.lamp()),
    );
    this.parts = {
      clock: h('div', { class: 'clock' }), power: h('div', { class: 'power' }), flip: h('button', { class: 'flip on', click: () => on.flip() }, keyed('Monitor', 'Space')),
      caption: h('div', { class: 'caption', 'aria-live': 'polite' }), mute: h('button', { class: 'mute on', hidden: true, click: () => on.mute() }, keyed('Hang up', 'M')),
      toast: h('div', { class: 'toast', hidden: true }), feed, label, flood, pads,
      hintL: h('div', { class: 'hint l' }, '[Q] door', h('br'), '[A] hall light'), hintR: h('div', { class: 'hint r' }, 'door [E]', h('br'), 'hall light [D]'),
    };
    const p = this.parts;
    this.hud = h('div', { class: 'hud' }, feed, p.clock, p.power, p.hintL, p.hintR, p.caption, p.toast, p.mute, pads, p.flip, h('button', { class: 'pause on', click: () => on.pause() }, keyed('Pause', 'Esc')));
    this.root.append(this.hud);
    this.shown = '';
  }

  destroyHud(): void {
    this.hud?.remove();
    this.hud = null;
    clearTimeout(this.toastTimer);
  }

  update(v: { hour: number; power: number; usage: number; monitor: boolean; cam: Cam; flood: boolean; lamp: boolean; doors: Record<Side, boolean>; hall: Record<Side, boolean>; side: -1 | 0 | 1; hints: boolean; blackout: boolean }): void {
    if (!this.hud) return;
    const key = JSON.stringify({ ...v, power: Math.ceil(v.power) });
    if (key === this.shown) return;
    this.shown = key;
    const p = this.parts;
    p.clock.textContent = `${v.hour === 0 ? 12 : v.hour} AM`;
    p.power.hidden = v.blackout;
    p.power.classList.toggle('low', v.power < 15);
    p.power.replaceChildren(`Power ${Math.ceil(v.power)}%`, h('br'), 'Usage', h('span', { class: 'usage' }, ...Array.from({ length: 6 }, (_, i) => h('i', { class: i < v.usage ? 'lit' : '' }))));
    p.flip.hidden = v.blackout;
    p.pads.hidden = v.blackout || v.monitor;
    p.feed.hidden = !v.monitor;
    p.flip.textContent = keyed(v.monitor ? 'Lower monitor' : 'Monitor', 'Space');
    p.flood.classList.toggle('lit', v.flood);
    if (v.monitor) {
      p.label.replaceChildren(CAM_NAMES[v.cam], h('small', {}, `CAM ${CAMS.indexOf(v.cam) + 1} `, h('span', { class: 'rec' }, '\u25cf REC')));
      for (const c of CAMS) this.cells[c].classList.toggle('sel', c === v.cam);
    }
    p.hintL.classList.toggle('show', v.hints && !v.monitor && !v.blackout && v.side === -1);
    p.hintR.classList.toggle('show', v.hints && !v.monitor && !v.blackout && v.side === 1);
    for (const [k, on] of [['dl', v.doors.L], ['dr', v.doors.R], ['hl', v.hall.L], ['hr', v.hall.R], ['lm', v.lamp]] as const) this.pads[k]?.classList.toggle('lit', on);
  }

  caption(text: string | null, who = '', eerie = false): void {
    if (!this.hud) return;
    this.parts.caption.classList.toggle('eerie', eerie);
    this.parts.caption.replaceChildren(...(text ? [who ? h('span', { class: 'who' }, `${who}: `) : '', text] : []));
  }

  mute(on: boolean): void {
    if (this.hud) this.parts.mute.hidden = !on;
  }

  toast(title: string, text: string, ms = 6000): void {
    if (!this.hud) return;
    const t = this.parts.toast;
    t.replaceChildren(h('b', {}, title), text);
    t.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (t.hidden = true), ms);
  }

  gameOver(who: Killer | 'blackout', hour: number, candles: number, on: { retry(): void; menu(): void }): void {
    const e = EPITAPHS[who];
    this.show(h('div', { class: 'screen veil over fade' },
      h('h2', {}, e.title),
      h('p', {}, e.line),
      h('p', { class: 'dim' }, `You lasted until ${hour === 0 ? 12 : hour} AM${candles ? ` and lit ${candles} of 5 candles` : ''}.`),
      h('p', { class: 'tip' }, e.tip),
      h('div', { class: 'row' }, h('button', { class: 'choice', click: on.retry }, 'Sit back down'), h('button', { class: 'choice', click: on.menu }, 'Leave')),
    ));
  }

  six(): void {
    this.show(h('div', { class: 'screen solid' }, h('div', { class: 'six', 'aria-label': '6 AM' }, h('div', { class: 'roll' }, h('span', {}, '5'), h('span', {}, '6')), h('div', {}, 'AM'))));
  }

  ending(good: boolean, power: number, candles: number, menu: () => void): void {
    const lines = good
      ? ['Five candles, five chairs. For the first time since 1983 Mother Tallow reached the end of her count and stopped.', 'When the day man came in at six the wax had set, and every one of them was smiling.']
      : ['The day man found you awake in the chair. He did not ask, and you did not say.', `The dining hall was laid for a party. Five chairs, ${candles ? `${candles} of five candles lit` : 'no candles'}. She will count again tomorrow.`];
    this.show(h('div', { class: 'screen ending fade' },
      h('h2', {}, good ? 'House lights up' : 'You lasted the night'),
      ...lines.map((l) => h('p', {}, l)),
      h('p', { class: 'dim' }, `Power left: ${Math.ceil(power)}%. Candles: ${candles} of 5.${good ? '' : ' There is another way for this to end.'}`),
      h('button', { class: 'choice', click: menu }, 'Go home'),
    ));
  }
}

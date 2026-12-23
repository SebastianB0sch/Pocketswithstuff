/**
 * The Wristpad: the gadget that fills the touch screen in the field, with a clock, a
 * step counter, a party monitor and a time-of-day dial. Tap its screen or the side
 * button (or press Y) to change apps; the MENU key opens the field menu.
 */
import { PX } from '../core/view';
import { audio } from '../audio/audio';
import { maxHp } from '../game/creature';
import type { Game } from '../game/game';
import { timeOfDay } from '../world/world3d';
import { arrow, button, disc, pouchIcon, ring, roundRect, snap, text } from './draw';
import { inRect, type Rect } from './list';

const LCD = '#b4cc9a';
const INK = '#2f4a28';
const DIM = '#aac08f';
const APPS = ['clock', 'steps', 'party', 'sky'] as const;

// Seven-segment layout: a b c d e f g.
const DIGITS: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg',
  '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
};

/** One bar of a seven-segment digit, `n` pixels long and three thick, with clipped ends. */
function segment(ctx: CanvasRenderingContext2D, x: number, y: number, n: number, seg: string): void {
  const flat = seg === 'a' || seg === 'g' || seg === 'd';
  const ox = seg === 'b' || seg === 'c' ? n + 1 : 0;
  const oy = seg === 'd' ? (n + 1) * 2 : seg === 'g' || seg === 'e' || seg === 'c' ? n + 1 : 0;
  for (let i = -1; i <= 1; i++) {
    const a = 1 + Math.abs(i);
    const len = n + 1 - a * 2 + 1;
    if (flat) ctx.fillRect(x + (ox + a) * PX, y + (oy + i) * PX, len * PX, PX);
    else ctx.fillRect(x + (ox + i) * PX, y + (oy + a) * PX, PX, len * PX);
  }
}

/** Digits (and ':') in seven-segment style, unlit segments faint. `n` is the segment length in pixels. */
function segText(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, n: number, colon = true): void {
  let cx = snap(x);
  const cy = snap(y);
  for (const ch of str) {
    if (ch === ':') {
      ctx.fillStyle = colon ? INK : DIM;
      ctx.fillRect(cx, cy + Math.round(n * 0.5) * PX, PX * 3, PX * 3);
      ctx.fillRect(cx, cy + Math.round(n * 1.4) * PX, PX * 3, PX * 3);
      cx += PX * 7;
      continue;
    }
    for (const seg of 'abcdefg') {
      ctx.fillStyle = (DIGITS[ch] ?? '').includes(seg) ? INK : DIM;
      segment(ctx, cx, cy, n, seg);
    }
    cx += (n + 6) * PX;
  }
}

export class Wristpad {
  private app = 0;
  private menuRequest = false;
  private press = 0;
  private stepFlash = 0;

  constructor(private g: Game) {}

  private get owned(): boolean {
    return !!this.g.save?.bag.wristpad;
  }

  private layout(): { body: Rect; screen: Rect; side: Rect; menu: Rect; reset: Rect } {
    const touch = this.g.input.touchMode;
    const w = 690;
    const h = 420;
    const x = (this.g.view.width - w) / 2;
    const y = touch ? 18 : 90;
    const screen = { x: x + 48, y: y + 48, w: 510, h: 264 };
    return {
      body: { x, y, w, h },
      screen,
      side: { x: x + w - 105, y: y + 78, w: 75, h: 204 },
      menu: { x: this.g.view.width / 2 - 135, y: touch ? y + h - 84 : 594, w: 270, h: touch ? 66 : 84 },
      reset: { x: screen.x + screen.w - 126, y: screen.y + 15, w: 108, h: 48 },
    };
  }

  /** Steps counted since the last reset. */
  private steps(): number {
    const s = this.g.save;
    return Math.max(0, s.steps - Number(s.flags.wristpadSteps ?? 0));
  }

  onStep(): void {
    this.stepFlash = 0.15;
  }

  /** True once after the MENU key was tapped. */
  menuTapped(): boolean {
    const r = this.menuRequest;
    this.menuRequest = false;
    return r;
  }

  update(dt: number, active: boolean): void {
    this.press = Math.max(0, this.press - dt);
    this.stepFlash = Math.max(0, this.stepFlash - dt);
    if (!active || !this.g.save) return;
    const input = this.g.input;
    const L = this.layout();
    if (input.tapped(L.menu.x, L.menu.y, L.menu.w, L.menu.h)) {
      this.menuRequest = true;
      return;
    }
    if (!this.owned) return;
    const next = () => {
      this.app = (this.app + 1) % APPS.length;
      this.press = 0.15;
      audio.sfx('click');
    };
    if (input.pressed.y) next();
    if (input.tapped(L.side.x, L.side.y, L.side.w, L.side.h)) next();
    else if (APPS[this.app] === 'steps' && input.tapped(L.reset.x, L.reset.y, L.reset.w, L.reset.h)) {
      this.g.save.flags.wristpadSteps = this.g.save.steps;
      audio.sfx('click');
    } else if (input.touch.released && inRect(input.touch.x, input.touch.y, L.screen)) next();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.g.save) return;
    const L = this.layout();
    if (this.owned) this.drawPad(ctx, L);
    else pouchIcon(ctx, this.g.view.width / 2, L.body.y + 210, 120, '#8c6474');
    const m = L.menu;
    button(ctx, m.x, m.y, m.w, m.h, 'MENU', { color: '#e8a848', dark: '#84501c', state: this.g.input.touching(m.x, m.y, m.w, m.h) ? 2 : 0, size: 24 });
  }

  private drawPad(ctx: CanvasRenderingContext2D, L: ReturnType<Wristpad['layout']>): void {
    const b = L.body;
    // A woven strap running off both edges, then the teal case.
    const sy = b.y + 90;
    ctx.fillStyle = '#4c2c3c';
    ctx.fillRect(0, snap(sy), this.g.view.width, 240);
    ctx.fillStyle = '#c88850';
    ctx.fillRect(0, snap(sy) + 6, this.g.view.width, 228);
    ctx.fillStyle = '#e0a868';
    for (let q = 0; q < this.g.view.width; q += 18) for (const dy of [21, 204]) ctx.fillRect(q, snap(sy) + dy, 12, PX);
    ctx.fillStyle = '#1c3c48';
    roundRect(ctx, b.x, b.y, b.w, b.h, 36);
    ctx.fill();
    ctx.fillStyle = '#3c8c94';
    roundRect(ctx, b.x + 6, b.y + 6, b.w - 12, b.h - 18, 30);
    ctx.fill();
    ctx.fillStyle = '#7cc8c4';
    ctx.fillRect(snap(b.x) + 39, snap(b.y) + 9, b.w - 78, 6);
    // Side button.
    const sd = L.side;
    const down = this.press > 0 || this.g.input.touching(sd.x, sd.y, sd.w, sd.h);
    button(ctx, sd.x, sd.y, sd.w, sd.h, '', { color: '#e8a848', dark: '#84501c', state: down ? 2 : 0 });
    arrow(ctx, sd.x + sd.w / 2, sd.y + sd.h / 2 + (down ? 3 : 0), 0, 6, '#84501c');
    // Screen.
    const s = L.screen;
    ctx.fillStyle = '#1c2c30';
    roundRect(ctx, s.x - 9, s.y - 9, s.w + 18, s.h + 18, 12);
    ctx.fill();
    ctx.fillStyle = LCD;
    ctx.fillRect(snap(s.x), snap(s.y), s.w, s.h);
    ctx.fillStyle = '#9cb484';
    ctx.fillRect(snap(s.x), snap(s.y), s.w, 6);
    ctx.fillRect(snap(s.x), snap(s.y), 6, s.h);
    this.drawApp(ctx, s);
    if (!this.g.input.touchMode) APPS.forEach((_, i) => {
      ctx.fillStyle = i === this.app ? '#f8e0a0' : '#286870';
      ctx.fillRect(snap(s.x + s.w / 2 + (i - 1.5) * 36) - 6, snap(b.y + b.h - 63), 12, 12);
    });
  }

  private drawApp(ctx: CanvasRenderingContext2D, s: Rect): void {
    const app = APPS[this.app];
    const ink = { color: INK, shadow: null } as const;
    const mid = s.x + s.w / 2;
    if (app === 'clock') {
      const d = new Date();
      const p2 = (n: number) => String(n).padStart(2, '0');
      segText(ctx, `${p2(d.getHours())}:${p2(d.getMinutes())}`, mid - 177, s.y + 48, 22, d.getSeconds() % 2 === 0);
      const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
      text(ctx, `${days[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`, mid, s.y + s.h - 21, { ...ink, size: 24, align: 'center' });
    } else if (app === 'steps') {
      text(ctx, 'STEPS', s.x + 27, s.y + 51, { ...ink, size: 24 });
      segText(ctx, String(Math.min(99999, this.steps())).padStart(5, '0'), mid - 183, s.y + 96, 20);
      if (this.stepFlash > 0) {
        ctx.fillStyle = INK;
        ctx.fillRect(snap(s.x) + 129, snap(s.y) + 33, 15, 15);
      }
      const r = this.layout().reset;
      ring(ctx, r.x, r.y, r.w, r.h, 6, INK);
      text(ctx, 'RESET', r.x + r.w / 2, r.y + 32, { ...ink, size: 16, align: 'center' });
    } else if (app === 'party') {
      const party = this.g.save.party;
      if (!party.length) {
        text(ctx, 'NO POCKLETS', mid, s.y + s.h / 2 + 9, { ...ink, size: 24, align: 'center' });
        return;
      }
      party.forEach((c, i) => {
        const x = snap(s.x + 24 + (i % 2) * 240);
        const y = snap(s.y + 21 + Math.floor(i / 2) * 81);
        const f = c.hp / maxHp(c);
        text(ctx, c.nickname ?? c.species.toUpperCase(), x, y + 21, { ...ink, size: 16 });
        text(ctx, `L${c.level}`, x + 222, y + 21, { ...ink, size: 16, align: 'right' });
        ring(ctx, x, y + 30, 222, 24, 3, INK);
        const low = f <= 0.2 && Math.floor(this.g.time * 3) % 2;
        ctx.fillStyle = low ? '#6c8858' : INK;
        if (f > 0) ctx.fillRect(x + 6, y + 36, snap(Math.max(PX, 210 * f)), 12);
      });
    } else {
      const tod = timeOfDay();
      const cx = s.x + 150;
      const cy = s.y + s.h / 2;
      ctx.fillStyle = INK;
      if (tod === 'night') {
        disc(ctx, cx, cy, 72);
        ctx.fillStyle = LCD;
        disc(ctx, cx + 33, cy - 21, 60);
      } else {
        disc(ctx, cx, cy, 42);
        const spin = Math.floor(this.g.time * 2) % 2 ? Math.PI / 8 : 0;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + spin;
          disc(ctx, cx + Math.cos(a) * 72, cy + Math.sin(a) * 72, 9);
        }
        if (tod !== 'day') {
          ctx.fillStyle = LCD;
          ctx.fillRect(snap(cx - 99), snap(cy + 15), 198, 87);
          ctx.fillStyle = INK;
          ctx.fillRect(snap(cx - 99), snap(cy + 15), 198, 6);
        }
      }
      text(ctx, tod.toUpperCase(), s.x + 375, cy + 9, { ...ink, size: 24, align: 'center' });
    }
  }
}

/**
 * On-screen controls for touch screens in the overworld: a d-pad on the left,
 * A and B on the right, and a run toggle. They appear once a finger touches the
 * screen and feed the same buttons as the keyboard.
 */
import type { Button, Input } from '../core/input';
import type { View } from '../core/view';
import { arrow, C, disc, outlined, roundRect } from './draw';

type Dir = 'up' | 'down' | 'left' | 'right';

export class TouchPad {
  running = false;
  private dir: Dir | null = null;
  private heldButton: Button | null = null;

  constructor(
    private input: Input,
    private view: View,
  ) {}

  private layout() {
    const H = this.view.height;
    const W = this.view.width;
    return {
      pad: { x: 180, y: H - 180, r: 135 },
      a: { x: W - 105, y: H - 225, r: 72 },
      b: { x: W - 255, y: H - 135, r: 72 },
      run: { x: W / 2, y: H - 90, r: 54 },
    };
  }

  /** Call before the overworld reads input. Returns false when touch controls are off. */
  update(active: boolean): boolean {
    const input = this.input;
    if (!input.touchMode) return false;
    const L = this.layout();
    const t = input.touch;
    let dir: Dir | null = null;
    let btn: Button | null = null;
    if (active && t.down) {
      const dx = t.x - L.pad.x;
      const dy = t.y - L.pad.y;
      if (Math.hypot(dx, dy) < L.pad.r * 1.25 && Math.hypot(dx, dy) > 12) {
        dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      } else if (Math.hypot(t.x - L.a.x, t.y - L.a.y) < L.a.r * 1.3) btn = 'a';
      else if (Math.hypot(t.x - L.b.x, t.y - L.b.y) < L.b.r * 1.3) btn = 'b';
    }
    if (active && t.pressed && Math.hypot(t.x - L.run.x, t.y - L.run.y) < L.run.r * 1.4) this.running = !this.running;
    if (dir !== this.dir) {
      if (this.dir) input.setVirtual(this.dir, false);
      if (dir) input.setVirtual(dir, true);
      this.dir = dir;
    }
    if (btn !== this.heldButton) {
      if (this.heldButton) input.setVirtual(this.heldButton, false);
      if (btn) input.setVirtual(btn, true);
      this.heldButton = btn;
    }
    input.setVirtual('run', active && this.running);
    return true;
  }

  /** True if a tap at this point belongs to the on-screen controls (so it isn't treated as a world tap). */
  owns(x: number, y: number): boolean {
    if (!this.input.touchMode) return false;
    const L = this.layout();
    return [L.pad, L.a, L.b, L.run].some((c) => Math.hypot(x - c.x, y - c.y) < c.r * 1.3);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.input.touchMode) return;
    const L = this.layout();
    const arm = 42;
    const { x, y, r } = L.pad;
    for (const [c, g] of [['#2c2434', 6], ['#e8dcc8', 0]] as [string, number][]) {
      ctx.fillStyle = c;
      roundRect(ctx, x - r - g, y - arm - g, (r + g) * 2, (arm + g) * 2, 12);
      ctx.fill();
      roundRect(ctx, x - arm - g, y - r - g, (arm + g) * 2, (r + g) * 2, 12);
      ctx.fill();
    }
    (['right', 'down', 'left', 'up'] as Dir[]).forEach((d, i) => {
      const ox = [1, 0, -1, 0][i] * (r - 36);
      const oy = [0, 1, 0, -1][i] * (r - 36);
      arrow(ctx, x + ox, y + oy, i as 0 | 1 | 2 | 3, 7, this.dir === d ? C.accent : '#8c7c80');
    });
    const round = (c: { x: number; y: number; r: number }, label: string, light: string, dark: string, on: boolean) => {
      ctx.fillStyle = dark;
      disc(ctx, c.x, c.y + 6, c.r);
      ctx.fillStyle = light;
      disc(ctx, c.x, c.y + (on ? 3 : -3), c.r - 6);
      outlined(ctx, label, c.x, c.y + (label.length > 1 ? 9 : 18) + (on ? 6 : 0), { size: label.length > 1 ? 24 : 36, align: 'center', stroke: dark });
    };
    round(L.a, 'A', '#e06050', '#7c2834', this.heldButton === 'a');
    round(L.b, 'B', '#5c94d4', '#284878', this.heldButton === 'b');
    round(L.run, this.running ? 'RUN' : 'WALK', this.running ? '#5cac68' : '#8c88a8', this.running ? '#24583c' : '#403c5c', this.running);
  }
}

/** Title: the logo over a slow pan across Brightleaf Town, with the menu on the touch screen. */
import { PX } from '../core/view';
import { audio } from '../audio/audio';
import type { Game, Scene } from '../game/game';
import { hasSave, loadOptions, loadSave, newSave, type Options } from '../game/state';
import { drawCreature } from '../gfx/creatures';
import { Overworld } from '../world/overworld';
import { MAPS } from '../world/maps';
import { bands, button, C, disc, outlined, panel, pouchIcon, ring, roundRect, snap, stripes, text } from './draw';
import { runIntro } from './intro';
import { openOptions } from './options';

export class TitleScene implements Scene {
  showWorld = true;
  touchScreen = 'bottom' as const;
  private t = 0;
  private stage: 'press' | 'menu' = 'press';
  private sel = 0;
  private busy = false;
  private options: Options = loadOptions();

  constructor(private g: Game) {
    g.world.load(MAPS.brightleaf);
    g.world.focus.set(12, 0, 12);
    audio.playMusic('title');
  }

  private entries(): string[] {
    return hasSave() ? ['Continue', 'New Game', 'Options'] : ['New Game', 'Options'];
  }

  private rects(): { x: number; y: number; w: number; h: number }[] {
    const w = 540;
    const h = 120;
    const n = this.entries().length;
    const top = (this.g.view.height - n * 150 + 30) / 2;
    return Array.from({ length: n }, (_, i) => ({ x: (this.g.view.width - w) / 2, y: top + i * 150, w, h }));
  }

  update(dt: number): void {
    this.t += dt;
    this.g.world.focus.set(12 + Math.sin(this.t * 0.12) * 5, 0, 12 + Math.cos(this.t * 0.09) * 2);
    if (this.busy) return;
    const input = this.g.input;
    if (this.stage === 'press') {
      if (input.pressed.a || input.pressed.start || input.touch.released) {
        audio.unlock();
        audio.sfx('select');
        this.stage = 'menu';
        input.consume();
      }
      return;
    }
    const n = this.entries().length;
    const before = this.sel;
    if (input.repeat.up) this.sel = (this.sel + n - 1) % n;
    if (input.repeat.down) this.sel = (this.sel + 1) % n;
    if (before !== this.sel) audio.sfx('cursor');
    let pick = input.pressed.a ? this.sel : -1;
    this.rects().forEach((r, i) => {
      if (input.tapped(r.x, r.y, r.w, r.h)) pick = i;
    });
    if (input.pressed.b) this.stage = 'press';
    if (pick >= 0) void this.choose(this.entries()[pick]);
  }

  private async choose(entry: string): Promise<void> {
    this.busy = true;
    audio.sfx('select');
    const g = this.g;
    if (entry === 'Options') {
      await openOptions(g, this.options);
      this.busy = false;
      return;
    }
    if (entry === 'Continue') {
      const s = loadSave();
      if (!s) {
        this.busy = false;
        return;
      }
      await g.fadeOut(0.5);
      g.save = s;
      startOverworld(g, s.map, s.x, s.y, s.facing);
      await g.fadeIn(0.5);
      return;
    }
    await g.fadeOut(0.5);
    const names = await runIntro(g);
    g.save = newSave(names.player, names.rival, this.options);
    startOverworld(g, 'home', g.save.x, g.save.y, 'down');
    await g.fadeIn(0.8);
    const ow = g.top as Overworld;
    await ow.runEnterScript();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const W = this.g.view.width;
    this.drawLogo(ctx, W / 2, 222);
    // The three partners in a row under the logo.
    const y = 645;
    (['sprigfawn', 'kindlekit', 'pupple'] as const).forEach((id, i) => {
      const x = W / 2 + (i - 1) * 270;
      ctx.fillStyle = 'rgba(16,20,40,0.4)';
      disc(ctx, x, y - 9, 87, 15);
      drawCreature(ctx, id, x, y - (i === 1 ? 0 : 6), 240, { t: this.t + i * 0.37 });
    });
    outlined(ctx, 'An original adventure', W / 2, 702, { size: 16, align: 'center' });
  }

  drawBottom(ctx: CanvasRenderingContext2D): void {
    const W = this.g.view.width;
    const H = this.g.view.height;
    stripes(ctx, W, H, '#4c4468', '#565074', this.t);
    if (this.stage === 'press') {
      pouchIcon(ctx, W / 2, 270, 126);
      if (Math.floor(this.t * 1.6) % 2 === 0) outlined(ctx, 'PRESS START', W / 2, 498, { size: 36, align: 'center' });
      const keys = [['Move', 'Arrows / WASD'], ['A', 'Z or Enter'], ['B', 'X or Esc'], ['Menu', 'Tab'], ['Run', 'Shift']];
      keys.forEach(([k, v], i) => {
        const x = 96 + (i % 3) * 273;
        const y = 594 + Math.floor(i / 3) * 48;
        outlined(ctx, k, x, y, { size: 16, color: C.gold });
        outlined(ctx, v, x + 66, y, { size: 16 });
      });
      return;
    }
    this.entries().forEach((e, i) => {
      const r = this.rects()[i];
      button(ctx, r.x, r.y, r.w, r.h, e, { state: this.g.input.touching(r.x, r.y, r.w, r.h) ? 2 : i === this.sel ? 1 : 0, color: '#e06050', dark: '#7c2834', size: 36 });
    });
  }

  /** The name as felt letters sewn onto a denim patch. */
  private drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const w = 660;
    panel(ctx, x - w / 2, y - 168, w, 276, { r: 15, fill: '#3c5c94', rim: '#1c2444', rimLight: '#6c94c8' });
    ctx.fillStyle = '#446aa4';
    for (let q = y - 150; q < y + 90; q += 6) for (let k = 0; k < 2; k++) ctx.fillRect(snap(x - w / 2 + 12), snap(q), w - 24, PX);
    ring(ctx, x - w / 2 + 15, y - 153, w - 30, 246, 9, '#e8b860');
    const letters: [string, string][] = [['P', '#f07060'], ['O', '#f8b048'], ['C', '#f8dc68'], ['K', '#88d070'], ['E', '#68c0e0'], ['T', '#90a0f0'], ['S', '#e088c8']];
    const step = 78;
    letters.forEach(([ch, col], i) => {
      const lx = x + (i - 3) * step;
      const ly = y - 39 + (i % 2 ? 6 : 0);
      // Thicken the strokes: outline and shadow first, then the felt itself.
      const thick = [[0, 0], [6, 0], [0, 6], [6, 6]];
      for (const [dx, dy] of thick) outlined(ctx, ch, lx + dx, ly + dy + 12, { size: 96, align: 'center', color: '#1c2444', stroke: '#1c2444' });
      for (const [dx, dy] of thick) outlined(ctx, ch, lx + dx, ly + dy, { size: 96, align: 'center', color: '#ffffff', stroke: '#ffffff' });
      for (const [dx, dy] of thick) text(ctx, ch, lx + dx, ly + dy, { size: 96, align: 'center', color: col, shadow: null });
    });
    outlined(ctx, 'with STUFF', x, y + 33, { size: 36, align: 'center', stroke: '#1c2444' });
    const pw = 261;
    ctx.fillStyle = '#1c2444';
    roundRect(ctx, x - pw / 2, y + 48, pw, 42, 6);
    ctx.fill();
    bands(ctx, x - pw / 2 + 3, y + 51, pw - 6, 36, ['#f4f8ff', '#c8d4e8', '#a4b4d0']);
    text(ctx, 'IRIDIUM VERSION', x, y + 78, { size: 20, align: 'center', color: '#2c3458', shadow: null });
    // A glint crossing the plate.
    const k = (this.t * 0.7) % 3;
    if (k < 1) {
      ctx.fillStyle = '#ffffff';
      const gx = snap(x - pw / 2 + 12 + k * (pw - 24));
      ctx.fillRect(gx - 6, snap(y + 57), 15, PX);
      ctx.fillRect(gx, snap(y + 57) - 6, PX, 15);
    }
  }
}

export function startOverworld(g: Game, map: string, x: number, y: number, facing: 'up' | 'down' | 'left' | 'right'): Overworld {
  g.world.orbit = 0;
  g.world.zoom = 1;
  const ow = new Overworld(g);
  ow.enter(map, x, y, facing);
  g.reset(ow);
  return ow;
}

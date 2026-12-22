/** The professor's briefcase: pick one of three starter Pocklets. */
import { audio } from '../audio/audio';
import { species } from '../data/species';
import type { Game, Scene } from '../game/game';
import { TYPE_COLORS } from '../data/types';
import { mix } from '../gfx/paint';
import { drawCreature } from '../gfx/creatures';
import { yesNo } from './dialog';
import { C, disc, outlined, panel, pouchIcon, roundRect, stripes, text, typeBadge, wrap } from './draw';

const STARTERS = ['sprigfawn', 'kindlekit', 'pupple'];
const BLURB: Record<string, string> = {
  sprigfawn: 'the Grass-type Sapling Pocklet',
  kindlekit: 'the Fire-type Ember Fox Pocklet',
  pupple: 'the Water-type Pup Pocklet',
};

class StarterScene implements Scene {
  showWorld = true;
  touchScreen = 'bottom' as const;
  private sel = 1;
  private t = 0;
  private asking = false;

  constructor(private g: Game) {}

  private slots(): { x: number; y: number; r: number }[] {
    return STARTERS.map((_, i) => ({ x: 480 + (i - 1) * 255, y: 360, r: 78 }));
  }

  update(dt: number): void {
    this.t += dt;
    if (this.asking) return;
    const input = this.g.input;
    const before = this.sel;
    if (input.repeat.left) this.sel = (this.sel + 2) % 3;
    if (input.repeat.right) this.sel = (this.sel + 1) % 3;
    if (this.sel !== before) audio.sfx('cursor');
    let chosen = input.pressed.a;
    this.slots().forEach((s, i) => {
      if (input.tapped(s.x - 120, s.y - 130, 240, 260)) {
        this.sel = i;
        chosen = true;
      }
    });
    if (chosen) void this.confirm();
  }

  private async confirm(): Promise<void> {
    this.asking = true;
    audio.sfx('select');
    const id = STARTERS[this.sel];
    const ok = await yesNo(this.g, `Will you choose ${species(id).name}, ${BLURB[id]}?`);
    this.asking = false;
    if (ok) this.g.close(this, id);
  }

  /** Top screen: the highlighted Pocklet. */
  draw(ctx: CanvasRenderingContext2D): void {
    const W = this.g.view.width;
    ctx.fillStyle = C.dim;
    ctx.fillRect(0, 0, W, this.g.view.height);
    const id = STARTERS[this.sel];
    const sp = species(id);
    const light = TYPE_COLORS[sp.types[0]][0];
    panel(ctx, 120, 48, 720, 474);
    ctx.fillStyle = mix(light, C.paper, 0.65);
    disc(ctx, 330, 270, 171);
    ctx.fillStyle = mix(light, C.paper, 0.4);
    disc(ctx, 330, 270, 135);
    ctx.fillStyle = 'rgba(40,20,50,0.3)';
    disc(ctx, 330, 420, 108, 18);
    drawCreature(ctx, id, 330, 435, 336, { t: this.t });
    text(ctx, sp.name, 525, 192, { size: 36, maxWidth: 290 });
    sp.types.forEach((t, i) => typeBadge(ctx, t, 525 + i * 108, 222));
    wrap(ctx, `The ${sp.category} Pocklet`, 270, 24).forEach((l, i) => text(ctx, l, 525, 300 + i * 36, { size: 24 }));
  }

  /** Touch screen: the open briefcase. */
  drawBottom(ctx: CanvasRenderingContext2D): void {
    const W = this.g.view.width;
    stripes(ctx, W, this.g.view.height, '#6c4a58', '#785462');
    outlined(ctx, 'Choose your partner!', W / 2, 81, { size: 36, align: 'center' });
    panel(ctx, 60, 150, 840, 435, { rim: '#4c2c20', rimLight: '#a06c40', fill: '#3c6c58' });
    ctx.fillStyle = '#4c2c20';
    roundRect(ctx, 390, 120, 180, 36, 9);
    ctx.fill();
    ctx.fillStyle = '#e0b058';
    roundRect(ctx, 396, 126, 168, 24, 6);
    ctx.fill();
    this.slots().forEach((s, i) => {
      const on = i === this.sel;
      ctx.fillStyle = '#28503f';
      disc(ctx, s.x, s.y + 12, 117);
      ctx.fillStyle = on ? '#f8dc88' : '#4c8068';
      disc(ctx, s.x, s.y + 6, 108);
      pouchIcon(ctx, s.x, s.y - (on && Math.floor(this.t * 4) % 2 ? 9 : 0), s.r, ['#58b048', '#e86838', '#4888e0'][i]);
      outlined(ctx, species(STARTERS[i]).name, s.x, 543, { size: 24, align: 'center', color: on ? C.gold : C.white });
    });
  }
}

export function chooseStarter(g: Game): Promise<string> {
  return g.run<string>(new StarterScene(g));
}

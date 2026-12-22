/**
 * The two screens.
 *
 * The game draws to a pair of 320x240 screens, like a dual-screen handheld: the world
 * and the action on top, touch controls and menus below. Layout uses logical units of
 * which PX make one screen pixel, so each screen is 960 x 720 units. The visible canvas
 * shows both screens, stacked or side by side, enlarged with hard pixel edges.
 */
export const PX = 3;
export const SCREEN_W = 320;
export const SCREEN_H = 240;
export type ScreenId = 'top' | 'bottom';

/** Choices for the options menu. */
export const LAYOUTS = ['Auto', 'Stacked', 'Side by side'];

interface Placed { x: number; y: number; w: number; h: number }

function screenCanvas(): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = SCREEN_W;
  c.height = SCREEN_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export class View {
  readonly pixelW = SCREEN_W;
  readonly pixelH = SCREEN_H;
  /** Logical size of one screen. */
  readonly width = SCREEN_W * PX;
  readonly height = SCREEN_H * PX;
  /** Screen pixels per logical unit. */
  readonly scale = 1 / PX;
  layout = 0;
  readonly screens: Record<ScreenId, CanvasRenderingContext2D> = { top: screenCanvas(), bottom: screenCanvas() };
  private out: CanvasRenderingContext2D;
  private big = document.createElement('canvas');
  private place: Record<ScreenId, Placed> = { top: { x: 0, y: 0, w: 1, h: 1 }, bottom: { x: 0, y: 0, w: 1, h: 1 } };
  private shellDirty = true;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.out = canvas.getContext('2d', { alpha: false })!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** For measuring text outside a draw call. */
  get ctx(): CanvasRenderingContext2D {
    return this.screens.top;
  }

  setLayout(i: number): void {
    this.layout = Math.max(0, Math.min(LAYOUTS.length - 1, i | 0));
    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.round((this.canvas.clientWidth || window.innerWidth) * dpr));
    const H = Math.max(1, Math.round((this.canvas.clientHeight || window.innerHeight) * dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    const gap = 14; // hinge, in screen pixels
    const edge = 6;
    const stacked = Math.min(W / (SCREEN_W + edge * 2), H / (SCREEN_H * 2 + gap + edge * 2));
    const beside = Math.min(W / (SCREEN_W * 2 + gap + edge * 2), H / (SCREEN_H + edge * 2));
    const vertical = this.layout === 1 || (this.layout === 0 && stacked >= beside);
    let k = vertical ? stacked : beside;
    // Whole multiples look best; accept one when it costs little size.
    if (Math.floor(k) >= 1 && Math.floor(k) / k > 0.86) k = Math.floor(k);
    const w = Math.round(SCREEN_W * k);
    const h = Math.round(SCREEN_H * k);
    const g = Math.round(gap * k);
    const x = Math.floor((W - (vertical ? w : w * 2 + g)) / 2);
    const y = Math.floor((H - (vertical ? h * 2 + g : h)) / 2);
    this.place = {
      top: { x, y, w, h },
      bottom: vertical ? { x, y: y + h + g, w, h } : { x: x + w + g, y, w, h },
    };
    this.shellDirty = true;
  }

  /** CSS pixels relative to the canvas -> logical units on one of the screens. */
  toLogical(cssX: number, cssY: number): { x: number; y: number; screen: ScreenId } {
    const k = this.canvas.width / Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const px = cssX * k;
    const py = cssY * k;
    const inside = (p: Placed) => px >= p.x && px < p.x + p.w && py >= p.y && py < p.y + p.h;
    const screen: ScreenId = inside(this.place.top) ? 'top' : 'bottom';
    const p = this.place[screen];
    return { x: ((px - p.x) / p.w) * this.width, y: ((py - p.y) / p.h) * this.height, screen };
  }

  /** Clears a screen and resets its context to logical units. */
  begin(screen: ScreenId): CanvasRenderingContext2D {
    const c = this.screens[screen];
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.clearRect(0, 0, SCREEN_W, SCREEN_H);
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.imageSmoothingEnabled = false;
    return c;
  }

  /** Shows both screens; `world` is drawn behind the top one. */
  present(world: HTMLCanvasElement | null): void {
    if (this.shellDirty) this.drawShell();
    this.show('top', world);
    this.show('bottom', null);
  }

  private show(id: ScreenId, under: HTMLCanvasElement | null): void {
    const o = this.out;
    const p = this.place[id];
    const layers = [under, this.screens[id].canvas].filter((c): c is HTMLCanvasElement => !!c);
    if (p.w % SCREEN_W === 0) {
      o.imageSmoothingEnabled = false;
      if (!under) {
        o.fillStyle = '#000';
        o.fillRect(p.x, p.y, p.w, p.h);
      }
      for (const l of layers) o.drawImage(l, p.x, p.y, p.w, p.h);
      return;
    }
    // In-between sizes: enlarge past the target with hard edges, then shrink smoothly,
    // which keeps every pixel the same width.
    const n = Math.ceil(p.w / SCREEN_W) + 1;
    const b = this.big;
    if (b.width !== SCREEN_W * n) {
      b.width = SCREEN_W * n;
      b.height = SCREEN_H * n;
    }
    const c = b.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#000';
    c.fillRect(0, 0, b.width, b.height);
    for (const l of layers) c.drawImage(l, 0, 0, b.width, b.height);
    o.imageSmoothingEnabled = true;
    o.imageSmoothingQuality = 'high';
    o.drawImage(b, p.x, p.y, p.w, p.h);
  }

  private drawShell(): void {
    this.shellDirty = false;
    const o = this.out;
    o.fillStyle = '#15171f';
    o.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const k = this.place.top.w / SCREEN_W;
    for (const p of Object.values(this.place)) {
      const e = Math.max(2, Math.round(3 * k));
      o.fillStyle = '#2b2f3c';
      o.fillRect(p.x - e, p.y - e, p.w + e * 2, p.h + e * 2);
      o.fillStyle = '#05060a';
      const i = Math.max(1, Math.round(k));
      o.fillRect(p.x - i, p.y - i, p.w + i * 2, p.h + i * 2);
    }
  }
}

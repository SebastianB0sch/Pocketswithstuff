/**
 * Creature sprites: the drawings in creature-art.ts reduced to paletted pixel art.
 */
import { DESIGNS, type Design } from './creature-art';
import { PX } from '../core/view';
import { Painter, hueShift } from './paint';
import { blit, pixelate } from './pixelate';

export interface CreatureOpts {
  back?: boolean;
  shiny?: boolean;
  /** Seconds, for the idle breathing bob. */
  t?: number;
}

const FALLBACK: Design = {
  pal: { body: '#a0a0a0' },
  shiny: 0.5,
  draw(p) {
    p.ellipse(50, 70, 24, 22, 'body');
    p.eye(42, 64, 3, 4);
    p.eye(54, 64, 3.6, 4.6);
  },
};

function design(id: string): Design {
  return DESIGNS[id] ?? FALLBACK;
}

const palCache = new Map<string, Record<string, string>>();

function palette(id: string, d: Design, shiny: boolean): Record<string, string> {
  if (!shiny) return d.pal;
  let pal = palCache.get(id);
  if (!pal) {
    const s = d.shiny;
    pal = typeof s === 'number'
      ? Object.fromEntries(Object.entries(d.pal).map(([k, v]) => [k, hueShift(v, s)]))
      : { ...d.pal, ...s };
    palCache.set(id, pal);
  }
  return pal;
}

/** The smooth original: a size x size box whose bottom-centre is (x, y). */
function drawVector(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, opts: CreatureOpts): void {
  const d = design(id);
  const k = size / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.translate(-50, -100);
  if (opts.back) {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  }
  const p = new Painter(ctx, palette(id, d, !!opts.shiny));
  p.back = !!opts.back;
  d.draw(p);
  ctx.restore();
}

const spriteCache = new Map<string, HTMLCanvasElement>();

/** The creature as a pixel sprite, `px` screen pixels square. Front views face left. */
export function creatureSprite(id: string, px: number, opts: { back?: boolean; shiny?: boolean } = {}): HTMLCanvasElement {
  const size = Math.max(12, Math.round(px));
  const key = `${id}|${size}|${opts.back ? 1 : 0}|${opts.shiny ? 1 : 0}`;
  let c = spriteCache.get(key);
  if (!c) {
    if (spriteCache.size > 256) spriteCache.clear();
    c = pixelate(size, size, (v) => drawVector(v, id, size / 2, size * 0.96, size * 0.92, opts));
    spriteCache.set(key, c);
  }
  return c;
}

/** Draws the sprite with its bottom-centre at (x, y), `size` logical units square. */
export function drawCreature(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, opts: CreatureOpts = {}): void {
  // Idle motion moves in whole pixels: floaters drift, the rest take a small hop.
  let dy = 0;
  if (opts.t !== undefined) dy = design(id).float ? Math.round(Math.sin(opts.t * 2.6) * 2 - 2) : Math.floor(opts.t * 2) % 2;
  const img = creatureSprite(id, size / PX, opts);
  blit(ctx, img, x - (img.width / 2) * PX, y - (img.height - dy) * PX);
}

/** A representative main colour for UI accents. */
export function creatureColor(id: string): string {
  const d = design(id);
  return d.pal[d.main ?? 'body'] ?? Object.values(d.pal)[0];
}

/** Whether the species hovers (no ground contact). */
export function creatureFloats(id: string): boolean {
  return !!design(id).float;
}

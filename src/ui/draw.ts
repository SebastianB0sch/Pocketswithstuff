/**
 * Pixel UI primitives. Panels look like stitched fabric pockets: a dark hem, a
 * lighter band and a row of thread around the cloth. Coordinates are logical units
 * (PX per screen pixel); everything here snaps to whole pixels, so edges stay hard.
 */
import { PX } from '../core/view';
import { TYPE_COLORS, type Type } from '../data/types';
import { pixelArt } from '../gfx/pixelate';
import { drawLine, faceFor, lineWidth } from '../gfx/pixelfont';

export const C = {
  ink: '#38343c',
  inkShadow: '#d4c8b0',
  white: '#ffffff',
  paper: '#fbf4e2',
  frame: '#3c3350',
  frameLight: '#a07850',
  accent: '#e05038',
  select: '#ff8a3a',
  dim: 'rgba(8, 10, 20, 0.55)',
  hpGreen: '#58d068',
  hpYellow: '#f0c838',
  hpRed: '#f05838',
  exp: '#48a8f0',
  gold: '#f8d048',
};

/** Snaps a logical length or position to the pixel grid. */
export const snap = (v: number) => Math.round(v / PX) * PX;

/** True when the context maps logical units straight to screen pixels. */
function onScreen(ctx: CanvasRenderingContext2D): boolean {
  const m = ctx.getTransform();
  return Math.abs(m.a * PX - 1) < 1e-3 && Math.abs(m.d * PX - 1) < 1e-3 && Math.abs(m.b) + Math.abs(m.c) < 1e-6;
}

/** Adds a rounded rectangle with stair-stepped corners to the current path. */
function steppedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const x0 = snap(x), y0 = snap(y), x1 = snap(x + w), y1 = snap(y + h);
  const n = Math.max(0, Math.min(Math.round(r / PX), Math.floor((x1 - x0) / PX / 2), Math.floor((y1 - y0) / PX / 2)));
  const cut: number[] = [];
  for (let i = 0; i < n; i++) cut.push(Math.round(n - Math.sqrt(n * n - (n - i - 0.5) ** 2)) * PX);
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) pts.push([x1 - cut[i], y0 + i * PX], [x1 - cut[i], y0 + (i + 1) * PX]);
  for (let i = n - 1; i >= 0; i--) pts.push([x1 - cut[i], y1 - (i + 1) * PX], [x1 - cut[i], y1 - i * PX]);
  for (let i = 0; i < n; i++) pts.push([x0 + cut[i], y1 - i * PX], [x0 + cut[i], y1 - (i + 1) * PX]);
  for (let i = n - 1; i >= 0; i--) pts.push([x0 + cut[i], y0 + (i + 1) * PX], [x0 + cut[i], y0 + i * PX]);
  if (!n) pts.push([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  if (onScreen(ctx)) steppedRect(ctx, x, y, w, h, r);
  else ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/** A hollow rounded frame `t` pixels thick, drawn inside the rectangle. */
export function ring(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string, t = 1): void {
  const d = t * PX;
  ctx.fillStyle = color;
  ctx.beginPath();
  steppedRect(ctx, x, y, w, h, r);
  steppedRect(ctx, x + d, y + d, w - 2 * d, h - 2 * d, Math.max(0, r - d));
  ctx.fill('evenodd');
}

/** A filled ellipse built from pixel rows. */
export function disc(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry = rx): void {
  const cx = snap(x), cy = snap(y);
  const a = Math.max(1, Math.round(rx / PX)), b = Math.max(1, Math.round(ry / PX));
  ctx.beginPath();
  for (let i = -b; i < b; i++) {
    const half = Math.round(a * Math.sqrt(1 - ((i + 0.5) / b) ** 2)) * PX;
    if (half > 0) ctx.rect(cx - half, cy + i * PX, half * 2, PX);
  }
  ctx.fill();
}

/** Flat colour bands with a dithered row between them, in place of a smooth gradient. */
export function bands(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colors: string[]): void {
  const n = colors.length;
  for (let i = 0; i < n; i++) {
    const a = snap(y + (h * i) / n);
    const b = snap(y + (h * (i + 1)) / n);
    ctx.fillStyle = colors[i];
    ctx.fillRect(snap(x), a, snap(w), b - a);
    if (i) for (let k = 0; k < 2; k++) for (let q = snap(x) + ((k + i) % 2) * PX; q < x + w; q += PX * 2) ctx.fillRect(q, a - PX * (1 + k * 2), PX, PX);
  }
}

/** A row of thread just inside a rectangle. */
function stitches(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  const x0 = snap(x), y0 = snap(y), x1 = snap(x + w), y1 = snap(y + h);
  ctx.fillStyle = color;
  for (let q = x0 + PX * 3; q < x1 - PX * 4; q += PX * 5) {
    ctx.fillRect(q, y0, PX * 3, PX);
    ctx.fillRect(q, y1 - PX, PX * 3, PX);
  }
  for (let q = y0 + PX * 3; q < y1 - PX * 4; q += PX * 5) {
    ctx.fillRect(x0, q, PX, PX * 3);
    ctx.fillRect(x1 - PX, q, PX, PX * 3);
  }
}

/** A cloth pocket: dark hem, coloured band, stitched paper-coloured middle. */
export function panel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { fill?: string; rim?: string; rimLight?: string; r?: number; shadow?: boolean } = {},
): void {
  const r = Math.min(opts.r ?? 12, 15);
  if (opts.shadow !== false) {
    ctx.fillStyle = 'rgba(20,12,30,0.35)';
    roundRect(ctx, x + PX, y + PX, w, h, r);
    ctx.fill();
  }
  ctx.fillStyle = opts.rim ?? C.frame;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.fillStyle = opts.rimLight ?? C.frameLight;
  roundRect(ctx, x + PX, y + PX, w - 2 * PX, h - 2 * PX, r - PX);
  ctx.fill();
  ctx.fillStyle = opts.fill ?? C.paper;
  roundRect(ctx, x + 3 * PX, y + 3 * PX, w - 6 * PX, h - 6 * PX, r - 2 * PX);
  ctx.fill();
  if (w > 90 && h > 60) stitches(ctx, x + 4 * PX, y + 4 * PX, w - 8 * PX, h - 8 * PX, 'rgba(120,80,40,0.28)');
}

/** Bitmap text with a one-pixel drop shadow. `size` is logical and picks the face. */
export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  opts: { size?: number; color?: string; shadow?: string | null; align?: CanvasTextAlign; bold?: boolean; maxWidth?: number } = {},
): void {
  let { face, k } = faceFor(opts.size ?? 20);
  if (opts.maxWidth) {
    if (k > 1 && lineWidth(s, face, k) * PX > opts.maxWidth) k = 1;
    if (lineWidth(s, face, k) * PX > opts.maxWidth) face = 'small';
  }
  // A shadow would clog the small face, so it only gets one when asked.
  const edge = opts.shadow === undefined ? (face === 'small' ? null : C.inkShadow) : opts.shadow;
  drawLine(ctx, s, x, y, { face, k, color: opts.color ?? C.ink, edge, align: opts.align });
}

/** Light text with a dark outline, for labels over busy backgrounds. */
export function outlined(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  opts: { size?: number; color?: string; stroke?: string; align?: CanvasTextAlign; bold?: boolean; maxWidth?: number } = {},
): void {
  let { face, k } = faceFor(opts.size ?? 20);
  if (opts.maxWidth && lineWidth(s, face, k) * PX > opts.maxWidth) {
    if (k > 1) k = 1;
    else face = 'small';
  }
  drawLine(ctx, s, x, y, { face, k, color: opts.color ?? C.white, edge: opts.stroke ?? '#2a2434', outline: true, align: opts.align });
}

export function measure(_ctx: CanvasRenderingContext2D, s: string, size: number): number {
  const { face, k } = faceFor(size);
  return lineWidth(s, face, k) * PX;
}

/** Greedy word wrap to a logical width. Honours explicit "\n". */
export function wrap(ctx: CanvasRenderingContext2D, s: string, width: number, size: number): string[] {
  const lines: string[] = [];
  for (const para of s.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (measure(ctx, next, size) > width && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

export function hpColor(frac: number): string {
  return frac > 0.5 ? C.hpGreen : frac > 0.2 ? C.hpYellow : C.hpRed;
}

/** A notched gauge: dark casing, one-pixel highlight, filled left to right. */
function gauge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, frac: number, color: string, back: string): void {
  const x0 = snap(x), y0 = snap(y), n = Math.max(1, Math.round(w / PX) - 2), rows = Math.max(2, Math.round(h / PX));
  ctx.fillStyle = '#2c2834';
  roundRect(ctx, x0, y0 - PX, (n + 2) * PX, (rows + 2) * PX, PX * 2);
  ctx.fill();
  ctx.fillStyle = back;
  ctx.fillRect(x0 + PX, y0, n * PX, rows * PX);
  const f = Math.max(0, Math.min(1, frac));
  const fill = f > 0 ? Math.max(1, Math.round(n * f)) : 0;
  ctx.fillStyle = color;
  ctx.fillRect(x0 + PX, y0, fill * PX, rows * PX);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(x0 + PX, y0, fill * PX, PX);
}

/** An HP bar with a heart tag. */
export function hpBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, frac: number, h = 10): void {
  text(ctx, '♥', x + 3, y + h + PX, { size: 20, color: '#e84858', shadow: null });
  gauge(ctx, x + 24, y, w + 6, h, frac, hpColor(frac), '#5a5464');
}

export function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, frac: number, color: string, back = '#5a5464'): void {
  gauge(ctx, x, y, w, h, frac, color, back);
}

/** Fits the longest type name. */
export const TYPE_TAG_W = 102;

/** A little fabric label in the type's colours. */
export function typeBadge(ctx: CanvasRenderingContext2D, t: Type, x: number, y: number, w = 64, h = 20): void {
  const [light, dark] = TYPE_COLORS[t];
  tag(ctx, t.toUpperCase(), x, y, Math.max(w, TYPE_TAG_W), Math.max(h, 24), light, dark);
}

function tag(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, w: number, h: number, light: string, dark: string): void {
  const x0 = snap(x), y0 = snap(y), w0 = snap(w), h0 = snap(h);
  ctx.fillStyle = dark;
  roundRect(ctx, x0, y0, w0, h0, PX);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.fillRect(x0 + PX, y0 + PX, w0 - 2 * PX, h0 - 3 * PX);
  text(ctx, label, x0 + w0 / 2, y0 + h0 / 2 + 7, { size: 16, align: 'center', color: '#ffffff', shadow: dark });
}

/** Status condition tag (BRN, PAR...). */
export function statusBadge(ctx: CanvasRenderingContext2D, status: string, x: number, y: number, h = 16): void {
  const colors: Record<string, [string, string]> = { brn: ['#e86030', '#98301c'], psn: ['#a858b8', '#602c74'], par: ['#d8a820', '#806010'], slp: ['#8890a0', '#4c5468'], frz: ['#50b0dc', '#286890'], fnt: ['#c83838', '#701c24'] };
  const [light, dark] = colors[status] ?? ['#888888', '#444444'];
  tag(ctx, status.toUpperCase(), x, y, 48, Math.max(h, 24), light, dark);
}

/** A chunky touch button. `state` 0 normal, 1 hover/selected, 2 pressed. */
export function button(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  opts: { color?: string; dark?: string; state?: number; size?: number; sub?: string; disabled?: boolean; r?: number } = {},
): void {
  const color = opts.disabled ? '#9aa0aa' : opts.color ?? '#5b8de0';
  const dark = opts.disabled ? '#6a707a' : opts.dark ?? '#2f5aa8';
  const pressed = opts.state === 2;
  const r = Math.min(opts.r ?? 12, 12);
  const drop = pressed ? PX : 0;
  if (opts.state === 1) {
    ctx.fillStyle = '#fff8e0';
    roundRect(ctx, x - 2 * PX, y - 2 * PX, w + 4 * PX, h + 4 * PX, r + 2 * PX);
    ctx.fill();
    ctx.fillStyle = C.select;
    roundRect(ctx, x - PX, y - PX, w + 2 * PX, h + 2 * PX, r + PX);
    ctx.fill();
  }
  ctx.fillStyle = dark;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + PX, y + PX + drop, w - 2 * PX, h - (pressed ? 2 : 4) * PX - drop, r - PX);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(snap(x) + 3 * PX, snap(y) + PX + drop, snap(w) - 6 * PX, PX);
  if (w > 100 && h > 54) stitches(ctx, x + 3 * PX, y + 3 * PX + drop, w - 6 * PX, h - 8 * PX, 'rgba(255,255,255,0.45)');
  const size = opts.size ?? 24;
  const { face, k } = faceFor(size);
  const cap = (face === 'small' ? 5 : 7) * k * PX;
  const mid = y + (h - 2 * PX) / 2 + drop + cap / 2 - (opts.sub ? 12 : 0);
  if (color === '#f4f6fa') text(ctx, label, x + w / 2, mid, { size, align: 'center' });
  else outlined(ctx, label, x + w / 2, mid, { size, align: 'center', stroke: dark, maxWidth: w - 12 });
  if (opts.sub) text(ctx, opts.sub, x + w / 2, mid + 26, { size: 16, align: 'center', color: '#ffffff', shadow: dark });
}

/** Fills a small arrow made of pixel rows. dir: 0 right, 1 down, 2 left, 3 up. */
export function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 0 | 1 | 2 | 3, n: number, color: string): void {
  const cx = snap(x), cy = snap(y);
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const half = n - 1 - i;
    const along = (i - Math.floor(n / 2)) * (dir === 0 || dir === 1 ? 1 : -1) * PX;
    if (dir === 0 || dir === 2) ctx.fillRect(cx + along, cy - half * PX, PX, (half * 2 + 1) * PX);
    else ctx.fillRect(cx - half * PX, cy + along, (half * 2 + 1) * PX, PX);
  }
}

/** The selection arrow. */
export function cursor(ctx: CanvasRenderingContext2D, x: number, y: number, _size = 14, t = 0): void {
  const dx = Math.floor(t * 3) % 2 ? PX : 0;
  arrow(ctx, x + 6 + dx, y, 0, 4, C.accent);
}

/** Bouncing "more text" arrow. */
export function moreArrow(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, color = C.accent): void {
  arrow(ctx, x, y + (Math.floor(t * 3) % 2 ? PX : 0), 1, 4, color);
}

const quilts = new Map<string, CanvasPattern>();

/** Quilted backdrop used behind menus: two-tone diamonds with thread along the seams. */
export function stripes(ctx: CanvasRenderingContext2D, w: number, h: number, a: string, b: string, t = 0): void {
  const N = 32;
  const key = a + b;
  let pat = quilts.get(key);
  if (!pat) {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const x = c.getContext('2d')!;
    x.fillStyle = a;
    x.fillRect(0, 0, N, N);
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const u = (px + py) % N;
      const v = (px - py + N) % N;
      if (u < N / 2 === v < N / 2) {
        x.fillStyle = b;
        x.fillRect(px, py, 1, 1);
      }
      if ((u % (N / 2) === 0 && px % 4 < 2) || (v % (N / 2) === 0 && px % 4 < 2)) {
        x.fillStyle = 'rgba(255,255,255,0.22)';
        x.fillRect(px, py, 1, 1);
      }
    }
    pat = ctx.createPattern(c, 'repeat')!;
    quilts.set(key, pat);
  }
  const off = Math.floor(t * 6) % N;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, off, off);
  ctx.fillStyle = pat;
  ctx.fillRect(-off, -off, w / PX, h / PX);
  ctx.restore();
}

/** A Pouch icon (the game's capture item), drawn as a drawstring bag. */
export function pouchIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#d85848', open = 0): void {
  pixelArt(ctx, `pouch|${r}|${color}|${open}`, x, y, r * 1.25, (c) => pouchVector(c, r, color, open));
}

/** The smooth original the pixel version is made from. */
export function pouchVector(ctx: CanvasRenderingContext2D, r: number, color: string, open: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.min(r * 0.16, 10);
  ctx.strokeStyle = '#3a2a2a';
  // Body.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.35);
  ctx.bezierCurveTo(-r * 1.15, r * 0.2, -r * 0.9, r * 0.95, 0, r * 0.95);
  ctx.bezierCurveTo(r * 0.9, r * 0.95, r * 1.15, r * 0.2, r * 0.55, -r * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Shade.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(r * 0.2, r * 0.9);
  ctx.bezierCurveTo(r * 0.8, r * 0.85, r * 1.0, r * 0.3, r * 0.5, -r * 0.3);
  ctx.lineTo(r * 0.35, -r * 0.2);
  ctx.bezierCurveTo(r * 0.7, r * 0.3, r * 0.6, r * 0.8, r * 0.2, r * 0.9);
  ctx.fill();
  // Neck + frill.
  ctx.fillStyle = '#f4e4c8';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.45 - open * r * 0.2, r * 0.62, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#f8d048';
  ctx.lineWidth = r * 0.14;
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, -r * 0.25);
  ctx.quadraticCurveTo(0, -r * 0.1, r * 0.5, -r * 0.25);
  ctx.stroke();
  // Star stitch.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  star(ctx, 0, r * 0.35, r * 0.25);
  ctx.restore();
}

export function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

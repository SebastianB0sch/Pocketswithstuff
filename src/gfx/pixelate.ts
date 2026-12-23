/**
 * Turns vector drawings into DS-style sprites: supersample, reduce to a palette of
 * at most 15 colours, let the dominant palette entry win each pixel (so there are no
 * blended edges), and keep a clean one-pixel dark silhouette.
 */
import { PX } from '../core/view';

const SS = 4;
const MAX_COLORS = 15;

type Draw = (ctx: CanvasRenderingContext2D) => void;

const lum = (r: number, g: number, b: number) => r * 0.3 + g * 0.59 + b * 0.11;

/** Renders `draw` (in output-pixel units) to a w x h sprite. */
export function pixelate(w: number, h: number, draw: Draw, outline = true): HTMLCanvasElement {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  const big = document.createElement('canvas');
  big.width = w * SS;
  big.height = h * SS;
  const b = big.getContext('2d', { willReadFrequently: true })!;
  b.scale(SS, SS);
  draw(b);
  const src = b.getImageData(0, 0, w * SS, h * SS).data;

  // Palette: the most common 5-bit colours that are far enough from each other.
  const hist = new Map<number, number>();
  for (let i = 0; i < src.length; i += 4) {
    if (src[i + 3] < 200) continue;
    const k = ((src[i] >> 3) << 10) | ((src[i + 1] >> 3) << 5) | (src[i + 2] >> 3);
    hist.set(k, (hist.get(k) ?? 0) + 1);
  }
  const pal: [number, number, number][] = [];
  const ranked = [...hist.entries()].sort((p, q) => q[1] - p[1]);
  for (const gap of [900, 260]) {
    for (const [k] of ranked) {
      if (pal.length >= MAX_COLORS) break;
      const c: [number, number, number] = [((k >> 10) & 31) * 8.22, ((k >> 5) & 31) * 8.22, (k & 31) * 8.22];
      if (pal.every((p) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2 > gap)) pal.push(c);
    }
  }
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d')!;
  if (!pal.length) return out;

  const memo = new Map<number, number>();
  const nearest = (r: number, g: number, bl: number) => {
    const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (bl >> 2);
    let best = memo.get(k);
    if (best === undefined) {
      best = 0;
      let bd = Infinity;
      pal.forEach((p, i) => {
        const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - bl) ** 2;
        if (d < bd) { bd = d; best = i; }
      });
      memo.set(k, best);
    }
    return best;
  };
  // Dark lines and bright glints are thin; weight them so they survive the reduction.
  const weight = pal.map((p) => { const l = lum(...p); return l < 70 ? 1.35 : l > 235 ? 1.3 : 1; });
  const idx = new Int16Array(w * h).fill(-1);
  const votes = new Float32Array(pal.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    votes.fill(0);
    let solid = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const i = ((y * SS + sy) * w * SS + x * SS + sx) * 4;
      if (src[i + 3] < 90) continue;
      solid++;
      const n = nearest(src[i], src[i + 1], src[i + 2]);
      votes[n] += weight[n];
    }
    if (solid < (SS * SS) / 2) continue;
    let best = 0;
    for (let i = 1; i < votes.length; i++) if (votes[i] > votes[best]) best = i;
    idx[y * w + x] = best;
  }
  const img = octx.createImageData(w, h);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : idx[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = at(x, y);
    if (n < 0) continue;
    let [r, g, bl] = pal[n];
    const rim = at(x - 1, y) < 0 || at(x + 1, y) < 0 || at(x, y - 1) < 0 || at(x, y + 1) < 0;
    if (outline && rim && lum(r, g, bl) > 78) {
      r = r * 0.38 + 8; g = g * 0.34 + 6; bl = bl * 0.4 + 14;
    }
    const i = (y * w + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = bl; img.data[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  return out;
}

/** Draws a sprite 1:1 on whole pixels, or through the transform when it is scaled or rotated. */
export function blit(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number): void {
  const m = ctx.getTransform();
  ctx.imageSmoothingEnabled = false;
  if (Math.abs(m.b) + Math.abs(m.c) < 1e-6 && Math.abs(m.a * PX - 1) < 1e-3 && Math.abs(m.d * PX - 1) < 1e-3) {
    const px = Math.round(m.a * x + m.e);
    const py = Math.round(m.d * y + m.f);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(img, px, py);
    ctx.restore();
  } else ctx.drawImage(img, x, y, img.width * PX, img.height * PX);
}

const cache = new Map<string, HTMLCanvasElement>();

/**
 * Cached pixel version of a small vector drawing made around (0, 0) in logical units,
 * reaching `reach` units out in every direction.
 */
export function pixelArt(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, reach: number, draw: Draw, outline = true): void {
  const half = Math.ceil(reach / PX);
  const k = `${key}|${half}`;
  let img = cache.get(k);
  if (!img) {
    if (cache.size > 400) cache.clear();
    img = pixelate(half * 2, half * 2, (c) => {
      c.translate(half, half);
      c.scale(1 / PX, 1 / PX);
      draw(c);
    }, outline);
    cache.set(k, img);
  }
  blit(ctx, img, x - half * PX, y - half * PX);
}

let scratch: HTMLCanvasElement | undefined;

/** The sprite blended towards a white silhouette in a few hard steps. */
export function whitened(img: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  scratch ??= document.createElement('canvas');
  scratch.width = img.width;
  scratch.height = img.height;
  const c = scratch.getContext('2d')!;
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = `rgba(255,255,255,${Math.ceil(amount * 4) / 4})`;
  c.fillRect(0, 0, img.width, img.height);
  return scratch;
}

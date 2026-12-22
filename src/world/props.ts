/**
 * Scenery sprites: things that stand upright in the 3D world but are drawn as pixel
 * art. Each is painted once around its foot point and reduced by the pixeliser.
 */
import { pixelate } from '../gfx/pixelate';
import type { Obj } from './mapdef';

type Ctx = CanvasRenderingContext2D;

export interface PropSprite {
  w: number;
  h: number;
  /** Where in the tile (0 = back edge, 1 = front edge) its foot stands. */
  z: number;
  /** Shadow width in tiles, if it casts one. */
  shadow?: number;
  /** Bends in the wind. */
  sway?: boolean;
  draw: (c: Ctx) => void;
}

/** Fills a polygon given relative to the foot point (x right, y up). */
function poly(c: Ctx, color: string, pts: number[]): void {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], -pts[i + 1]);
  c.fill();
}
function blob(c: Ctx, color: string, x: number, y: number, rx: number, ry = rx): void {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, -y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}
const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(x, -y - h, w, h);
};

function trunk(c: Ctx, h: number): void {
  rect(c, '#5c3c28', -3, 0, 6, h);
  rect(c, '#94683f', -2, 1, 2, h);
  rect(c, '#7a5232', 0, 1, 2, h);
}

/** A fir: overlapping skirts of needles, lit from the left. */
function fir(c: Ctx, dark: string, mid: string, light: string, snow?: string): void {
  trunk(c, 8);
  const tiers = [[5, 13, 13], [13, 11, 12], [21, 9, 11], [28, 6, 11]];
  tiers.forEach(([y, r, h], i) => {
    const edge: number[] = [];
    const n = 6;
    for (let k = 0; k <= n; k++) edge.push(-r + (2 * r * k) / n, y + (k % 2 ? 0 : 2.4) + Math.abs(k - n / 2) * 0.7);
    poly(c, '#173c2c', [...edge.map((v, k) => (k % 2 ? v - 1.2 : v * 1.06)), 1.2, y + h + 1.5, -1.2, y + h + 1.5]);
    poly(c, dark, [...edge, 0, y + h]);
    poly(c, mid, [-r + 1.5, y + 3.5, -r * 0.5, y + 1.6, 0, y + 2.6, r * 0.25, y + 3, 0, y + h]);
    poly(c, snow ?? light, [-r * 0.62, y + 4.2, -r * 0.3, y + 3.6, -r * 0.05, y + h - 2]);
    if (snow) poly(c, snow, [-r * 0.7, y + 5, r * 0.55, y + 5.5, 0.5, y + h]);
    if (!snow && i < 3) rect(c, light, 1, y + 4, 2, 1);
  });
}

function blades(c: Ctx, colors: [string, string, string], tall: number): void {
  const xs = [-9, -6.4, -3.6, -1, 1.8, 4.6, 7.2, 9.4];
  xs.forEach((x, i) => {
    const h = tall * [0.7, 1, 0.8, 0.95, 0.72, 1, 0.82, 0.66][i];
    const lean = [-1.6, -0.6, 0.8, -0.8, 1, 0.4, 1.6, 1.2][i];
    poly(c, colors[0], [x - 2, 0, x + lean, h + 1, x + 2, 0]);
    poly(c, i % 2 ? colors[2] : colors[1], [x - 1.2, 0, x + lean, h - 1.4, x + 1, 0]);
  });
}

export const PROPS: Partial<Record<Obj, PropSprite>> = {
  tree: { w: 28, h: 42, z: 0.6, shadow: 1.2, draw: (c) => fir(c, '#28684a', '#3a8a54', '#66b466') },
  snowtree: { w: 28, h: 42, z: 0.6, shadow: 1.2, draw: (c) => fir(c, '#2c6458', '#3f8068', '#66a888', '#f2f8ff') },
  roundtree: {
    w: 28, h: 38, z: 0.6, shadow: 1.2,
    draw(c) {
      trunk(c, 13);
      const lumps: [number, number, number][] = [[-7, 17, 6.5], [7, 17, 6.5], [0, 15, 7], [-6, 25, 6.5], [7, 25, 6], [0, 29, 7]];
      for (const [x, y, r] of lumps) blob(c, '#1f5230', x, y, r + 0.8);
      for (const [x, y, r] of lumps) blob(c, '#3c8a42', x, y, r - 0.4);
      for (const [x, y, r] of lumps) blob(c, '#5cac52', x - r * 0.2, y + r * 0.25, r * 0.68);
      for (const [x, y, r] of lumps) blob(c, '#90d070', x - r * 0.35, y + r * 0.45, r * 0.3, r * 0.22);
    },
  },
  tall: { w: 20, h: 16, z: 0.92, sway: true, draw: (c) => blades(c, ['#1f5c34', '#3f9446', '#74c45c'], 14) },
  snowtall: { w: 20, h: 16, z: 0.92, sway: true, draw: (c) => blades(c, ['#3c6870', '#7cb0a8', '#e8f4fa'], 14) },
  flowers: {
    w: 20, h: 14, z: 0.8,
    draw(c) {
      ([[-6, 8, '#f06878'], [4, 9, '#f8d850'], [-2, 3, '#ffffff'], [7, 3, '#f098d0']] as [number, number, string][]).forEach(([x, y, col]) => {
        rect(c, '#3c7c40', x - 0.5, y - 3, 1, 3);
        rect(c, col, x - 2, y - 0.5, 4, 2);
        rect(c, col, x - 1, y - 1.5, 2, 4);
        rect(c, '#e09030', x - 0.5, y, 1, 1);
      });
    },
  },
  rock: {
    w: 20, h: 16, z: 0.7, shadow: 0.9,
    draw(c) {
      poly(c, '#4c4a5a', [-9, 0, -9, 6, -5, 12, 3, 13, 8, 8, 9, 0]);
      poly(c, '#8c8a9a', [-8, 1, -8, 6, -4.5, 11, 2.5, 12, 7, 7.5, 8, 1]);
      poly(c, '#b8b6c4', [-7, 5, -4, 10, 2, 11, 0, 6]);
      poly(c, '#6c6a7c', [2, 1, 1, 6, 6.5, 7, 8, 1]);
    },
  },
  boulder: {
    w: 22, h: 21, z: 0.8, shadow: 1,
    draw(c) {
      poly(c, '#4a382c', [-10, 0, -11, 8, -7, 17, 3, 19, 10, 12, 10, 0]);
      poly(c, '#94785c', [-9, 1, -10, 8, -6, 16, 2.5, 18, 9, 11.5, 9, 1]);
      poly(c, '#c0a484', [-9, 8, -5.5, 15, 2, 17, 0, 10]);
      poly(c, '#745a42', [3, 1, 1, 9, 8.5, 11, 9, 1]);
    },
  },
  sign: {
    w: 18, h: 20, z: 0.6, shadow: 0.7,
    draw(c) {
      rect(c, '#543824', -2, 0, 4, 9);
      rect(c, '#8c6040', -1, 0, 2, 9);
      rect(c, '#543824', -9, 7, 18, 12);
      rect(c, '#d0a068', -8, 8, 16, 10);
      rect(c, '#e8c490', -8, 16, 16, 2);
      rect(c, '#7a5230', -5, 13, 10, 1);
      rect(c, '#7a5230', -5, 10, 7, 1);
    },
  },
  lamp: {
    w: 14, h: 38, z: 0.55, shadow: 0.6,
    draw(c) {
      rect(c, '#2c3040', -3, 0, 6, 3);
      rect(c, '#2c3040', -1.5, 0, 3, 26);
      rect(c, '#70788c', -0.5, 3, 1, 22);
      rect(c, '#2c3040', -6, 25, 12, 10);
      rect(c, '#ffe890', -5, 26, 10, 7);
      rect(c, '#fffce0', -4, 28, 4, 4);
      rect(c, '#2c3040', -3, 34, 6, 3);
    },
  },
  plant: {
    w: 20, h: 28, z: 0.75, shadow: 0.7,
    draw(c) {
      for (const [x, y, a] of [[-8, 18, 1], [8, 19, 1], [-5, 24, 1], [5, 25, 1], [0, 26, 1]]) {
        poly(c, '#1f5c34', [-2.4, 9, x - a * 2, y, x + a * 1.5, y + 1, 2.4, 9]);
        poly(c, '#58ac50', [-1.2, 10, x - a, y - 1, x + a * 0.5, y - 0.6, 1.2, 10]);
      }
      poly(c, '#6c3420', [-7, 10, -5, 0, 5, 0, 7, 10]);
      poly(c, '#cc7444', [-6, 9, -4, 1, 4, 1, 6, 9]);
      rect(c, '#e89860', -6, 7, 12, 2);
    },
  },
  statue: {
    w: 22, h: 34, z: 0.85, shadow: 1,
    draw(c) {
      rect(c, '#484454', -10, 0, 20, 10);
      rect(c, '#a8a4b4', -9, 1, 18, 8);
      rect(c, '#d0ccd8', -9, 7, 18, 2);
      blob(c, '#54443c', 0, 18, 8.6);
      blob(c, '#b09878', 0, 18, 7.6);
      blob(c, '#d4bc98', -2.4, 20.5, 3.6);
      poly(c, '#54443c', [-5, 24, 0, 33, 5, 24]);
      poly(c, '#c8ac88', [-3.6, 24.5, 0, 31, 3.6, 24.5]);
      rect(c, '#38302c', -4, 17, 2, 3);
      rect(c, '#38302c', 2, 17, 2, 3);
    },
  },
};

export function paintProp(p: PropSprite): HTMLCanvasElement {
  return pixelate(p.w, p.h, (c) => {
    c.translate(p.w / 2, p.h);
    p.draw(c);
  }, false);
}

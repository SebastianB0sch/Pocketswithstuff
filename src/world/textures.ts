/**
 * Pixel textures for the 3D world. One tile is TILE_W texels across and TILE_H deep:
 * the camera foreshortens the ground by exactly that ratio, so near the middle of the
 * screen one texel is one screen pixel. Ground patterns span 2x2 tiles to hide repeats.
 */
import * as THREE from 'three';
import { Rng } from '../core/rng';
import { mix } from '../gfx/paint';
import { drawLine, lineWidth } from '../gfx/pixelfont';

export const TILE_W = 20;
export const TILE_H = 14;

export const GROUND = ['grass', 'tallbase', 'path', 'sand', 'pave', 'wood', 'tile', 'carpetRed', 'carpetBlue', 'gym', 'dirt', 'snow'] as const;
export type Ground = (typeof GROUND)[number];

const SW = TILE_W * 2;
const SH = TILE_H * 2;

/** UV rectangle (u0, v0, u1, v1) for a ground type at a map position. */
export function groundUV(g: Ground, x: number, y: number): [number, number, number, number] {
  const i = GROUND.indexOf(g);
  const qx = ((x % 2) + 2) % 2;
  const qy = ((y % 2) + 2) % 2;
  const W = SW * GROUND.length;
  const e = 0.02;
  return [(i * SW + qx * TILE_W + e) / W, 1 - ((qy + 1) * TILE_H - e) / SH, (i * SW + (qx + 1) * TILE_W - e) / W, 1 - (qy * TILE_H + e) / SH];
}

type Ctx = CanvasRenderingContext2D;

/** Stamps a small motif ("#" = colour a, "o" = colour b), wrapping at the slot edges. */
function stamp(c: Ctx, w: number, h: number, x: number, y: number, rows: string[], a: string, b = a): void {
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === '#' ? a : b;
    c.fillRect((x + i + w) % w, (y + j + h) % h, 1, 1);
  }));
}

function flecks(c: Ctx, rng: Rng, n: number, colors: string[], wide = 2): void {
  for (let i = 0; i < n; i++) stamp(c, SW, SH, rng.int(0, SW - 1), rng.int(0, SH - 1), ['#'.repeat(rng.int(1, wide))], rng.pick(colors));
}

const TUFT = ['#...#', '.#.#.', '.o#o.'];

const PAINT: Record<Ground, (c: Ctx, rng: Rng) => void> = {
  grass(c, rng) {
    fill(c, '#78c060');
    flecks(c, rng, 26, ['#84cc6a', '#70b658'], 3);
    for (const [x, y] of [[4, 3], [25, 6], [13, 12], [33, 17], [7, 21], [22, 24]]) stamp(c, SW, SH, x, y, TUFT, '#58a04c', '#68b054');
  },
  tallbase(c, rng) {
    fill(c, '#4c9848');
    flecks(c, rng, 60, ['#408840', '#58a852'], 3);
  },
  path(c, rng) {
    fill(c, '#e0c890');
    flecks(c, rng, 24, ['#e8d4a0', '#d8bc84'], 4);
    for (const [x, y] of [[6, 5], [28, 9], [17, 17], [35, 23], [3, 24]]) stamp(c, SW, SH, x, y, ['.##.', 'oooo'], '#c8a870', '#b89460');
  },
  sand(c, rng) {
    fill(c, '#f0e0b0');
    flecks(c, rng, 40, ['#e4d09c', '#f8ecc8'], 3);
  },
  pave(c, rng) {
    for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) {
      const x = i * 10 + (j % 2) * 5;
      c.fillStyle = rng.pick(['#d4ccc0', '#ccc4b8', '#dad2c6']);
      c.fillRect(x, j * 7, 10, 7);
      c.fillStyle = '#b0a698';
      c.fillRect(x, j * 7 + 6, 10, 1);
      c.fillRect(x + 9, j * 7, 1, 7);
      c.fillStyle = '#e6dfd4';
      c.fillRect(x, j * 7, 9, 1);
    }
  },
  wood(c, rng) {
    for (let j = 0; j < 7; j++) {
      c.fillStyle = rng.pick(['#d09a62', '#c8925a', '#d6a26a']);
      c.fillRect(0, j * 4, SW, 4);
      c.fillStyle = '#a87040';
      c.fillRect(0, j * 4 + 3, SW, 1);
      c.fillRect((j * 13) % SW, j * 4, 1, 3);
      c.fillStyle = '#dcae78';
      c.fillRect((j * 17 + 5) % 30, j * 4 + 1, 7, 1);
    }
  },
  tile(c) {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      c.fillStyle = (i + j) % 2 ? '#f2ece0' : '#dce6ea';
      c.fillRect(i * 10, j * 7, 10, 7);
      c.fillStyle = '#c4ccd0';
      c.fillRect(i * 10, j * 7 + 6, 10, 1);
    }
  },
  carpetRed(c) { carpet(c, '#c04c54', '#cc5c60', '#e8b860'); },
  carpetBlue(c) { carpet(c, '#5070b4', '#5c7ec0', '#a8c4e8'); },
  gym(c, rng) {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      c.fillStyle = rng.pick(['#b49470', '#ac8c68', '#bc9c78']);
      c.fillRect(i * 20, j * 14, 20, 14);
      c.fillStyle = '#c8aa86';
      c.fillRect(i * 20, j * 14, 20, 1);
      c.fillStyle = '#8c6c4c';
      c.fillRect(i * 20, j * 14 + 13, 20, 1);
      c.fillRect(i * 20 + 19, j * 14, 1, 14);
    }
    flecks(c, rng, 16, ['#a08060', '#c4a480']);
  },
  dirt(c, rng) {
    fill(c, '#a88058');
    flecks(c, rng, 50, ['#98724c', '#b48c64'], 3);
  },
  snow(c, rng) {
    fill(c, '#eef4fa');
    flecks(c, rng, 20, ['#dce8f4', '#ffffff'], 4);
    for (const [x, y] of [[8, 6], [27, 15], [14, 23]]) stamp(c, SW, SH, x, y, ['.###.', '#...#'], '#ccdcec');
  },
};

function fill(c: Ctx, color: string): void {
  c.fillStyle = color;
  c.fillRect(0, 0, SW, SH);
}

function carpet(c: Ctx, a: string, b: string, thread: string): void {
  fill(c, a);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) if ((x + y) % 4 === 0) {
    c.fillStyle = b;
    c.fillRect(x, y, 1, 1);
  }
  for (const [ox, oy] of [[0, 0], [20, 0], [0, 14], [20, 14]]) stamp(c, SW, SH, ox + 8, oy + 5, ['..#..', '.#o#.', '..#..'], thread, b);
}

/** Nearest-filtered texture painted once and cached by key. */
const cache = new Map<string, THREE.CanvasTexture>();
export function paintedTexture(key: string, w: number, h: number, paint: (ctx: Ctx, w: number, h: number) => void, repeat = false): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!, w, h);
  const t = pixelTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}

export function pixelTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

export function groundAtlas(): THREE.CanvasTexture {
  return paintedTexture('ground', SW * GROUND.length, SH, (ctx) => {
    GROUND.forEach((g, i) => {
      const c = document.createElement('canvas');
      c.width = SW;
      c.height = SH;
      PAINT[g](c.getContext('2d')!, new Rng(1000 + i * 77));
      ctx.drawImage(c, i * SW, 0);
    });
  });
}

/**
 * Ragged grass (or snow) creeping over the edge of a neighbouring tile. Four slots side by
 * side: the fringe hangs from the north, east, south and west edge.
 */
export function fringeTexture(kind: 'grass' | 'snow'): THREE.CanvasTexture {
  const [body, lip] = kind === 'grass' ? ['#78c060', '#58a04c'] : ['#eef4fa', '#bccfe2'];
  return paintedTexture(`fringe-${kind}`, TILE_W * 4, TILE_H, (c) => {
    const depth = (i: number) => [2, 3, 3, 2, 1, 2, 3, 4, 3, 2][i % 10];
    const px = (slot: number, x: number, y: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(slot * TILE_W + x, y, 1, 1);
    };
    for (let x = 0; x < TILE_W; x++) {
      const d = depth(x);
      for (let y = 0; y <= d; y++) px(0, x, y, y === d ? lip : body);
      const s = Math.max(1, depth(x + 3) - 1);
      for (let y = 0; y <= s; y++) px(2, x, TILE_H - 1 - y, y === s ? lip : body);
    }
    for (let y = 0; y < TILE_H; y++) {
      const d = depth(y + 1);
      for (let x = 0; x <= d; x++) {
        px(1, TILE_W - 1 - x, y, x === d ? lip : body);
        px(3, x, y, x === d ? lip : body);
      }
    }
  });
}

export function waterTexture(): THREE.CanvasTexture {
  return paintedTexture('water', SW, SH, (c) => {
    fill(c, '#4c98d8');
    for (const [x, y] of [[2, 3], [23, 1], [12, 9], [31, 12], [4, 17], [20, 21], [34, 25]]) {
      stamp(c, SW, SH, x, y, ['..###..', '##...##'], '#8cc8f0');
      stamp(c, SW, SH, x + 1, y + 2, ['.oooo'], '#3c80c0', '#3c80c0');
    }
  }, true);
}

/** Rock face with ledges, for mountains and cliffs. */
export function rockTexture(rows: number): THREE.CanvasTexture {
  return paintedTexture(`rock-${rows}`, TILE_W, rows, (c, w, h) => {
    const rng = new Rng(31);
    c.fillStyle = '#a88a68';
    c.fillRect(0, 0, w, h);
    for (let y = 3; y < h; y += 5) {
      c.fillStyle = '#886a4c';
      for (let x = 0; x < w; x++) c.fillRect(x, y + (((x + y) >> 2) % 2), 1, 1);
      c.fillStyle = '#c4a884';
      for (let x = 0; x < w; x += 3) if (rng.next() > 0.4) c.fillRect(x, y + 2, 2, 1);
    }
    c.fillStyle = '#745840';
    for (let i = 0; i < 4; i++) c.fillRect(rng.int(1, w - 2), rng.int(2, h - 5), 1, 3);
    c.fillStyle = '#6a5038';
    c.fillRect(0, h - 1, w, 1);
  });
}

export function grassTopTexture(): THREE.CanvasTexture {
  return paintedTexture('grasstop', TILE_W, TILE_H, (c, w, h) => {
    c.fillStyle = '#88cc6c';
    c.fillRect(0, 0, w, h);
    stamp(c, w, h, 4, 3, TUFT, '#68b054', '#78c060');
    stamp(c, w, h, 12, 8, TUFT, '#68b054', '#78c060');
    c.fillStyle = '#58a04c';
    c.fillRect(0, h - 1, w, 1);
  });
}

export function hedgeTexture(): THREE.CanvasTexture {
  return paintedTexture('hedge', TILE_W, 12, (c, w, h) => {
    c.fillStyle = '#4c9848';
    c.fillRect(0, 0, w, h);
    for (let y = 1; y < h; y += 4) for (let x = (y % 8 ? 0 : 3); x < w; x += 6) stamp(c, w, h, x, y, ['.##.', '#..o', '.oo.'], '#6cb85c', '#34743c');
    c.fillStyle = '#2c6434';
    c.fillRect(0, h - 1, w, 1);
  });
}

export function wallpaperTexture(a: string, b: string): THREE.CanvasTexture {
  return paintedTexture(`wall-${a}-${b}`, TILE_W, 33, (c, w, h) => {
    c.fillStyle = a;
    c.fillRect(0, 0, w, h);
    c.fillStyle = b;
    for (let x = 0; x < w; x += 10) c.fillRect(x, 0, 5, h);
    c.fillStyle = mix(b, '#806040', 0.25);
    for (let x = 2; x < w; x += 10) for (let y = 6; y < 24; y += 6) c.fillRect(x, y, 1, 2);
    c.fillStyle = '#7a5238';
    c.fillRect(0, 0, w, 3);
    c.fillRect(0, h - 7, w, 7);
    c.fillStyle = '#a87850';
    c.fillRect(0, 1, w, 1);
    c.fillRect(0, h - 6, w, 3);
  });
}

// ---------------------------------------------------------------------------
// Buildings

export interface Facade { wall: string; roof: string; kind: string; w: number; rows: number; door: number; label?: string; labelColor?: string }

/** The whole front of a building as one picture: walls, windows, door, sign. */
export function facadeTexture(f: Facade): THREE.CanvasTexture {
  const W = f.w * TILE_W;
  const H = f.rows;
  return paintedTexture(`front-${JSON.stringify(f)}`, W, H, (c) => {
    const rect = (x: number, y: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    const dark = mix(f.wall, '#604838', 0.35);
    const light = mix(f.wall, '#ffffff', 0.5);
    rect(0, 0, W, H, f.wall);
    if (f.kind === 'gym') {
      for (let y = 0; y < H; y += 5) {
        rect(0, y + 4, W, 1, dark);
        for (let x = (y / 5) % 2 ? 0 : 6; x < W; x += 12) rect(x, y, 1, 4, dark);
        rect(0, y, W, 1, mix(f.wall, '#ffffff', 0.18));
      }
    } else for (let y = 4; y < H; y += 5) {
      rect(0, y, W, 1, dark);
      rect(0, y + 1, W, 1, light);
    }
    // Eave shadow, corner posts and footing.
    rect(0, 0, W, 3, mix(f.wall, '#403050', 0.5));
    rect(0, 0, 3, H, mix(f.wall, '#806040', 0.55));
    rect(W - 3, 0, 3, H, mix(f.wall, '#806040', 0.55));
    rect(0, H - 4, W, 4, '#8c7c74');
    rect(0, H - 4, W, 1, '#b0a094');

    const dx = Math.round(f.door * TILE_W);
    const shop = f.kind === 'center' || f.kind === 'mart' || f.kind === 'lab';
    // Windows.
    for (let i = 0; i < f.w; i++) {
      const x = i * TILE_W + 3;
      if (Math.abs(x + 7 - dx) < 15) continue;
      const y = H - 21;
      rect(x, y - 1, 14, 14, '#54443c');
      rect(x + 1, y, 12, 11, '#f6f0e4');
      rect(x + 2, y + 1, 10, 9, '#7cc0e4');
      rect(x + 2, y + 1, 10, 3, '#a8dcf4');
      c.fillStyle = '#e0f6ff';
      for (let k = 0; k < 4; k++) c.fillRect(x + 4 + k, y + 7 - k, 2, 1);
      if (!shop) {
        rect(x + 6, y + 1, 2, 9, '#f6f0e4');
        rect(x, y + 11, 14, 3, '#a87048');
        for (let k = 0; k < 4; k++) rect(x + 1 + k * 3, y + 10, 2, 2, ['#e86070', '#f8d058', '#f8f0f0', '#e86070'][k]);
      }
    }
    // Door.
    const dh = 19;
    const dw = shop ? 18 : 14;
    rect(dx - dw / 2 - 1, H - dh - 1, dw + 2, dh + 1, '#443430');
    rect(dx - dw / 2, H - dh, dw, dh, shop ? '#f0f4f8' : '#a86c40');
    if (shop) {
      for (const s of [-1, 1]) {
        rect(s < 0 ? dx - 8 : dx + 1, H - dh + 2, 7, dh - 4, '#88c8e8');
        rect(s < 0 ? dx - 8 : dx + 1, H - dh + 2, 7, 5, '#b8e4f8');
      }
    } else {
      rect(dx - 5, H - dh + 2, 10, 6, '#c88c58');
      rect(dx - 5, H - dh + 10, 10, 6, '#c88c58');
      rect(dx + 4, H - 9, 2, 2, '#f8d868');
    }
    if (f.label) {
      const w = lineWidth(f.label, 'small') + 10;
      const x = dx - Math.floor(w / 2);
      const y = H - dh - 14;
      rect(x - 1, y - 1, w + 2, 12, '#3c3038');
      rect(x, y, w, 10, f.labelColor!);
      rect(x, y, w, 1, 'rgba(255,255,255,0.5)');
      drawLine(c, f.label, dx, y + 8, { face: 'small', k: 1, color: '#ffffff', edge: 'rgba(0,0,0,0.35)', align: 'center' });
    }
  });
}

/** Shingle rows, lighter towards the ridge. */
export function roofTexture(color: string, w: number, h: number): THREE.CanvasTexture {
  return paintedTexture(`roof-${color}-${w}-${h}`, w, h, (c) => {
    const light = mix(color, '#fff0d8', 0.28);
    const dark = mix(color, '#301840', 0.32);
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    for (let y = 0, r = 0; y < h; y += 5, r++) {
      c.fillStyle = light;
      c.fillRect(0, y, w, 1);
      c.fillStyle = dark;
      c.fillRect(0, y + 4, w, 1);
      for (let x = r % 2 ? 0 : 4; x < w; x += 8) c.fillRect(x, y + 1, 1, 3);
    }
    c.fillStyle = mix(color, '#201028', 0.6);
    c.fillRect(0, h - 2, w, 2);
    c.fillRect(0, 0, 2, h);
    c.fillRect(w - 2, 0, 2, h);
    c.fillStyle = light;
    c.fillRect(2, h - 3, w - 4, 1);
  });
}

/** Flat roof seen from above: raised rim, panel seams, a vent and a skylight. */
export function flatRoofTexture(color: string, w: number, h: number): THREE.CanvasTexture {
  return paintedTexture(`flat-${color}-${w}-${h}`, w, h, (c) => {
    const light = mix(color, '#ffffff', 0.35);
    const dark = mix(color, '#201838', 0.4);
    c.fillStyle = dark;
    c.fillRect(0, 0, w, h);
    c.fillStyle = light;
    c.fillRect(1, 1, w - 2, h - 2);
    c.fillStyle = dark;
    c.fillRect(4, 4, w - 8, h - 8);
    c.fillStyle = color;
    c.fillRect(5, 5, w - 10, h - 10);
    c.fillStyle = mix(color, '#201838', 0.16);
    for (let x = 15; x < w - 8; x += 12) c.fillRect(x, 5, 1, h - 10);
    c.fillStyle = dark;
    c.fillRect(w - 30, 10, 18, 11);
    c.fillStyle = '#d8dce4';
    c.fillRect(w - 29, 11, 16, 8);
    c.fillStyle = '#8890a0';
    for (let y = 12; y < 18; y += 2) c.fillRect(w - 27, y, 12, 1);
    c.fillStyle = dark;
    c.fillRect(12, 10, 22, 13);
    c.fillStyle = '#90d0f0';
    c.fillRect(13, 11, 20, 11);
    c.fillStyle = '#d0f0ff';
    c.fillRect(15, 12, 6, 2);
    c.fillRect(22, 11, 1, 11);
  });
}

/**
 * Bitmap text. Body text uses the game's own proportional pixel font, drawn below
 * (7 px capitals, 2 px descenders); small labels use Tiny5 (OFL), rasterised once
 * at its native 8 px size. Glyphs are always placed on whole screen pixels.
 */
const G: Record<string, string> = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.', D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '####/#.../#.../###./#.../#.../####', F: '####/#.../#.../###./#.../#.../#...',
  G: '.###./#...#/#..../#.###/#...#/#...#/.###.', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###', J: '..##/...#/...#/...#/...#/#..#/.##.',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#.../#.../#.../#.../#.../#.../####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.', P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.', V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  a: '..../..../.##./...#/.###/#..#/.###', b: '#.../#.../###./#..#/#..#/#..#/###.',
  c: '..../..../.###/#.../#.../#.../.###', d: '...#/...#/.###/#..#/#..#/#..#/.###',
  e: '..../..../.##./#..#/####/#.../.###', f: '.##/#../###/#../#../#../#..',
  g: '..../..../.###/#..#/#..#/#..#/.###/...#/.##.', h: '#.../#.../###./#..#/#..#/#..#/#..#',
  i: '#/./#/#/#/#/#', j: '.#/../.#/.#/.#/.#/.#/.#/#.', k: '#.../#.../#..#/#.#./##../#.#./#..#',
  l: '#./#./#./#./#./#./.#', m: '...../...../####./#.#.#/#.#.#/#.#.#/#.#.#',
  n: '..../..../###./#..#/#..#/#..#/#..#', o: '..../..../.##./#..#/#..#/#..#/.##.',
  p: '..../..../###./#..#/#..#/#..#/###./#.../#...', q: '..../..../.###/#..#/#..#/#..#/.###/...#/...#',
  r: '.../.../#.#/##./#../#../#..', s: '..../..../.###/#.../.##./...#/###.',
  t: '.#./.#./###/.#./.#./.#./.##', u: '..../..../#..#/#..#/#..#/#..#/.###',
  v: '...../...../#...#/#...#/#...#/.#.#./..#..', w: '...../...../#.#.#/#.#.#/#.#.#/#.#.#/.#.#.',
  x: '..../..../#..#/#..#/.##./#..#/#..#', y: '..../..../#..#/#..#/#..#/#..#/.###/...#/.##.',
  z: '..../..../####/...#/.##./#.../####',
  '0': '.##./#..#/#..#/#..#/#..#/#..#/.##.', '1': '.#./##./.#./.#./.#./.#./###', '2': '.##./#..#/...#/..#./.#../#.../####',
  '3': '.##./#..#/...#/.##./...#/#..#/.##.', '4': '..##/.#.#/#..#/#..#/####/...#/...#', '5': '####/#.../###./...#/...#/#..#/.##.',
  '6': '.##./#.../#.../###./#..#/#..#/.##.', '7': '####/...#/...#/..#./..#./.#../.#..', '8': '.##./#..#/#..#/.##./#..#/#..#/.##.',
  '9': '.##./#..#/#..#/.###/...#/...#/.##.',
  ' ': '..', '.': '././././././#', ',': '../../../../../.#/.#/#.', '!': '#/#/#/#/#/./#', '?': '.##./#..#/...#/..#./.#../..../.#..',
  "'": '#/#', '’': '#/#', '"': '#.#/#.#', ':': '././#/././#', ';': '../../.#/../../.#/.#/#.', '-': '.../.../.../###', '−': '..../..../..../####',
  '—': '...../...../...../#####', '+': '...../...../..#../..#../#####/..#../..#..', '/': '...#/...#/..#./..#./.#../.#../#...',
  '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.', '%': '##..#/##..#/...#./..#../.#.../#..##/#..##',
  '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#', $: '..#../.####/#.#../.###./..#.#/####./..#..', '×': '...../...../#...#/.#.#./..#../.#.#./#...#',
  '★': '...#.../...#.../#######/.#####./..###../.##.##./.#...#.', '♪': '..#../..##./..#.#/..#../.##../###../.#...', _: '..../..../..../..../..../..../####',
  '…': '...../...../...../...../...../...../#.#.#', '·': '././././#', '␣': '...../...../...../...../#...#/#...#/#####', é: '..#./.#../.##./#..#/####/#.../.###', '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.', '♥': '...../.#.#./#####/#####/.###./..#../.....',
};

interface Glyph { w: number; px: [number, number][] }
export type Face = 'body' | 'small';

/** Rows above the baseline in every rendered line (room for outlines included). */
const ASCENT = 10;
const LINE_H = 14;
const glyphs = { body: new Map<string, Glyph>(), small: new Map<string, Glyph>() };

for (const [ch, rows] of Object.entries(G)) {
  const r = rows.split('/');
  const px: [number, number][] = [];
  r.forEach((row, y) => [...row].forEach((c, x) => c === '#' && px.push([x, y - 7])));
  glyphs.body.set(ch, { w: r[0].length, px });
}

export async function loadSmallFace(): Promise<void> {
  await document.fonts.load('8px "Tiny 5"').catch(() => {});
  await document.fonts.load('8px "Tiny5"').catch(() => {});
  glyphs.small.clear();
  lines.clear();
}

let raster: CanvasRenderingContext2D | null = null;
function smallGlyph(ch: string): Glyph {
  let g = glyphs.small.get(ch);
  if (g) return g;
  if (!raster) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    raster = c.getContext('2d', { willReadFrequently: true })!;
  }
  raster.clearRect(0, 0, 16, 16);
  raster.font = '8px "Tiny5"';
  raster.fillStyle = '#000';
  raster.fillText(ch, 2, 10);
  const d = raster.getImageData(0, 0, 16, 16).data;
  const px: [number, number][] = [];
  let min = 16;
  let max = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (d[(y * 16 + x) * 4 + 3] < 128) continue;
    px.push([x, y - 10]);
    min = Math.min(min, x);
    max = Math.max(max, x);
  }
  g = px.length ? { w: max - min + 1, px: px.map(([x, y]) => [x - min, y]) } : { w: 2, px: [] };
  glyphs.small.set(ch, g);
  return g;
}

function glyph(face: Face, ch: string): Glyph {
  return face === 'small' ? smallGlyph(ch) : glyphs.body.get(ch) ?? smallGlyph(ch);
}

/** Which face and integer magnification stand in for a logical font size. */
export function faceFor(size: number): { face: Face; k: number } {
  if (size < 20) return { face: 'small', k: 1 };
  return { face: 'body', k: size >= 60 ? 3 : size >= 32 ? 2 : 1 };
}

/** Width in screen pixels. */
export function lineWidth(s: string, face: Face, k = 1): number {
  let w = 0;
  for (const ch of s) w += glyph(face, ch).w + 1;
  return Math.max(0, w - 1) * k;
}

const lines = new Map<string, HTMLCanvasElement>();

/** A rendered line; the text origin is at (2k, ASCENT*k). `edge` is a drop shadow or a full outline. */
function line(s: string, face: Face, k: number, color: string, edge: string | null, outline: boolean): HTMLCanvasElement {
  const key = `${face}${k}${outline ? 'o' : 's'}|${color}|${edge}|${s}`;
  let c = lines.get(key);
  if (c) return c;
  if (lines.size > 800) lines.clear();
  c = document.createElement('canvas');
  c.width = (lineWidth(s, face) + 4) * k;
  c.height = LINE_H * k;
  const x = c.getContext('2d')!;
  const stamp = (dx: number, dy: number, col: string) => {
    x.fillStyle = col;
    let at = 2;
    for (const ch of s) {
      const g = glyph(face, ch);
      for (const [px, py] of g.px) x.fillRect((at + px) * k + dx, (ASCENT + py) * k + dy, k, k);
      at += g.w + 1;
    }
  };
  if (edge && outline) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) stamp(dx, dy, edge);
  else if (edge) {
    stamp(k, 0, edge);
    stamp(0, k, edge);
    stamp(k, k, edge);
  }
  stamp(0, 0, color);
  lines.set(key, c);
  return c;
}

export function drawLine(
  ctx: CanvasRenderingContext2D, s: string, x: number, y: number,
  o: { face: Face; k: number; color: string; edge: string | null; outline?: boolean; align?: CanvasTextAlign },
): void {
  if (!s) return;
  const m = ctx.getTransform();
  const w = lineWidth(s, o.face, o.k);
  let px = Math.round(m.a * x + m.c * y + m.e);
  const py = Math.round(m.b * x + m.d * y + m.f);
  if (o.align === 'center') px -= Math.floor(w / 2);
  else if (o.align === 'right') px -= w;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(line(s, o.face, o.k, o.color, o.edge, !!o.outline), px - 2 * o.k, py - ASCENT * o.k);
  ctx.restore();
}

/**
 * The overworld in real 3D, staged like DS-era games: a low-poly tile world with pixel
 * textures seen through a tilted, narrow camera, with people and scenery as sprites.
 * It renders at the top screen's own 320x240 pixels, and every sprite is placed on
 * whole pixels at its native size, so the pixel art stays intact in the 3D scene.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SCREEN_H, SCREEN_W, type View } from '../core/view';
import type { Facing } from '../game/state';
import { drawCharacter, LOOKS } from '../gfx/characters';
import { pixelate } from '../gfx/pixelate';
import { pouchVector } from '../ui/draw';
import { charAt, LEGEND, mapSize, type Building, type MapDef, type Obj } from './mapdef';
import { PROPS, paintProp } from './props';
import { facadeTexture, flatRoofTexture, fringeTexture, grassTopTexture, groundAtlas, groundUV, hedgeTexture, paintedTexture, pixelTexture, rockTexture, roofTexture, TILE_H, TILE_W, wallpaperTexture, waterTexture } from './textures';

/** Tilt that foreshortens the ground to TILE_H / TILE_W. */
const PITCH = Math.asin(TILE_H / TILE_W);
const FOV = 24;
/** Far enough that a tile at the focus is TILE_W pixels wide. */
const DIST = SCREEN_H / TILE_W / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const ACTOR_W = 24;
const ACTOR_H = 32;
/** Screen pixels per unit of height. */
const RISE = TILE_W * Math.cos(PITCH);
const FACINGS: Facing[] = ['down', 'up', 'left', 'right'];

export type TimeOfDay = 'morning' | 'day' | 'evening' | 'night';

export function timeOfDay(d = new Date()): TimeOfDay {
  const h = d.getHours();
  if (h >= 5 && h < 10) return 'morning';
  if (h >= 10 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'evening';
  return 'night';
}

const LIGHTING: Record<TimeOfDay, { sky: number; ground: number; hemi: number; sun: number; sunColor: number; bg: number; lamps: number; tint: number }> = {
  morning: { sky: 0xfff4e4, ground: 0x9aa880, hemi: 1.7, sun: 1.7, sunColor: 0xffecd0, bg: 0x2c6a4a, lamps: 0, tint: 0xfff6e8 },
  day: { sky: 0xffffff, ground: 0xa0b088, hemi: 1.8, sun: 1.8, sunColor: 0xfffaf0, bg: 0x2c6a4a, lamps: 0, tint: 0xffffff },
  evening: { sky: 0xffdcc0, ground: 0x907868, hemi: 1.6, sun: 1.5, sunColor: 0xffb884, bg: 0x4a4a3c, lamps: 0.7, tint: 0xffd0a8 },
  night: { sky: 0x8c9cf0, ground: 0x4c5488, hemi: 1.6, sun: 0.9, sunColor: 0x98acff, bg: 0x182848, lamps: 1, tint: 0x98a4ec },
};

// ---------------------------------------------------------------------------
// Geometry helpers

function tint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  // mergeGeometries needs identical attribute sets.
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return geo;
}

function at(g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
  g.applyMatrix4(m);
  return g;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  g.computeVertexNormals();
  return g;
}

const box = (w: number, h: number, d: number, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0) => at(tint(new THREE.BoxGeometry(w, h, d), color), x, y + h / 2, z);
const ball = (r: number, detail: number, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => at(tint(new THREE.IcosahedronGeometry(r, detail), color), x, y, z, 0, sx, sy, sz);

/** Template geometry for each instanced prop, built once. */
const templates = new Map<Obj, THREE.BufferGeometry>();

function template(obj: Obj): THREE.BufferGeometry | null {
  const hit = templates.get(obj);
  if (hit) return hit;
  let g: THREE.BufferGeometry | null = null;
  switch (obj) {
    case 'fence':
      g = merge([
        box(0.1, 0.6, 0.1, 0xf4ecdc, -0.42),
        box(0.1, 0.6, 0.1, 0xf4ecdc, 0.42),
        box(1.0, 0.09, 0.06, 0xece2cc, 0, 0.42),
        box(1.0, 0.09, 0.06, 0xece2cc, 0, 0.18),
      ]);
      break;
    case 'ledge':
      g = merge([box(1.0, 0.34, 0.4, 0x94704c, 0, 0, 0.3), box(1.0, 0.06, 0.42, 0x6c4c34, 0, 0, 0.32), box(1.0, 0.08, 0.44, 0x8cd070, 0, 0.32, 0.29)]);
      break;
    case 'bridge':
      g = merge([
        box(1.0, 0.08, 1.0, 0xa87848, 0, -0.06),
        box(0.08, 0.35, 1.0, 0x8a5c34, -0.46, 0),
        box(0.08, 0.35, 1.0, 0x8a5c34, 0.46, 0),
      ]);
      break;
    case 'counter':
      g = merge([box(1.0, 0.78, 0.9, 0xd8b088), box(1.0, 0.1, 0.92, 0x986040, 0, 0.0), box(1.0, 0.3, 0.92, 0xc49870, 0, 0.26), box(1.0, 0.08, 0.96, 0x4c9c98, 0, 0.76), box(1.0, 0.09, 0.62, 0x64b4ac, 0, 0.76, -0.06)]);
      break;
    case 'pc':
      g = merge([box(0.7, 0.95, 0.55, 0xc8ccd8, 0, 0, -0.1), box(0.5, 0.36, 0.02, 0x58b0f0, 0, 0.5, 0.18), box(0.6, 0.1, 0.3, 0x9098a8, 0, 0.3, 0.22)]);
      break;
    case 'shelf':
      g = merge([
        box(0.92, 1.7, 0.5, 0x8a5a34, 0, 0, -0.2),
        box(0.8, 0.3, 0.05, 0xd05040, -0.02, 1.2, 0.06),
        box(0.8, 0.3, 0.05, 0x4870c0, 0.02, 0.75, 0.06),
        box(0.8, 0.3, 0.05, 0x50a050, 0, 0.3, 0.06),
      ]);
      break;
    case 'bookcase':
      g = merge([
        box(0.92, 1.3, 0.5, 0x7a4a2a, 0, 0, -0.2),
        box(0.8, 0.28, 0.05, 0xe0c060, 0, 0.85, 0.06),
        box(0.8, 0.28, 0.05, 0x9050a0, 0, 0.4, 0.06),
      ]);
      break;
    case 'shopshelf':
      g = merge([
        box(0.95, 1.1, 0.7, 0xd8dce4),
        box(0.25, 0.25, 0.25, 0xe85048, -0.28, 1.1),
        box(0.25, 0.3, 0.25, 0x48a0e0, 0.02, 1.1),
        box(0.25, 0.2, 0.25, 0xf0c840, 0.3, 1.1),
        box(0.85, 0.06, 0.05, 0x8890a0, 0, 0.6, 0.36),
      ]);
      break;
    case 'bed':
      g = merge([box(0.9, 0.35, 1.0, 0x8a5a34), box(0.84, 0.12, 0.7, 0x5880d8, 0, 0.35, 0.13), box(0.7, 0.14, 0.26, 0xffffff, 0, 0.35, -0.33)]);
      break;
    case 'table':
      g = merge([
        box(1.0, 0.08, 0.94, 0xa06c3c, 0, 0.55), box(1.0, 0.09, 0.7, 0xc89058, 0, 0.55, 0),
        box(0.08, 0.55, 0.08, 0x8a5a34, -0.38, 0, -0.38),
        box(0.08, 0.55, 0.08, 0x8a5a34, 0.38, 0, -0.38),
        box(0.08, 0.55, 0.08, 0x8a5a34, -0.38, 0, 0.38),
        box(0.08, 0.55, 0.08, 0x8a5a34, 0.38, 0, 0.38),
      ]);
      break;
    case 'chair':
      g = merge([box(0.5, 0.06, 0.5, 0xb07840, 0, 0.35), box(0.5, 0.45, 0.06, 0xa06a38, 0, 0.35, -0.22), box(0.06, 0.35, 0.06, 0x8a5a34, -0.2, 0, 0.2), box(0.06, 0.35, 0.06, 0x8a5a34, 0.2, 0, 0.2)]);
      break;
    case 'tv':
      g = merge([box(0.9, 0.42, 0.5, 0x8a5a34), box(0.75, 0.5, 0.35, 0x303038, 0, 0.42), box(0.62, 0.38, 0.02, 0x60d0f0, 0, 0.48, 0.18)]);
      break;
    case 'stove':
      g = merge([box(0.92, 0.85, 0.7, 0xf4f4f0, 0, 0, -0.1), box(0.92, 0.04, 0.7, 0x404048, 0, 0.85, -0.1), box(0.6, 0.3, 0.02, 0x303038, 0, 0.3, 0.26)]);
      break;
    case 'healer':
      g = merge([
        box(0.95, 0.9, 0.6, 0xe8e8f0, 0, 0, -0.15),
        box(0.85, 0.06, 0.4, 0xc8c8d8, 0, 0.9, -0.15),
        ball(0.08, 1, 0xe85048, -0.25, 0.98, -0.2),
        ball(0.08, 1, 0xe85048, 0, 0.98, -0.2),
        ball(0.08, 1, 0xe85048, 0.25, 0.98, -0.2),
        box(0.4, 0.2, 0.02, 0x50e090, 0, 0.55, 0.16),
      ]);
      break;
    case 'machine':
      g = merge([box(0.9, 1.2, 0.7, 0xb8c0d0, 0, 0, -0.1), box(0.5, 0.3, 0.02, 0x60e0a0, 0, 0.7, 0.26), box(0.1, 0.1, 0.03, 0xf05050, 0.3, 0.3, 0.26)]);
      break;
    case 'crate':
      g = merge([box(0.85, 0.7, 0.85, 0xb88850), box(0.87, 0.08, 0.87, 0x8a5a34, 0, 0.35)]);
      break;
    case 'mat':
      g = merge([box(0.9, 0.02, 0.8, 0x3c7880, 0, 0, 0.05), box(0.74, 0.03, 0.62, 0x58a0a0, 0, 0, 0.05)]);
      break;
    default:
      g = null;
  }
  if (g) templates.set(obj, g);
  return g;
}

// ---------------------------------------------------------------------------
// Sprites in the 3D scene

/** Day/night colour multiplied into every sprite. */
const spriteTint = { value: new THREE.Color(1, 1, 1) };
const swayTime = { value: 0 };

/**
 * A camera-facing sprite drawn at exactly one texel per screen pixel. The foot point is
 * projected and rounded to a pixel; depth is taken from an upright plane through it, so
 * walls and other sprites still overlap correctly.
 */
function spriteMaterial(map: THREE.Texture, w: number, h: number, sway = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, size: { value: new THREE.Vector2(w, h) }, frame: { value: new THREE.Vector4(0, 0, 1, 1) }, tint: spriteTint, time: swayTime },
    vertexShader: `
      uniform vec2 size; uniform vec4 frame; uniform float time;
      varying vec2 vUv;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vec4 foot = m * vec4(0.0, 0.0, 0.0, 1.0);
        vec4 clip = projectionMatrix * viewMatrix * foot;
        vec2 res = vec2(${SCREEN_W}.0, ${SCREEN_H}.0);
        vec2 px = floor((clip.xy / clip.w * 0.5 + 0.5) * res + 0.5);
        vec2 off = floor(vec2(position.x * size.x * length(m[0].xyz), position.y * size.y * length(m[1].xyz)) + 0.5);
        ${sway ? 'off.x += position.y * floor(1.4 * sin(time * 2.0 + foot.x * 0.8 + foot.z * 0.6) + 0.5);' : ''}
        vec4 up = projectionMatrix * viewMatrix * (foot + vec4(0.0, off.y / ${RISE.toFixed(4)}, 0.1, 0.0));
        gl_Position = vec4(((px + off) / res * 2.0 - 1.0) * clip.w, up.z / up.w * clip.w, clip.w);
        vUv = frame.xy + uv * frame.zw;
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform vec3 tint;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(map, vUv);
        if (c.a < 0.5) discard;
        gl_FragColor = vec4(c.rgb * tint, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Unit quad standing on its foot point. */
const spriteQuad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

const atlasCache = new Map<string, THREE.CanvasTexture>();

function characterAtlas(look: string): THREE.CanvasTexture {
  const hit = atlasCache.get(look);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = ACTOR_W * 4;
  c.height = ACTOR_H * 4;
  const ctx = c.getContext('2d')!;
  const L = LOOKS[look] ?? LOOKS.boy;
  FACINGS.forEach((f, row) => {
    for (let frame = 0; frame < 4; frame++) {
      const img = pixelate(ACTOR_W, ACTOR_H, (v) => drawCharacter(v, L, f, frame as 0 | 1 | 2 | 3, ACTOR_W / 2, ACTOR_H - 1, ACTOR_H - 2));
      ctx.drawImage(img, frame * ACTOR_W, row * ACTOR_H);
    }
  });
  const tex = pixelTexture(c);
  atlasCache.set(look, tex);
  return tex;
}

function blobShadow(): THREE.CanvasTexture {
  return paintedTexture('blob', 16, 10, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(20,24,48,0.38)';
    for (let y = 0; y < h; y++) {
      const half = Math.round((w / 2) * Math.sqrt(1 - ((y + 0.5 - h / 2) / (h / 2)) ** 2));
      ctx.fillRect(w / 2 - half, y, half * 2, 1);
    }
  });
}

export class Actor {
  /** Position in tile units (tile centre = integer + 0.5 is handled internally). */
  x = 0;
  y = 0;
  /** Height above ground (ledge hops). */
  lift = 0;
  facing: Facing = 'down';
  frame = 0;
  visible = true;
  readonly group = new THREE.Group();
  private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private shadow: THREE.Mesh;

  constructor(private look: string) {
    this.mesh = new THREE.Mesh(spriteQuad, spriteMaterial(characterAtlas(look), ACTOR_W, ACTOR_H));
    this.mesh.frustumCulled = false;
    this.shadow = flatShadow(0.75, 0.5);
    this.group.add(this.mesh, this.shadow);
  }

  setLook(look: string): void {
    if (look === this.look) return;
    this.look = look;
    this.mesh.material.uniforms.map.value = characterAtlas(look);
  }

  sync(): void {
    this.group.visible = this.visible;
    this.group.position.set(this.x + 0.5, 0, this.y + 0.62);
    this.mesh.position.y = this.lift;
    const row = FACINGS.indexOf(this.facing);
    this.mesh.material.uniforms.frame.value.set((this.frame % 4) * 0.25, 1 - (row + 1) * 0.25, 0.25, 0.25);
    const s = 1 - Math.min(0.4, this.lift * 0.6);
    this.shadow.scale.set(s, s, 1);
  }

  dispose(): void {
    this.mesh.material.dispose();
  }
}

function flatShadow(w: number, d: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.015;
  return m;
}

// ---------------------------------------------------------------------------

interface Rustle {
  mesh: THREE.InstancedMesh;
  index: number;
  base: THREE.Matrix4;
  t: number;
}

export class World3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.5, 120);
  readonly focus = new THREE.Vector3();
  /** Extra camera yaw/zoom for the title screen fly-around. */
  orbit = 0;
  zoom = 1;
  private hemi = new THREE.HemisphereLight(0xffffff, 0x88a070, 1.2);
  private sun = new THREE.DirectionalLight(0xffffff, 1.8);
  private mapGroup = new THREE.Group();
  private actors = new Set<Actor>();
  private time = 0;
  private water: THREE.Texture | null = null;
  private lampMats: THREE.SpriteMaterial[] = [];
  private rustles: Rustle[] = [];
  private tallIndex = new Map<string, { mesh: THREE.InstancedMesh; index: number }>();
  private items = new Map<string, THREE.Object3D>();
  private outdoor = true;
  private tod: TimeOfDay = timeOfDay();

  constructor(
    readonly canvas: HTMLCanvasElement,
    private view: View,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.add(this.hemi, this.sun, this.sun.target, this.mapGroup);
    this.sun.position.set(-4, 10, 6);
    this.renderer.setSize(SCREEN_W, SCREEN_H, false);
    this.camera.aspect = SCREEN_W / SCREEN_H;
    this.camera.updateProjectionMatrix();
  }

  addActor(look: string): Actor {
    const a = new Actor(look);
    this.actors.add(a);
    this.mapGroup.add(a.group);
    return a;
  }

  removeActor(a: Actor): void {
    this.actors.delete(a);
    a.group.removeFromParent();
    a.dispose();
  }

  /** World tile position (+ height) to logical screen units. */
  project(x: number, y: number, h = 0): { x: number; y: number } {
    const v = new THREE.Vector3(x + 0.5, h, y + 0.5).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.view.width, y: ((1 - v.y) / 2) * this.view.height };
  }

  /** Squashes the tall grass on a tile when someone walks into it. */
  rustle(x: number, y: number): void {
    const hit = this.tallIndex.get(`${x},${y}`);
    if (!hit) return;
    const base = new THREE.Matrix4();
    hit.mesh.getMatrixAt(hit.index, base);
    if (this.rustles.some((r) => r.mesh === hit.mesh && r.index === hit.index)) return;
    this.rustles.push({ mesh: hit.mesh, index: hit.index, base, t: 0 });
  }

  /** Item balls lying on the map, keyed by their flag. */
  setItemVisible(flag: string, v: boolean): void {
    const o = this.items.get(flag);
    if (o) o.visible = v;
  }

  // -------------------------------------------------------------------------

  load(map: MapDef, itemBalls: { x: number; y: number; flag: string }[] = []): void {
    for (const a of this.actors) this.removeActor(a);
    this.mapGroup.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && m.geometry !== spriteQuad) m.geometry.dispose?.();
    });
    this.scene.remove(this.mapGroup);
    this.mapGroup = new THREE.Group();
    this.scene.add(this.mapGroup);
    this.lampMats = [];
    this.rustles = [];
    this.tallIndex.clear();
    this.items.clear();
    this.outdoor = map.outdoor;

    const { w, h } = mapSize(map);
    const mx = map.outdoor ? 16 : 0;
    const my = map.outdoor ? 12 : 0;
    const cells: { x: number; y: number; ch: string }[] = [];
    for (let y = -my; y < h + my; y++) for (let x = -mx; x < w + mx; x++) cells.push({ x, y, ch: charAt(map, x, y) });

    this.buildGround(map, cells);
    this.buildWater(map, cells);
    this.buildProps(map, cells);
    for (const b of map.buildings ?? []) this.mapGroup.add(buildBuilding(b));
    if (!map.outdoor) this.buildWalls(map, cells);
    for (const it of itemBalls) {
      const o = itemBillboard();
      o.position.set(it.x + 0.5, 0, it.y + 0.5);
      this.items.set(it.flag, o);
      this.mapGroup.add(o);
    }
    this.applyLighting();
  }

  private buildGround(map: MapDef, cells: { x: number; y: number; ch: string }[]): void {
    const pos: number[] = [];
    const uv: number[] = [];
    for (const { x, y, ch } of cells) {
      const info = LEGEND[ch] ?? LEGEND[' '];
      if (info.obj === 'water' || (ch === ' ' && !map.outdoor)) continue;
      const [u0, v0, u1, v1] = groundUV(info.ground, x, y);
      const x0 = x, x1 = x + 1, z0 = y, z1 = y + 1;
      pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0);
      uv.push(u0, v1, u0, v0, u1, v0, u0, v1, u1, v0, u1, v1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    this.mapGroup.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: groundAtlas() })));
    if (map.outdoor) for (const kind of ['grass', 'snow'] as const) this.buildFringe(map, cells, kind);
  }

  /** Lets grass (or snow) spill raggedly over the edge of paths, paving and sand. */
  private buildFringe(map: MapDef, cells: { x: number; y: number; ch: string }[], kind: 'grass' | 'snow'): void {
    const groundAt = (x: number, y: number) => LEGEND[charAt(map, x, y)]?.ground;
    const covers = (g?: string) => g === kind || (kind === 'grass' && g === 'tallbase');
    const pos: number[] = [];
    const uv: number[] = [];
    for (const { x, y, ch } of cells) {
      if (covers(LEGEND[ch]?.ground) || LEGEND[ch]?.obj === 'water') continue;
      [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], side) => {
        if (!covers(groundAt(x + dx, y + dy))) return;
        const h = 0.004 + side * 0.001;
        pos.push(x, h, y, x, h, y + 1, x + 1, h, y + 1, x, h, y, x + 1, h, y + 1, x + 1, h, y);
        const u0 = side / 4 + 0.0005, u1 = (side + 1) / 4 - 0.0005;
        uv.push(u0, 1, u0, 0, u1, 0, u0, 1, u1, 0, u1, 1);
      });
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    this.mapGroup.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: fringeTexture(kind), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })));
  }

  private buildWater(map: MapDef, cells: { x: number; y: number; ch: string }[]): void {
    const isWater = (x: number, y: number) => LEGEND[charAt(map, x, y)]?.obj === 'water';
    const pos: number[] = [];
    const uv: number[] = [];
    const bank: number[] = [];
    const Y = -0.14;
    for (const { x, y } of cells) {
      if (!isWater(x, y)) continue;
      pos.push(x, Y, y, x, Y, y + 1, x + 1, Y, y + 1, x, Y, y, x + 1, Y, y + 1, x + 1, Y, y);
      uv.push(x / 2, -y / 2, x / 2, -(y + 1) / 2, (x + 1) / 2, -(y + 1) / 2, x / 2, -y / 2, (x + 1) / 2, -(y + 1) / 2, (x + 1) / 2, -y / 2);
      const wall = (ax: number, az: number, bx: number, bz: number) => bank.push(ax, 0, az, ax, Y - 0.05, az, bx, Y - 0.05, bz, ax, 0, az, bx, Y - 0.05, bz, bx, 0, bz);
      if (!isWater(x, y - 1)) wall(x + 1, y, x, y);
      if (!isWater(x, y + 1)) wall(x, y + 1, x + 1, y + 1);
      if (!isWater(x - 1, y)) wall(x, y, x, y + 1);
      if (!isWater(x + 1, y)) wall(x + 1, y + 1, x + 1, y);
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    this.water = waterTexture();
    // A little self-light keeps water bright under every time-of-day lighting.
    const mat = new THREE.MeshLambertMaterial({ map: this.water, color: 0xffffff, emissive: 0x18385a });
    this.mapGroup.add(new THREE.Mesh(g, mat));
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bank, 3));
    bg.computeVertexNormals();
    this.mapGroup.add(new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ color: 0xc8a870, side: THREE.DoubleSide })));
  }

  /** Lamp halos that light up in the evening. */
  private addGlow(x: number, y: number): void {
    const mat = new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x + 0.5, 2.1, y + 0.6);
    sp.scale.set(3.2, 3.2, 1);
    this.lampMats.push(mat);
    this.mapGroup.add(sp);
  }

  private buildProps(map: MapDef, cells: { x: number; y: number; ch: string }[]): void {
    const byObj = new Map<Obj, { x: number; y: number; ch: string }[]>();
    for (const c of cells) {
      const obj = LEGEND[c.ch]?.obj;
      if (!obj || obj === 'water' || obj === 'wall') continue;
      if (!byObj.has(obj)) byObj.set(obj, []);
      byObj.get(obj)!.push(c);
    }
    const isObj = (x: number, y: number, o: Obj) => LEGEND[charAt(map, x, y)]?.obj === o;
    const shadowSpots: { x: number; y: number; s: number }[] = [];
    for (const [obj, list] of byObj) {
      const sprite = PROPS[obj];
      if (sprite) {
        const mat = spriteMaterial(pixelTexture(paintProp(sprite)), sprite.w, sprite.h, sprite.sway);
        const mesh = new THREE.InstancedMesh(spriteQuad, mat, list.length);
        mesh.frustumCulled = false;
        const m = new THREE.Matrix4();
        list.forEach((c, i) => {
          mesh.setMatrixAt(i, m.makeTranslation(c.x + 0.5, 0, c.y + sprite.z));
          if (sprite.sway) this.tallIndex.set(`${c.x},${c.y}`, { mesh, index: i });
          if (sprite.shadow) shadowSpots.push({ x: c.x, y: c.y + sprite.z - 0.5, s: sprite.shadow });
          if (obj === 'lamp') this.addGlow(c.x, c.y);
        });
        this.mapGroup.add(mesh);
        continue;
      }
      const block = blockOf(obj);
      const geo = block?.geo ?? template(obj);
      if (!geo) continue;
      const mesh = new THREE.InstancedMesh(geo, block?.mats ?? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), list.length);
      const m = new THREE.Matrix4();
      list.forEach((c, i) => {
        let ry = 0;
        if (obj === 'fence') {
          const horiz = isObj(c.x - 1, c.y, 'fence') || isObj(c.x + 1, c.y, 'fence');
          const vert = isObj(c.x, c.y - 1, 'fence') || isObj(c.x, c.y + 1, 'fence');
          ry = vert && !horiz ? Math.PI / 2 : 0;
        }
        mesh.setMatrixAt(i, m.makeRotationY(ry).setPosition(c.x + 0.5, 0, c.y + 0.5));
      });
      this.mapGroup.add(mesh);
    }
    if (shadowSpots.length) {
      const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false }), shadowSpots.length);
      const m = new THREE.Matrix4();
      shadowSpots.forEach((p, i) => {
        m.makeScale(p.s, 1, p.s).setPosition(p.x + 0.5, 0.012, p.y + 0.5);
        sh.setMatrixAt(i, m);
      });
      this.mapGroup.add(sh);
    }
  }

  private buildWalls(map: MapDef, cells: { x: number; y: number; ch: string }[]): void {
    const [a, b] = map.wallpaper ?? ['#f0e0c0', '#e8d4b0'];
    const front = new THREE.MeshLambertMaterial({ map: wallpaperTexture(a, b) });
    const top = new THREE.MeshBasicMaterial({ color: 0x3c2c30 });
    const side = new THREE.MeshLambertMaterial({ color: new THREE.Color(b).multiplyScalar(0.8) });
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z.
    const mats = [side, side, top, top, front, side];
    const geo = new THREE.BoxGeometry(1, 2.3, 1);
    geo.translate(0, 1.15, 0);
    for (const c of cells) {
      if (LEGEND[c.ch]?.obj !== 'wall') continue;
      const m = new THREE.Mesh(geo, mats);
      m.position.set(c.x + 0.5, 0, c.y + 0.5);
      this.mapGroup.add(m);
    }
  }

  private applyLighting(): void {
    this.tod = timeOfDay();
    const L = this.outdoor ? LIGHTING[this.tod] : LIGHTING.day;
    this.hemi.color.setHex(L.sky);
    this.hemi.groundColor.setHex(L.ground);
    this.hemi.intensity = this.outdoor ? L.hemi : 1.9;
    this.sun.color.setHex(L.sunColor);
    this.sun.intensity = this.outdoor ? L.sun : 1.5;
    const bg = this.outdoor ? L.bg : 0x0a0a10;
    this.scene.background = new THREE.Color(bg);
    spriteTint.value.setHex(this.outdoor ? L.tint : 0xffffff);
    for (const m of this.lampMats) m.opacity = this.outdoor ? L.lamps * 0.7 : 0;
  }

  render(dt: number): void {
    this.time += dt;
    swayTime.value = this.time;
    // The water pattern moves in whole texels.
    if (this.water) this.water.offset.set(Math.round(Math.sin(this.time * 0.8) * 2) / (TILE_W * 2), Math.floor(this.time * 2.5) / (TILE_H * 2));
    if (timeOfDay() !== this.tod) this.applyLighting();

    for (let i = this.rustles.length - 1; i >= 0; i--) {
      const r = this.rustles[i];
      r.t += dt;
      const p = Math.min(1, r.t / 0.35);
      const squash = 1 - Math.sin(p * Math.PI) * 0.35;
      const m = r.base.clone().multiply(new THREE.Matrix4().makeScale(1 + (1 - squash) * 0.5, squash, 1 + (1 - squash) * 0.5));
      r.mesh.setMatrixAt(r.index, p >= 1 ? r.base : m);
      r.mesh.instanceMatrix.needsUpdate = true;
      if (p >= 1) this.rustles.splice(i, 1);
    }

    const d = DIST / this.zoom;
    const yaw = this.orbit;
    const cx = this.focus.x + 0.5 + Math.sin(yaw) * Math.cos(PITCH) * d;
    const cz = this.focus.z + 0.5 + Math.cos(yaw) * Math.cos(PITCH) * d;
    this.camera.position.set(cx, this.focus.y + Math.sin(PITCH) * d, cz);
    this.camera.lookAt(this.focus.x + 0.5, this.focus.y + 0.5, this.focus.z + 0.5);
    this.camera.updateMatrixWorld();
    for (const a of this.actors) a.sync();
    this.sun.position.set(this.focus.x - 6, 14, this.focus.z + 8);
    this.sun.target.position.set(this.focus.x, 0, this.focus.z);
    this.renderer.render(this.scene, this.camera);
  }
}

// ---------------------------------------------------------------------------
// Buildings

/** Cubes with pixel textures: mountains, cliffs and hedges. */
const blocks = new Map<Obj, { geo: THREE.BufferGeometry; mats: THREE.Material[] }>();
function blockOf(obj: Obj): { geo: THREE.BufferGeometry; mats: THREE.Material[] } | null {
  const height = { mountain: 1.5, cliff: 0.8, hedge: 0.75 }[obj as string];
  if (!height) return null;
  const hit = blocks.get(obj);
  if (hit) return hit;
  const face = obj === 'hedge' ? hedgeTexture() : rockTexture(Math.round(height * RISE));
  const side = new THREE.MeshLambertMaterial({ map: face });
  const top = new THREE.MeshLambertMaterial({ map: obj === 'hedge' ? hedgeTexture() : grassTopTexture() });
  const b = { geo: new THREE.BoxGeometry(1, height, 1).translate(0, height / 2, 0), mats: [side, side, top, top, side, side] };
  blocks.set(obj, b);
  return b;
}

function buildBuilding(b: Building): THREE.Group {
  const g = new THREE.Group();
  const W = b.w;
  const D = b.h;
  const style = {
    house: { wall: '#f4e6cc', roof: '#d0584c', wallH: 2.3 },
    bighouse: { wall: '#f0e0c4', roof: '#4c78c8', wallH: 2.5 },
    center: { wall: '#f8f0e4', roof: '#e8785c', wallH: 2.7 },
    mart: { wall: '#eef2f6', roof: '#4c8cd0', wallH: 2.7 },
    lab: { wall: '#e4e8ec', roof: '#7c8c9c', wallH: 2.8 },
    gym: { wall: '#c0a484', roof: '#8c6450', wallH: 3.0 },
  }[b.kind];
  const wall = b.wall ?? style.wall;
  const roof = b.roof ?? style.roof;
  const H = style.wallH;
  const cx = b.x + W / 2;
  const frontZ = b.y + D - 0.3;
  const backZ = b.y + 0.2;
  const depth = frontZ - backZ;
  const [label, labelColor] = { center: ['REST STOP', '#d05848'], mart: ['SHOP', '#3c78c0'], gym: ['GYM', '#7a5a48'], lab: ['LAB', '#5a6878'] }[b.kind as string] ?? [];

  const plain = new THREE.MeshLambertMaterial({ color: new THREE.Color(wall).multiplyScalar(0.8) });
  const front = new THREE.MeshLambertMaterial({
    map: facadeTexture({ wall, roof, kind: b.kind, w: W, rows: Math.round(H * RISE), door: Math.floor(W / 2) + 0.5, label, labelColor }),
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, depth), [plain, plain, plain, plain, front, plain]);
  body.position.set(cx, H / 2, (frontZ + backZ) / 2);
  g.add(body);

  const over = 0.15;
  const rw = W + over * 2;
  const px = Math.round(rw * TILE_W);
  if (b.kind === 'center' || b.kind === 'mart' || b.kind === 'lab') {
    const top = new THREE.MeshLambertMaterial({ map: flatRoofTexture(roof, px, Math.round((depth + 0.2) * TILE_H)) });
    const rim = new THREE.MeshLambertMaterial({ color: new THREE.Color(roof).multiplyScalar(0.8) });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.45, depth + 0.2), [rim, rim, top, rim, rim, rim]);
    slab.position.set(cx, H + 0.2, (frontZ + backZ) / 2 + 0.05);
    g.add(slab);
  } else {
    // Two slopes meeting at a left-right ridge, overhanging the walls.
    const rise = b.kind === 'gym' ? 1.1 : 1.25;
    const z0 = backZ - 0.1;
    const z1 = frontZ + 0.25;
    const zm = (z0 + z1) / 2;
    const y0 = H - 0.12;
    const y1 = H + rise;
    const x0 = cx - rw / 2;
    const x1 = cx + rw / 2;
    const rows = Math.round((z1 - zm) * TILE_H + (y1 - y0) * RISE);
    const mat = new THREE.MeshLambertMaterial({ map: roofTexture(roof, px, rows), side: THREE.DoubleSide });
    const slope = (za: number, zb: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, y1, zm, x0, y0, za, x1, y0, zb, x0, y1, zm, x1, y0, zb, x1, y1, zm], 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], 2));
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };
    g.add(slope(z1, z1), slope(z0, z0));
    const gable = new THREE.BufferGeometry();
    gable.setAttribute('position', new THREE.Float32BufferAttribute([cx - W / 2, y1 - 0.1, zm, cx - W / 2, y0, backZ, cx - W / 2, y0, frontZ, cx + W / 2, y1 - 0.1, zm, cx + W / 2, y0, frontZ, cx + W / 2, y0, backZ], 3));
    gable.computeVertexNormals();
    g.add(new THREE.Mesh(gable, new THREE.MeshLambertMaterial({ color: new THREE.Color(wall).multiplyScalar(0.8), side: THREE.DoubleSide })));
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.1, 0.16, 0.2), new THREE.MeshLambertMaterial({ color: new THREE.Color(roof).multiplyScalar(0.65) }));
    ridge.position.set(cx, y1, zm);
    g.add(ridge);
    if (b.kind !== 'gym') {
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 0.4), new THREE.MeshLambertMaterial({ color: 0xa87058 }));
      chimney.position.set(b.x + W * 0.78, y1 - 0.05, zm + 0.3);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.52), new THREE.MeshLambertMaterial({ color: 0x6c4438 }));
      cap.position.set(b.x + W * 0.78, y1 + 0.42, zm + 0.3);
      g.add(chimney, cap);
    }
  }
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.3), new THREE.MeshLambertMaterial({ color: 0xd8d0c0 }));
  step.position.set(b.x + Math.floor(W / 2) + 0.5, 0.03, frontZ + 0.15);
  g.add(step);
  return g;
}

function glowTexture(): THREE.CanvasTexture {
  return paintedTexture('glow', 32, 32, (ctx) => {
    for (const [r, a] of [[15, 0.12], [11, 0.16], [7, 0.24], [4, 0.4]]) {
      ctx.fillStyle = `rgba(255,220,140,${a})`;
      for (let y = -r; y < r; y++) {
        const half = Math.round(Math.sqrt(r * r - (y + 0.5) ** 2));
        ctx.fillRect(16 - half, 16 + y, half * 2, 1);
      }
    }
  });
}

let itemTex: THREE.CanvasTexture | null = null;
function itemBillboard(): THREE.Object3D {
  itemTex ??= pixelTexture(pixelate(14, 14, (c) => {
    c.translate(7, 7.4);
    pouchVector(c, 6, '#d85848', 0);
  }));
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(spriteQuad, spriteMaterial(itemTex, 14, 14));
  mesh.frustumCulled = false;
  g.add(mesh, flatShadow(0.6, 0.4));
  return g;
}

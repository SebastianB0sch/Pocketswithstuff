/**
 * The scene stack and main loop.
 *
 * Scenes are pushed with `run()`, which returns a promise of the scene's result, so
 * event scripts read top to bottom: `await g.run(new Dialog(...))`. Only the top
 * scene updates. Each of the two screens is drawn bottom-up from its topmost opaque
 * scene, with the 3D world behind the top screen when a visible scene asks for it.
 */
import type { Input } from '../core/input';
import type { ScreenId, View } from '../core/view';
import type { SaveData } from './state';
import type { World3D } from '../world/world3d';

export interface Scene {
  /** Screen that `draw` paints; the top one unless set. */
  screen?: ScreenId;
  /** Screen whose taps this scene handles; defaults to `screen`. */
  touchScreen?: ScreenId;
  /** Covers the whole screen, so nothing below needs drawing. */
  opaque?: boolean;
  /** Wants the 3D world rendered behind it. */
  showWorld?: boolean;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D): void;
  /** Optional bottom-screen picture for scenes that own both screens. Covers what is below. */
  drawBottom?(ctx: CanvasRenderingContext2D): void;
  /** Called when this scene becomes the top again. */
  resume?(): void;
}

interface Entry {
  scene: Scene;
  resolve: (v: unknown) => void;
}

export class Game {
  save!: SaveData;
  time = 0;
  private stack: Entry[] = [];
  private fade = 0;
  private fadeTarget = 0;
  private fadeSpeed = 4;
  private fadeColor = '#000';
  private fadeWaiters: (() => void)[] = [];

  constructor(
    readonly view: View,
    readonly input: Input,
    readonly world: World3D,
  ) {}

  get top(): Scene | undefined {
    return this.stack[this.stack.length - 1]?.scene;
  }

  /** Pushes a scene and resolves with whatever it passes to `close`. */
  run<T = void>(scene: Scene): Promise<T> {
    return new Promise<T>((resolve) => {
      this.stack.push({ scene, resolve: resolve as (v: unknown) => void });
      this.input.consume();
    });
  }

  /** Removes a scene (normally the top one) and settles its promise. */
  close(scene: Scene, result?: unknown): void {
    const i = this.stack.findIndex((e) => e.scene === scene);
    if (i < 0) return;
    const [e] = this.stack.splice(i, 1);
    this.input.consume();
    this.top?.resume?.();
    e.resolve(result);
  }

  /** Replaces the whole stack (title -> game, game over...). */
  reset(scene: Scene): void {
    this.stack = [];
    void this.run(scene);
  }

  /** Fades to a colour and resolves once fully covered. */
  fadeOut(seconds = 0.25, color = '#000'): Promise<void> {
    this.fadeColor = color;
    this.fadeTarget = 1;
    this.fadeSpeed = 1 / Math.max(0.01, seconds);
    return new Promise((r) => (this.fade >= 1 ? r() : this.fadeWaiters.push(r)));
  }

  fadeIn(seconds = 0.25): Promise<void> {
    this.fadeTarget = 0;
    this.fadeSpeed = 1 / Math.max(0.01, seconds);
    return new Promise((r) => (this.fade <= 0 ? r() : this.fadeWaiters.push(r)));
  }

  wait(seconds: number): Promise<void> {
    return new Promise((resolve) => {
      const scene: Scene = {
        update: (dt) => {
          seconds -= dt;
          if (seconds <= 0) this.close(scene);
        },
        draw: () => {},
      };
      // A wait is transparent and inherits the world view from below.
      Object.defineProperty(scene, 'showWorld', { get: () => this.stack.some((e) => e.scene !== scene && e.scene.showWorld) });
      void this.run(scene).then(resolve);
    });
  }

  frame(dt: number): void {
    this.time += dt;
    if (this.save) this.save.playTime += dt;
    this.input.poll();
    this.input.touchScreen = this.top?.touchScreen ?? this.top?.screen ?? 'top';
    this.top?.update(dt);

    if (this.fade !== this.fadeTarget) {
      const d = this.fadeSpeed * dt;
      this.fade = this.fade < this.fadeTarget ? Math.min(this.fadeTarget, this.fade + d) : Math.max(this.fadeTarget, this.fade - d);
      if (this.fade === this.fadeTarget) {
        const w = this.fadeWaiters;
        this.fadeWaiters = [];
        for (const r of w) r();
      }
    }

    // Top screen: everything from the topmost opaque scene up, over the 3D world.
    const tops = this.stack.map((e) => e.scene).filter((s) => (s.screen ?? 'top') === 'top');
    const visible = tops.slice(Math.max(0, tops.findLastIndex((s) => s.opaque)));
    const wantWorld = visible.some((s) => s.showWorld);
    if (wantWorld) this.world.render(dt);
    this.paint('top', visible.map((s) => (ctx) => s.draw(ctx)));

    // Bottom screen: menus, and the lower half of scenes that use both.
    const lows: { opaque: boolean; draw: (ctx: CanvasRenderingContext2D) => void }[] = [];
    for (const { scene: s } of this.stack) {
      if (s.screen === 'bottom') lows.push({ opaque: !!s.opaque, draw: (c) => s.draw(c) });
      if (s.drawBottom) lows.push({ opaque: true, draw: (c) => s.drawBottom!(c) });
    }
    this.paint('bottom', lows.slice(Math.max(0, lows.findLastIndex((l) => l.opaque))).map((l) => l.draw));
    this.view.present(wantWorld ? this.world.canvas : null);
  }

  private paint(screen: ScreenId, layers: ((ctx: CanvasRenderingContext2D) => void)[]): void {
    const ctx = this.view.begin(screen);
    for (const draw of layers) {
      ctx.save();
      draw(ctx);
      ctx.restore();
    }
    if (this.fade > 0) {
      ctx.globalAlpha = Math.round(this.fade * 8) / 8;
      ctx.fillStyle = this.fadeColor;
      ctx.fillRect(0, 0, this.view.width, this.view.height);
      ctx.globalAlpha = 1;
    }
  }
}

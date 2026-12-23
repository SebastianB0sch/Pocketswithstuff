/**
 * Entry point: sets up the two screens, input, the 3D world and the
 * scene stack, then runs the main loop.
 */
import '@fontsource/tiny5/400.css';
import './style.css';
import { audio } from './audio/audio';
import { Input } from './core/input';
import { View } from './core/view';
import { loadSmallFace } from './gfx/pixelfont';
import { Game } from './game/game';
import { loadOptions } from './game/state';
import { TitleScene } from './ui/title';
import { World3D } from './world/world3d';

async function boot(): Promise<void> {
  const canvas = document.getElementById('screens') as HTMLCanvasElement;
  const view = new View(canvas);
  const options = loadOptions();
  view.setLayout(options.layout);
  audio.setVolumes(options.music, options.sfx);
  const input = new Input(canvas, (x, y) => view.toLogical(x, y));
  const world = new World3D(document.createElement('canvas'), view);
  const g = new Game(view, input, world);
  // The small pixel font must be ready before the first text is measured.
  await Promise.race([
    loadSmallFace(),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  g.reset(new TitleScene(g));

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    requestAnimationFrame(frame);
    if (input.any) audio.unlock();
    try {
      g.frame(dt);
    } catch (e) {
      // Keep the loop alive; a broken frame should not freeze the game.
      console.error(e);
    }
  };
  requestAnimationFrame(frame);
  // Exposed for debugging and automated play-testing.
  (window as unknown as { game: Game }).game = g;
}

void boot();

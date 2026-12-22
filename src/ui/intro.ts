/** The professor's welcome speech and naming the player and rival. */
import { audio } from '../audio/audio';
import type { Game, Scene } from '../game/game';
import { drawTrainerPortrait, LOOKS } from '../gfx/characters';
import { drawCreature } from '../gfx/creatures';
import { say, yesNo } from './dialog';
import { disc, pouchIcon, star } from './draw';
import { enterName } from './naming';

class IntroScene implements Scene {
  opaque = true;
  t = 0;
  who: 'professor' | 'player' | 'rival' | 'none' = 'professor';
  pocklet = 0;
  pouch = 0;
  shrink = 0;

  constructor(private g: Game) {}

  update(dt: number): void {
    this.t += dt;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const W = this.g.view.width;
    const H = this.g.view.height;
    // Concentric pools of light on a dark stage.
    ctx.fillStyle = '#14183a';
    ctx.fillRect(0, 0, W, H);
    ['#1c2350', '#28326c', '#364488', '#4a5ca4'].forEach((c, i) => {
      ctx.fillStyle = c;
      disc(ctx, W / 2, H * 0.4, 470 - i * 95, 330 - i * 66);
    });
    ctx.fillStyle = '#7488c8';
    disc(ctx, W / 2, H * 0.72, 260, 48);
    ctx.fillStyle = '#8ca0dc';
    disc(ctx, W / 2, H * 0.72 - 3, 220, 36);
    const k = 1 - this.shrink;
    if (k <= 0) return;
    ctx.save();
    ctx.translate(W / 2, H * 0.72);
    if (k < 1) ctx.scale(k, k);
    if (this.who !== 'none') drawTrainerPortrait(ctx, LOOKS[this.who], this.who === 'professor' ? -90 : 0, 6, 390);
    if (this.who === 'professor') {
      if (this.pouch > 0 && this.pocklet < 1) pouchIcon(ctx, 140, -120 - Math.sin(this.pouch * Math.PI) * 80, 20, '#d85848', this.pouch > 0.9 ? 1 : 0);
      if (this.pocklet > 0) {
        if (this.pocklet >= 1) drawCreature(ctx, 'lumipix', 150, -10, 210, { t: this.t });
        else star(ctx, 140, -120, 20 + this.pocklet * 60);
      }
    }
    ctx.restore();
  }
}

function tween(g: Game, dur: number, fn: (p: number) => void): Promise<void> {
  return new Promise((resolve) => {
    let t = 0;
    const s: Scene = {
      update: (dt) => {
        t += dt;
        fn(Math.min(1, t / dur));
        if (t >= dur) g.close(s);
      },
      draw: () => {},
    };
    void g.run(s).then(resolve);
  });
}

export async function runIntro(g: Game): Promise<{ player: string; rival: string }> {
  const scene = new IntroScene(g);
  void g.run(scene);
  audio.playMusic('lab');
  await g.fadeIn(0.6);
  const P = 'Professor Hemlock';
  await say(g, 'Hello there! Welcome to the world of Pocklets!', { speaker: P });
  await say(g, 'My name is Hemlock. People call me the Pocklet Professor, though I prefer "Rowdy Old Man With Clipboard".', { speaker: P });
  await say(g, 'This world is home to creatures we call Pocklets. Like this one here...', { speaker: P });
  audio.sfx('throw');
  await tween(g, 0.7, (p) => (scene.pouch = p));
  audio.sfx('sparkle');
  await tween(g, 0.4, (p) => (scene.pocklet = p));
  await say(g, 'This is Lumipix. They say seeing one brings lucky dreams.', { speaker: P });
  await say(g, 'People and Pocklets live side by side. Some play together, some work together, and some battle together as partners.', { speaker: P });
  await say(g, 'Why are they called Pocklets? Because they love snuggling into pockets! And pouches. And, well, stuff.', { speaker: P });
  await say(g, 'But enough about me. Tell me about yourself!', { speaker: P });

  scene.who = 'player';
  let player = '';
  for (;;) {
    player = await enterName(g, 'Your name?', 'Remy');
    if (await yesNo(g, `So, your name is ${player}?`)) break;
  }
  scene.who = 'rival';
  await say(g, 'And this is your best friend and neighbour. The two of you have been rivals since you could walk.', { speaker: P });
  let rival = '';
  for (;;) {
    rival = await enterName(g, 'Your rival\'s name?', 'Dash');
    if (await yesNo(g, `So, your rival is called ${rival}?`)) break;
  }
  scene.who = 'player';
  await say(g, `${player}! Your very own Pocklet adventure is about to unfold.`, { speaker: P });
  await say(g, 'A world of dreams and adventures with Pocklets awaits! Let\'s go!', { speaker: P });
  audio.stopMusic(1);
  await tween(g, 1.0, (p) => (scene.shrink = p));
  await g.fadeOut(0.6);
  g.close(scene);
  return { player, rival };
}

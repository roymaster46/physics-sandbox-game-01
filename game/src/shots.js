// Tumbleworks — shots.js
// One job: deterministic screenshot mode. ?shot=<name>&seed=<n> builds one
// fixed scene, steps the simulation a fixed number of steps, renders once and
// stops — so the same URL always paints the same pixels. The live game never
// uses this path.

import { createWorld, advanceWorld, resetBodyIds } from './physics.js';
import { makeRng } from './random.js';
import { buildShotTower, buildShotCar, buildShotBridge, buildShotCatapult } from './world.js';
import { makeClouds, renderWorld } from './render.js';
import { GRAVITY_PRESETS } from './config.js';

export const SHOT_SCENES = {
  tower: { build: buildShotTower, title: 'Tower collapse — wrecking ball through the beams' },
  car: { build: buildShotCar, title: 'Rocket car mid-jump over the gap' },
  bridge: { build: buildShotBridge, title: 'Bridge snapping under the wrecking ball' },
  catapult: { build: buildShotCatapult, title: 'Player build — catapult firing, crane holding a load' },
};

// Read the shot parameters from the page URL. Returns null in live mode.
export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot || !SHOT_SCENES[shot]) return null;
  const seed = parseInt(q.get('seed') || '7', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 7 };
}

// Build the shot scene, advance it, render it once. Returns the world and
// view so the caller can read counters, or null when not in shot mode.
export function renderShot(ctx, W, H) {
  const params = readShotParams();
  if (!params) return null;
  const scene = SHOT_SCENES[params.shot];
  resetBodyIds();
  const rng = makeRng(params.seed);
  const gravity = GRAVITY_PRESETS.find((g) => g.id === 'earth').g;
  const world = createWorld(gravity);
  const built = scene.build(world, W, H, rng);
  const { groundY, steps } = built;
  advanceWorld(world, steps);
  const clouds = makeClouds(makeRng(params.seed + 101), W, H);
  renderWorld(ctx, world, { W, H, groundY, gap: built.gap || null, clouds, time: steps / 60, ghost: null, dragLine: null });
  document.title = `Tumbleworks — ${scene.title}`;
  const caption = document.getElementById('shot-caption');
  if (caption) {
    caption.textContent = scene.title;
    caption.style.display = 'block';
  }
  window.__shotReady = true;
  window.__shotWorld = world;
  return { world, groundY, steps, gap: built.gap || null, title: scene.title };
}

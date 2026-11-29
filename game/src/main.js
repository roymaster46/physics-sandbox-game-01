// Tumbleworks — main.js
// One job: boot the game, run the loop, wire the toolbar and the HUD, and
// implement the spawn actions input.js calls. The live scene is built once
// and keeps moving: the wrecking ball swings, the rocket car jumps the ramp
// and respawns when it flies off.

import { GAME_TITLE, GRAVITY_PRESETS, DEFAULT_GRAVITY, TOOLS, DEMOS } from './config.js';
import {
  createWorld, makeCircle, makeBox, makeJoint, addBody, addJoint,
  removeBody, removeJoint, stepWorld, bodyAt, jointNear, resetBodyIds,
  spawnDebris,
} from './physics.js';
import { makeRng, randomRange } from './random.js';
import {
  buildDefaultScene, buildTower, buildBridge, buildRocketCar, buildGround,
  buildWrecker, buildRamp, scatterProps,
} from './world.js';
import { makeClouds, renderWorld } from './render.js';
import { ensureAudio, drainSounds, playPlaceSound } from './audio.js';
import { createInput } from './input.js';
import { renderShot } from './shots.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudParts = document.getElementById('hud-parts');
const hudJoints = document.getElementById('hud-joints');
const hudBroken = document.getElementById('hud-broken');
const hudGravity = document.getElementById('hud-gravity');
const hudState = document.getElementById('hud-state');
const pauseBtn = document.getElementById('btn-pause');
const gravityBtn = document.getElementById('btn-gravity');
const clearBtn = document.getElementById('btn-clear');
const palette = document.getElementById('palette');
const demoBar = document.getElementById('demo-bar');

let W = 0;
let H = 0;
let world = null;
let groundY = 0;
let clouds = [];
let rng = makeRng(20261129);
let gravityIndex = GRAVITY_PRESETS.findIndex((g) => g.id === DEFAULT_GRAVITY);
let paused = false;
let tool = 'beam';
let ghost = null;
let dragLine = null;
let demoIndex = 0;
let carRespawnAt = 0;
let car = null;
let lastFrame = 0;
let frameCount = 0;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function buildPalette() {
  palette.innerHTML = '';
  for (const t of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.tool = t.id;
    btn.title = `${t.label} (${t.key}) — ${t.hint}`;
    btn.setAttribute('aria-label', t.label);
    btn.innerHTML = `<span class="tool-key">${t.key}</span><span class="tool-label">${t.label}</span>`;
    btn.addEventListener('click', () => setTool(t.id));
    palette.appendChild(btn);
  }
}

function buildDemoBar() {
  demoBar.innerHTML = '';
  for (const d of DEMOS) {
    const btn = document.createElement('button');
    btn.className = 'demo-btn';
    btn.textContent = `Demo: ${d.label}`;
    btn.addEventListener('click', () => loadDemo(d.id));
    demoBar.appendChild(btn);
  }
}

function setTool(id) {
  tool = id;
  for (const btn of palette.querySelectorAll('.tool-btn')) {
    btn.classList.toggle('active', btn.dataset.tool === id);
  }
  const def = TOOLS.find((t) => t.id === id);
  hudState.textContent = def ? def.hint : '';
}

function updateHud() {
  const parts = world.bodies.filter((b) => !b.fixed).length;
  hudParts.textContent = `Parts ${parts}`;
  hudJoints.textContent = `Joints ${world.joints.length}`;
  hudBroken.textContent = `Snapped ${world.brokenJoints}`;
  hudGravity.textContent = `Gravity: ${GRAVITY_PRESETS[gravityIndex].label}`;
  pauseBtn.textContent = paused ? '▶ Play' : '⏸ Pause';
}

function loadScene(builder) {
  resetBodyIds();
  rng = makeRng(20261129 + demoIndex);
  world = createWorld(GRAVITY_PRESETS[gravityIndex].g);
  clouds = makeClouds(makeRng(99), W, H);
  car = null;
  builder();
  updateHud();
}

function loadDefault() {
  loadScene(() => {
    const scene = buildDefaultScene(world, W, H, rng);
    groundY = scene.groundY;
    car = scene.car;
  });
}

function loadDemo(id) {
  demoIndex++;
  if (id === 'tower') {
    loadScene(() => {
      groundY = buildGround(world, W, H);
      buildTower(world, W * 0.5, groundY, rng);
      buildWrecker(world, W * 0.8, 80, W * 0.62, 200, rng);
      scatterProps(world, W, groundY, rng, 4);
    });
  } else if (id === 'bridge') {
    loadScene(() => {
      groundY = buildGround(world, W, H);
      buildBridge(world, W * 0.2, W * 0.75, groundY, rng);
      buildWrecker(world, W * 0.47, 60, W * 0.47, 150, rng);
    });
  } else if (id === 'car') {
    loadScene(() => {
      groundY = buildGround(world, W, H);
      buildRamp(world, W * 0.3, groundY);
      const built = buildRocketCar(world, W * 0.16, groundY, rng);
      built.rocket.thrustOn = true;
      car = built;
      buildTower(world, W * 0.82, groundY, rng);
    });
  }
  hudState.textContent = `Demo loaded: ${id}. Build on it, break it, rebuild it.`;
}

function cycleDemo() {
  const next = DEMOS[demoIndex % DEMOS.length];
  loadDemo(next.id);
}

function clearWorld() {
  loadScene(() => {
    groundY = buildGround(world, W, H);
  });
  hudState.textContent = 'Cleared. Pick a tool and build something.';
}

function cycleGravity() {
  gravityIndex = (gravityIndex + 1) % GRAVITY_PRESETS.length;
  if (world) world.gravity = GRAVITY_PRESETS[gravityIndex].g;
  gravityBtn.textContent = `🌍 ${GRAVITY_PRESETS[gravityIndex].label}`;
  updateHud();
}

function togglePause() {
  paused = !paused;
  updateHud();
}

// ---- spawn actions (called by input.js) ------------------------------------

function placeBody(body) {
  const added = addBody(world, body);
  if (added) {
    playPlaceSound();
    spawnDebris(world, body.x, body.y, '#ffffff', 4, 90);
    updateHud();
  }
  return added;
}

const actions = {
  tool: () => tool,
  setTool,
  ensureAudio,
  setGhost: (g) => { ghost = g; },
  setDragLine: (d) => { dragLine = d; },
  bodyAt: (x, y) => bodyAt(world, x, y),
  togglePause,
  cycleGravity,
  clearWorld,
  cycleDemo,
  spawnBeam(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    placeBody(makeBox((x1 + x2) / 2, (y1 + y2) / 2, Math.min(len, 320), 15, { angle, material: 'wood' }));
  },
  spawnPlank(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    placeBody(makeBox((x1 + x2) / 2, (y1 + y2) / 2, Math.min(len, 340), 11, { angle, material: 'plank' }));
  },
  spawnBall(x, y) {
    placeBody(makeCircle(x, y, 18, { material: 'rubber' }));
  },
  spawnWheel(x, y) {
    placeBody(makeCircle(x, y, 24, { material: 'tire' }));
  },
  spawnRope(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const links = Math.max(3, Math.min(12, Math.round(len / 22)));
    let prev = null;
    let prevX = x1;
    let prevY = y1;
    for (let i = 0; i < links; i++) {
      const lx = x1 + ((x2 - x1) * (i + 0.5)) / links;
      const ly = y1 + ((y2 - y1) * (i + 0.5)) / links;
      const link = makeCircle(lx, ly, 5, { material: 'steel' });
      addBody(world, link);
      if (prev) addJoint(world, makeJoint(prev, link, 0, 0, 0, 0, 'rope'));
      else addJoint(world, makeJoint(null, link, prevX, prevY, 0, 0, 'rope'));
      prev = link;
    }
    playPlaceSound();
    updateHud();
  },
  spawnPin(x1, y1, x2, y2) {
    const a = bodyAt(world, x1, y1);
    const b = bodyAt(world, x2, y2);
    if (!a) return;
    if (b && b !== a) {
      // Joint two parts at the drag endpoints (local anchors).
      const la = localPoint(a, x1, y1);
      const lb = localPoint(b, x2, y2);
      addJoint(world, makeJoint(a, b, la.x, la.y, lb.x, lb.y, 'pin'));
    } else {
      // Pin one part to the world at the drag end.
      const la = localPoint(a, x1, y1);
      addJoint(world, makeJoint(a, null, la.x, la.y, x2, y2, 'pin'));
    }
    playPlaceSound();
    updateHud();
  },
  spawnPinAt(x, y) {
    const a = bodyAt(world, x, y);
    if (!a) return;
    const la = localPoint(a, x, y);
    addJoint(world, makeJoint(a, null, la.x, la.y, x, y, 'pin'));
    playPlaceSound();
    updateHud();
  },
  spawnWrecker(x, y) {
    const anchorX = x + 130;
    const anchorY = Math.max(60, y - 150);
    buildWrecker(world, anchorX, anchorY, x, y, rng);
    playPlaceSound();
    updateHud();
  },
  spawnRocket(x, y) {
    const rocket = makeBox(x, y, 34, 18, {
      material: 'steel', color: '#f4f6f8', edge: '#5b6673',
      rocket: true, thrust: 6000, thrustOn: true, angle: randomRange(rng, -0.4, 0.4),
    });
    placeBody(rocket);
  },
  eraseAt(x, y) {
    const joint = jointNear(world, x, y);
    if (joint) {
      removeJoint(world, joint);
      playPlaceSound();
      updateHud();
      return;
    }
    const body = bodyAt(world, x, y);
    if (body) {
      spawnDebris(world, body.x, body.y, body.color, 8, 160);
      removeBody(world, body);
      playPlaceSound();
      updateHud();
    }
  },
};

function localPoint(body, x, y) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = x - body.x;
  const dy = y - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

// ---- the loop ----------------------------------------------------------------

function respawnCarIfGone() {
  if (!car) return;
  const c = car.chassis;
  if (c.x > W + 160 || c.y > H + 160 || c.x < -160) {
    if (carRespawnAt === 0) carRespawnAt = world.time + 1.2;
    if (world.time < carRespawnAt) return;
    carRespawnAt = 0;
    for (const part of car.parts) removeBody(world, part);
    const built = buildRocketCar(world, W * 0.14, groundY, rng);
    built.rocket.thrustOn = true;
    car = built;
    spawnDebris(world, W * 0.14, groundY - 60, '#ffd94d', 10, 200);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
  lastFrame = now;
  frameCount++;
  if (!paused) {
    stepWorld(world, dt);
    respawnCarIfGone();
  }
  renderWorld(ctx, world, { W, H, groundY, clouds, time: world.time, ghost, dragLine });
  drainSounds(world);
  if (frameCount % 10 === 0) updateHud();
}

function boot() {
  document.title = GAME_TITLE;
  resizeCanvas();
  window.addEventListener('resize', () => {
    resizeCanvas();
    groundY = H - 116;
  });
  buildPalette();
  buildDemoBar();
  pauseBtn.addEventListener('click', togglePause);
  gravityBtn.addEventListener('click', cycleGravity);
  clearBtn.addEventListener('click', clearWorld);
  gravityBtn.textContent = `🌍 ${GRAVITY_PRESETS[gravityIndex].label}`;
  setTool('beam');
  // Shot mode: render the fixed scene every frame (no stepping) so the
  // pixels on screen are the shot even if the window resizes after load
  // and wipes the canvas — headless screenshots fire resize on settle.
  const shot = renderShot(ctx, W, H);
  if (shot) {
    world = shot.world;
    groundY = shot.groundY;
    updateHud();
    const shotClouds = makeClouds(makeRng(199), W, H);
    const repaintShot = () => {
      renderWorld(ctx, world, { W, H, groundY: H - 116, gap: shot.gap || null, clouds: shotClouds, time: shot.steps / 60, ghost: null, dragLine: null });
      requestAnimationFrame(repaintShot);
    };
    requestAnimationFrame(repaintShot);
    return;
  }
  loadDefault();
  createInput(canvas, actions);
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

boot();

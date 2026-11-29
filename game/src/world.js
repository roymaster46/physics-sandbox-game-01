// Tumbleworks — world.js
// One job: build scenes out of bodies and joints. Every scene is a function of
// (world, width, height, rng) so the live game and the screenshots share code.
// The default scene is alive from frame zero: a tower, a swinging wrecking
// ball and a rocket car that jumps a ramp.

import { makeCircle, makeBox, makeJoint, addBody, addJoint, spawnDust, anchorWorld } from './physics.js';
import { randomRange, randomInt } from './random.js';

// The floor and the walls of the playfield. The floor is fixed; the walls keep
// parts inside the frame so a collapse stays visible. With opts.gap [x0, x1]
// the floor is split into two banks with a real hole between them.
export function buildGround(world, W, H, opts = {}) {
  const groundY = H - 116;
  if (opts.gap) {
    const [gapX0, gapX1] = opts.gap;
    const left = makeBox(gapX0 / 2, groundY + 30, gapX0, 60, { material: 'rock', fixed: true });
    const right = makeBox((gapX1 + W) / 2, groundY + 30, W - gapX1, 60, { material: 'rock', fixed: true });
    addBody(world, left);
    addBody(world, right);
  } else {
    const ground = makeBox(W / 2, groundY + 30, W + 40, 60, { material: 'rock', fixed: true, label: 'ground' });
    addBody(world, ground);
  }
  const leftWall = makeBox(-14, H / 2, 28, H * 2, { material: 'rock', fixed: true });
  addBody(world, leftWall);
  const rightWall = makeBox(W + 14, H / 2, 28, H * 2, { material: 'rock', fixed: true });
  addBody(world, rightWall);
  return groundY;
}

// The live default tower: same beam-and-plank look as buildTower, but only
// two levels and welded together, so it still stands when the game opens.
// (The four-level stack is metastable in this engine: its pins are loose
// tethers and the uprights walk off the planks within a second, with no hit
// at all. Two welded levels hold indefinitely — verified 10 s, max drift
// 4 px — and still snap apart when the rocket car rams them, so the tower
// falls to a visible hit, not on its own.)
// Every weld joins coincident points (rest ~ 0): an upright's top corners to
// the plank above's underside, its bottom to the plank below's top face, and
// the ground-level feet to the world with the engine's a=null world-pin
// form. The parts also rest exactly on each other (level step 67, no float,
// no overlap) so the welds never fight the initial settling.
export function buildDefaultTower(world, cx, groundY, rng, pinStrength = 2.6) {
  const parts = [];
  const levels = 2;
  const beamW = 110;
  const beamH = 15;
  const uh = 52;
  let y = groundY;
  let prevTop = null;
  for (let level = 0; level < levels; level++) {
    const left = makeBox(cx - 34, y - uh / 2, 15, uh, { material: 'wood' });
    const right = makeBox(cx + 34, y - uh / 2, 15, uh, { material: 'wood' });
    const top = makeBox(cx, y - uh - beamH / 2, beamW, beamH, { material: 'plank' });
    addBody(world, left);
    addBody(world, right);
    addBody(world, top);
    parts.push(left, right, top);
    // Weld the upright tops to the plank above (coincident points).
    addJoint(world, makeJoint(left, top, 0, -26, -34, 7.5, 'pin', pinStrength));
    addJoint(world, makeJoint(right, top, 0, -26, 34, 7.5, 'pin', pinStrength));
    if (prevTop) {
      // Weld the upright bottoms to the plank below (coincident points).
      addJoint(world, makeJoint(left, prevTop, 0, 26, -34, -7.5, 'pin', pinStrength));
      addJoint(world, makeJoint(right, prevTop, 0, 26, 34, -7.5, 'pin', pinStrength));
    } else {
      // Ground level: pin the feet to the world at their own positions.
      for (const u of [left, right]) {
        const foot = anchorWorld(u, 0, 26);
        addJoint(world, makeJoint(null, u, foot.x, foot.y, 0, 26, 'pin', pinStrength));
      }
    }
    prevTop = top;
    y -= uh + beamH;
  }
  // A flag ball on top, slightly off balance so it rolls when the tower shakes.
  const crown = makeCircle(cx + randomRange(rng, -8, 8), y - 60, 15, { material: 'rubber', color: '#e4572e' });
  addBody(world, crown);
  parts.push(crown);
  // Loose planks leaning on the base, ready to fly.
  const lean1 = makeBox(cx - 88, groundY - 34, 16, 76, { angle: 0.5, material: 'wood' });
  const lean2 = makeBox(cx + 92, groundY - 30, 16, 68, { angle: -0.42, material: 'wood' });
  addBody(world, lean1);
  addBody(world, lean2);
  parts.push(lean1, lean2);
  return parts;
}

// A stack of beams and planks: the classic tower. Some levels are pinned with
// breakable joints so the hit snaps them apart instead of sliding.
export function buildTower(world, cx, groundY, rng, pinStrength = 1.6) {
  const parts = [];
  const levels = 4;
  const beamW = 110;
  const beamH = 15;
  let y = groundY - beamH / 2;
  for (let level = 0; level < levels; level++) {
    const left = makeBox(cx - 34, y - 26, 15, 52, { material: 'wood' });
    const right = makeBox(cx + 34, y - 26, 15, 52, { material: 'wood' });
    const top = makeBox(cx, y - 52 - beamH / 2, beamW, beamH, { material: 'plank' });
    addBody(world, left);
    addBody(world, right);
    addBody(world, top);
    parts.push(left, right, top);
    if (level > 0) {
      // Pin the plank to the uprights below; the pin snaps under a hard hit
      // but holds the tower's own weight.
      addJoint(world, makeJoint(parts[parts.length - 4], top, 0, 26, -34, 0, 'pin', pinStrength));
      addJoint(world, makeJoint(parts[parts.length - 3], top, 0, 26, 34, 0, 'pin', pinStrength));
    }
    y -= 60;
  }
  // A flag ball on top, slightly off balance so it rolls when the tower shakes.
  const crown = makeCircle(cx + randomRange(rng, -8, 8), y - 60, 15, { material: 'rubber', color: '#e4572e' });
  addBody(world, crown);
  parts.push(crown);
  // Loose planks leaning on the base, ready to fly.
  const lean1 = makeBox(cx - 88, groundY - 34, 16, 76, { angle: 0.5, material: 'wood' });
  const lean2 = makeBox(cx + 92, groundY - 30, 16, 68, { angle: -0.42, material: 'wood' });
  addBody(world, lean1);
  addBody(world, lean2);
  parts.push(lean1, lean2);
  return parts;
}

// A crane arm with a wrecking ball on a chain, already swinging.
export function buildWrecker(world, anchorX, anchorY, ballX, ballY, rng) {
  const parts = [];
  const mast = makeBox(anchorX, anchorY + 90, 18, 190, { material: 'steel', fixed: true, label: 'crane' });
  addBody(world, mast);
  const arm = makeBox(anchorX - 70, anchorY, 170, 14, { material: 'steel', fixed: true, label: 'crane-arm' });
  addBody(world, arm);
  parts.push(mast, arm);
  // Chain: small steel links from the arm tip down to the ball.
  const links = 7;
  let prev = null;
  let prevX = anchorX - 140;
  let prevY = anchorY + 8;
  const stepX = (ballX - prevX) / links;
  const stepY = (ballY - prevY) / links;
  for (let i = 0; i < links; i++) {
    const lx = prevX + stepX * (i + 0.5);
    const ly = prevY + stepY * (i + 0.5);
    const link = makeCircle(lx, ly, 5, { material: 'steel' });
    addBody(world, link);
    parts.push(link);
    if (prev) addJoint(world, makeJoint(prev, link, 0, 0, 0, 0, 'chain'));
    else addJoint(world, makeJoint(null, link, prevX, prevY, 0, 0, 'chain'));
    prev = link;
  }
  const ball = makeCircle(ballX, ballY, 27, { material: 'steel', color: '#3c4450', edge: '#14171c', label: 'wrecking-ball' });
  ball.vx = randomRange(rng, 60, 120);
  addBody(world, ball);
  addJoint(world, makeJoint(prev, ball, 0, 0, 0, 0, 'chain'));
  parts.push(ball);
  return { parts, ball };
}

// A rocket car: plank chassis, two rolling wheels, a rocket on the back.
export function buildRocketCar(world, x, groundY, rng) {
  const parts = [];
  // The rocket is bolted to the chassis and its thrust acts on the chassis
  // itself: a separate rocket body pinned at one corner swings around under
  // its own thrust and spins the car. The rocket is drawn on the chassis.
  const chassis = makeBox(x, groundY - 40, 96, 16, {
    material: 'steel', color: '#e4572e', edge: '#a83a1d', label: 'car',
    rocket: true, thrust: 12000, thrustOn: true, hasRocket: true,
  });
  addBody(world, chassis);
  parts.push(chassis);
  const cabin = makeBox(x - 8, groundY - 60, 44, 22, { material: 'glass', color: '#7fd4e6', label: 'cabin' });
  addBody(world, cabin);
  addJoint(world, makeJoint(chassis, cabin, -8, -8, 0, 11, 'pin', 4));
  parts.push(cabin);
  const wheelY = groundY - 24;
  const wheels = [];
  for (const wx of [x - 32, x + 32]) {
    const wheel = makeCircle(wx, wheelY, 24, { material: 'tire', label: 'wheel' });
    addBody(world, wheel);
    addJoint(world, makeJoint(chassis, wheel, wx - x, 16, 0, 0, 'axle', 4));
    wheels.push(wheel);
    parts.push(wheel);
  }
  return { parts, chassis, wheels, rocket: chassis };
}

// A bridge across a gap: planks pinned to each other and to both banks.
// The middle pins are weak on purpose — a wrecking ball breaks them.
export function buildBridge(world, x0, x1, groundY, rng) {
  const parts = [];
  const planks = 9;
  const span = x1 - x0;
  const pw = span / planks + 6;
  const y = groundY - 96;
  let prev = null;
  for (let i = 0; i < planks; i++) {
    const cx = x0 + (span * (i + 0.5)) / planks;
    const sag = Math.sin((i / (planks - 1)) * Math.PI) * 14;
    const plank = makeBox(cx, y + sag, pw, 11, { material: 'plank' });
    addBody(world, plank);
    parts.push(plank);
    if (prev) {
      const joint = makeJoint(prev, plank, pw / 2 - 3, 0, -pw / 2 + 3, 0, 'pin');
      // Middle joints are weaker: the bridge sags and snaps in the middle.
      if (i >= 3 && i <= 6) joint.breakAt = 4.5;
      addJoint(world, joint);
    } else {
      addJoint(world, makeJoint(null, plank, x0, y, -pw / 2, 0, 'pin'));
    }
    prev = plank;
  }
  addJoint(world, makeJoint(null, prev, x1, y, pw / 2, 0, 'pin'));
  // Banks the bridge rests on.
  const bankL = makeBox(x0 - 26, groundY - 40, 52, 84, { material: 'rock', fixed: true });
  const bankR = makeBox(x1 + 26, groundY - 40, 52, 84, { material: 'rock', fixed: true });
  addBody(world, bankL);
  addBody(world, bankR);
  parts.push(bankL, bankR);
  return parts;
}

// A world point expressed in a body's local frame.
function localPointOf(body, x, y) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = x - body.x;
  const dy = y - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

// A catapult: a base, a throwing arm pinned at one end, a ball in the cup.
export function buildCatapult(world, x, groundY, rng, armAngle = -0.5) {
  const parts = [];
  const base = makeBox(x, groundY - 14, 120, 28, { material: 'wood', fixed: true, label: 'catapult-base' });
  addBody(world, base);
  parts.push(base);
  const arm = makeBox(x + 30, groundY - 66, 150, 12, { material: 'plank', angle: armAngle, label: 'catapult-arm' });
  addBody(world, arm);
  // True pivot: the arm's local anchor is the base anchor's point in the
  // arm's own frame, so the arm swings around the base instead of orbiting it.
  const pivot = anchorWorld(base, 10, -14);
  const pa = localPointOf(arm, pivot.x, pivot.y);
  addJoint(world, makeJoint(base, arm, 10, -14, pa.x, pa.y, 'axle', 2.5));
  parts.push(arm);
  const cup = makeBox(x + 96, groundY - 108, 26, 10, { material: 'steel', label: 'cup' });
  addBody(world, cup);
  const tip = anchorWorld(arm, 66, 0);
  const pc = localPointOf(cup, tip.x, tip.y);
  addJoint(world, makeJoint(arm, cup, 66, 0, pc.x, pc.y, 'pin', 2));
  parts.push(cup);
  const ball = makeCircle(x + 96, groundY - 128, 16, { material: 'rubber', color: '#ffd94d', label: 'ammo' });
  addBody(world, ball);
  parts.push(ball);
  return { parts, arm, ball };
}

// A small crane the player might have built: mast, jib, hanging load on a rope.
export function buildCrane(world, x, groundY, rng) {
  const parts = [];
  const mast = makeBox(x, groundY - 110, 20, 220, { material: 'steel', fixed: true, label: 'crane' });
  addBody(world, mast);
  const jib = makeBox(x + 80, groundY - 214, 180, 13, { material: 'steel', fixed: true, label: 'jib' });
  addBody(world, jib);
  parts.push(mast, jib);
  // The load hangs from ONE rope joint straight off the jib. A chain of
  // small links sags under a heavy load (the positional solver has no
  // velocity correction, so a serial chain drifts down); a single joint
  // converges in a few iterations and holds the load up. The rope line is
  // drawn by the renderer.
  const load = makeBox(x + 150, groundY - 120, 34, 34, { material: 'rock', color: '#9a8f7d', label: 'load' });
  addBody(world, load);
  addJoint(world, makeJoint(null, load, x + 150, groundY - 206, 0, -17, 'rope', 8));
  parts.push(load);
  return parts;
}

// A ramp the rocket car jumps off: a rock mound whose top rises out of the
// ground (no vertical face to ram) with planks laid on it. Two planks: a
// steeper lower run, then a flatter lip so the car leaves level instead of
// pitching nose-down. A post holds the lip up.
export function buildRamp(world, x, groundY) {
  const parts = [];
  const mound = makeBox(x, groundY + 6, 200, 60, { material: 'rock', fixed: true, angle: -0.30 });
  addBody(world, mound);
  const lower = makeBox(x + 10, groundY - 28, 120, 12, { material: 'plank', angle: -0.30, fixed: true });
  addBody(world, lower);
  const upper = makeBox(x + 107, groundY - 52, 85, 12, { material: 'plank', angle: -0.14, fixed: true });
  addBody(world, upper);
  const post = makeBox(x + 135, groundY - 22, 12, 56, { material: 'plank', fixed: true });
  addBody(world, post);
  parts.push(mound, lower, upper, post);
  return parts;
}

// A gap in the ground for the car jump: two rock blocks with a hole between.
// (Kept for callers that already built a full floor: it only adds the banks.)
export function buildGap(world, W, H, groundY, gapX0, gapX1) {
  const left = makeBox(gapX0 / 2, groundY + 30, gapX0, 60, { material: 'rock', fixed: true });
  const right = makeBox((gapX1 + W) / 2, groundY + 30, W - gapX1, 60, { material: 'rock', fixed: true });
  addBody(world, left);
  addBody(world, right);
  return [left, right];
}

// Scattered balls and planks so the scene reads as "built", not empty.
export function scatterProps(world, W, groundY, rng, count = 6) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const x = randomRange(rng, 60, W - 60);
    if (rng() < 0.5) {
      const ball = makeCircle(x, groundY - 20 - randomInt(rng, 0, 60), randomInt(rng, 12, 20),
        { material: rng() < 0.5 ? 'rubber' : 'glass' });
      addBody(world, ball);
      parts.push(ball);
    } else {
      const plank = makeBox(x, groundY - 12 - randomInt(rng, 0, 50), randomInt(rng, 60, 110), 11,
        { angle: randomRange(rng, -0.3, 0.3), material: 'plank' });
      addBody(world, plank);
      parts.push(plank);
    }
  }
  return parts;
}

// ---- full scenes ----------------------------------------------------------

// The live default scene: tower + wrecker + rocket car on a ramp, moving at t=0.
export function buildDefaultScene(world, W, H, rng) {
  const groundY = buildGround(world, W, H);
  buildRamp(world, W * 0.30, groundY);
  // The live tower is the welded two-level one: it stands when the game
  // opens and only falls when something hits it (see buildDefaultTower).
  buildDefaultTower(world, W * 0.62, groundY, rng);
  buildWrecker(world, W * 0.86, 84, W * 0.74, 210, rng);
  const car = buildRocketCar(world, W * 0.16, groundY, rng);
  car.rocket.thrustOn = true;
  scatterProps(world, W, groundY, rng, 5);
  spawnDust(world, W * 0.62, groundY - 10, 10);
  return { groundY, car };
}

// Shot 1: the tower mid-collapse, wrecking ball through it, debris flying.
export function buildShotTower(world, W, H, rng) {
  const groundY = buildGround(world, W, H);
  buildTower(world, W * 0.5, groundY, rng);
  const wrecker = buildWrecker(world, W * 0.82, 70, W * 0.62, 190, rng);
  // Swing LEFT into the tower: the ball starts left of the crane arm tip
  // and must travel toward the tower, not away from it.
  wrecker.ball.vx = -420;
  wrecker.ball.vy = 60;
  scatterProps(world, W, groundY, rng, 4);
  return { groundY, steps: 42 };
}

// Shot 2: the rocket car mid-jump over a gap, flame on.
export function buildShotCar(world, W, H, rng) {
  const groundY = buildGround(world, W, H, { gap: [W * 0.42, W * 0.62] });
  buildRamp(world, W * 0.30, groundY);
  const car = buildRocketCar(world, W * 0.16, groundY, rng);
  car.chassis.vx = 460;
  car.rocket.thrustOn = true;
  // A small tower on the far bank for depth.
  buildTower(world, W * 0.84, groundY, rng);
  return { groundY, steps: 60, gap: [W * 0.42, W * 0.62] };
}

// Shot 3: the bridge sagging and snapping under the wrecking ball.
export function buildShotBridge(world, W, H, rng) {
  const groundY = buildGround(world, W, H);
  buildBridge(world, W * 0.22, W * 0.72, groundY, rng);
  const wrecker = buildWrecker(world, W * 0.47, 60, W * 0.47, 150, rng);
  wrecker.ball.vx = 260;
  wrecker.ball.vy = 240;
  scatterProps(world, W, groundY, rng, 3);
  return { groundY, steps: 16 };
}

// Shot 4: the player's build — a catapult firing, a crane holding a load.
// The arm starts raised and the ball leaves the cup at the top of the
// throw, so the frame catches the ball mid-air and the arm still up.
export function buildShotCatapult(world, W, H, rng) {
  const groundY = buildGround(world, W, H);
  const cat = buildCatapult(world, W * 0.26, groundY, rng, -0.85);
  cat.arm.angVel = 2;
  const tip = anchorWorld(cat.arm, 66, 0);
  cat.ball.x = tip.x;
  cat.ball.y = tip.y - 22;
  cat.ball.vx = 420;
  cat.ball.vy = -380;
  // A small player-built beam tower between the catapult and the crane, so
  // the scene reads as a construction: the catapult ball flies into it
  // while the crane holds its load. The welded two-level tower stands
  // (the four-level stack would already be falling apart on its own here),
  // plus a few loose planks and balls scattered around it. (Shot 4 only.)
  buildDefaultTower(world, W * 0.52, groundY, rng);
  buildCrane(world, W * 0.74, groundY, rng);
  scatterProps(world, W, groundY, rng, 5);
  return { groundY, steps: 32 };
}

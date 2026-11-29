// Tumbleworks — physics.js
// One job: the rigid-body engine. Bodies, breakable joints, collisions, particles.
// Plain JS, no libraries. Fixed-step, deterministic: same inputs, same world.

import { STEP_DT, SUBSTEPS, MAX_BODIES, MAX_PARTICLES, JOINT_BREAK, MATERIALS } from './config.js';

let nextBodyId = 1;
let nextJointId = 1;

export function createWorld(gravity) {
  return {
    gravity,
    bodies: [],
    joints: [],
    particles: [],
    sounds: [],
    brokenJoints: 0,
    stepCount: 0,
    time: 0,
  };
}

export function resetBodyIds() {
  nextBodyId = 1;
  nextJointId = 1;
}

// ---- bodies ---------------------------------------------------------------

function baseBody(opts) {
  const mat = MATERIALS[opts.material || 'wood'];
  return {
    id: nextBodyId++,
    kind: opts.kind,
    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    angle: opts.angle || 0,
    angVel: opts.vx0 || 0,
    material: opts.material || 'wood',
    color: opts.color || mat.color,
    edge: opts.edge || mat.edge,
    restitution: opts.restitution ?? mat.restitution,
    friction: opts.friction ?? mat.friction,
    fixed: !!opts.fixed,
    label: opts.label || '',
    rocket: !!opts.rocket,
    thrust: opts.thrust || 0,
    thrustOn: !!opts.thrustOn,
    flame: 0,
    dead: false,
    grabbed: false,
  };
}

export function makeCircle(x, y, r, opts = {}) {
  const mat = MATERIALS[opts.material || 'rubber'];
  const density = opts.density ?? mat.density;
  const mass = density * Math.PI * r * r * 0.001;
  const body = baseBody({ x, y, ...opts, kind: 'circle' });
  body.r = r;
  body.mass = mass;
  body.invMass = body.fixed ? 0 : 1 / mass;
  body.inertia = 0.5 * mass * r * r;
  body.invInertia = body.fixed ? 0 : 1 / body.inertia;
  return body;
}

export function makeBox(x, y, w, h, opts = {}) {
  const mat = MATERIALS[opts.material || 'wood'];
  const density = opts.density ?? mat.density;
  const mass = density * w * h * 0.001;
  const body = baseBody({ x, y, ...opts, kind: 'box' });
  body.w = w;
  body.h = h;
  body.mass = mass;
  body.invMass = body.fixed ? 0 : 1 / mass;
  body.inertia = (mass * (w * w + h * h)) / 12;
  body.invInertia = body.fixed ? 0 : 1 / body.inertia;
  return body;
}

export function addBody(world, body) {
  if (world.bodies.length >= MAX_BODIES) return null;
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.dead = true;
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
  world.bodies = world.bodies.filter((b) => b !== body);
}

// ---- joints ---------------------------------------------------------------

// A joint pins anchor points of two bodies (b may be null = the world).
// kind: 'pin' | 'rope' | 'axle' | 'chain'. It snaps when stretched too far.
// The rest length is the anchors' distance at creation, so a chain link or
// a rope segment keeps the spacing it was built with instead of snapping.
// strength scales the break point: a car's axles are built to survive a
// jump, a tower's pins are built to snap.
export function makeJoint(a, b, ax, ay, bx, by, kind = 'pin', strength = 1) {
  const pa = anchorWorld(a, ax, ay);
  const pb = b ? anchorWorld(b, bx, by) : { x: bx, y: by };
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  return {
    id: nextJointId++,
    kind,
    a,
    b,
    ax,
    ay,
    bx: b ? bx : ax,
    by: b ? by : ay,
    rest,
    breakAt: (JOINT_BREAK[kind] ?? JOINT_BREAK.pin) * strength,
    broken: false,
  };
}

export function addJoint(world, joint) {
  world.joints.push(joint);
  return joint;
}

export function removeJoint(world, joint) {
  joint.broken = true;
  world.joints = world.joints.filter((j) => j !== joint);
}

// World-space position of a body's local anchor point.
export function anchorWorld(body, lx, ly) {
  if (!body) return { x: lx, y: ly };
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function applyImpulse(body, jx, jy, px, py) {
  if (!body || body.invMass === 0) return;
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * jy - ry * jx);
}

// ---- particles ------------------------------------------------------------

export function spawnParticle(world, x, y, vx, vy, life, size, color) {
  if (world.particles.length >= MAX_PARTICLES) world.particles.shift();
  world.particles.push({ x, y, vx, vy, life, maxLife: life, size, color });
}

export function spawnDebris(world, x, y, color, count, speed = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    spawnParticle(world, x, y, Math.cos(a) * s, Math.sin(a) * s - 120, 0.5 + Math.random() * 0.5, 2 + Math.random() * 3, color);
  }
}

export function spawnDust(world, x, y, count = 6) {
  for (let i = 0; i < count; i++) {
    spawnParticle(world, x + (Math.random() - 0.5) * 20, y - Math.random() * 6,
      (Math.random() - 0.5) * 90, -20 - Math.random() * 60,
      0.6 + Math.random() * 0.5, 3 + Math.random() * 4, 'rgba(190,175,150,0.8)');
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.vy += 500 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.99;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

// ---- collisions -----------------------------------------------------------

function bodyCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([lx, ly]) => ({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c }));
}

function projectOnto(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function contactVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.angVel * ry, y: body.vy + body.angVel * rx };
}

function resolvePair(a, b, nx, ny, pen, px, py, world) {
  // Relative velocity AT the contact point, spin included: without the
  // angular term a spinning corner keeps gaining energy from every hit.
  const va = contactVelocity(a, px, py);
  const vb = contactVelocity(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return;
  const e = Math.min(a.restitution, b.restitution);
  const rest = vn < -60 ? e : 0;
  const raX = px - a.x;
  const raY = py - a.y;
  const rbX = px - b.x;
  const rbY = py - b.y;
  const rnA = raX * ny - raY * nx;
  const rnB = rbX * ny - rbY * nx;
  const massSum = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (massSum === 0) return;
  let jn = (-(1 + rest) * vn) / massSum;
  const jx = jn * nx;
  const jy = jn * ny;
  applyImpulse(a, -jx, -jy, px, py);
  applyImpulse(b, jx, jy, px, py);
  // Friction, clamped by the normal impulse.
  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = (-vt / massSum) * 0.7;
  const maxFriction = Math.abs(jn) * mu;
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);
  // Positional correction so stacks do not sink.
  const percent = 0.4;
  const slop = 0.5;
  const corr = (Math.max(pen - slop, 0) / (a.invMass + b.invMass || 1)) * percent;
  if (a.invMass > 0) { a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass; }
  if (b.invMass > 0) { b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass; }
  if (vn < -260) {
    world.sounds.push({ type: 'thud', vol: Math.min(1, -vn / 900) });
    if (world.particles.length < MAX_PARTICLES - 8) spawnDust(world, px, py, 3);
  }
}

function collideCircleCircle(a, b, world) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  resolvePair(a, b, nx, ny, minDist - dist, a.x + nx * a.r, a.y + ny * a.r, world);
}

function collideCircleBox(circle, box, world) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  let nx;
  let ny;
  let pen;
  let px;
  let py;
  if (cx === lx && cy === ly) {
    // Circle centre is inside the box: push out along the smallest exit.
    const ex = box.w / 2 - Math.abs(lx);
    const ey = box.h / 2 - Math.abs(ly);
    if (ex < ey) {
      const sgn = lx >= 0 ? 1 : -1;
      nx = sgn; ny = 0; pen = ex + circle.r;
      px = box.x + sgn * box.w / 2; py = circle.y;
    } else {
      const sgn = ly >= 0 ? 1 : -1;
      nx = 0; ny = sgn; pen = ey + circle.r;
      px = circle.x; py = box.y + sgn * box.h / 2;
    }
    const cc = Math.cos(box.angle);
    const ss = Math.sin(box.angle);
    const wx = nx * cc - ny * ss;
    const wy = nx * ss + ny * cc;
    resolvePair(box, circle, wx, wy, pen, px, py, world);
    return;
  }
  const wx = box.x + cx * Math.cos(box.angle) - cy * Math.sin(box.angle);
  const wy = box.y + cx * Math.sin(box.angle) + cy * Math.cos(box.angle);
  const ddx = circle.x - wx;
  const ddy = circle.y - wy;
  const dist = Math.hypot(ddx, ddy);
  if (dist >= circle.r || dist === 0) return;
  nx = ddx / dist;
  ny = ddy / dist;
  pen = circle.r - dist;
  px = wx; py = wy;
  resolvePair(box, circle, nx, ny, pen, px, py, world);
}

function boxAxes(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

// Clip a 2-point segment to the half-plane signedDist(p) <= 0.
function clipSegmentToPlane(seg, signedDist) {
  const d0 = signedDist(seg[0]);
  const d1 = signedDist(seg[1]);
  const out = [];
  if (d0 <= 0) out.push(seg[0]);
  if (d1 <= 0) out.push(seg[1]);
  if ((d0 <= 0) !== (d1 <= 0)) {
    const t = d0 / (d0 - d1);
    out.push({ x: seg[0].x + (seg[1].x - seg[0].x) * t, y: seg[0].y + (seg[1].y - seg[0].y) * t });
  }
  return out;
}

function collideBoxBox(a, b, world) {
  const cornersA = bodyCorners(a);
  const cornersB = bodyCorners(b);
  const axesA = boxAxes(a);
  const axesB = boxAxes(b);
  let minPen = Infinity;
  let bestAxis = null;
  let axisFromA = true;
  const testAxis = (axis, fromA) => {
    const pa = projectOnto(cornersA, axis.x, axis.y);
    const pb = projectOnto(cornersB, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return false;
    if (overlap < minPen) {
      minPen = overlap;
      bestAxis = axis;
      axisFromA = fromA;
    }
    return true;
  };
  for (const axis of axesA) if (!testAxis(axis, true)) return;
  for (const axis of axesB) if (!testAxis(axis, false)) return;
  if (!bestAxis) return;
  // Normal from A towards B, measured at the contact zone (the closest
  // point on A to B's centre): centre-to-centre is wrong for a long body
  // like a floor, whose centre is far from where the hit lands.
  const closestPointOnBox = (px, py, body) => {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = px - body.x;
    const dy = py - body.y;
    let lx = dx * c - dy * s;
    let ly = dx * s + dy * c;
    lx = Math.max(-body.w / 2, Math.min(body.w / 2, lx));
    ly = Math.max(-body.h / 2, Math.min(body.h / 2, ly));
    const cc = Math.cos(body.angle);
    const ss = Math.sin(body.angle);
    return { x: body.x + lx * cc - ly * ss, y: body.y + lx * ss + ly * cc };
  };
  const near = closestPointOnBox(b.x, b.y, a);
  let ox = b.x - near.x;
  let oy = b.y - near.y;
  let odot = ox * bestAxis.x + oy * bestAxis.y;
  if (odot === 0) {
    ox = b.x - a.x;
    oy = b.y - a.y;
    odot = ox * bestAxis.x + oy * bestAxis.y;
  }
  let n = bestAxis;
  if (odot < 0) n = { x: -bestAxis.x, y: -bestAxis.y };

  // Two-point contact by face clipping (Box2D-lite style): a single corner
  // contact turns a thin beam's whole hit into spin and lets it walk
  // through the floor corner by corner. Two contacts share the impulse.
  const ref = axisFromA ? a : b;
  const inc = axisFromA ? b : a;
  const nRef = axisFromA ? n : { x: -n.x, y: -n.y };
  const refAxes = axisFromA ? axesA : axesB;
  const alongX = Math.abs(nRef.x * refAxes[0].x + nRef.y * refAxes[0].y) > 0.5;
  const halfAlong = alongX ? ref.w / 2 : ref.h / 2;
  const halfAcross = alongX ? ref.h / 2 : ref.w / 2;
  const faceCenter = { x: ref.x + nRef.x * halfAlong, y: ref.y + nRef.y * halfAlong };
  const tangent = { x: -nRef.y, y: nRef.x };
  const incCorners = axisFromA ? cornersB : cornersA;
  let i0 = 0;
  let d0 = Infinity;
  incCorners.forEach((p, i) => {
    const d = p.x * nRef.x + p.y * nRef.y;
    if (d < d0) { d0 = d; i0 = i; }
  });
  const prev = incCorners[(i0 + 3) % 4];
  const next = incCorners[(i0 + 1) % 4];
  const incident = (prev.x * nRef.x + prev.y * nRef.y) < (next.x * nRef.x + next.y * nRef.y)
    ? [incCorners[i0], prev]
    : [incCorners[i0], next];
  let clipped = clipSegmentToPlane(incident, (p) => (p.x - faceCenter.x) * tangent.x + (p.y - faceCenter.y) * tangent.y - halfAcross);
  const plane2 = (p) => -((p.x - faceCenter.x) * tangent.x + (p.y - faceCenter.y) * tangent.y) - halfAcross;
  if (clipped.length === 2) clipped = clipSegmentToPlane(clipped, plane2);
  else if (clipped.length === 1) clipped = plane2(clipped[0]) <= 0 ? clipped : [];
  const contacts = [];
  for (const p of clipped) {
    const sep = (p.x - faceCenter.x) * nRef.x + (p.y - faceCenter.y) * nRef.y;
    if (sep <= 0.5) contacts.push({ x: p.x, y: p.y, pen: Math.max(0, -sep) });
  }
  if (contacts.length === 0) {
    // Fallback: the average of the vertices of each box inside the other.
    const pointInBox = (px, py, body) => {
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const dx = px - body.x;
      const dy = py - body.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      return Math.abs(lx) <= body.w / 2 + 0.5 && Math.abs(ly) <= body.h / 2 + 0.5;
    };
    const pts = [];
    for (const p of cornersA) if (pointInBox(p.x, p.y, b)) pts.push(p);
    for (const p of cornersB) if (pointInBox(p.x, p.y, a)) pts.push(p);
    if (pts.length > 0) {
      contacts.push({
        x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
        y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
        pen: minPen,
      });
    } else {
      contacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, pen: minPen });
    }
  }
  for (const c of contacts) {
    resolvePair(a, b, n.x, n.y, c.pen, c.x, c.y, world);
  }
}

function collidePair(a, b, world) {
  if (a.invMass === 0 && b.invMass === 0) return;
  if (a.kind === 'circle' && b.kind === 'circle') collideCircleCircle(a, b, world);
  else if (a.kind === 'circle' && b.kind === 'box') collideCircleBox(a, b, world);
  else if (a.kind === 'box' && b.kind === 'circle') collideCircleBox(b, a, world);
  else collideBoxBox(a, b, world);
}

// ---- joints solver ----------------------------------------------------------

function solveJoints(world) {
  for (const j of world.joints) {
    if (j.broken) continue;
    const pa = anchorWorld(j.a, j.ax, j.ay);
    const pb = j.b ? anchorWorld(j.b, j.bx, j.by) : { x: j.bx, y: j.by };
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy);
    const stretch = dist - j.rest;
    if (Math.abs(stretch) > j.breakAt) {
      j.broken = true;
      world.brokenJoints++;
      world.sounds.push({ type: 'snap', vol: 0.8 });
      spawnDebris(world, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, '#8d99a8', 10, 220);
      continue;
    }
    if (dist === 0) continue;
    const nx = dx / dist;
    const ny = dy / dist;
    const invA = j.a ? j.a.invMass : 0;
    const invB = j.b ? j.b.invMass : 0;
    const sum = invA + invB;
    if (sum === 0) continue;
    const corr = stretch * 0.5;
    if (j.a && invA > 0) {
      j.a.x += nx * corr * (invA / sum);
      j.a.y += ny * corr * (invA / sum);
    }
    if (j.b && invB > 0) {
      j.b.x -= nx * corr * (invB / sum);
      j.b.y -= ny * corr * (invB / sum);
    }
  }
  world.joints = world.joints.filter((j) => !j.broken);
}

// ---- main step --------------------------------------------------------------

function applyRockets(world, dt) {
  for (const b of world.bodies) {
    if (!b.rocket || !b.thrustOn || b.invMass === 0) continue;
    // Thrust only up to a lively top speed, so a rocket car jumps the ramp
    // instead of leaving the frame.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 650) {
      b.flame = 0;
      continue;
    }
    const fx = Math.cos(b.angle) * b.thrust;
    const fy = Math.sin(b.angle) * b.thrust;
    b.vx += (fx * b.invMass) * dt;
    b.vy += (fy * b.invMass) * dt;
    b.flame = 1;
    const tx = b.x - Math.cos(b.angle) * (b.kind === 'circle' ? b.r : b.w / 2 + 6);
    const ty = b.y - Math.sin(b.angle) * (b.kind === 'circle' ? b.r : b.w / 2 + 6);
    spawnParticle(world, tx, ty,
      -Math.cos(b.angle) * 180 + (Math.random() - 0.5) * 60,
      -Math.sin(b.angle) * 180 + (Math.random() - 0.5) * 60,
      0.35, 4 + Math.random() * 3, Math.random() < 0.5 ? '#ffb347' : '#ff6b35');
  }
}

function integrate(world, dt) {
  for (const b of world.bodies) {
    if (b.invMass === 0) continue;
    if (b.grabbed) continue;
    b.vy += world.gravity * dt;
    b.vx *= 0.999;
    b.vy *= 0.999;
    b.angVel *= 0.985;
    // Caps keep one bad hit from launching a part through the floor:
    // a spinning thin beam sweeps its corners faster than the solver steps.
    // Circles (wheels, balls) may spin faster: they have no corners to
    // tunnel, and a wheel needs ~27 rad/s to roll without slipping.
    const avCap = b.kind === 'circle' ? 30 : 14;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 1500) {
      b.vx = (b.vx / speed) * 1500;
      b.vy = (b.vy / speed) * 1500;
    }
    if (b.angVel > avCap) b.angVel = avCap;
    if (b.angVel < -avCap) b.angVel = -avCap;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
    if (b.flame > 0) b.flame = Math.max(0, b.flame - dt * 4);
  }
}

function collideAll(world) {
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i++) {
    for (let k = i + 1; k < bodies.length; k++) {
      collidePair(bodies[i], bodies[k], world);
    }
  }
}

export function stepWorld(world, dt = STEP_DT) {
  const sub = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) {
    applyRockets(world, sub);
    integrate(world, sub);
    for (let iter = 0; iter < 6; iter++) solveJoints(world);
    collideAll(world);
  }
  stepParticles(world, dt);
  world.stepCount++;
  world.time += dt;
  // Parts that fall out of the world (through the gap, or yanked through
  // the floor by a snapping joint) are gone: remove them instead of
  // letting them fall forever below the viewport.
  const gone = world.bodies.filter((b) => !b.fixed && b.y > 1200);
  for (const b of gone) removeBody(world, b);
}

// Run the world forward a fixed number of steps (used by screenshots).
export function advanceWorld(world, steps) {
  for (let i = 0; i < steps; i++) stepWorld(world, STEP_DT);
}

// Topmost body whose shape contains the point (x, y), or null.
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.fixed) continue;
    if (b.kind === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 2) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const dx = x - b.x;
      const dy = y - b.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 + 2 && Math.abs(ly) <= b.h / 2 + 2) return b;
    }
  }
  return null;
}

// Nearest joint anchor within radius px of a point, for the eraser.
export function jointNear(world, x, y, radius = 14) {
  for (const j of world.joints) {
    const pa = anchorWorld(j.a, j.ax, j.ay);
    const pb = j.b ? anchorWorld(j.b, j.bx, j.by) : { x: j.bx, y: j.by };
    const mx = (pa.x + pb.x) / 2;
    const my = (pa.y + pb.y) / 2;
    if (Math.hypot(x - mx, y - my) <= radius) return j;
  }
  return null;
}

// Tumbleworks — render.js
// One job: draw the world on the canvas. Materials get texture and weight:
// wood grain, tire tread, steel shine, glass glare, rope sag, joint bolts.
// The renderer never changes the world, so a render is safe to repeat.

import { PALETTE } from './config.js';
import { anchorWorld } from './physics.js';

// Clouds are placed once per scene from a seed, then drawn every frame.
export function makeClouds(rng, W, H) {
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    clouds.push({
      x: rng() * W,
      y: 30 + rng() * (H * 0.22),
      s: 0.7 + rng() * 0.9,
      speed: 4 + rng() * 6,
    });
  }
  return clouds;
}

function drawSky(ctx, W, H, clouds, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sun with a soft halo.
  ctx.save();
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(W - 120, 66, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.45)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(W - 120, 66, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Drifting clouds.
  ctx.fillStyle = PALETTE.cloud;
  for (const c of clouds) {
    const cx = ((c.x + time * c.speed) % (W + 200)) - 100;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 52 * c.s, 17 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * c.s, c.y + 6 * c.s, 36 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 32 * c.s, c.y + 7 * c.s, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(ctx, W, H, groundY, gap) {
  if (gap) {
    const [x0, x1] = gap;
    drawGroundSpan(ctx, 0, x0, W, H, groundY);
    drawGroundSpan(ctx, x1, W, W, H, groundY);
    // The pit: dark interior below the gap so the hole reads as a hole.
    ctx.fillStyle = '#3d2c17';
    ctx.fillRect(x0, groundY, x1 - x0, H - groundY);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x0, groundY, 4, H - groundY);
    ctx.fillRect(x1 - 4, groundY, 4, H - groundY);
    return;
  }
  drawGroundSpan(ctx, 0, W, W, H, groundY);
}

function drawGroundSpan(ctx, x0, x1, W, H, groundY) {
  const w = x1 - x0;
  if (w <= 0) return;
  ctx.fillStyle = PALETTE.groundFill;
  ctx.fillRect(x0, groundY, w, H - groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(x0, groundY, w, 10);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(x0, groundY, w, 5);
  // Pebbles and tufts so the floor is not a flat slab.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = x0 + 24; x < x1; x += 57) {
    ctx.beginPath();
    ctx.ellipse(x, groundY + 26, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function drawBoxBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  roundRectPath(ctx, -hw, -hh, b.w, b.h, Math.min(5, hh));
  ctx.fillStyle = b.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = b.edge;
  ctx.stroke();
  if (b.material === 'wood' || b.material === 'plank') {
    // Wood grain: two long lines and end rings.
    ctx.strokeStyle = 'rgba(90,55,20,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 6, -hh / 3);
    ctx.lineTo(hw - 6, -hh / 3);
    ctx.moveTo(-hw + 6, hh / 3);
    ctx.lineTo(hw - 6, hh / 3);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90,55,20,0.5)';
    ctx.beginPath();
    ctx.arc(-hw + 8, 0, 2.5, 0, Math.PI * 2);
    ctx.arc(hw - 8, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.material === 'steel') {
    // Brushed steel: a light stripe along the top.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-hw + 3, -hh + 2, b.w - 6, Math.max(2, hh / 2));
  } else if (b.material === 'glass') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(-hw + 8, -hh + 2);
    ctx.lineTo(-hw + 20, -hh + 2);
    ctx.lineTo(-hw + 8, hh - 2);
    ctx.lineTo(-hw + 2, hh - 2);
    ctx.closePath();
    ctx.fill();
  }
  if (b.rocket && !b.hasRocket) {
    // Rocket nose + fins.
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(hw, 0);
    ctx.lineTo(hw + 12, -7);
    ctx.lineTo(hw + 12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2f3542';
    ctx.fillRect(-hw, -hh - 5, 10, 5);
    ctx.fillRect(-hw, hh, 10, 5);
    if (b.flame > 0) {
      const len = 26 + Math.random() * 18;
      const grad = ctx.createLinearGradient(-hw, 0, -hw - len, 0);
      grad.addColorStop(0, 'rgba(255,200,60,0.95)');
      grad.addColorStop(0.5, 'rgba(255,107,53,0.85)');
      grad.addColorStop(1, 'rgba(255,107,53,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-hw, -7);
      ctx.lineTo(-hw - len, 0);
      ctx.lineTo(-hw, 7);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (b.hasRocket) {
    // Bolt-on rocket at the rear of the car: white body, nose into the
    // chassis, fins and flame out the back.
    const rx = -hw - 15;
    ctx.fillStyle = '#f4f6f8';
    ctx.strokeStyle = '#5b6673';
    ctx.lineWidth = 2;
    roundRectPath(ctx, rx - 15, -9, 30, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(rx + 15, -9);
    ctx.lineTo(rx + 15, 9);
    ctx.lineTo(rx + 22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2f3542';
    ctx.fillRect(rx - 15, -14, 10, 5);
    ctx.fillRect(rx - 15, 9, 10, 5);
    if (b.flame > 0) {
      const len = 26 + Math.random() * 18;
      const grad = ctx.createLinearGradient(rx - 15, 0, rx - 15 - len, 0);
      grad.addColorStop(0, 'rgba(255,200,60,0.95)');
      grad.addColorStop(0.5, 'rgba(255,107,53,0.85)');
      grad.addColorStop(1, 'rgba(255,107,53,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(rx - 15, -7);
      ctx.lineTo(rx - 15 - len, 0);
      ctx.lineTo(rx - 15, 7);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCircleBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fillStyle = b.color;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = b.edge;
  ctx.stroke();
  if (b.material === 'tire') {
    // Tire: hub, spokes and tread marks that show the roll.
    ctx.fillStyle = '#4a5058';
    ctx.beginPath();
    ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(b.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * b.r * 0.45, Math.sin(a) * b.r * 0.45);
      ctx.lineTo(Math.cos(a) * b.r * 0.85, Math.sin(a) * b.r * 0.85);
      ctx.stroke();
    }
    ctx.rotate(-b.angle);
  } else if (b.label === 'wrecking-ball') {
    // Steel ball: highlight and a rivet ring.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, b.r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Rubber / glass ball: shine spot and a spin marker.
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.arc(-b.r * 0.3, -b.r * 0.35, b.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(b.angle);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.r * 0.8, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawJoints(ctx, world) {
  for (const j of world.joints) {
    const pa = anchorWorld(j.a, j.ax, j.ay);
    const pb = j.b ? anchorWorld(j.b, j.bx, j.by) : { x: j.bx, y: j.by };
    if (j.kind === 'rope' || j.kind === 'chain') {
      ctx.strokeStyle = j.kind === 'chain' ? '#5b6673' : PALETTE.rope;
      ctx.lineWidth = j.kind === 'chain' ? 3 : 2.5;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    // Bolt at each anchor so joints read as hardware, not magic.
    for (const p of [pa, pb]) {
      ctx.fillStyle = PALETTE.jointBolt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(p.x - 1, p.y - 1, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// The placement ghost: what the player is about to put down.
export function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#22303c';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (ghost.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (ghost.shape === 'beam') {
    ctx.save();
    ctx.translate((ghost.x1 + ghost.x2) / 2, (ghost.y1 + ghost.y2) / 2);
    ctx.rotate(Math.atan2(ghost.y2 - ghost.y1, ghost.x2 - ghost.x1));
    const len = Math.hypot(ghost.x2 - ghost.x1, ghost.y2 - ghost.y1);
    ctx.fillRect(-len / 2, -ghost.h / 2, len, ghost.h);
    ctx.strokeRect(-len / 2, -ghost.h / 2, len, ghost.h);
    ctx.restore();
  } else if (ghost.shape === 'line') {
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
  }
  ctx.restore();
}

// Draw one full frame. `view` carries the canvas size, ground line, clouds,
// the ghost preview and the drag line, so the live game and shot mode share it.
export function renderWorld(ctx, world, view) {
  const { W, H, groundY, clouds, time } = view;
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, W, H, clouds, time);
  drawGround(ctx, W, H, groundY, view.gap || null);
  for (const b of world.bodies) {
    if (b.kind === 'circle') drawCircleBody(ctx, b);
    else drawBoxBody(ctx, b);
  }
  drawJoints(ctx, world);
  drawParticles(ctx, world);
  drawGhost(ctx, view.ghost);
  if (view.dragLine) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34,48,60,0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(view.dragLine.x1, view.dragLine.y1);
    ctx.lineTo(view.dragLine.x2, view.dragLine.y2);
    ctx.stroke();
    ctx.restore();
  }
}

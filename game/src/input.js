// Tumbleworks — input.js
// One job: mouse + keyboard controls. Pointer drag spawns parts, drags bodies,
// erases; keys pick tools and run the sandbox commands. It never touches the
// physics itself — it calls the actions main.js hands it.

import { TOOLS } from './config.js';

export function createInput(canvas, actions) {
  const state = {
    down: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    grabbed: null,
    grabDX: 0,
    grabDY: 0,
    dragging: false,
  };

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function ghostFor(tool, x1, y1, x2, y2) {
    if (tool === 'beam') return { shape: 'beam', x1, y1, x2, y2, h: 15 };
    if (tool === 'plank') return { shape: 'beam', x1, y1, x2, y2, h: 11 };
    if (tool === 'rope') return { shape: 'line', x1, y1, x2, y2 };
    if (tool === 'pin') return { shape: 'line', x1, y1, x2, y2 };
    if (tool === 'ball') return { shape: 'circle', x: x2, y: y2, r: 18 };
    if (tool === 'wheel') return { shape: 'circle', x: x2, y: y2, r: 24 };
    if (tool === 'wrecker') return { shape: 'circle', x: x2, y: y2, r: 27 };
    if (tool === 'rocket') return { shape: 'circle', x: x2, y: y2, r: 16 };
    return null;
  }

  function onPointerDown(e) {
    actions.ensureAudio();
    canvas.setPointerCapture(e.pointerId);
    const p = canvasPoint(e);
    state.down = true;
    state.dragging = false;
    state.startX = p.x;
    state.startY = p.y;
    state.curX = p.x;
    state.curY = p.y;
    const tool = actions.tool();
    if (e.button === 2) {
      actions.eraseAt(p.x, p.y);
      return;
    }
    if (tool === 'eraser') {
      actions.eraseAt(p.x, p.y);
      return;
    }
    // Grabbing a body always wins over spawning: drag parts around directly.
    const body = actions.bodyAt(p.x, p.y);
    if (body && tool !== 'pin' && tool !== 'rope') {
      state.grabbed = body;
      state.grabDX = body.x - p.x;
      state.grabDY = body.y - p.y;
      body.grabbed = true;
      body.vx = 0;
      body.vy = 0;
      body.angVel = 0;
      return;
    }
    if (tool === 'ball' || tool === 'wheel' || tool === 'wrecker' || tool === 'rocket') {
      actions.setGhost(ghostFor(tool, p.x, p.y, p.x, p.y));
    }
  }

  function onPointerMove(e) {
    const p = canvasPoint(e);
    state.curX = p.x;
    state.curY = p.y;
    if (!state.down) {
      // Hover preview for click-place tools.
      const tool = actions.tool();
      if (tool === 'ball' || tool === 'wheel' || tool === 'wrecker' || tool === 'rocket') {
        actions.setGhost(ghostFor(tool, p.x, p.y, p.x, p.y));
      } else {
        actions.setGhost(null);
      }
      return;
    }
    const moved = Math.hypot(p.x - state.startX, p.y - state.startY);
    if (moved > 6) state.dragging = true;
    if (state.grabbed) {
      const b = state.grabbed;
      const nx = p.x + state.grabDX;
      const ny = p.y + state.grabDY;
      b.vx = (nx - b.x) * 12;
      b.vy = (ny - b.y) * 12;
      b.x = nx;
      b.y = ny;
      return;
    }
    const tool = actions.tool();
    if (tool === 'beam' || tool === 'plank' || tool === 'rope' || tool === 'pin') {
      actions.setGhost(ghostFor(tool, state.startX, state.startY, p.x, p.y));
      actions.setDragLine({ x1: state.startX, y1: state.startY, x2: p.x, y2: p.y });
    }
  }

  function onPointerUp(e) {
    const p = canvasPoint(e);
    state.down = false;
    actions.setGhost(null);
    actions.setDragLine(null);
    if (state.grabbed) {
      state.grabbed.grabbed = false;
      state.grabbed = null;
      return;
    }
    const tool = actions.tool();
    const x1 = state.startX;
    const y1 = state.startY;
    const x2 = p.x;
    const y2 = p.y;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (tool === 'beam' && dist > 24) actions.spawnBeam(x1, y1, x2, y2);
    else if (tool === 'plank' && dist > 24) actions.spawnPlank(x1, y1, x2, y2);
    else if (tool === 'rope' && dist > 30) actions.spawnRope(x1, y1, x2, y2);
    else if (tool === 'pin' && dist > 12) actions.spawnPin(x1, y1, x2, y2);
    else if (tool === 'pin') actions.spawnPinAt(x1, y1);
    else if (tool === 'ball') actions.spawnBall(x2, y2);
    else if (tool === 'wheel') actions.spawnWheel(x2, y2);
    else if (tool === 'wrecker') actions.spawnWrecker(x2, y2);
    else if (tool === 'rocket') actions.spawnRocket(x2, y2);
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (key === ' ') {
      e.preventDefault();
      actions.togglePause();
      return;
    }
    if (key === 'g') { actions.cycleGravity(); return; }
    if (key === 'c') { actions.clearWorld(); return; }
    if (key === 'd') { actions.cycleDemo(); return; }
    if (key === 'escape') { actions.setTool('move'); return; }
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) actions.setTool(tool.id);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const p = canvasPoint(e);
    actions.eraseAt(p.x, p.y);
  });
  window.addEventListener('keydown', onKeyDown);

  return {
    detach() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}

// Tumbleworks — config.js
// One job: every tunable number, tool definition and gravity preset in one place.
// Nothing here imports anything else, so the dossier outline reads cleanly.

export const GAME_TITLE = 'Tumbleworks Physics Sandbox';
export const GAME_VERSION = '1.0.0';

// Fixed-step simulation: the same steps always give the same world.
export const STEP_DT = 1 / 60;
export const SUBSTEPS = 2;
export const MAX_BODIES = 220;
export const MAX_PARTICLES = 900;

// Gravity presets (px / s^2). Earth is the default.
export const GRAVITY_PRESETS = [
  { id: 'moon', label: 'Moon', g: 520 },
  { id: 'earth', label: 'Earth', g: 1500 },
  { id: 'jupiter', label: 'Jupiter', g: 3800 },
];
export const DEFAULT_GRAVITY = 'earth';

// Materials: density, bounce, friction and the look of each part.
export const MATERIALS = {
  wood: { density: 1.0, restitution: 0.12, friction: 0.55, color: '#b07a3e', edge: '#7d5426', label: 'Wood' },
  plank: { density: 0.8, restitution: 0.10, friction: 0.6, color: '#c98f4a', edge: '#8a5f2c', label: 'Plank' },
  steel: { density: 2.4, restitution: 0.2, friction: 0.35, color: '#8d99a8', edge: '#5b6673', label: 'Steel' },
  rubber: { density: 0.9, restitution: 0.45, friction: 0.9, color: '#e4572e', edge: '#a83a1d', label: 'Rubber' },
  tire: { density: 1.1, restitution: 0.25, friction: 1.0, color: '#2b2f36', edge: '#14171c', label: 'Tire' },
  rock: { density: 1.8, restitution: 0.05, friction: 0.7, color: '#9a8f7d', edge: '#6e6455', label: 'Rock' },
  glass: { density: 0.7, restitution: 0.3, friction: 0.2, color: '#7fd4e6', edge: '#3d8fa3', label: 'Glass' },
};

// Toolbar tools, in palette order. Keys 1-9 select them.
export const TOOLS = [
  { id: 'beam', key: '1', label: 'Beam', hint: 'Drag to place a beam' },
  { id: 'plank', key: '2', label: 'Plank', hint: 'Drag to place a plank' },
  { id: 'ball', key: '3', label: 'Ball', hint: 'Click to drop a ball' },
  { id: 'wheel', key: '4', label: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'rope', key: '5', label: 'Rope', hint: 'Drag from an anchor to hang a rope' },
  { id: 'pin', key: '6', label: 'Pin', hint: 'Drag between two parts to joint them' },
  { id: 'wrecker', key: '7', label: 'Wrecking Ball', hint: 'Click to hang a wrecking ball' },
  { id: 'rocket', key: '8', label: 'Rocket', hint: 'Click to launch a rocket' },
  { id: 'eraser', key: '9', label: 'Eraser', hint: 'Click a part to remove it' },
  { id: 'move', key: '0', label: 'Move', hint: 'Drag parts around' },
];

export const TOOL_IDS = TOOLS.map((t) => t.id);

// Demo scenes the player can load from the bottom bar.
export const DEMOS = [
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'car', label: 'Car' },
];

// Look: sky, ground and accent colours used by the renderer.
export const PALETTE = {
  skyTop: '#7ec8ee',
  skyMid: '#bfe6f7',
  skyBottom: '#fde9c8',
  sun: '#ffd94d',
  cloud: 'rgba(255,255,255,0.85)',
  groundTop: '#8a6b45',
  groundFill: '#6d5433',
  grass: '#5da24a',
  platform: '#a9803e',
  platformEdge: '#6e4f22',
  jointBolt: '#2f3542',
  rope: '#d8c49a',
  text: '#22303c',
  textSoft: '#4a5a68',
  accent: '#e4572e',
  accentDark: '#a83a1d',
  panel: 'rgba(20,28,36,0.82)',
  panelEdge: 'rgba(255,255,255,0.22)',
};

// How far a joint may stretch before it snaps (px), by joint kind.
export const JOINT_BREAK = {
  pin: 7,
  rope: 9,
  axle: 6,
  chain: 8,
};

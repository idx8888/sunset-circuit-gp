// config.js — tuning numbers, palette, track shape and car roster for Sunset Circuit GP.
// A top-down 2D canvas racer on a fictional coastal circuit at golden hour.

export const GAME_TITLE = 'SUNSET CIRCUIT GP';
export const TRACK_NAME = 'Coral Coast Circuit';
export const TOTAL_LAPS = 3;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1700;

// Canvas (fixed internal resolution; CSS scales it to the window).
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// Track: closed Catmull-Rom loop through these control points, clockwise.
// The shape is the memory hook: a long coastal straight, a tight Sunset
// Hairpin on the east end, a climbing esses section, and a chicane that
// crosses the lagoon on a wooden bridge on the west side.
export const TRACK_POINTS = [
  [500, 1380], // bottom-left, start of the coastal straight
  [1100, 1420], // main straight (start/finish lives here)
  [1700, 1400],
  [2150, 1330], // run down to the hairpin
  [2400, 1150], // Sunset Hairpin, outer edge
  [2310, 880], // hairpin exit, tight
  [2050, 780],
  [1900, 550], // climbing esses
  [1750, 320],
  [1300, 250], // top straight
  [900, 300], // chicane entry
  [700, 450], // chicane kink
  [620, 700], // bridge over the lagoon
  [430, 930],
  [350, 1200], // back down the west side
];
export const TRACK_HALF_WIDTH = 62;
export const TRACK_SAMPLES = 900;

// The lagoon the bridge crosses (west side). Samples near it render as bridge.
export const LAGOON = { x: 600, y: 620, rx: 300, ry: 250, bridgeRadius: 330 };

// Cars: the player is Coral; three rivals with different top speeds and grip.
export const CARS = [
  { id: 'coral', name: 'YOU', color: '#ff5a4e', dark: '#a92c22', number: 7, topSpeed: 560, accel: 420, grip: 3.4, isPlayer: true },
  { id: 'mira', name: 'MIRA', color: '#2fd6c8', dark: '#0f7a72', number: 12, topSpeed: 545, accel: 400, grip: 3.2 },
  { id: 'bram', name: 'BRAM', color: '#ffc233', dark: '#a67c00', number: 23, topSpeed: 552, accel: 410, grip: 3.0 },
  { id: 'sable', name: 'SABLE', color: '#9b7bff', dark: '#5a3fb8', number: 41, topSpeed: 538, accel: 395, grip: 3.3 },
];

// Physics tuning (world units are pixels, speeds px/s).
export const PHYSICS = {
  reverseSpeed: 170,
  brakeForce: 620,
  drag: 0.35, // per-second drag factor at top speed
  offTrackDrag: 1.9, // extra drag when all four wheels are off the asphalt
  offTrackTopSpeed: 240, // soft cap off the racing line
  steerRate: 2.4, // rad/s at low speed
  steerAtSpeed: 2.0, // rad/s at top speed
  drift: 6.5, // how fast velocity aligns to heading (lower = more slide)
  wallBounce: 0.35, // speed kept after hitting the track edge
  collisionPush: 260,
};

// Rubber-banding: rivals gain/lose a little target speed by gap to the player.
export const RUBBER_BAND = { perMetre: 0.55, maxBoost: 46, maxCut: 60 };

// Sunset palette.
export const PALETTE = {
  skyTop: '#2b1a4e',
  skyMid: '#c94b6d',
  skyLow: '#ff9a5c',
  sun: '#ffd97a',
  sea: '#1e6f8e',
  seaDeep: '#155a75',
  sand: '#e8c98f',
  sandDark: '#d9b478',
  grass: '#7fae5a',
  grassDark: '#6b9a4b',
  palm: '#2f7a3d',
  asphalt: '#3d3a4a',
  asphaltEdge: '#f5efe0',
  curbRed: '#e8443a',
  curbWhite: '#f5f2e8',
  bridgeWood: '#8a5a33',
  bridgeRail: '#5f3d22',
  hudBg: 'rgba(20, 12, 40, 0.72)',
  hudText: '#fff3d6',
  hudAccent: '#ffd97a',
};

export const AUDIO = {
  engineBase: 55, // Hz at standstill
  engineTop: 210, // Hz at top speed
  skidVolume: 0.12,
};

// main.js — boot + game loop + state machine for Sunset Circuit GP.
// States: title → countdown → race ⇄ paused → results. The loop runs at the
// display's refresh rate with a clamped delta; the race itself steps in
// fixed 1/60 s slices so replays and screenshots stay deterministic.

import { VIEW_WIDTH, VIEW_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, TOTAL_LAPS, CARS } from './config.js';
import { buildTrack } from './track.js';
import { createCar, placeOnGrid, stepCar, stepRace, collideCars, raceOrder } from './physics.js';
import { driveOpponent } from './opponents.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot, autopilotDrive } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const audio = createAudio();
const track = buildTrack();

const game = {
  track,
  cars: CARS.map((def, i) => createCar(def, i)),
  particles: [],
  state: 'title', // title | countdown | race | paused | results | frozen
  raceClock: 0,
  raceStart: 0,
  now: 0, // race-time milliseconds, advanced by updateRace
  countdownT: 0,
  countdownValue: '3',
  banner: null,
  bannerT: 0,
  muted: false,
  raceOrder: [],
  titleButton: null,
  resultsButton: null,
  finishDelay: null,
  camera: { x: 0, y: 0, w: VIEW_WIDTH, h: VIEW_HEIGHT },
};

function resetRace() {
  game.cars.forEach((car) => {
    placeOnGrid(car, track);
    car.lap = 1;
    car.nextCheckpoint = 0;
    car.lapTimes = [];
    car.bestLap = null;
    car.finished = false;
    car.finishTime = null;
    car.raceTime = 0;
    car.prevProgress = undefined;
    car.prevLapProgress = undefined;
    car.lapStart = 0;
    car.lapStartTotal = 0;
  });
  game.particles = [];
  game.raceClock = 0;
  game.now = 0;
  game.banner = null;
  game.bannerT = 0;
  game.finishDelay = null;
  game.raceOrder = raceOrder(game.cars);
}

game.toTitle = function toTitle() {
  resetRace();
  game.state = 'title';
};

game.startRace = function startRace(skipCountdown) {
  resetRace();
  const now = game.now;
  for (const car of game.cars) {
    car.lapStart = now;
    car.lapStartTotal = now;
  }
  game.raceStart = now;
  if (skipCountdown) {
    game.state = 'race';
  } else {
    game.state = 'countdown';
    game.countdownT = 0;
    game.countdownValue = '3';
  }
};

game.finishRace = function finishRace() {
  game.raceOrder = raceOrder(game.cars);
  game.state = 'results';
};

// Freeze the current frame (used by the ?shot= scenes after fast-forward).
game.freezeFrame = function freezeFrame() {
  game.raceOrder = raceOrder(game.cars);
  if (game.state === 'race') game.state = 'frozen';
};

function spawnDust(car) {
  for (let i = 0; i < 2; i++) {
    game.particles.push({
      x: car.x - Math.cos(car.angle) * 20 + (Math.random() - 0.5) * 14,
      y: car.y - Math.sin(car.angle) * 20 + (Math.random() - 0.5) * 14,
      size: 3 + Math.random() * 5,
      life: 0.5,
      maxLife: 0.5,
      color: car.offTrack ? '#cbb98a' : 'rgba(200, 200, 210, 0.9)',
    });
  }
}

function setBanner(text) {
  game.banner = text;
  game.bannerT = 0;
}

// One fixed race step. autopilot=true drives the player's car too (shots only).
game.updateRace = function updateRace(dt, autopilot) {
  game.now += dt * 1000;
  game.raceClock = game.now - game.raceStart;
  if (game.banner) {
    game.bannerT += dt;
    if (game.bannerT > 3) game.banner = null;
  }

  const player = game.cars[0];
  for (const car of game.cars) {
    let drive;
    if (car.def.isPlayer && !autopilot) {
      const steer = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
      drive = {
        steer,
        throttle: input.held('up') ? 1 : 0,
        brake: input.held('down') ? 1 : 0,
        handbrake: input.held('boost'),
      };
    } else if (car.def.isPlayer) {
      drive = autopilotDrive(game, car);
    } else {
      drive = driveOpponent(car, track, player, dt);
    }
    stepCar(car, track, dt, drive.steer, drive.throttle, drive.brake, drive.handbrake);
    if (car.offTrack && car.speed > 120 && Math.random() < 0.5) spawnDust(car);
    if (car.drifting && Math.random() < 0.6) spawnDust(car);
    const event = stepRace(car, track, game.now);
    if (event === 'lap' && car.def.isPlayer) {
      setBanner(`LAP ${Math.min(car.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`);
      audio.checkpoint();
    } else if (event === 'finish') {
      if (car.def.isPlayer) {
        setBanner('FINISH!');
        audio.fanfare();
      }
    }
  }
  for (let i = 0; i < game.cars.length; i++) {
    for (let j = i + 1; j < game.cars.length; j++) {
      collideCars(game.cars[i], game.cars[j]);
    }
  }
  // Particles age.
  for (const p of game.particles) p.life -= dt;
  game.particles = game.particles.filter((p) => p.life > 0);

  // Player finished: give the field a moment, then show results.
  if (player.finished && game.finishDelay === null) {
    game.finishDelay = 0;
  }
  if (game.finishDelay !== null) {
    game.finishDelay += dt;
    if (game.finishDelay > 3.5) {
      game.finishDelay = null;
      game.finishRace();
    }
  }
  game.raceOrder = raceOrder(game.cars);

  // Engine + skid audio follows the player.
  audio.update(
    Math.min(1, player.speed / player.def.topSpeed),
    player.drifting,
    game.state === 'race',
  );
};

function updateCamera() {
  const player = game.cars[0];
  const cam = game.camera;
  const tx = player.x - VIEW_WIDTH / 2;
  const ty = player.y - VIEW_HEIGHT / 2;
  cam.x += (tx - cam.x) * 0.12;
  cam.y += (ty - cam.y) * 0.12;
  cam.x = Math.max(-80, Math.min(WORLD_WIDTH - VIEW_WIDTH + 80, cam.x));
  cam.y = Math.max(-80, Math.min(WORLD_HEIGHT - VIEW_HEIGHT + 80, cam.y));
}

// Snap the camera straight onto the player (screenshot staging: the lerp
// in updateCamera would need dozens of frames to settle otherwise).
function snapCamera() {
  const player = game.cars[0];
  game.camera.x = Math.max(-80, Math.min(WORLD_WIDTH - VIEW_WIDTH + 80, player.x - VIEW_WIDTH / 2));
  game.camera.y = Math.max(-80, Math.min(WORLD_HEIGHT - VIEW_HEIGHT + 80, player.y - VIEW_HEIGHT / 2));
}

function pointInButton(p, b) {
  return b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
}

function frame(dt) {
  // Global keys.
  if (input.wasPressed('mute')) {
    game.muted = audio.toggleMute();
  }
  if (input.mouseClicked() || input.wasPressed('confirm') || input.wasPressed('boost')) {
    audio.unlock();
  }

  if (game.state === 'title') {
    if (input.wasPressed('confirm') || input.wasPressed('boost')) {
      audio.click();
      game.startRace(false);
    } else if (input.mouseClicked() && pointInButton(input.mousePosition(), game.titleButton)) {
      audio.click();
      game.startRace(false);
    }
  } else if (game.state === 'countdown') {
    game.countdownT += dt;
    const t = game.countdownT;
    const value = t < 0.8 ? '3' : t < 1.6 ? '2' : t < 2.4 ? '1' : 'GO!';
    if (value !== game.countdownValue) {
      game.countdownValue = value;
      audio.countBeep(value === 'GO!');
    }
    if (t >= 2.9) {
      game.state = 'race';
      game.countdownValue = 'GO!';
      setBanner('GO!');
    }
    if (input.wasPressed('pause')) game.state = 'paused';
  } else if (game.state === 'race') {
    if (input.wasPressed('pause')) {
      game.state = 'paused';
    } else if (input.wasPressed('restart')) {
      game.startRace(false);
    } else {
      // Fixed-step the race so physics never depends on frame rate.
      let remaining = dt;
      while (remaining > 0) {
        const step = Math.min(remaining, 1 / 60);
        game.updateRace(step, false);
        remaining -= step;
        if (game.state !== 'race') break;
      }
      updateCamera();
    }
  } else if (game.state === 'paused') {
    if (input.wasPressed('pause')) {
      game.state = 'race';
    } else if (input.wasPressed('restart')) {
      game.startRace(false);
    }
  } else if (game.state === 'results') {
    if (input.wasPressed('restart')) {
      game.startRace(false);
    } else if (input.mouseClicked() && pointInButton(input.mousePosition(), game.resultsButton)) {
      audio.click();
      game.startRace(false);
    }
  }

  renderer.render(game, game.camera);
  input.endFrame();
}

// ---- boot ----
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '7', 10);
game.toTitle();
updateCamera();

if (shot) {
  // Screenshot staging: run the scene synchronously, then paint one frame.
  stageShot(game, shot, Number.isFinite(seed) ? seed : 7);
  snapCamera();
  renderer.render(game, game.camera);
} else {
  let last = performance.now();
  const loop = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// Debug hook for automated play-testing: plain data, no internals leaked.
window.__raceState = function raceState() {
  const player = game.cars[0];
  return {
    state: game.state,
    lap: player.lap,
    speed: Math.round(player.speed),
    x: Math.round(player.x),
    y: Math.round(player.y),
    lapTimes: player.lapTimes.slice(),
    position: game.raceOrder.indexOf(player) + 1,
    raceClock: Math.round(game.raceClock),
  };
};

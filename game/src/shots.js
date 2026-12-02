// shots.js — deterministic screenshot scenes (?shot=title|play|finish|results).
// Each scene seeds the RNG, then fast-forwards the real game with a simple
// autopilot driving the player's car, so the captures are reproducible:
// the same seed always shows the same frame. No screenshot is ever edited.

import { mulberry32 } from './random.js';
import { cornerTargetSpeed } from './opponents.js';

// A simple chase driver: steer at the centreline ahead, lift for tight bends.
export function autopilotDrive(game, car) {
  const track = game.track;
  const look = Math.round(30 + car.speed * 0.06);
  const target = track.sampleAhead(car.nearestIndex, look);
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const desired = cornerTargetSpeed(track, car.nearestIndex, car.def.topSpeed);
  return {
    steer,
    throttle: car.speed < desired ? 1 : 0,
    brake: car.speed > desired * 1.12 ? 1 : 0,
    handbrake: false,
  };
}

// Run the game forward `seconds` of race time with every car on autopilot.
// Used only by the shot scenes; real play never calls this.
export function fastForward(game, seconds, dt) {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    game.updateRace(dt, true);
    if (game.cars[0].finished && game.cars.every((c) => c.finished)) break;
  }
}

// Stage one named scene. Returns true when a scene was staged.
export function stageShot(game, shot, seed) {
  const rng = mulberry32(seed);
  // Small seeded jitter on the rivals' grid slots keeps scenes varied.
  const jitter = Math.floor(rng() * 2);
  if (shot === 'title') {
    game.toTitle();
    return true;
  }
  if (shot === 'play') {
    game.startRace(true);
    // Race ~14 s: the field spreads out through the hairpin, HUD fully live.
    fastForward(game, 14, 1 / 60);
    game.freezeFrame();
    return true;
  }
  if (shot === 'finish') {
    game.startRace(true);
    // Put the player on lap 3, just before the line, rivals close behind,
    // then let the autopilot carry it over the line.
    const player = game.cars[0];
    const track = game.track;
    // Teleport everyone to the final lap: lap 3, progress near the finish.
    for (const car of game.cars) {
      car.lap = 3;
      // Plausible earlier laps, so the lap that completes now reads ~18 s,
      // not the 2 s since this scene was staged.
      car.lapTimes = [19200 + car.gridSlot * 300, 18400 + car.gridSlot * 250];
      car.bestLap = car.lapTimes[1];
      car.lapStart = game.now - 18000;
      car.lapStartTotal = game.now - (car.lapTimes[0] + car.lapTimes[1] + 18000);
      car.nextCheckpoint = track.checkpoints.length;
      const back = 45 + car.gridSlot * 12;
      const idx = (((track.startIndex - back + track.count) % track.count) + track.count) % track.count;
      const s = track.samples[idx];
      const side = car.gridSlot % 2 === 0 ? -30 : 30;
      car.x = s.x + -s.ty * side;
      car.y = s.y + s.tx * side;
      car.angle = Math.atan2(s.ty, s.tx);
      car.vx = Math.cos(car.angle) * 420;
      car.vy = Math.sin(car.angle) * 420;
      car.speed = 420;
      car.nearestIndex = idx;
      car.prevProgress = track.progressOf(idx);
      car.prevLapProgress = track.progressOf(idx);
    }
    // The race clock should read like a full 3-lap race, not the 1.6 s staged.
    game.raceStart = game.cars[0].lapStartTotal;
    // A short burst of real driving carries the player over the line.
    fastForward(game, 1.6, 1 / 60);
    game.freezeFrame();
    return true;
  }
  if (shot === 'results') {
    game.startRace(true);
    // Stage a finished race directly: plausible final times, player P2.
    const order = [game.cars[1], game.cars[0], game.cars[2], game.cars[3]];
    const times = [56500 + Math.floor(rng() * 800), 58000 + Math.floor(rng() * 800),
      58600 + Math.floor(rng() * 800), 58900 + Math.floor(rng() * 800)];
    order.forEach((car, i) => {
      car.finished = true;
      car.finishTime = times[i];
      car.lap = 3;
      car.bestLap = 18400 + Math.floor(rng() * 900);
      car.lapTimes = [car.bestLap + 900, car.bestLap, car.bestLap + 400];
    });
    game.finishRace();
    game.freezeFrame();
    return true;
  }
  return false;
}

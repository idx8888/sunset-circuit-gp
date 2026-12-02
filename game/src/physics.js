// physics.js — arcade car physics and race state: acceleration, braking,
// steering that lightens at speed, drift, off-track slowdown, wall bounces,
// car-to-car nudges, checkpoint gates and lap counting.

import { PHYSICS, TOTAL_LAPS } from './config.js';

export function createCar(def, slot) {
  return {
    def,
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0, speed: 0,
    lap: 1,
    nextCheckpoint: 0, // index into track.checkpoints
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    raceTime: 0,
    offTrack: false,
    drifting: false,
    nearestIndex: 0,
    progress: 0, // total samples travelled (monotonic across laps)
    lapProgress: 0,
    gridSlot: slot,
  };
}

export function placeOnGrid(car, track) {
  const slot = track.gridSlot(car.gridSlot);
  car.x = slot.x;
  car.y = slot.y;
  car.angle = slot.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.nearestIndex = slot.index;
  car.progress = 0;
  car.lapProgress = 0;
}

// Steering + throttle for one car for one step (dt seconds).
// steer: -1 (left) .. 1 (right); throttle: 0..1; brake: 0..1; handbrake: bool.
export function stepCar(car, track, dt, steer, throttle, brake, handbrake) {
  const def = car.def;
  const forward = { x: Math.cos(car.angle), y: Math.sin(car.angle) };
  const speedAlong = car.vx * forward.x + car.vy * forward.y;

  // Steering authority fades as speed rises, so fast corners need a lift.
  const speedFrac = Math.min(1, Math.abs(speedAlong) / def.topSpeed);
  const steerRate = PHYSICS.steerRate + (PHYSICS.steerAtSpeed - PHYSICS.steerRate) * speedFrac;
  const grip = handbrake ? def.grip * 0.55 : def.grip;
  if (Math.abs(speedAlong) > 12) {
    car.angle += steer * steerRate * dt * Math.sign(speedAlong);
  }

  // Longitudinal forces.
  let accel = 0;
  if (throttle > 0) accel += def.accel * throttle;
  if (brake > 0) {
    accel -= speedAlong > 0 ? PHYSICS.brakeForce * brake : def.accel * 0.55 * brake;
  }
  car.vx += forward.x * accel * dt;
  car.vy += forward.y * accel * dt;

  // Drag + rolling resistance.
  const dragK = PHYSICS.drag + (car.offTrack ? PHYSICS.offTrackDrag : 0);
  const dragFactor = Math.max(0, 1 - dragK * dt);
  car.vx *= dragFactor;
  car.vy *= dragFactor;

  // Drift: velocity eases toward the heading instead of snapping to it.
  const align = 1 - Math.exp(-grip * dt);
  const newAlong = car.vx * forward.x + car.vy * forward.y;
  const right = { x: -forward.y, y: forward.x };
  const lateral = car.vx * right.x + car.vy * right.y;
  car.drifting = Math.abs(lateral) > 120 && Math.abs(newAlong) > 200;
  const keptLateral = lateral * (1 - align);
  car.vx = forward.x * newAlong + right.x * keptLateral;
  car.vy = forward.y * newAlong + right.y * keptLateral;

  // Off-track soft cap.
  const sp = Math.hypot(car.vx, car.vy);
  if (car.offTrack && sp > PHYSICS.offTrackTopSpeed) {
    const k = PHYSICS.offTrackTopSpeed / sp;
    car.vx *= k;
    car.vy *= k;
  }
  // Reverse is slow.
  if (newAlong < -PHYSICS.reverseSpeed) {
    const k = PHYSICS.reverseSpeed / Math.abs(newAlong);
    car.vx *= k;
    car.vy *= k;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Track edges: the car may not leave the asphalt by more than a car length.
  // Push it back toward the centreline and scrub speed — a wall scrape, not a stop.
  const near = track.nearest(car.x, car.y, car.nearestIndex);
  car.nearestIndex = near.index;
  const edgeLimit = track.halfWidth + 30;
  if (near.dist > edgeLimit) {
    const s = track.samples[near.index];
    const dx = s.x - car.x;
    const dy = s.y - car.y;
    const d = Math.hypot(dx, dy) || 1;
    const push = near.dist - edgeLimit;
    car.x += (dx / d) * push;
    car.y += (dy / d) * push;
    // Kill the outward velocity component.
    const outX = -dx / d;
    const outY = -dy / d;
    const outward = car.vx * outX + car.vy * outY;
    if (outward > 0) {
      car.vx -= outX * outward * (1 + PHYSICS.wallBounce);
      car.vy -= outY * outward * (1 + PHYSICS.wallBounce);
    }
    car.speed = Math.hypot(car.vx, car.vy);
  }

  car.offTrack = near.dist > track.halfWidth;
  const lapProg = track.progressOf(near.index);
  // Monotonic race progress: only count forward motion across the start line
  // once the lap is complete (handled by lap counting below).
  const prevLapProg = car.lapProgress;
  car.lapProgress = lapProg;
}

// Soft circle push between two cars so they cannot drive through each other.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return;
  const nx = dx / d;
  const ny = dy / d;
  const overlap = (min - d) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const push = PHYSICS.collisionPush * 0.016;
  a.vx -= nx * push;
  a.vy -= ny * push;
  b.vx += nx * push;
  b.vy += ny * push;
}

// Advance lap/checkpoint state for a car. Returns 'lap' when a lap completes,
// 'finish' when the car completes its final lap, else null.
export function stepRace(car, track, now) {
  if (car.finished) return null;
  car.raceTime = now - car.lapStartTotal;
  // Checkpoint gates must be passed in order; the finish only counts after all 8.
  const gate = track.checkpoints[car.nextCheckpoint];
  const prog = track.progressOf(car.nearestIndex);
  const gateProg = track.progressOf(gate);
  const prevProg = car.prevProgress === undefined ? prog : car.prevProgress;
  const crossedGate =
    prevProg < gateProg && prog >= gateProg && prog - prevProg < track.count / 2;
  if (crossedGate) {
    car.nextCheckpoint += 1;
    if (car.nextCheckpoint >= track.checkpoints.length) {
      car.nextCheckpoint = track.checkpoints.length; // all gates done
    }
  }
  car.prevProgress = prog;

  // Start/finish line: progress wraps from near-full to near-zero.
  const wrapped = car.prevLapProgress > track.count * 0.85 && prog < track.count * 0.15;
  car.prevLapProgress = prog;
  if (wrapped && car.nextCheckpoint >= track.checkpoints.length) {
    const lapTime = now - car.lapStart;
    car.lapTimes.push(lapTime);
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.nextCheckpoint = 0;
    car.lapStart = now;
    if (car.lap > TOTAL_LAPS) {
      car.finished = true;
      car.finishTime = now - car.lapStartTotal;
      car.lap = TOTAL_LAPS;
      return 'finish';
    }
    return 'lap';
  }
  return null;
}

// Race order right now: finished cars by finish time, then by laps + progress.
export function raceOrder(cars) {
  return cars
    .slice()
    .sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      const pa = (a.lap - 1) * 100000 + a.lapProgress;
      const pb = (b.lap - 1) * 100000 + b.lapProgress;
      return pb - pa;
    });
}

// Monotonic total progress used by rubber-banding (samples travelled).
export function totalProgress(car, track) {
  return (car.lap - 1) * track.count + car.lapProgress;
}

// opponents.js — the three rival drivers. Each one steers toward a point ahead
// on the centreline, lifts for corners, and rubber-bands a little: a rival
// far behind the player runs slightly faster, one far ahead slightly slower,
// so the field stays close for the whole race without ever feeling scripted.

import { RUBBER_BAND } from './config.js';
import { totalProgress } from './physics.js';

// Where the AI is aiming, in samples ahead of its nearest centreline sample.
function lookAhead(car) {
  const speed = car.speed || 0;
  return Math.round(26 + speed * 0.055);
}

// Target speed for a stretch of track: slow where the road bends hard.
// The tightest bend ahead sets the speed: a car can only turn at
// steerAtSpeed rad/s, so v must stay under steerRate * corner radius.
export function cornerTargetSpeed(track, index, topSpeed) {
  const arcLen = track.length / track.count;
  let maxCurv = 0;
  for (let k = 4; k < 48; k++) {
    const s = track.samples[(index + k) % track.count];
    maxCurv = Math.max(maxCurv, Math.abs(s.curvature));
  }
  if (maxCurv < 0.004) return topSpeed;
  const radius = arcLen / maxCurv;
  const v = 2.0 * radius * 0.9; // 2.0 = PHYSICS.steerAtSpeed
  return Math.max(150, Math.min(topSpeed, v));
}

export function driveOpponent(car, track, player, dt) {
  const target = track.sampleAhead(car.nearestIndex, lookAhead(car));
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Rubber-band: gap measured in centreline samples behind/ahead of the player.
  let topSpeed = car.def.topSpeed;
  if (player && !player.finished) {
    const gap = totalGap(track, player, car);
    if (gap > 0) {
      // Rival is behind the player: catch up a little.
      topSpeed += Math.min(RUBBER_BAND.maxBoost, gap * RUBBER_BAND.perMetre);
    } else {
      // Rival is ahead: ease off a little.
      topSpeed -= Math.min(RUBBER_BAND.maxCut, -gap * RUBBER_BAND.perMetre);
    }
  }
  const desired = Math.min(topSpeed, cornerTargetSpeed(track, car.nearestIndex, topSpeed));

  const throttle = car.speed < desired ? 1 : 0;
  const brake = car.speed > desired * 1.12 ? 1 : 0;
  return { steer, throttle, brake, handbrake: false };
}

function totalGap(track, a, b) {
  // Positive when a is ahead of b, in samples.
  return totalProgress(a, track) - totalProgress(b, track);
}

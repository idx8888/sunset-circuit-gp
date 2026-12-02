// track.js — the Coral Coast Circuit: a closed Catmull-Rom spline sampled into a
// dense centreline, plus everything the race needs to know about it: nearest
// centreline point, distance off the racing line, checkpoint gates, the start
// line, and which stretches run over the lagoon bridge.

import { TRACK_POINTS, TRACK_SAMPLES, TRACK_HALF_WIDTH, LAGOON } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  const perSegment = Math.max(8, Math.round(TRACK_SAMPLES / n));
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y });
    }
  }
  // Cumulative arc length, tangent and curvature per sample.
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    a.s = total;
    a.tx = dx / (len || 1);
    a.ty = dy / (len || 1);
    total += len;
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    const a = samples[i];
    const dAng = Math.atan2(next.ty, next.tx) - Math.atan2(prev.ty, prev.tx);
    let wrapped = dAng;
    while (wrapped > Math.PI) wrapped -= 2 * Math.PI;
    while (wrapped < -Math.PI) wrapped += 2 * Math.PI;
    a.curvature = wrapped;
    // Bridge: the stretch that runs over the lagoon.
    const dl = Math.hypot(a.x - LAGOON.x, a.y - LAGOON.y);
    a.bridge = dl < LAGOON.bridgeRadius;
  }

  const count = samples.length;
  // Start line: the sample nearest the main-straight control point (1350, 1412),
  // mid-straight, so the whole grid sits on the straight behind it.
  let startIndex = 0;
  let best = Infinity;
  for (let i = 0; i < count; i++) {
    const d = Math.hypot(samples[i].x - 1350, samples[i].y - 1412);
    if (d < best) {
      best = d;
      startIndex = i;
    }
  }
  // 8 checkpoint gates, evenly spaced by sample index after the start line.
  const checkpoints = [];
  for (let g = 1; g <= 8; g++) {
    checkpoints.push((startIndex + Math.round((count * g) / 9)) % count);
  }

  return {
    samples,
    count,
    length: total,
    startIndex,
    checkpoints,
    halfWidth: TRACK_HALF_WIDTH,

    // Nearest centreline sample to (x, y), searching locally around a hint
    // index first (cars move a little per frame) and falling back to a full scan.
    nearest(x, y, hint) {
      const search = (from, span) => {
        let bestIdx = from;
        let bestD = Infinity;
        for (let k = -span; k <= span; k++) {
          const i = (((from + k) % count) + count) % count;
          const dx = samples[i].x - x;
          const dy = samples[i].y - y;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        return { index: bestIdx, dist: Math.sqrt(bestD) };
      };
      if (hint === undefined || hint === null) {
        let bestIdx = 0;
        let bestD = Infinity;
        for (let i = 0; i < count; i++) {
          const dx = samples[i].x - x;
          const dy = samples[i].y - y;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        return { index: bestIdx, dist: Math.sqrt(bestD) };
      }
      const local = search(hint, 24);
      if (local.dist < 200) return local;
      return search(hint, Math.floor(count / 2));
    },

    // Signed progress along the loop, in samples, relative to the start line.
    progressOf(index) {
      return (((index - startIndex) % count) + count) % count;
    },

    // Sample `ahead` samples past `index` (wraps around the loop).
    sampleAhead(index, ahead) {
      return samples[(((index + ahead) % count) + count) % count];
    },

    // True when the point is on the asphalt (within half width + a small margin).
    onTrack(x, y, hint) {
      return this.nearest(x, y, hint).dist <= this.halfWidth + 6;
    },

    // Grid slot for a car: behind the start line, offset sideways.
    gridSlot(slot) {
      const behind = 38 + Math.floor(slot / 2) * 40;
      const side = slot % 2 === 0 ? -34 : 34;
      const idx = (((startIndex - behind + count) % count) + count) % count;
      const s = samples[idx];
      return {
        x: s.x + -s.ty * side,
        y: s.y + s.tx * side,
        angle: Math.atan2(s.ty, s.tx),
        index: idx,
      };
    },
  };
}

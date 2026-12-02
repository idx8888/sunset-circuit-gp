// render.js — every pixel of Sunset Circuit GP: the sunset coast (sea, sand,
// palms, lagoon), the asphalt ribbon with curbs and the wooden bridge, the
// four cars drawn as distinct silhouettes, skid dust, and the whole HUD:
// lap counter, speedometer, lap times, positions, minimap and menus.

import {
  GAME_TITLE, TRACK_NAME, TOTAL_LAPS, VIEW_WIDTH, VIEW_HEIGHT,
  WORLD_WIDTH, WORLD_HEIGHT, PALETTE, LAGOON,
} from './config.js';
import { mulberry32 } from './random.js';

// Pre-placed scenery, seeded so it never moves between loads.
const sceneryRng = mulberry32(20261202);
const PALMS = [];
const BUSHES = [];
const ROCKS = [];
for (let i = 0; i < 90; i++) {
  PALMS.push({
    x: sceneryRng() * WORLD_WIDTH,
    y: sceneryRng() * WORLD_HEIGHT,
    lean: (sceneryRng() - 0.5) * 0.7,
    scale: 0.8 + sceneryRng() * 0.5,
  });
}
for (let i = 0; i < 140; i++) {
  BUSHES.push({
    x: sceneryRng() * WORLD_WIDTH,
    y: sceneryRng() * WORLD_HEIGHT,
    r: 6 + sceneryRng() * 14,
  });
}
for (let i = 0; i < 40; i++) {
  ROCKS.push({
    x: sceneryRng() * WORLD_WIDTH,
    y: sceneryRng() * WORLD_HEIGHT,
    r: 4 + sceneryRng() * 10,
  });
}

function formatTime(ms) {
  if (ms === null || ms === undefined || !isFinite(ms)) return '--:--.---';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const milli = Math.floor(total % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(milli).padStart(3, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawPalm(ctx, x, y, lean, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(lean);
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3, -14, 8, -24);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.palm;
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(8, -24);
      ctx.quadraticCurveTo(8 + Math.cos(a) * 14, -24 + Math.sin(a) * 12, 8 + Math.cos(a) * 22, -24 + Math.sin(a) * 18 + 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath();
    ctx.arc(8, -22, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The whole world, painted once per frame from the camera's point of view.
  function drawWorld(game, cam) {
    const { track } = game;
    // Sunset sky wash over the whole world background (seen at the edges).
    const sky = ctx.createLinearGradient(0, cam.y, 0, cam.y + cam.h);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(cam.x, cam.y, cam.w, cam.h);

    // Ground: grass with a sandy coastal band along the south edge.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(cam.x, Math.max(cam.y, 1480), cam.w, Math.max(0, cam.y + cam.h - 1480));
    // Sea along the far south, past the sand.
    ctx.fillStyle = PALETTE.sea;
    ctx.fillRect(cam.x, Math.max(cam.y, 1620), cam.w, Math.max(0, cam.y + cam.h - 1620));
    ctx.fillStyle = PALETTE.seaDeep;
    for (let i = 0; i < 5; i++) {
      const wy = 1640 + i * 16;
      if (wy < cam.y || wy > cam.y + cam.h) continue;
      ctx.fillRect(cam.x, wy, cam.w, 3);
    }

    // Lagoon (west side) with a sun glint.
    ctx.fillStyle = PALETTE.sea;
    ctx.beginPath();
    ctx.ellipse(LAGOON.x, LAGOON.y, LAGOON.rx, LAGOON.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 122, 0.35)';
    ctx.beginPath();
    ctx.ellipse(LAGOON.x - 40, LAGOON.y - 30, 90, 26, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Scenery that sits on grass (skip anything that would cover the track).
    // Near-track distances are memoized per scenery item: the scenery never
    // moves, so a full centreline scan per item per frame would be wasteful.
    for (const b of BUSHES) {
      if (b.x < cam.x - 30 || b.x > cam.x + cam.w + 30 || b.y < cam.y - 30 || b.y > cam.y + cam.h + 30) continue;
      if (b.clearOfTrack === undefined) b.clearOfTrack = track.nearest(b.x, b.y).dist >= track.halfWidth + 60;
      if (!b.clearOfTrack) continue;
      ctx.fillStyle = PALETTE.grassDark;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of ROCKS) {
      if (r.x < cam.x - 30 || r.x > cam.x + cam.w + 30 || r.y < cam.y - 30 || r.y > cam.y + cam.h + 30) continue;
      if (r.clearOfTrack === undefined) r.clearOfTrack = track.nearest(r.x, r.y).dist >= track.halfWidth + 40;
      if (!r.clearOfTrack) continue;
      ctx.fillStyle = '#9a938a';
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of PALMS) {
      if (p.x < cam.x - 40 || p.x > cam.x + cam.w + 40 || p.y < cam.y - 40 || p.y > cam.y + cam.h + 40) continue;
      if (p.clearOfTrack === undefined) p.clearOfTrack = track.nearest(p.x, p.y).dist >= track.halfWidth + 46;
      if (!p.clearOfTrack) continue;
      drawPalm(ctx, p.x, p.y, p.lean, p.scale);
    }

    drawTrack(game);
    drawStartLine(game);
    for (const car of game.cars) drawCar(game, car);
    drawParticles(game);
  }

  function drawTrack(game) {
    const { track } = game;
    const s = track.samples;
    const n = track.count;
    // Curbs: a wider red/white dashed ribbon under the asphalt.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const p = s[i % n];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      if (pass === 0) {
        ctx.strokeStyle = PALETTE.curbRed;
        ctx.lineWidth = track.halfWidth * 2 + 14;
        ctx.setLineDash([26, 26]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = PALETTE.asphalt;
        ctx.lineWidth = track.halfWidth * 2;
        ctx.stroke();
      }
    }
    // Centre dashed line.
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = s[i % n];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = 'rgba(245, 239, 224, 0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 30]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Edge lines.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const p = s[i % n];
        const ex = p.x + -p.ty * side * (track.halfWidth - 4);
        const ey = p.y + p.tx * side * (track.halfWidth - 4);
        if (i === 0) ctx.moveTo(ex, ey);
        else ctx.lineTo(ex, ey);
      }
      ctx.strokeStyle = PALETTE.asphaltEdge;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // Wooden bridge planks over the lagoon stretch.
    ctx.fillStyle = PALETTE.bridgeWood;
    for (let i = 0; i < n; i += 2) {
      const p = s[i];
      if (!p.bridge) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillRect(-7, -track.halfWidth, 14, track.halfWidth * 2);
      ctx.restore();
    }
    ctx.strokeStyle = PALETTE.bridgeRail;
    ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= n; i++) {
        const p = s[i % n];
        if (!p.bridge) {
          started = false;
          continue;
        }
        const ex = p.x + -p.ty * side * (track.halfWidth + 2);
        const ey = p.y + p.tx * side * (track.halfWidth + 2);
        if (!started) {
          ctx.moveTo(ex, ey);
          started = true;
        } else ctx.lineTo(ex, ey);
      }
      ctx.stroke();
    }
  }

  function drawStartLine(game) {
    const { track } = game;
    const s = track.samples[track.startIndex];
    const hw = track.halfWidth;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    // Checkered finish line across the asphalt.
    const cols = 8;
    const rows = 2;
    const cw = (hw * 2) / cols;
    const ch = 26 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2e8';
        ctx.fillRect(-13 + r * ch, -hw + c * cw, ch, cw);
      }
    }
    // "START" painted on the road just before the line.
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START', 0, -44);
    ctx.restore();
  }

  function drawCar(game, car) {
    const def = car.def;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Soft shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wheels (four black rounded rects, front pair turns with steering).
    ctx.fillStyle = '#14141a';
    const wheelY = [-13, 13];
    for (const wy of wheelY) {
      ctx.fillRect(8, wy - 5, 12, 10);
      ctx.fillRect(-16, wy - 5, 12, 10);
    }
    // Body: a long nose, a cabin, a rear wing — one silhouette per car.
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(16, -11);
    ctx.lineTo(-14, -12);
    ctx.lineTo(-22, -9);
    ctx.lineTo(-22, 9);
    ctx.lineTo(-14, 12);
    ctx.lineTo(16, 11);
    ctx.closePath();
    ctx.fill();
    // Cabin + windshield.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(8, -8);
    ctx.lineTo(-4, -8);
    ctx.lineTo(-8, 8);
    ctx.lineTo(8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 230, 255, 0.85)';
    ctx.fillRect(4, -7, 5, 14);
    // Rear wing.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-26, -13, 5, 26);
    // Racing number on the nose.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(def.number), 15, 0);
    // Player marker: a small gold chevron above the player's car.
    if (def.isPlayer) {
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(7, -16);
      ctx.lineTo(-7, -16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(game) {
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.6;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD ----

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(game) {
    const player = game.cars[0];
    const order = game.raceOrder;
    const pos = order.indexOf(player) + 1;
    const kmh = Math.round(player.speed * 0.36);

    // Top-left: lap + position.
    panel(16, 14, 210, 86);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('LAP', 30, 38);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 76, 42);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('POS', 30, 80);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${pos}/4`, 76, 84);

    // Top-centre: race clock + last/best lap.
    panel(VIEW_WIDTH / 2 - 150, 14, 300, 86);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(formatTime(game.raceClock), VIEW_WIDTH / 2, 46);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = '15px system-ui, sans-serif';
    const last = player.lapTimes.length ? player.lapTimes[player.lapTimes.length - 1] : null;
    ctx.fillText(
      `LAST ${formatTime(last)}   BEST ${formatTime(player.bestLap)}`,
      VIEW_WIDTH / 2, 78,
    );

    // Bottom-right: big speedometer.
    panel(VIEW_WIDTH - 216, VIEW_HEIGHT - 104, 200, 88);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(String(kmh), VIEW_WIDTH - 66, VIEW_HEIGHT - 40);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('km/h', VIEW_WIDTH - 28, VIEW_HEIGHT - 40);
    // Speed bar.
    const frac = Math.min(1, player.speed / player.def.topSpeed);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, VIEW_WIDTH - 200, VIEW_HEIGHT - 28, 168, 10, 5);
    ctx.fill();
    ctx.fillStyle = frac > 0.85 ? '#ff5a4e' : PALETTE.hudAccent;
    roundRect(ctx, VIEW_WIDTH - 200, VIEW_HEIGHT - 28, 168 * frac, 10, 5);
    ctx.fill();

    // Bottom-left: positions.
    panel(16, VIEW_HEIGHT - 150, 210, 134);
    ctx.textAlign = 'left';
    ctx.font = 'bold 16px system-ui, sans-serif';
    order.forEach((car, i) => {
      const y = VIEW_HEIGHT - 122 + i * 30;
      ctx.fillStyle = car.def.color;
      ctx.fillRect(30, y - 11, 14, 14);
      ctx.fillStyle = PALETTE.hudText;
      ctx.fillText(`${i + 1}. ${car.def.name}`, 52, y);
      if (car.finished) {
        ctx.fillStyle = PALETTE.hudAccent;
        ctx.fillText(formatTime(car.finishTime), 150, y);
      }
    });

    drawMinimap(game);

    // Off-track warning.
    if (player.offTrack && game.state === 'race') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb03a';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('OFF TRACK — SLOWING DOWN', VIEW_WIDTH / 2, 130);
    }

    // Countdown / banners.
    if (game.state === 'countdown') {
      const n = game.countdownValue;
      ctx.textAlign = 'center';
      ctx.fillStyle = n === 'GO!' ? '#7dff8a' : PALETTE.hudAccent;
      ctx.font = 'bold 120px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 18;
      ctx.fillText(n, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 40);
      ctx.shadowBlur = 0;
    }
    if (game.banner) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 12;
      ctx.fillText(game.banner, VIEW_WIDTH / 2, 170);
      ctx.shadowBlur = 0;
    }

    // Mute + pause hints, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 243, 214, 0.8)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('P pause · M mute · R restart', VIEW_WIDTH - 16, 34);
    if (game.muted) ctx.fillText('MUTED', VIEW_WIDTH - 16, 54);
  }

  function drawMinimap(game) {
    const { track } = game;
    const mw = 190;
    const mh = 122;
    const mx = VIEW_WIDTH - mw - 16;
    const my = 110;
    const sx = mw / WORLD_WIDTH;
    const sy = mh / WORLD_HEIGHT;
    panel(mx - 8, my - 8, mw + 16, mh + 16);
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx, my, mw, mh);
    ctx.clip();
    ctx.strokeStyle = 'rgba(245, 239, 224, 0.9)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= track.count; i++) {
      const p = track.samples[i % track.count];
      const px = mx + p.x * sx;
      const py = my + p.y * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    for (const car of game.cars) {
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(mx + car.x * sx, my + car.y * sy, car.def.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- Screens ----

  function drawTitle(game) {
    // Full-circuit overview behind the title.
    const cam = { x: 0, y: 0, w: WORLD_WIDTH, h: WORLD_HEIGHT };
    const scale = Math.min(VIEW_WIDTH / WORLD_WIDTH, VIEW_HEIGHT / WORLD_HEIGHT);
    ctx.save();
    ctx.translate((VIEW_WIDTH - WORLD_WIDTH * scale) / 2, (VIEW_HEIGHT - WORLD_HEIGHT * scale) / 2);
    ctx.scale(scale, scale);
    // Reuse the world painter with a world-sized camera (cheap: it is one frame).
    drawWorld(game, cam);
    ctx.restore();

    ctx.fillStyle = 'rgba(20, 10, 40, 0.45)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('CORAL COAST CIRCUIT  ·  3 LAPS  ·  4 DRIVERS', VIEW_WIDTH / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText('SUNSET CIRCUIT', VIEW_WIDTH / 2, 240);
    ctx.fillText('GP', VIEW_WIDTH / 2, 330);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Out-brake Mira, Bram and Sable through the Sunset Hairpin —', VIEW_WIDTH / 2, 390);
    ctx.fillText('and hold it together over the lagoon bridge.', VIEW_WIDTH / 2, 418);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click START to race', VIEW_WIDTH / 2, 480);
    // START button (clickable).
    game.titleButton = { x: VIEW_WIDTH / 2 - 110, y: 500, w: 220, h: 56 };
    ctx.fillStyle = '#ff5a4e';
    roundRect(ctx, game.titleButton.x, game.titleButton.y, 220, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('START RACE', VIEW_WIDTH / 2, 537);
    ctx.fillStyle = 'rgba(255, 243, 214, 0.85)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Arrows / WASD to drive · Space handbrake · P pause · M mute', VIEW_WIDTH / 2, 622);
    ctx.fillText('Finish 3 laps — checkpoints keep the lap honest.', VIEW_WIDTH / 2, 648);
  }

  function drawPaused(game) {
    ctx.fillStyle = 'rgba(15, 8, 30, 0.62)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, 300);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('P or Esc to resume · R to restart the race', VIEW_WIDTH / 2, 350);
  }

  function drawResults(game) {
    ctx.fillStyle = 'rgba(15, 8, 30, 0.66)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('RACE COMPLETE  ·  ' + TRACK_NAME.toUpperCase(), VIEW_WIDTH / 2, 90);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    const playerPos = game.raceOrder.indexOf(game.cars[0]) + 1;
    ctx.fillText(playerPos === 1 ? 'YOU WIN THE SUNSET GP!' : `YOU FINISH P${playerPos}`, VIEW_WIDTH / 2, 160);
    // Results table.
    panel(VIEW_WIDTH / 2 - 330, 200, 660, 240);
    ctx.font = 'bold 22px system-ui, sans-serif';
    game.raceOrder.forEach((car, i) => {
      const y = 252 + i * 52;
      ctx.textAlign = 'left';
      ctx.fillStyle = car.def.color;
      ctx.fillRect(VIEW_WIDTH / 2 - 300, y - 16, 18, 18);
      ctx.fillStyle = PALETTE.hudText;
      ctx.fillText(`${i + 1}.  ${car.def.name}`, VIEW_WIDTH / 2 - 270, y);
      ctx.textAlign = 'right';
      const t = car.finished ? formatTime(car.finishTime) : 'DNF';
      ctx.fillText(t, VIEW_WIDTH / 2 + 300, y);
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText(`BEST LAP ${formatTime(car.bestLap)}`, VIEW_WIDTH / 2 + 130, y);
      ctx.font = 'bold 22px system-ui, sans-serif';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press R or click to race again', VIEW_WIDTH / 2, 490);
    game.resultsButton = { x: VIEW_WIDTH / 2 - 110, y: 510, w: 220, h: 56 };
    ctx.fillStyle = '#ff5a4e';
    roundRect(ctx, game.resultsButton.x, game.resultsButton.y, 220, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('RACE AGAIN', VIEW_WIDTH / 2, 546);
  }

  return {
    formatTime,
    render(game, camera) {
      ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      ctx.save();
      if (game.state === 'title') {
        drawTitle(game);
      } else if (game.state === 'results') {
        // Keep the race world faintly visible behind the results panel.
        // No HUD here: the results table carries the standings itself.
        ctx.save();
        ctx.translate(-camera.x, -camera.y);
        drawWorld(game, camera);
        ctx.restore();
        drawResults(game);
      } else {
        ctx.save();
        ctx.translate(-camera.x, -camera.y);
        drawWorld(game, camera);
        ctx.restore();
        drawHud(game);
        if (game.state === 'paused') drawPaused(game);
      }
      ctx.restore();
    },
  };
}

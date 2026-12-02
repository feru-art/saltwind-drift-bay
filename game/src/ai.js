// ai.js — rival drivers: follow a racing line, brake early for corners,
// and a gentle rubber-band keeps the field close for the whole race.

import { TRACK_SAMPLE_COUNT } from './track.js';

function cornerSpeedLimit(samples, index) {
  let worst = 0;
  for (let d = 0; d < 46; d += 4) {
    const c = samples[(index + d) % TRACK_SAMPLE_COUNT].curvature;
    if (c > worst) worst = c;
  }
  return Math.max(120, 340 - worst * 620);
}

export function aiInput(car, samples, playerProgress) {
  const lookAhead = 26;
  const targetIndex = (car.sample + lookAhead) % TRACK_SAMPLE_COUNT;
  const s = samples[targetIndex];
  const bend = s.curvature;
  const insideOffset = car.lineOffset + Math.sign(bendTurn(samples, targetIndex)) * Math.min(26, bend * 90);
  const tx = s.x + s.nx * insideOffset;
  const ty = s.y + s.ny * insideOffset;

  const wanted = Math.atan2(ty - car.y, tx - car.x);
  let diff = wanted - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const gap = playerProgress - car.progress;
  const rubberBand = Math.max(0.9, Math.min(1.08, 1 + gap * 0.00012));
  const limit = cornerSpeedLimit(samples, car.sample) * car.skill * rubberBand;
  const speed = Math.hypot(car.vx, car.vy);
  const throttle = speed < limit ? 1 : 0;
  const brake = speed > limit + 26 ? 0.85 : 0;
  const handbrake = Math.abs(diff) > 0.85 && speed > 210;

  return { steer, throttle, brake, handbrake };
}

function bendTurn(samples, index) {
  const a = samples[index];
  const b = samples[(index + 10) % TRACK_SAMPLE_COUNT];
  return a.tx * b.ty - a.ty * b.tx;
}

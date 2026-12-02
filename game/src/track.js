// track.js — the Saltwind Drift Bay circuit: shape, sampling, lap checkpoints.
// One closed loop with a kidney bend and a chicane, so braking early matters.

export const TRACK_HALF_WIDTH = 52;
export const TRACK_SAMPLE_COUNT = 480;

// Control points of the centreline, clockwise from the start straight.
const CONTROL_POINTS = [
  [0, -330], [210, -320], [360, -240], [400, -90], [330, 30],
  [210, 60], [150, 150], [190, 260], [90, 350], [-90, 370],
  [-230, 300], [-260, 170], [-180, 80], [-300, -10], [-350, -150],
  [-260, -280], [-120, -335],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrackSamples() {
  const n = CONTROL_POINTS.length;
  const samples = [];
  for (let i = 0; i < TRACK_SAMPLE_COUNT; i++) {
    const u = (i / TRACK_SAMPLE_COUNT) * n;
    const k = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const [x, y] = catmullRom(
      CONTROL_POINTS[(k - 1 + n) % n], CONTROL_POINTS[k],
      CONTROL_POINTS[(k + 1) % n], CONTROL_POINTS[(k + 2) % n], t);
    samples.push({ x, y });
  }
  for (let i = 0; i < TRACK_SAMPLE_COUNT; i++) {
    const a = samples[(i - 1 + TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT];
    const b = samples[(i + 1) % TRACK_SAMPLE_COUNT];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / len;
    samples[i].ty = dy / len;
    samples[i].nx = -dy / len;
    samples[i].ny = dx / len;
  }
  for (let i = 0; i < TRACK_SAMPLE_COUNT; i++) {
    const a = samples[i];
    const b = samples[(i + 8) % TRACK_SAMPLE_COUNT];
    const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.ty * b.ty));
    a.curvature = Math.acos(dot);
  }
  return samples;
}

// Checkpoint sample indices a car must pass, in order, before a lap counts.
export const CHECKPOINT_INDICES = [120, 240, 360];

export function nearestSampleIndex(samples, x, y, hint) {
  let best = hint;
  let bestDist = Infinity;
  for (let d = -40; d <= 60; d++) {
    const i = ((hint + d) % TRACK_SAMPLE_COUNT + TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) { bestDist = dist; best = i; }
  }
  return best;
}

export function lateralOffset(samples, index, x, y) {
  const s = samples[index];
  return (x - s.x) * s.nx + (y - s.y) * s.ny;
}

export function isOffTrack(samples, index, x, y) {
  return Math.abs(lateralOffset(samples, index, x, y)) > TRACK_HALF_WIDTH;
}

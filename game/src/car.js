// car.js — arcade car physics: throttle, steering, grip, drift, off-track drag.
// Entering a corner too fast slides the car wide, so braking early wins time.

export const CAR_LENGTH = 30;
export const CAR_WIDTH = 15;

export function makeCar(spec, startSample, lateral, samples) {
  const s = samples[startSample];
  return {
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    shape: spec.shape,
    isPlayer: spec.isPlayer === true,
    x: s.x + s.nx * lateral,
    y: s.y + s.ny * lateral,
    angle: Math.atan2(s.ty, s.tx),
    vx: 0,
    vy: 0,
    sample: startSample,
    lap: 1,
    nextCheckpoint: 0,
    progress: startSample,
    finished: false,
    finishTime: 0,
    drifting: false,
    driftCharge: 0,
    boost: 0,
    offTrack: false,
    skill: spec.skill ?? 1,
    lineOffset: spec.lineOffset ?? 0,
  };
}

export function carSpeed(car) {
  return Math.hypot(car.vx, car.vy);
}

export function speedKmh(car) {
  return Math.round(carSpeed(car) * 0.62);
}

const ENGINE_POWER = 320;
const BRAKE_POWER = 420;
const TOP_SPEED = 330;
const GRIP_NORMAL = 9.5;
const GRIP_DRIFT = 2.6;

export function stepCar(car, input, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const forwardSpeed = car.vx * fx + car.vy * fy;
  const lateralSpeed = -car.vx * fy + car.vy * fx;

  const steerAuthority = Math.min(1, Math.abs(forwardSpeed) / 90);
  const turnRate = 2.9 * steerAuthority * (forwardSpeed < 0 ? -1 : 1);
  car.angle += input.steer * turnRate * dt;

  car.drifting = input.handbrake && Math.abs(forwardSpeed) > 130 && Math.abs(input.steer) > 0.2;
  if (car.drifting) {
    car.driftCharge = Math.min(1, car.driftCharge + dt * 0.9);
  } else if (car.driftCharge > 0.25) {
    car.boost = car.driftCharge * 1.1;
    car.driftCharge = 0;
  } else {
    car.driftCharge = Math.max(0, car.driftCharge - dt * 2);
  }

  let accel = 0;
  if (input.throttle > 0) accel += ENGINE_POWER * input.throttle;
  if (car.boost > 0) { accel += 260; car.boost -= dt; }
  if (input.brake > 0) accel -= (forwardSpeed > 12 ? BRAKE_POWER : 150) * input.brake;

  const grip = car.drifting ? GRIP_DRIFT : GRIP_NORMAL;
  const keptLateral = lateralSpeed * Math.exp(-grip * dt);
  let newForward = forwardSpeed + accel * dt;
  newForward -= newForward * 0.55 * dt;
  if (car.offTrack) newForward -= newForward * 2.4 * dt;
  newForward = Math.max(-80, Math.min(TOP_SPEED + (car.boost > 0 ? 70 : 0), newForward));

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * newForward - nfy * keptLateral;
  car.vy = nfy * newForward + nfx * keptLateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
}

export function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = CAR_WIDTH + 4;
      if (dist > 0.01 && dist < minDist) {
        const push = (minDist - dist) / 2;
        const ux = dx / dist;
        const uy = dy / dist;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        a.vx *= 0.94; a.vy *= 0.94;
        b.vx *= 0.94; b.vy *= 0.94;
      }
    }
  }
}

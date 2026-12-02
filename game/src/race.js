// race.js — race state: countdown start, laps through checkpoints,
// live positions, finish order and the win/lose result.

import { CHECKPOINT_INDICES, TRACK_SAMPLE_COUNT, nearestSampleIndex, isOffTrack } from './track.js';
import { stepCar, separateCars } from './car.js';
import { aiInput } from './ai.js';

export const TOTAL_LAPS = 3;
export const COUNTDOWN_SECONDS = 3.2;

export const RACER_SPECS = [
  { name: 'You · Kestrel', color: '#f2c230', accent: '#20242c', shape: 'wedge', isPlayer: true, skill: 1 },
  { name: 'Mara · Vela', color: '#e5484d', accent: '#ffffff', shape: 'dart', skill: 0.985, lineOffset: -14 },
  { name: 'Juno · Bora', color: '#3e9be9', accent: '#10233b', shape: 'buggy', skill: 0.97, lineOffset: 12 },
  { name: 'Tilo · Orca', color: '#38b26a', accent: '#0d2b1a', shape: 'wedge', skill: 0.96, lineOffset: -6 },
  { name: 'Sable · Mink', color: '#b388ff', accent: '#241239', shape: 'dart', skill: 0.95, lineOffset: 18 },
  { name: 'Rook · Hauler', color: '#f07f3c', accent: '#33180a', shape: 'hauler', skill: 0.94, lineOffset: -20 },
];

export function makeRace(cars) {
  return {
    cars,
    phase: 'countdown',
    countdown: COUNTDOWN_SECONDS,
    time: 0,
    message: '',
    messageUntil: 0,
    finishOrder: [],
  };
}

function updateProgress(race, car, samples) {
  car.sample = nearestSampleIndex(samples, car.x, car.y, car.sample);
  car.offTrack = isOffTrack(samples, car.sample, car.x, car.y);
  const checkpoint = CHECKPOINT_INDICES[car.nextCheckpoint];
  const near = Math.abs(car.sample - checkpoint) < 14;
  if (car.nextCheckpoint < CHECKPOINT_INDICES.length && near) {
    car.nextCheckpoint += 1;
  }
  if (car.nextCheckpoint >= CHECKPOINT_INDICES.length && car.sample < 14 && car.progress > TRACK_SAMPLE_COUNT * 0.6) {
    car.lap += 1;
    car.nextCheckpoint = 0;
    if (car.isPlayer && car.lap <= TOTAL_LAPS) {
      race.message = car.lap === TOTAL_LAPS ? 'Final lap!' : `Lap ${car.lap} of ${TOTAL_LAPS}`;
      race.messageUntil = race.time + 2.2;
    }
    if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
      race.finishOrder.push(car);
    }
  }
  car.progress = (car.lap - 1) * TRACK_SAMPLE_COUNT + car.sample;
}

export function stepRace(race, samples, playerInput, dt) {
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.message = 'GO!';
      race.messageUntil = race.time + 1.4;
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.time += dt;

  const player = race.cars[0];
  for (const car of race.cars) {
    const input = car.isPlayer ? playerInput : aiInput(car, samples, player.progress);
    stepCar(car, car.finished ? { steer: 0, throttle: 0.4, brake: 0, handbrake: false } : input, dt);
    updateProgress(race, car, samples);
  }
  separateCars(race.cars);

  if (player.finished) {
    race.phase = 'finished';
  }
}

export function livePositions(race) {
  const sorted = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return sorted;
}

export function playerPosition(race) {
  return livePositions(race).indexOf(race.cars[0]) + 1;
}

export function resultHeadline(race) {
  const pos = playerPosition(race);
  if (pos === 1) return 'You win the Drift Bay Cup!';
  if (pos <= 3) return `Podium finish — P${pos}`;
  return `Finished P${pos} of ${race.cars.length}`;
}

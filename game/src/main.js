// main.js — boot and game loop: builds the grid, runs fixed-step physics,
// and sets up deterministic screenshot scenes when ?shot= is present.

import { buildTrackSamples, TRACK_SAMPLE_COUNT } from './track.js';
import { makeCar } from './car.js';
import { RACER_SPECS, makeRace, stepRace } from './race.js';
import { drawFrame, makeSkidMarks, recordSkidMarks, VIEW_WIDTH, VIEW_HEIGHT } from './render.js';
import { makeInputState, attachKeyboardAndMouse } from './input.js';

const samples = buildTrackSamples();

function gridCars() {
  return RACER_SPECS.map((spec, i) => {
    const row = Math.floor(i / 2);
    const lateral = i % 2 === 0 ? -18 : 18;
    const sample = ((TRACK_SAMPLE_COUNT - 14 - row * 13) % TRACK_SAMPLE_COUNT + TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT;
    return makeCar(spec, sample, lateral, samples);
  });
}

function placeCarAt(car, sampleIndex, lateral, speed) {
  const s = samples[sampleIndex];
  car.x = s.x + s.nx * lateral;
  car.y = s.y + s.ny * lateral;
  car.angle = Math.atan2(s.ty, s.tx);
  car.vx = s.tx * speed;
  car.vy = s.ty * speed;
  car.sample = sampleIndex;
  car.progress = sampleIndex;
}

function scriptedInput() {
  return { steer: 0.12, throttle: 1, brake: 0, handbrake: false };
}

function runScripted(race, marks, seconds, inputFn) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    stepRace(race, samples, inputFn(i / 60), 1 / 60);
    recordSkidMarks(marks, race.cars);
  }
}

function setupShotScene(name) {
  const race = makeRace(gridCars());
  const marks = makeSkidMarks();
  if (name === 'start') {
    race.countdown = 2.4;
    return { race, marks };
  }
  race.phase = 'racing';
  race.countdown = 0;
  if (name === 'cover') {
    const order = [452, 458, 464, 470, 476, 466];
    race.cars.forEach((car, i) => {
      placeCarAt(car, order[i], (i % 3 - 1) * 17, 265 - i * 6);
      car.lap = 2;
      car.nextCheckpoint = 3;
      car.progress = TRACK_SAMPLE_COUNT + order[i];
    });
    race.time = 74.2;
    runScripted(race, marks, 1.1, scriptedInput);
  } else if (name === 'drift') {
    race.cars.forEach((car, i) => {
      placeCarAt(car, 196 - i * 9, (i % 2) * 16 - 8, 225 - i * 8);
      car.lap = 2;
      car.nextCheckpoint = 1;
      car.progress = TRACK_SAMPLE_COUNT + 196 - i * 9;
    });
    race.time = 96.5;
    runScripted(race, marks, 1.15, (t) => ({
      steer: t < 0.45 ? 0.8 : 0.15, throttle: 1, brake: 0, handbrake: t < 0.45,
    }));
  } else if (name === 'finish') {
    race.cars.forEach((car, i) => {
      placeCarAt(car, 468 - i * 10, (i % 2) * 18 - 9, 250 - i * 10);
      car.lap = 3;
      car.nextCheckpoint = 3;
      car.progress = TRACK_SAMPLE_COUNT * 2 + 468 - i * 10;
    });
    race.time = 171.4;
    runScripted(race, marks, 2.4, scriptedInput);
  }
  return { race, marks };
}

function boot() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  const ctx = canvas.getContext('2d');
  const input = makeInputState();
  attachKeyboardAndMouse(canvas, input);

  const shot = new URLSearchParams(window.location.search).get('shot');
  if (shot) {
    const scene = setupShotScene(shot);
    drawFrame(ctx, scene.race, samples, scene.marks);
    window.__shotReady = true;
    return;
  }

  let race = makeRace(gridCars());
  let marks = makeSkidMarks();
  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (accumulator >= 1 / 60) {
      if (input.restartPressed || (race.phase === 'finished' && input.startPressed)) {
        race = makeRace(gridCars());
        marks = makeSkidMarks();
        input.restartPressed = false;
        input.startPressed = false;
      }
      stepRace(race, samples, input, 1 / 60);
      recordSkidMarks(marks, race.cars);
      accumulator -= 1 / 60;
    }
    drawFrame(ctx, race, samples, marks);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();

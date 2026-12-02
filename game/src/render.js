// render.js — canvas drawing: the circuit with kerbs and brake boards,
// cars told apart by silhouette, skid marks, speed lines and the HUD.

import { TRACK_HALF_WIDTH, TRACK_SAMPLE_COUNT } from './track.js';
import { CAR_LENGTH, CAR_WIDTH, carSpeed, speedKmh } from './car.js';
import { TOTAL_LAPS, playerPosition, livePositions, resultHeadline } from './race.js';

export const VIEW_WIDTH = 1024;
export const VIEW_HEIGHT = 640;

export function makeSkidMarks() {
  return [];
}

export function recordSkidMarks(marks, cars) {
  for (const car of cars) {
    if (car.drifting || car.offTrack) {
      const fx = Math.cos(car.angle);
      const fy = Math.sin(car.angle);
      marks.push({ x: car.x - fx * CAR_LENGTH * 0.32, y: car.y - fy * CAR_LENGTH * 0.32, life: 1 });
    }
  }
  for (let i = marks.length - 1; i >= 0; i--) {
    marks[i].life -= 0.0022;
    if (marks[i].life <= 0) marks.splice(i, 1);
  }
  if (marks.length > 2600) marks.splice(0, marks.length - 2600);
}

function drawGround(ctx, camX, camY) {
  ctx.fillStyle = '#4d8f3a';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = '#47853a';
  const tile = 64;
  const ox = -((camX % tile) + tile) % tile;
  const oy = -((camY % tile) + tile) % tile;
  for (let x = ox - tile; x < VIEW_WIDTH + tile; x += tile) {
    for (let y = oy - tile; y < VIEW_HEIGHT + tile; y += tile) {
      if (((x + y) / tile) % 2 === 0) ctx.fillRect(x, y, tile, tile);
    }
  }
}

function strokeTrackPath(ctx, samples, width, style, offset) {
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLE_COUNT; i++) {
    const s = samples[i % TRACK_SAMPLE_COUNT];
    const x = s.x + s.nx * offset;
    const y = s.y + s.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawKerbs(ctx, samples) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < TRACK_SAMPLE_COUNT; i += 6) {
      const s = samples[i];
      ctx.fillStyle = (i / 6) % 2 === 0 ? '#d64545' : '#f4f1e8';
      ctx.beginPath();
      ctx.arc(s.x + s.nx * side * (TRACK_HALF_WIDTH + 4), s.y + s.ny * side * (TRACK_HALF_WIDTH + 4), 5.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFinishLine(ctx, samples) {
  const s = samples[0];
  const cells = 10;
  const cellW = (TRACK_HALF_WIDTH * 2) / cells;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#14161c' : '#f7f7f7';
      const lateral = -TRACK_HALF_WIDTH + i * cellW;
      const along = (j - 0.5) * 9;
      const x = s.x + s.nx * lateral + s.tx * along;
      const y = s.y + s.ny * lateral + s.ty * along;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillRect(-4.5, 0, 9, cellW);
      ctx.restore();
    }
  }
}

function drawBrakeBoards(ctx, samples) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < TRACK_SAMPLE_COUNT; i += 4) {
    const s = samples[i];
    if (s.curvature > 0.34 && samples[(i + 26) % TRACK_SAMPLE_COUNT].curvature > 0.3) {
      const bx = s.x - s.tx * 90 + s.nx * (TRACK_HALF_WIDTH + 22);
      const by = s.y - s.ty * 90 + s.ny * (TRACK_HALF_WIDTH + 22);
      ctx.fillStyle = '#f7f7f7';
      ctx.fillRect(bx - 12, by - 12, 24, 24);
      ctx.fillStyle = '#d64545';
      ctx.fillText('!', bx, by + 6);
      i += 60;
    }
  }
}

function carBodyPath(ctx, shape) {
  const L = CAR_LENGTH / 2;
  const W = CAR_WIDTH / 2;
  ctx.beginPath();
  if (shape === 'wedge') {
    ctx.moveTo(L, 0); ctx.lineTo(L * 0.2, -W); ctx.lineTo(-L, -W * 0.8);
    ctx.lineTo(-L, W * 0.8); ctx.lineTo(L * 0.2, W); ctx.closePath();
  } else if (shape === 'dart') {
    ctx.moveTo(L, 0); ctx.lineTo(-L * 0.4, -W); ctx.lineTo(-L, -W * 0.45);
    ctx.lineTo(-L * 0.7, 0); ctx.lineTo(-L, W * 0.45); ctx.lineTo(-L * 0.4, W); ctx.closePath();
  } else if (shape === 'buggy') {
    ctx.moveTo(L * 0.85, -W * 0.7); ctx.lineTo(L * 0.85, W * 0.7);
    ctx.lineTo(-L, W); ctx.lineTo(-L, -W); ctx.closePath();
  } else {
    ctx.moveTo(L, -W * 0.85); ctx.lineTo(L, W * 0.85);
    ctx.lineTo(-L * 0.55, W); ctx.lineTo(-L, W * 0.6);
    ctx.lineTo(-L, -W * 0.6); ctx.lineTo(-L * 0.55, -W); ctx.closePath();
  }
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 3, CAR_LENGTH, CAR_WIDTH);
  ctx.fillStyle = '#14161c';
  for (const [wx, wy] of [[9, -8], [9, 8], [-9, -8], [-9, 8]]) {
    ctx.fillRect(wx - 3.4, wy - 2.6, 6.8, 5.2);
  }
  carBodyPath(ctx, car.shape);
  ctx.fillStyle = car.color;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#14161c';
  ctx.stroke();
  ctx.fillStyle = car.accent;
  ctx.fillRect(-4, -4.4, 9, 8.8);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(CAR_LENGTH / 2 - 4, -5.4, 3, 3);
  ctx.fillRect(CAR_LENGTH / 2 - 4, 2.4, 3, 3);
  if (car.isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -CAR_WIDTH / 2 - 13);
    ctx.lineTo(-6, -CAR_WIDTH / 2 - 22);
    ctx.lineTo(6, -CAR_WIDTH / 2 - 22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx, car) {
  const speed = carSpeed(car);
  if (speed < 220) return;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (const side of [-16, -9, 9, 16]) {
    ctx.beginPath();
    ctx.moveTo(-CAR_LENGTH / 2 - 4, side);
    ctx.lineTo(-CAR_LENGTH / 2 - 4 - (speed - 200) * 0.16, side);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMinimap(ctx, samples, cars) {
  const w = 168;
  const h = 148;
  const x0 = VIEW_WIDTH - w - 14;
  const y0 = 14;
  ctx.fillStyle = 'rgba(12,16,24,0.72)';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = '#f4f1e8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLE_COUNT; i += 4) {
    const s = samples[i % TRACK_SAMPLE_COUNT];
    const x = x0 + w / 2 + s.x * 0.185;
    const y = y0 + h / 2 + s.y * 0.185;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.color;
    ctx.beginPath();
    ctx.arc(x0 + w / 2 + car.x * 0.185, y0 + h / 2 + car.y * 0.185, car.isPlayer ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawHud(ctx, race, samples) {
  const player = race.cars[0];
  ctx.fillStyle = 'rgba(12,16,24,0.78)';
  ctx.fillRect(14, 14, 300, 96);
  ctx.fillStyle = '#f7f7f7';
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 26, 50);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`P${playerPosition(race)}/${race.cars.length}`, 200, 50);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`${speedKmh(player)} km/h`, 26, 84);
  ctx.fillText(formatTime(race.time), 170, 84);
  if (player.boost > 0) {
    ctx.fillStyle = '#f2c230';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('DRIFT BOOST!', 26, 104);
  }
  drawMinimap(ctx, samples, race.cars);

  ctx.fillStyle = 'rgba(12,16,24,0.66)';
  ctx.fillRect(14, VIEW_HEIGHT - 46, 560, 32);
  ctx.fillStyle = '#f7f7f7';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Arrows/WASD drive · Space drift · Mouse hold accelerates · R restart', 24, VIEW_HEIGHT - 24);

  if (race.phase === 'countdown') {
    ctx.fillStyle = 'rgba(12,16,24,0.45)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f7f7f7';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('SALTWIND DRIFT BAY', VIEW_WIDTH / 2, 120);
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.fillStyle = race.countdown > 0.4 ? '#f2c230' : '#38b26a';
    ctx.fillText(race.countdown > 0.4 ? String(Math.ceil(race.countdown - 0.2)) : 'GO!', VIEW_WIDTH / 2, 330);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#f7f7f7';
    ctx.fillText('3 laps · brake early for the chicane · drift to boost', VIEW_WIDTH / 2, 390);
  } else if (race.time < race.messageUntil && race.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillStyle = '#f2c230';
    ctx.fillText(race.message, VIEW_WIDTH / 2, 110);
  }

  if (race.phase === 'finished') {
    ctx.fillStyle = 'rgba(12,16,24,0.62)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f7f7f7';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText(resultHeadline(race), VIEW_WIDTH / 2, 150);
    ctx.font = '24px system-ui, sans-serif';
    const order = livePositions(race);
    order.forEach((car, i) => {
      ctx.fillStyle = car.isPlayer ? '#f2c230' : '#f7f7f7';
      const time = car.finished ? formatTime(car.finishTime) : 'racing';
      ctx.fillText(`${i + 1}. ${car.name} — ${time}`, VIEW_WIDTH / 2, 210 + i * 34);
    });
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#f7f7f7';
    ctx.fillText('Press R or click to race again', VIEW_WIDTH / 2, 470);
  }
}

export function drawFrame(ctx, race, samples, marks) {
  const player = race.cars[0];
  const camX = player.x;
  const camY = player.y;
  drawGround(ctx, camX, camY);
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2 - camX, VIEW_HEIGHT / 2 - camY);
  strokeTrackPath(ctx, samples, TRACK_HALF_WIDTH * 2 + 16, '#3c414d', 0);
  strokeTrackPath(ctx, samples, TRACK_HALF_WIDTH * 2, '#565d6e', 0);
  strokeTrackPath(ctx, samples, 3, 'rgba(247,247,247,0.55)', 0);
  drawKerbs(ctx, samples);
  drawFinishLine(ctx, samples);
  drawBrakeBoards(ctx, samples);
  ctx.fillStyle = 'rgba(20,22,28,0.55)';
  for (const mark of marks) {
    ctx.globalAlpha = mark.life * 0.55;
    ctx.fillRect(mark.x - 3, mark.y - 2, 6, 4);
  }
  ctx.globalAlpha = 1;
  for (const car of race.cars) drawSpeedLines(ctx, car);
  for (const car of race.cars) drawCar(ctx, car);
  ctx.restore();
  drawHud(ctx, race, samples);
}

// Driving physics: a velocity-vector model with lateral grip, so braking
// early, drifting on the handbrake and running wide onto grass all matter.
import { angleWrap, lateralOffset, nearestSample, sampleAt } from './tracks.js';

const KMH_PER_UNIT = 0.62;

export function speedKmh(car) {
  return Math.round(Math.hypot(car.vx, car.vy) * KMH_PER_UNIT);
}

function forward(car) {
  return [Math.cos(car.angle), Math.sin(car.angle)];
}

// Advance progress/lap bookkeeping from the nearest centreline sample.
export function updateProgress(track, car, raceTime, totalLaps) {
  const idx = nearestSample(track, car.x, car.y, car.sample);
  let delta = idx - car.sample;
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  car.sample = idx;
  car.progress += delta;
  car.offroad = Math.abs(lateralOffset(track, idx, car.x, car.y)) > track.halfWidth;
  const lapNow = Math.floor(car.progress / track.count) + 1;
  if (lapNow > car.lap && !car.finished) {
    const lapTime = raceTime - car.lapStart;
    if (car.lap >= 1 && lapTime > 5) {
      car.lastLap = lapTime;
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lapStart = raceTime;
    car.lap = lapNow;
    if (car.lap > totalLaps) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  }
  return delta;
}

// Player driving from keyboard input {throttle, brake, steer, drift, nitro}.
export function stepPlayer(track, car, input, dt) {
  const model = car.model;
  const [fx, fy] = forward(car);
  let vf = car.vx * fx + car.vy * fy;
  let vl = -car.vx * fy + car.vy * fx;

  const steerAuthority = model.steer * Math.min(1, Math.abs(vf) / 130) *
    (input.drift ? 1.45 : 1) * (vf < -4 ? -1 : 1);
  car.angle += input.steer * steerAuthority * dt;

  const offroadDrag = car.offroad ? (model.offroadBonus ? 0.55 : 1.5) : 0;
  if (input.throttle) vf += model.accel * dt * (1 - Math.max(0, vf) / (model.topSpeed * 1.25));
  if (input.brake) vf -= (vf > 12 ? 430 : 190) * dt;
  const usingNitro = input.nitro && car.nitro > 0.01 && vf > 40;
  if (usingNitro) {
    vf += 360 * dt;
    car.nitro = Math.max(0, car.nitro - dt * 0.42);
  } else {
    car.nitro = Math.min(1, car.nitro + dt * (car.drifting ? 0.16 : 0.045));
  }
  car.boosting = usingNitro;

  const top = model.topSpeed * (usingNitro ? 1.22 : 1) * (car.offroad ? (model.offroadBonus ? 0.82 : 0.58) : 1);
  vf -= vf * (0.32 + offroadDrag) * dt;
  if (vf > top) vf = Math.max(top, vf - 260 * dt);
  if (vf < -120) vf = -120;

  const grip = model.grip * (input.drift ? 0.32 : 1) * (car.offroad ? 0.72 : 1);
  vl *= Math.exp(-grip * dt);
  car.drifting = Math.abs(vl) > 62 && Math.abs(vf) > 120;

  const [nfx, nfy] = forward(car);
  car.vx = nfx * vf - nfy * vl;
  car.vy = nfy * vf + nfx * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = vf;
  recordSkid(car, dt);
}

// AI rival: chase a look-ahead point on its lane, brake for curvature ahead,
// keep a little rubber-banding so the field stays close all race.
export function stepAi(track, car, dt, playerProgress, raceTime) {
  const model = car.model;
  const spacing = track.length / track.count;
  const lookAhead = (64 + Math.abs(car.speed) * 0.4) / spacing;
  const laneDrift = Math.sin(raceTime * 0.35 + car.wobble) * 0.16;
  const target = sampleAt(track, car.sample + lookAhead);
  const tx = target.x + target.nx * (car.lane + laneDrift) * track.halfWidth * 0.8;
  const ty = target.y + target.ny * (car.lane + laneDrift) * track.halfWidth * 0.8;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  const turn = angleWrap(desired - car.angle);
  car.angle += Math.max(-2.35 * dt, Math.min(2.35 * dt, turn * 3.2 * dt));

  // Brake for the corners ahead: for each sample in braking range, the
  // fastest entry speed that still slows to that corner's grip limit.
  let cornerSpeed = model.topSpeed;
  const scanSamples = Math.ceil(560 / spacing);
  for (let k = 2; k < scanSamples; k += 2) {
    const curve = Math.abs(sampleAt(track, car.sample + k).curve);
    const gripSpeed = Math.sqrt(640 / Math.max(0.0012, curve));
    const allowed = Math.sqrt(gripSpeed * gripSpeed + 2 * 430 * k * spacing);
    if (allowed < cornerSpeed) cornerSpeed = allowed;
  }
  const gap = (playerProgress - car.progress) / track.count;
  const rubber = Math.max(0.94, Math.min(1.07, 1 + gap * 0.55));
  const targetSpeed = cornerSpeed * car.skill * rubber * (car.offroad ? 0.62 : 1);

  if (car.speed < targetSpeed) car.speed += model.accel * 0.92 * dt;
  else car.speed -= 460 * dt;
  car.speed = Math.max(0, car.speed);
  const [fx, fy] = forward(car);
  car.vx = fx * car.speed;
  car.vy = fy * car.speed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.drifting = Math.abs(turn) > 0.55 && car.speed > 240;
  recordSkid(car, dt);
}

function recordSkid(car, dt) {
  car.skidTimer = (car.skidTimer || 0) - dt;
  if ((car.drifting || (car.offroad && Math.abs(car.speed) > 160)) && car.skidTimer <= 0) {
    car.skid.push({ x: car.x, y: car.y, angle: car.angle, life: 5 });
    if (car.skid.length > 220) car.skid.shift();
    car.skidTimer = 0.03;
  }
  for (const mark of car.skid) mark.life -= dt;
  while (car.skid.length && car.skid[0].life <= 0) car.skid.shift();
}

// Soft car-to-car contact: push apart and scrub a little speed, so leaning
// on a rival is possible but never free.
export function resolveContacts(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 34;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / 2;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      a.speed *= 0.985; b.speed *= 0.985;
      a.vx *= 0.985; a.vy *= 0.985;
      b.vx *= 0.985; b.vy *= 0.985;
    }
  }
}

export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

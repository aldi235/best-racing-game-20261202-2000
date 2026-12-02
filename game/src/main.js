// Ember Coast Grand Prix: game state, input and the main loop.
// Menu -> countdown -> race against seven AI rivals -> results, with
// pause and instant restart. Everything is drawn on one canvas.
import { TRACKS, buildTrack } from './tracks.js';
import { CAR_MODELS, DIFFICULTIES, createGrid } from './cars.js';
import { raceOrder, resolveContacts, stepAi, stepPlayer, updateProgress } from './physics.js';
import { drawWorld } from './render-world.js';
import { MENU_LAYOUT, drawCountdown, drawHud, drawMenu, drawPaused, drawResults } from './render-hud.js';
import { EngineAudio } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const view = { w: canvas.width, h: canvas.height, camX: 0, camY: 0 };
const audio = new EngineAudio();
const previewTracks = TRACKS.map((def) => buildTrack(def));

const menu = { trackIndex: 0, carIndex: 0, laps: 3, diffIndex: 1 };
const keys = new Set();
let race = null;
let phase = 'menu'; // menu | countdown | racing | paused | finished
let phaseTime = 0;
let lastTimestamp = 0;
let countdownBeep = -1;

function startRace() {
  const track = buildTrack(TRACKS[menu.trackIndex]);
  const { cars, player } = createGrid(track, CAR_MODELS[menu.carIndex], DIFFICULTIES[menu.diffIndex]);
  race = {
    track, cars, player,
    order: raceOrder(cars),
    totalLaps: menu.laps,
    raceTime: 0,
    particles: [],
    message: '', messageUntil: 0,
    phase: 'countdown',
    finalLapAnnounced: false,
  };
  phase = 'countdown';
  phaseTime = 0;
  countdownBeep = -1;
  snapCamera();
}

function snapCamera() {
  view.camX = race.player.x;
  view.camY = race.player.y;
}

let smoothedSteer = 0;

function readInput(dt) {
  const has = (...codes) => codes.some((c) => keys.has(c));
  // Ramp the steering so keyboard taps give fine control at speed.
  const target = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0);
  const step = 7.5 * dt;
  smoothedSteer += Math.max(-step, Math.min(step, target - smoothedSteer));
  return {
    throttle: has('ArrowUp', 'KeyW'),
    brake: has('ArrowDown', 'KeyS'),
    steer: smoothedSteer,
    drift: has('Space'),
    nitro: has('ShiftLeft', 'ShiftRight'),
  };
}

function spawnParticles(dt) {
  const p = race.player;
  const emit = (x, y, vx, vy, color, size, life) => {
    race.particles.push({ x, y, vx, vy, color, size, life, maxLife: life });
  };
  for (const car of race.cars) {
    if (car.offroad && Math.abs(car.speed) > 130 && Math.random() < 0.75) {
      emit(car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20,
        -car.vx * 0.25 + (Math.random() - 0.5) * 60,
        -car.vy * 0.25 + (Math.random() - 0.5) * 60,
        trackDustColor(), 4 + Math.random() * 6, 0.7);
    }
    if (car.drifting && Math.random() < 0.6) {
      emit(car.x - Math.cos(car.angle) * 18, car.y - Math.sin(car.angle) * 18,
        (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40,
        'rgba(235,240,245,0.9)', 5 + Math.random() * 5, 0.55);
    }
  }
  if (phase === 'finished' && Math.random() < 0.5) {
    const colors = ['#ffd23e', '#e8402f', '#38bdf8', '#22c55e', '#ec4899'];
    emit(p.x + (Math.random() - 0.5) * 420, p.y - 260,
      (Math.random() - 0.5) * 50, 60 + Math.random() * 90,
      colors[Math.floor(Math.random() * colors.length)], 3.6, 1.8);
  }
  for (const particle of race.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  race.particles = race.particles.filter((particle) => particle.life > 0);
  if (race.particles.length > 420) race.particles.splice(0, race.particles.length - 420);
}

function trackDustColor() {
  return race.track.def.decor === 'dune' ? 'rgba(240,207,142,0.95)' : 'rgba(150,190,140,0.9)';
}

function announce(text, seconds = 2.4) {
  race.message = text;
  race.messageUntil = race.raceTime + seconds;
}

function stepRace(dt) {
  race.raceTime += dt;
  const input = readInput(dt);
  const playerLapBefore = race.player.lap;
  stepPlayer(race.track, race.player, input, dt);
  for (const car of race.cars) {
    if (!car.isPlayer) stepAi(race.track, car, dt, race.player.progress, race.raceTime);
  }
  resolveContacts(race.cars);
  for (const car of race.cars) updateProgress(race.track, car, race.raceTime, race.totalLaps);
  race.order = raceOrder(race.cars);
  spawnParticles(dt);

  if (race.player.lap > playerLapBefore && !race.player.finished) {
    if (race.player.lap === race.totalLaps && race.totalLaps > 1) {
      announce('FINAL LAP!');
      audio.blip(880, 0.22);
    } else if (race.player.lap > 1) {
      announce(`LAP ${race.player.lap}`);
      audio.blip(660, 0.16);
    }
  }
  if (race.player.finished && phase === 'racing') {
    phase = 'finished';
    race.phase = 'finished';
    // Let rivals still running record a finish time for the table.
    for (const car of race.cars) {
      if (!car.finished) {
        const remaining = (race.totalLaps * race.track.count - car.progress) /
          Math.max(40, Math.abs(car.speed) / (race.track.length / race.track.count));
        car.finishTime = race.raceTime + Math.max(0.4, remaining);
        car.finished = true;
      }
    }
    race.order = raceOrder(race.cars);
    audio.blip(1046, 0.3);
    setTimeout(() => audio.blip(1318, 0.36), 180);
  }
  const speedRatio = Math.min(1, Math.abs(race.player.speed) / race.player.model.topSpeed);
  audio.setEngine(speedRatio, race.player.boosting);
}

function updateCamera(dt) {
  const p = race.player;
  const lookX = p.x + p.vx * 0.34;
  const lookY = p.y + p.vy * 0.34;
  const ease = Math.min(1, dt * 4.2);
  view.camX += (lookX - view.camX) * ease;
  view.camY += (lookY - view.camY) * ease;
  if (p.offroad && Math.abs(p.speed) > 150) {
    view.camX += (Math.random() - 0.5) * 3.2;
    view.camY += (Math.random() - 0.5) * 3.2;
  }
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, Math.max(0, (timestamp - lastTimestamp) / 1000 || 0.016));
  lastTimestamp = timestamp;
  phaseTime += dt;

  if (phase === 'menu') {
    drawMenu(ctx, view, menu, previewTracks);
    return;
  }
  if (phase === 'countdown') {
    const beep = Math.floor(phaseTime / 0.62);
    if (beep !== countdownBeep && beep < 5) { countdownBeep = beep; audio.blip(440, 0.14); }
    if (phaseTime >= 3.1) {
      phase = 'racing';
      race.phase = 'racing';
      announce('GO!', 1.1);
      audio.blip(880, 0.3);
    }
    updateCamera(dt);
    drawWorld(ctx, view, race.track, race.cars, race.particles, race.raceTime);
    drawHud(ctx, view, race);
    drawCountdown(ctx, view, phaseTime);
    return;
  }
  if (phase === 'racing' || phase === 'finished') {
    // Fixed substeps keep the physics stable at any refresh rate.
    const steps = 2;
    for (let i = 0; i < steps; i++) stepRace(dt / steps);
    updateCamera(dt);
    drawWorld(ctx, view, race.track, race.cars, race.particles, race.raceTime);
    drawHud(ctx, view, race);
    if (phase === 'finished') drawResults(ctx, view, race);
    return;
  }
  if (phase === 'paused') {
    drawWorld(ctx, view, race.track, race.cars, race.particles, race.raceTime);
    drawHud(ctx, view, race);
    drawPaused(ctx, view);
  }
}

function cycleLaps() {
  menu.laps = menu.laps === 1 ? 3 : menu.laps === 3 ? 5 : 1;
}

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  keys.add(event.code);
  audio.ensureStarted();
  if (event.code === 'KeyM') { audio.toggleMute(); return; }
  if (phase === 'menu') {
    if (event.code === 'Digit1') menu.trackIndex = 0;
    if (event.code === 'Digit2') menu.trackIndex = 1;
    if (event.code === 'Digit3') menu.trackIndex = 2;
    if (event.code === 'KeyQ') menu.carIndex = (menu.carIndex + CAR_MODELS.length - 1) % CAR_MODELS.length;
    if (event.code === 'KeyE') menu.carIndex = (menu.carIndex + 1) % CAR_MODELS.length;
    if (event.code === 'KeyL') cycleLaps();
    if (event.code === 'Enter') startRace();
    return;
  }
  if (phase === 'racing' || phase === 'countdown') {
    if (event.code === 'KeyP' || event.code === 'Escape') { phase = 'paused'; audio.silence(); }
    if (event.code === 'KeyR') startRace();
    return;
  }
  if (phase === 'paused') {
    if (event.code === 'KeyP') phase = race.raceTime > 0 ? 'racing' : 'countdown';
    if (event.code === 'KeyR') startRace();
    if (event.code === 'Escape') { phase = 'menu'; audio.silence(); }
    return;
  }
  if (phase === 'finished') {
    if (event.code === 'Enter' || event.code === 'KeyR') startRace();
    if (event.code === 'Escape') { phase = 'menu'; audio.silence(); }
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * view.w / rect.width,
    y: (event.clientY - rect.top) * view.h / rect.height,
  };
}
const inside = (point, rect) =>
  point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;

canvas.addEventListener('click', (event) => {
  audio.ensureStarted();
  const point = canvasPoint(event);
  if (phase === 'menu') {
    MENU_LAYOUT.trackCards.forEach((card, i) => { if (inside(point, card)) menu.trackIndex = i; });
    MENU_LAYOUT.carCards.forEach((card, i) => { if (inside(point, card)) menu.carIndex = i; });
    if (inside(point, MENU_LAYOUT.lapsButton)) cycleLaps();
    if (inside(point, MENU_LAYOUT.diffButton)) {
      menu.diffIndex = (menu.diffIndex + 1) % DIFFICULTIES.length;
    }
    if (inside(point, MENU_LAYOUT.startButton)) startRace();
  } else if (phase === 'finished') {
    startRace();
  }
});

// Exposed for automated play-testing: read-only view of the live state.
window.emberCoast = {
  get phase() { return phase; },
  get race() { return race; },
  get menu() { return menu; },
};

requestAnimationFrame(frame);

// HUD, menus and results: lap counter, speedometer, position tower,
// minimap, countdown lights, track/car selection and the podium table.
import { CAR_MODELS, DIFFICULTIES } from './cars.js';
import { TRACKS } from './tracks.js';
import { drawCar } from './render-world.js';
import { speedKmh } from './physics.js';

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(10,18,26,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function drawHud(ctx, view, race) {
  const { player, order, totalLaps, raceTime } = race;
  const position = order.indexOf(player) + 1;
  // Lap / position / clock, top left.
  panel(ctx, 18, 16, 286, 104);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, totalLaps)}/${totalLaps}`, 36, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`POS ${position}/8`, 36, 98);
  ctx.font = '600 19px ui-monospace, monospace';
  ctx.fillStyle = '#bfe3ff';
  ctx.fillText(formatTime(raceTime), 196, 98);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fb6c6';
  ctx.fillText(player.bestLap ? `best ${formatTime(player.bestLap)}` : race.track.def.name, 196, 58);

  drawTower(ctx, race);
  drawMinimap(ctx, view, race);
  drawSpeedometer(ctx, view, player);
  drawControlsHint(ctx, view);

  if (race.message && raceTime < race.messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(8,14,20,0.75)';
    ctx.strokeText(race.message, view.w / 2, 118);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(race.message, view.w / 2, 118);
  }
  if (player.offroad && race.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillStyle = '#ffb4a2';
    ctx.fillText('OFF TRACK — grip and speed lost', view.w / 2, view.h - 96);
  }
}

function drawTower(ctx, race) {
  const x = 18, y = 134, w = 196, rowH = 25;
  panel(ctx, x, y, w, race.order.length * rowH + 14, 0.62);
  ctx.textAlign = 'left';
  race.order.forEach((car, i) => {
    const ry = y + 10 + i * rowH;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,62,0.22)';
      ctx.beginPath(); ctx.roundRect(x + 5, ry - 2, w - 10, rowH - 2, 6); ctx.fill();
    }
    ctx.fillStyle = car.body;
    ctx.beginPath(); ctx.roundRect(x + 12, ry + 3, 14, 12, 3); ctx.fill();
    ctx.fillStyle = car.isPlayer ? '#ffd23e' : '#e8f2f8';
    ctx.font = `${car.isPlayer ? '800' : '600'} 15px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}  ${car.name}`, x + 34, ry + 15);
  });
}

export function drawMinimap(ctx, view, race, box = null) {
  const track = race.track;
  const w = box ? box.w : 238, h = box ? box.h : 178;
  const x = box ? box.x : view.w - w - 18;
  const y = box ? box.y : 16;
  if (!box) panel(ctx, x, y, w, h, 0.66);
  const b = track.bounds;
  const scale = Math.min((w - 26) / (b.maxX - b.minX), (h - 26) / (b.maxY - b.minY));
  const ox = x + w / 2 - (b.minX + b.maxX) / 2 * scale;
  const oy = y + h / 2 - (b.minY + b.maxY) / 2 * scale;
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = ox + s.x * scale, py = oy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#e8f2f8';
  ctx.lineWidth = 3.4; ctx.stroke();
  const start = track.samples[0];
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(ox + start.x * scale - 4, oy + start.y * scale - 4, 8, 8);
  if (race.cars) {
    for (const car of race.cars) {
      ctx.fillStyle = car.body;
      ctx.strokeStyle = car.isPlayer ? '#ffd23e' : 'rgba(0,0,0,0.5)';
      ctx.lineWidth = car.isPlayer ? 2.6 : 1.2;
      ctx.beginPath();
      ctx.arc(ox + car.x * scale, oy + car.y * scale, car.isPlayer ? 6 : 4.4, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
  }
}

function drawSpeedometer(ctx, view, player) {
  const w = 232, h = 118, x = view.w - w - 18, y = view.h - h - 16;
  panel(ctx, x, y, w, h);
  const kmh = speedKmh(player);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boosting ? '#7dd3fc' : '#ffffff';
  ctx.font = '800 56px system-ui, sans-serif';
  ctx.fillText(String(kmh), x + w - 76, y + 66);
  ctx.textAlign = 'left';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#9fb6c6';
  ctx.fillText('km/h', x + w - 68, y + 66);
  // Nitro bar: drifts refill it, Shift spends it.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 18, y + h - 34, w - 36, 14, 7); ctx.fill();
  ctx.fillStyle = player.nitro > 0.25 ? '#38bdf8' : '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(x + 18, y + h - 34, Math.max(8, (w - 36) * player.nitro), 14, 7);
  ctx.fill();
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#d7e6ef';
  ctx.fillText('NITRO  (Shift)', x + 18, y + h - 40);
}

function drawControlsHint(ctx, view) {
  panel(ctx, 18, view.h - 58, 652, 42, 0.55);
  ctx.textAlign = 'left';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#d7e6ef';
  ctx.fillText('W A S D / arrows drive   ·   Space drift   ·   Shift nitro   ·   P pause   ·   R restart', 34, view.h - 31);
}

export function drawCountdown(ctx, view, phaseTime) {
  const lit = Math.min(5, Math.floor(phaseTime / 0.62) + 1);
  const go = phaseTime >= 3.1;
  panel(ctx, view.w / 2 - 190, 84, 380, 104, 0.78);
  ctx.textAlign = 'center';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(go ? 'GO!' : 'GET READY', view.w / 2, 124);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = go ? '#22c55e' : (i < lit ? '#e8402f' : '#3a4652');
    ctx.beginPath();
    ctx.arc(view.w / 2 - 96 + i * 48, 156, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2; ctx.stroke();
  }
}

// ---- Menu ---------------------------------------------------------------

export const MENU_LAYOUT = {
  trackCards: TRACKS.map((_, i) => ({ x: 56 + i * 396, y: 196, w: 372, h: 218 })),
  carCards: CAR_MODELS.map((_, i) => ({ x: 56 + i * 396, y: 452, w: 372, h: 132 })),
  startButton: { x: 490, y: 616, w: 300, h: 62 },
  lapsButton: { x: 56, y: 616, w: 196, h: 62 },
  diffButton: { x: 1028, y: 616, w: 196, h: 62 },
};

export function drawMenu(ctx, view, menu, previewTracks) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, '#12314a');
  grad.addColorStop(0.55, '#175c46');
  grad.addColorStop(1, '#0d2c22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.fillText('EMBER COAST GRAND PRIX', view.w / 2, 84);
  ctx.fillStyle = '#d7e6ef';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('Eight cars, three circuits, one chequered flag. Brake early, drift the hairpins, spend nitro on the straights.', view.w / 2, 122);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('Pick a circuit (1-3) and your car (Q / E), then press Enter or click START RACE', view.w / 2, 156);

  MENU_LAYOUT.trackCards.forEach((card, i) => {
    const selected = menu.trackIndex === i;
    panel(ctx, card.x, card.y, card.w, card.h, selected ? 0.92 : 0.62);
    if (selected) {
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 12); ctx.stroke();
    }
    drawMinimap(ctx, view, { track: previewTracks[i], cars: null },
      { x: card.x + 16, y: card.y + 12, w: card.w - 32, h: 132 });
    ctx.textAlign = 'center';
    ctx.fillStyle = selected ? '#ffd23e' : '#ffffff';
    ctx.font = '800 25px system-ui, sans-serif';
    ctx.fillText(TRACKS[i].name, card.x + card.w / 2, card.y + 178);
    ctx.fillStyle = '#b9cfdd';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(TRACKS[i].blurb, card.x + card.w / 2, card.y + 202);
  });

  MENU_LAYOUT.carCards.forEach((card, i) => {
    const model = CAR_MODELS[i];
    const selected = menu.carIndex === i;
    panel(ctx, card.x, card.y, card.w, card.h, selected ? 0.92 : 0.62);
    if (selected) {
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 12); ctx.stroke();
    }
    drawCar(ctx, {
      x: card.x + 78, y: card.y + 58, angle: -0.35, body: model.body,
      trim: model.trim, shape: model.shape, number: 7, isPlayer: false,
      boosting: false, skid: [],
    }, 0);
    ctx.textAlign = 'left';
    ctx.fillStyle = selected ? '#ffd23e' : '#ffffff';
    ctx.font = '800 23px system-ui, sans-serif';
    ctx.fillText(model.name, card.x + 138, card.y + 48);
    ctx.fillStyle = '#b9cfdd';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(model.blurb, card.x + 138, card.y + 74);
    ctx.fillText(`top ${Math.round(model.topSpeed * 0.62)} km/h · grip ${model.grip.toFixed(1)}`, card.x + 138, card.y + 98);
  });

  drawButton(ctx, MENU_LAYOUT.lapsButton, `LAPS: ${menu.laps}`, false);
  drawButton(ctx, MENU_LAYOUT.startButton, 'START RACE', true);
  drawButton(ctx, MENU_LAYOUT.diffButton, `RIVALS: ${DIFFICULTIES[menu.diffIndex].name}`, false);
  ctx.textAlign = 'center';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ef';
  ctx.fillText('Drive: WASD / arrow keys · Drift: Space · Nitro: Shift · Pause: P · Restart: R · Sound: M', view.w / 2, 706);
}

function drawButton(ctx, rect, label, primary) {
  ctx.fillStyle = primary ? '#e8402f' : 'rgba(10,18,26,0.72)';
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14); ctx.fill();
  ctx.strokeStyle = primary ? '#ffd23e' : 'rgba(255,255,255,0.3)';
  ctx.lineWidth = primary ? 3.4 : 1.6; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${primary ? 27 : 19}px system-ui, sans-serif`;
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + (primary ? 10 : 7));
}

// ---- Results ------------------------------------------------------------

export function drawResults(ctx, view, race) {
  ctx.fillStyle = 'rgba(6,12,18,0.58)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 640, h = 512, x = (view.w - w) / 2, y = 92;
  panel(ctx, x, y, w, h, 0.92);
  const playerPos = race.order.indexOf(race.player) + 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(playerPos === 1 ? 'YOU WIN!' : `FINISHED P${playerPos}`, view.w / 2, y + 64);
  ctx.fillStyle = '#d7e6ef';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText(`${race.track.def.name} · ${race.totalLaps} laps · your best lap ${formatTime(race.player.bestLap)}`, view.w / 2, y + 96);
  const winnerTime = race.order[0].finishTime;
  race.order.forEach((car, i) => {
    const ry = y + 128 + i * 40;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,62,0.2)';
      ctx.beginPath(); ctx.roundRect(x + 26, ry - 6, w - 52, 36, 8); ctx.fill();
    }
    ctx.fillStyle = car.body;
    ctx.beginPath(); ctx.roundRect(x + 44, ry + 2, 22, 17, 4); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = car.isPlayer ? '#ffd23e' : '#eef6fb';
    ctx.font = `${car.isPlayer ? '800' : '600'} 21px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}.  ${car.name}`, x + 82, ry + 19);
    ctx.textAlign = 'right';
    ctx.font = '600 19px ui-monospace, monospace';
    const label = car.finishTime === null ? 'DNF'
      : i === 0 ? formatTime(car.finishTime)
      : `+${(car.finishTime - winnerTime).toFixed(1)}s`;
    ctx.fillText(label, x + w - 44, ry + 19);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Enter / click: race again        Esc: back to menu', view.w / 2, y + h - 26);
}

export function drawPaused(ctx, view) {
  ctx.fillStyle = 'rgba(6,12,18,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('PAUSED', view.w / 2, view.h / 2 - 12);
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillStyle = '#d7e6ef';
  ctx.fillText('P resume · R restart · Esc menu', view.w / 2, view.h / 2 + 30);
}

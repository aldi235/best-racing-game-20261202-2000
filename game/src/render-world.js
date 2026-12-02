// World rendering: ground, road with kerbs and a chequered start line,
// scenery, skid marks, particles and the cars themselves.

export function drawWorld(ctx, view, track, cars, particles, raceTime) {
  const pal = track.def.palette;
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.w / 2 - view.camX, view.h / 2 - view.camY);
  drawGroundPatches(ctx, view, pal);
  if (track.def.decor === 'coast') drawShore(ctx, pal);
  drawRoad(ctx, track);
  drawStartLine(ctx, track);
  drawDirectionChevrons(ctx, track);
  drawScenery(ctx, view, track);
  drawSkids(ctx, cars);
  drawParticles(ctx, particles);
  const sorted = [...cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCar(ctx, car, raceTime);
  ctx.restore();
}

function drawGroundPatches(ctx, view, pal) {
  const cell = 190;
  const x0 = Math.floor((view.camX - view.w / 2) / cell) * cell;
  const y0 = Math.floor((view.camY - view.h / 2) / cell) * cell;
  for (let x = x0; x < view.camX + view.w / 2 + cell; x += cell) {
    for (let y = y0; y < view.camY + view.h / 2 + cell; y += cell) {
      const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      if (hash - Math.floor(hash) < 0.45) continue;
      ctx.fillStyle = pal.patch;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(x + cell / 2, y + cell / 2, cell * 0.62, cell * 0.4, hash, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawShore(ctx, pal) {
  ctx.fillStyle = pal.sand;
  ctx.beginPath();
  ctx.moveTo(-400, 1960);
  ctx.quadraticCurveTo(500, 1660, 1150, 1900);
  ctx.quadraticCurveTo(1800, 2140, 2900, 1900);
  ctx.lineTo(2900, 2400); ctx.lineTo(-400, 2400);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.water;
  ctx.beginPath();
  ctx.moveTo(-400, 2060);
  ctx.quadraticCurveTo(500, 1780, 1150, 2010);
  ctx.quadraticCurveTo(1800, 2230, 2900, 2010);
  ctx.lineTo(2900, 2400); ctx.lineTo(-400, 2400);
  ctx.closePath(); ctx.fill();
}

function roadPath(ctx, track) {
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
}

function drawRoad(ctx, track) {
  const pal = track.def.palette;
  const w = track.def.roadWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Kerbs: alternating red/white bands peeking out from under the asphalt.
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? '#d63a2f' : '#f4f1e8';
    ctx.lineWidth = w + 16;
    ctx.setLineDash([46, 46]);
    ctx.lineDashOffset = pass === 0 ? 0 : 46;
    roadPath(ctx, track);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = pal.asphaltEdge;
  ctx.lineWidth = w + 6;
  roadPath(ctx, track); ctx.stroke();
  ctx.strokeStyle = pal.asphalt;
  ctx.lineWidth = w;
  roadPath(ctx, track); ctx.stroke();
  // Worn racing line and centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = w * 0.55;
  roadPath(ctx, track); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,235,170,0.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([34, 40]);
  roadPath(ctx, track); ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  const half = track.halfWidth;
  const rows = 3, cols = 8;
  const cellW = (half * 2) / cols, cellH = 11;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(-cellH * rows / 2 + r * cellH, -half + c * cellW, cellH, cellW);
    }
  }
  // Start gantry posts either side of the line.
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-6, -half - 26, 12, 20);
  ctx.fillRect(-6, half + 6, 12, 20);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(-6, -half - 26, 12, 5);
  ctx.fillRect(-6, half + 21, 12, 5);
  ctx.restore();
}

function drawDirectionChevrons(ctx, track) {
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 40; i < track.count; i += 90) {
    const s = track.samples[i];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-8, -14); ctx.lineTo(-2, 0); ctx.lineTo(-8, 14);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawScenery(ctx, view, track) {
  const pal = track.def.palette;
  for (const item of track.decor) {
    if (Math.abs(item.x - view.camX) > view.w / 2 + 90) continue;
    if (Math.abs(item.y - view.camY) > view.h / 2 + 90) continue;
    if (item.kind === 'tree') drawTree(ctx, item, pal);
    else if (item.kind === 'rock') drawRock(ctx, item, pal);
    else drawTent(ctx, item);
  }
  drawGrandstand(ctx, track);
}

function drawTree(ctx, item, pal) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(item.x + 7, item.y + 9, item.size * 0.95, item.size * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.tree;
  ctx.beginPath(); ctx.arc(item.x, item.y, item.size, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.treeTop;
  ctx.beginPath(); ctx.arc(item.x - item.size * 0.22, item.y - item.size * 0.28, item.size * 0.66, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(item.x - item.size * 0.38, item.y - item.size * 0.45, item.size * 0.3, 0, Math.PI * 2); ctx.fill();
}

function drawRock(ctx, item, pal) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(item.x + 5, item.y + 7, item.size * 0.8, item.size * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.rock;
  ctx.beginPath();
  ctx.moveTo(item.x - item.size, item.y + item.size * 0.4);
  ctx.lineTo(item.x - item.size * 0.3, item.y - item.size * 0.7);
  ctx.lineTo(item.x + item.size * 0.55, item.y - item.size * 0.45);
  ctx.lineTo(item.x + item.size, item.y + item.size * 0.4);
  ctx.closePath(); ctx.fill();
}

function drawTent(ctx, item) {
  const colors = ['#e8402f', '#2563eb', '#f59e0b', '#0ea5a4'];
  ctx.fillStyle = colors[Math.floor(item.shade * colors.length) % colors.length];
  ctx.beginPath();
  ctx.moveTo(item.x, item.y - item.size);
  ctx.lineTo(item.x + item.size, item.y + item.size * 0.7);
  ctx.lineTo(item.x - item.size, item.y + item.size * 0.7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.moveTo(item.x, item.y - item.size);
  ctx.lineTo(item.x + item.size * 0.34, item.y + item.size * 0.7);
  ctx.lineTo(item.x - item.size * 0.34, item.y + item.size * 0.7);
  ctx.closePath(); ctx.fill();
}

function drawGrandstand(ctx, track) {
  const s = track.samples[6];
  const gx = s.x + s.nx * (track.halfWidth + 88);
  const gy = s.y + s.ny * (track.halfWidth + 88);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-86, -20, 180, 58);
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(-92, -28, 180, 56);
  const crowd = ['#e8402f', '#ffd23e', '#2563eb', '#22c55e', '#ec4899', '#f8fafc'];
  for (let row = 0; row < 4; row++) {
    for (let seat = 0; seat < 26; seat++) {
      ctx.fillStyle = crowd[(row * 7 + seat * 3) % crowd.length];
      ctx.fillRect(-86 + seat * 6.6, -22 + row * 12, 4.6, 7);
    }
  }
  ctx.fillStyle = '#16324a';
  ctx.fillRect(-92, -40, 180, 12);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER COAST GRAND PRIX', 0, -31);
  ctx.restore();
}

function drawSkids(ctx, cars) {
  ctx.lineCap = 'round';
  for (const car of cars) {
    for (const mark of car.skid) {
      ctx.strokeStyle = `rgba(18,18,22,${Math.min(0.5, mark.life * 0.12)})`;
      ctx.lineWidth = 5;
      const px = -Math.sin(mark.angle), py = Math.cos(mark.angle);
      for (const side of [-9, 9]) {
        ctx.beginPath();
        ctx.moveTo(mark.x + px * side - Math.cos(mark.angle) * 6, mark.y + py * side - Math.sin(mark.angle) * 6);
        ctx.lineTo(mark.x + px * side + Math.cos(mark.angle) * 6, mark.y + py * side + Math.sin(mark.angle) * 6);
        ctx.stroke();
      }
    }
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Top-down car with a distinct silhouette per shape: low roadster, long
// coupe, tall-wheeled buggy.
export function drawCar(ctx, car, raceTime) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.scale(1.14, 1.14);
  if (car.boosting) {
    const flicker = 16 + Math.sin(raceTime * 60 + car.number) * 7;
    const flame = ctx.createLinearGradient(-24, 0, -24 - flicker - 22, 0);
    flame.addColorStop(0, 'rgba(125,211,252,0.95)');
    flame.addColorStop(0.55, 'rgba(59,130,246,0.7)');
    flame.addColorStop(1, 'rgba(59,130,246,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-23, -6); ctx.lineTo(-46 - flicker, 0); ctx.lineTo(-23, 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 27, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  const wheelW = car.shape === 'buggy' ? 11 : 8;
  const wheelH = car.shape === 'buggy' ? 7 : 5;
  ctx.fillStyle = '#14181c';
  for (const [wx, wy] of [[15, -14], [15, 14], [-15, -14], [-15, 14]]) {
    ctx.beginPath();
    ctx.roundRect(wx - wheelW / 2, wy - wheelH / 2, wheelW, wheelH, 2);
    ctx.fill();
  }
  ctx.fillStyle = car.body;
  ctx.beginPath();
  if (car.shape === 'roadster') {
    ctx.moveTo(27, 0); ctx.quadraticCurveTo(24, -12, 8, -13);
    ctx.lineTo(-18, -13); ctx.quadraticCurveTo(-26, -12, -26, 0);
    ctx.quadraticCurveTo(-26, 12, -18, 13); ctx.lineTo(8, 13);
    ctx.quadraticCurveTo(24, 12, 27, 0);
  } else if (car.shape === 'buggy') {
    ctx.roundRect(-22, -11, 46, 22, 7);
  } else {
    ctx.moveTo(28, -5); ctx.quadraticCurveTo(28, 0, 28, 5);
    ctx.lineTo(16, 12); ctx.lineTo(-20, 12);
    ctx.quadraticCurveTo(-27, 11, -27, 0);
    ctx.quadraticCurveTo(-27, -11, -20, -12); ctx.lineTo(16, -12);
    ctx.closePath();
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Racing stripe and cabin.
  ctx.fillStyle = car.trim;
  ctx.fillRect(-24, -3.4, 48, 6.8);
  ctx.fillStyle = '#16222e';
  ctx.beginPath();
  if (car.shape === 'buggy') ctx.roundRect(-9, -8.5, 17, 17, 4);
  else ctx.ellipse(-3, 0, 12, 8.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(2, 0, 5.5, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Spoiler, nose badge and number roundel.
  ctx.fillStyle = '#1b232c';
  ctx.fillRect(-27, -14, 5, 28);
  ctx.fillStyle = car.trim;
  ctx.beginPath(); ctx.arc(19, 0, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-14, 0, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16222e';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -14, 0.5);
  ctx.restore();
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 34 + Math.sin(raceTime * 4) * 2.5);
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = 'rgba(20,24,28,0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 9); ctx.lineTo(-8, -4); ctx.lineTo(8, -4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

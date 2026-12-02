// Track definitions and centreline geometry for Ember Coast Grand Prix.
// Each circuit is a closed Catmull-Rom loop through hand-placed control
// points; the sampled centreline drives rendering, physics and the AI.

export const TRACKS = [
  {
    id: 'ember-coast',
    name: 'Ember Coast',
    blurb: 'Fast seaside sweepers, one tight hairpin',
    roadWidth: 118,
    palette: {
      ground: '#2e7d4f', groundDark: '#256b42', patch: '#35935c',
      water: '#1d6f8e', sand: '#e8d29a', tree: '#175c33', treeTop: '#2c8a4c',
      rock: '#8d99a3', asphalt: '#33393f', asphaltEdge: '#262b30',
    },
    points: [
      [420, 980], [760, 560], [1240, 360], [1760, 420], [2180, 720],
      [2080, 1080], [1640, 1180], [1560, 1480], [1040, 1640], [560, 1420],
      [380, 1180],
    ],
    decor: 'coast',
  },
  {
    id: 'pinewood',
    name: 'Pinewood Switchbacks',
    blurb: 'Brake early: linked S-bends through the pines',
    roadWidth: 104,
    palette: {
      ground: '#1f5138', groundDark: '#18402c', patch: '#276644',
      water: '#155e63', sand: '#cbb98a', tree: '#0f3d26', treeTop: '#1e6b41',
      rock: '#7c8a90', asphalt: '#2f353b', asphaltEdge: '#22272c',
    },
    points: [
      [460, 900], [820, 520], [1180, 760], [1500, 420], [1960, 520],
      [2140, 940], [1760, 1160], [1880, 1500], [1320, 1620], [900, 1320],
      [520, 1480], [380, 1160],
    ],
    decor: 'pine',
  },
  {
    id: 'dusk-dunes',
    name: 'Dusk Dunes',
    blurb: 'Wide, quick and slippery under a low sun',
    roadWidth: 132,
    palette: {
      ground: '#d9a45f', groundDark: '#c68f47', patch: '#e5b56e',
      water: '#7a4a63', sand: '#f0cf8e', tree: '#5d7a35', treeTop: '#7d9b45',
      rock: '#a9714b', asphalt: '#4a4038', asphaltEdge: '#38302a',
    },
    points: [
      [480, 1020], [900, 620], [1420, 520], [1920, 640], [2220, 1020],
      [1960, 1380], [1420, 1300], [1180, 1580], [700, 1540], [420, 1300],
    ],
    decor: 'dune',
  },
];

const SAMPLES_PER_SEGMENT = 36;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Build the sampled centreline: position, tangent, normal, curvature and
// cumulative length for every sample, plus world bounds for the minimap.
export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, curve: 0, dist: 0 });
    }
  }
  const count = samples.length;
  let length = 0;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    a.dist = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
    const prev = samples[(i - 1 + count) % count];
    const dx = b.x - prev.x;
    const dy = b.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    a.tx = dx / m; a.ty = dy / m;
    a.nx = -a.ty; a.ny = a.tx;
  }
  for (let i = 0; i < count; i++) {
    const ahead = samples[(i + 6) % count];
    const behind = samples[(i - 6 + count) % count];
    const turn = angleWrap(Math.atan2(ahead.ty, ahead.tx) - Math.atan2(behind.ty, behind.tx));
    samples[i].curve = turn / Math.max(30, length / count * 12);
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return {
    def, samples, count, length,
    halfWidth: def.roadWidth / 2,
    bounds: { minX, minY, maxX, maxY },
    decor: scatterDecor(def, samples),
  };
}

// Deterministic scenery placed clear of the road: trees, rocks, tents and
// (on the coast) a strip of water along the south-west shore.
function scatterDecor(def, samples) {
  let seed = 1234567;
  for (const ch of def.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const items = [];
  const clearOfRoad = (x, y, margin) => {
    for (let i = 0; i < samples.length; i += 4) {
      const s = samples[i];
      const dx = s.x - x, dy = s.y - y;
      if (dx * dx + dy * dy < margin * margin) return false;
    }
    return true;
  };
  for (let tries = 0; tries < 2600 && items.length < 240; tries++) {
    const x = 60 + rand() * 2480;
    const y = 60 + rand() * 1820;
    if (!clearOfRoad(x, y, def.roadWidth / 2 + 46)) continue;
    const roll = rand();
    const kind = roll < 0.72 ? 'tree' : roll < 0.88 ? 'rock' : 'tent';
    items.push({ kind, x, y, size: 14 + rand() * 26, shade: rand() });
  }
  return items;
}

export function sampleAt(track, index) {
  const n = track.count;
  return track.samples[((Math.round(index) % n) + n) % n];
}

// Nearest centreline sample to (x, y), searching a window around a hint so
// progress tracking stays cheap and cannot teleport across the infield.
export function nearestSample(track, x, y, hint) {
  const n = track.count;
  let best = hint;
  let bestD = Infinity;
  for (let k = -46; k <= 46; k++) {
    const i = (((hint + k) % n) + n) % n;
    const s = track.samples[i];
    const dx = s.x - x, dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function lateralOffset(track, index, x, y) {
  const s = track.samples[index];
  return (x - s.x) * s.nx + (y - s.y) * s.ny;
}

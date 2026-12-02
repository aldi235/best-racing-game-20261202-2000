// Car models, the rival field and starting-grid placement.

export const CAR_MODELS = [
  {
    id: 'kestrel', name: 'Kestrel Roadster',
    blurb: 'Light, eager turn-in',
    topSpeed: 408, accel: 292, grip: 7.4, steer: 2.85,
    body: '#e8402f', trim: '#ffd23e', shape: 'roadster',
  },
  {
    id: 'barracuda', name: 'Barracuda Coupe',
    blurb: 'Balanced all-rounder',
    topSpeed: 432, accel: 276, grip: 6.6, steer: 2.6,
    body: '#2563eb', trim: '#e8f2ff', shape: 'coupe',
  },
  {
    id: 'dunebug', name: 'Dune Bug',
    blurb: 'Tall tyres, shrugs off grass',
    topSpeed: 388, accel: 314, grip: 5.8, steer: 3.05,
    body: '#f59e0b', trim: '#263238', shape: 'buggy',
    offroadBonus: 0.55,
  },
];

export const RIVALS = [
  { name: 'Mara Voss', body: '#8b5cf6', trim: '#f5f0ff', shape: 'coupe', skill: 0.962 },
  { name: 'Kenji Sato', body: '#0ea5a4', trim: '#062a2a', shape: 'roadster', skill: 0.952 },
  { name: 'Lena Brandt', body: '#ec4899', trim: '#fff0f7', shape: 'roadster', skill: 0.942 },
  { name: 'Diego Fuentes', body: '#22c55e', trim: '#f2fff5', shape: 'coupe', skill: 0.932 },
  { name: 'Priya Nair', body: '#f97316', trim: '#2a1503', shape: 'buggy', skill: 0.922 },
  { name: 'Tom Okafor', body: '#e2e8f0', trim: '#c22f2f', shape: 'coupe', skill: 0.912 },
  { name: 'Iris Lindqvist', body: '#334155', trim: '#7dd3fc', shape: 'roadster', skill: 0.902 },
];

export const DIFFICULTIES = [
  { id: 'club', name: 'Club', aiPace: 0.93 },
  { id: 'pro', name: 'Pro', aiPace: 1.0 },
  { id: 'ace', name: 'Ace', aiPace: 1.045 },
];

function makeCar(fields) {
  return Object.assign({
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    sample: 0, progress: 0, lap: 1, lapStart: 0, bestLap: null,
    lastLap: null, finished: false, finishTime: null,
    offroad: false, drifting: false, nitro: 0.6, lane: 0, wobble: 0,
    skid: [],
  }, fields);
}

// Eight cars on a staggered grid behind the start/finish line, player last
// so the whole field is there to chase down.
export function createGrid(track, model, difficulty) {
  const cars = [];
  const slots = [];
  for (let row = 0; row < 4; row++) {
    slots.push({ back: 26 + row * 17, side: -0.42 });
    slots.push({ back: 34 + row * 17, side: 0.42 });
  }
  RIVALS.forEach((rival, i) => {
    cars.push(makeCar({
      name: rival.name, isPlayer: false,
      body: rival.body, trim: rival.trim, shape: rival.shape,
      model: CAR_MODELS[i % CAR_MODELS.length],
      skill: rival.skill * difficulty.aiPace,
      lane: (i % 3 - 1) * 0.34,
      wobble: i * 1.7,
      number: i + 2,
    }));
  });
  const player = makeCar({
    name: 'You', isPlayer: true,
    body: model.body, trim: model.trim, shape: model.shape,
    model, skill: 1, number: 7,
  });
  cars.push(player);
  cars.forEach((car, i) => {
    const slot = slots[i];
    const index = ((track.count - slot.back) % track.count + track.count) % track.count;
    const s = track.samples[index];
    car.x = s.x + s.nx * slot.side * track.halfWidth;
    car.y = s.y + s.ny * slot.side * track.halfWidth;
    car.angle = Math.atan2(s.ty, s.tx);
    car.sample = index;
    car.progress = -slot.back;
  });
  return { cars, player };
}

// pulso e compasso: a grade de tempos do MIDI e o andamento detectado numa gravação
const test = require('node:test');
const assert = require('node:assert');
const { pulsoGrade, pulsoDetecta, pulsoEm } = require('../tunel/pulso.js');

test('grade do MIDI: um tempo por semínima, o 1 do compasso respeita a anacruse', () => {
  const g = pulsoGrade(0, 7, 4, 1);   // compasso de 4, começa no tempo 1
  assert.deepStrictEqual(g.map(b => b.t), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepStrictEqual(g.map(b => b.n), [3, 0, 1, 2, 3, 0, 1, 2]);
});

test('grade em 3/4: o 1 volta a cada 3 tempos', () => {
  const g = pulsoGrade(0, 7, 3, 0);
  assert.deepStrictEqual(g.filter(b => b.n === 0).map(b => b.t), [0, 3, 6]);
});

// envelope de ataques sintético: um golpe a cada período, o 1 do compasso mais forte, com ruído leve
function envelope(bpm, dur, t0, bpb, hopS, extra){
  const F = Math.ceil(dur / hopS), env = new Float32Array(F); let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for(let f = 0; f < F; f++) env[f] = 0.08 * rnd();
  const per = 60 / bpm;
  for(let k = 0, t = t0; t < dur; k++, t = t0 + k * per){ const f = Math.round(t / hopS); if(f < F) env[f] += k % bpb === 0 ? 1 : 0.6;
    if(extra){ const g = Math.round((t + per / 2) / hopS); if(g < F) env[g] += 0.35; } }   // colcheias no contratempo
  return env;
}

for(const bpm of [92, 120, 136]){
  test(`detecta o andamento de ${bpm} bpm e acerta os tempos`, () => {
    const hopS = 0.0232, t0 = 0.73, env = envelope(bpm, 40, t0, 4, hopS, true);
    const r = pulsoDetecta(env, hopS);
    assert.ok(Math.abs(r.bpm - bpm) < 2, `bpm ${r.bpm}`);
    const per = 60 / bpm;
    // cada tempo detectado cai perto de um tempo real
    const mid = r.beats.filter(t => t > 5 && t < 35);
    assert.ok(mid.length > 10);
    mid.forEach(t => { const k = Math.round((t - t0) / per), d = Math.abs(t - (t0 + k * per)); assert.ok(d < 0.05, `tempo ${t} fora por ${d}`); });
  });
}

test('acha o 1 do compasso pelos golpes fortes', () => {
  const hopS = 0.0232, bpm = 110, t0 = 0.4, env = envelope(bpm, 30, t0, 4, hopS, false);
  const r = pulsoDetecta(env, hopS, {bpb: 4, fortes: env});
  const per = 60 / bpm;
  r.beats.forEach((t, j) => { if(t < 3 || t > 27) return; const k = Math.round((t - t0) / per); assert.strictEqual((j - r.down + 400) % 4 === 0, k % 4 === 0, `tempo ${t}`); });
});

test('pulsoEm: tempos detectados viram a mesma forma da grade', () => {
  const P = {beats: [0.5, 1, 1.5, 2, 2.5], down: 1, bpb: 4};
  const g = pulsoEm(P, 0.9, 2.4, 4, 0);
  assert.deepStrictEqual(g.map(b => b.t), [1, 1.5, 2]);
  assert.deepStrictEqual(g.map(b => b.n), [0, 1, 2]);
  assert.deepStrictEqual(pulsoEm(null, 0, 3, 4, 0).map(b => b.n), [0, 1, 2, 3]);
});

test('introdução sem ataques: a grade continua desde o começo', () => {
  const hopS = 0.0232, bpm = 120, env = envelope(bpm, 30, 0.25, 4, hopS, false);
  for(let f = 0; f < Math.round(10 / hopS); f++) env[f] = 0.01;   // 10 s quase mudos
  const r = pulsoDetecta(env, hopS);
  assert.ok(r.beats[0] < 0.5, `primeiro tempo em ${r.beats[0]}`);
  assert.ok(r.beats[r.beats.length - 1] > 29);
});

test('anacruse fracionária: os tempos andam junto com o 1', () => {
  const g = pulsoGrade(38, 42, 4, 3.979);
  assert.deepStrictEqual(g.map(b => +b.t.toFixed(3)), [38.979, 39.979, 40.979, 41.979]);
  assert.deepStrictEqual(g.map(b => b.n), [3, 0, 1, 2]);
});

test('período entre dois quadros (áudio a 48 kHz) não vira metade do andamento', () => {
  for(const hopS of [2048 / 48000, 2048 / 44100]) for(const bpm of [134, 97, 150]){
    const r = pulsoDetecta(envelope(bpm, 60, 0.5, 4, hopS, false), hopS);
    assert.ok(Math.abs(r.bpm - bpm) < 2, `hop ${hopS.toFixed(4)} bpm ${bpm} → ${r.bpm}`);
  }
});

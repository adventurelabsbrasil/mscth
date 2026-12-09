// estéreo e ambiente: balanço esquerda/direita, abertura (L ≠ R) e a cauda larga do reverb
const test = require('node:test');
const assert = require('node:assert');
const { estereoQuadros } = require('../tunel/estereo.js');

const sr = 8000, dur = 2, N = sr * dur, dt = 0.0625, F = Math.ceil(dur / dt);
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
const ruido = () => Float32Array.from({length: N}, rnd);
const meio = a => a[Math.floor(F / 2)];

test('mono: centro e sem abertura', () => {
  const x = ruido(), r = estereoQuadros(x, x, sr, dt, F);
  assert.ok(Math.abs(meio(r.pan)) < 0.02 && meio(r.larg) < 0.05);
});

test('mais forte à esquerda: balanço negativo, sem abertura', () => {
  const x = ruido(), r = estereoQuadros(x, x.map(v => v * 0.3), sr, dt, F);
  assert.ok(meio(r.pan) < -0.4, `pan ${meio(r.pan)}`);
  assert.ok(meio(r.larg) < 0.05);
});

test('L e R diferentes (guitarra dobrada): aberto', () => {
  const r = estereoQuadros(ruido(), ruido(), sr, dt, F);
  assert.ok(meio(r.larg) > 0.8, `larg ${meio(r.larg)}`);
  assert.ok(Math.abs(meio(r.pan)) < 0.15);
});

test('ambiente: a cauda que decai larga acende; o golpe seco não', () => {
  // golpe mono a cada 0,5 s que decai em 0,3 s; num lado da cauda entra um eco descorrelacionado
  const golpe = (eco) => { const L = new Float32Array(N), R = new Float32Array(N);
    for(let i = 0; i < N; i++){ const t = (i / sr) % 0.5, e = Math.exp(-t / 0.08), c = rnd() * e, w = eco ? rnd() * Math.exp(-t / 0.3) * 0.5 : 0; L[i] = c + w; R[i] = c - w; } return [L, R]; };
  const seco = estereoQuadros(...golpe(false), sr, dt, F), mol = estereoQuadros(...golpe(true), sr, dt, F);
  const media = a => Array.from(a).reduce((s, v) => s + v, 0) / a.length;
  assert.ok(media(mol.amb) > media(seco.amb) + 0.1, `seco ${media(seco.amb)} molhado ${media(mol.amb)}`);
});

test('silêncio: nada', () => {
  const z = new Float32Array(N), r = estereoQuadros(z, z, sr, dt, F);
  assert.strictEqual(meio(r.larg), 0); assert.strictEqual(meio(r.pan), 0);
});

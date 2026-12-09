// constelação: espaço "gravidade · altura na vertical" (gravvert) e a quebra do fio da bateria na troca de peça — lógica pura
const test = require('node:test');
const assert = require('node:assert');
const { trajGravV, trajQuebraPeca } = require('../tunel/trajeto.js');

test('gravvert: y cresce com a altura (agudo em cima) e a PCA só dá o plano horizontal', () => {
  const F = 30, pos = new Float32Array(F * 3), h = new Float32Array(F);
  for(let f = 0; f < F; f++){ pos[f * 3] = 1 + Math.sin(f / 4); pos[f * 3 + 1] = (f % 2 ? 5 : -5); pos[f * 3 + 2] = -1; h[f] = 28 + (96 - 28) * f / (F - 1); }   // a coordenada y da PCA é ignorada
  const g = trajGravV(pos, h, 2);
  for(let f = 1; f < F; f++) assert.ok(g[f * 3 + 1] > g[(f - 1) * 3 + 1]);
  assert.ok(Math.abs(g[1] - (-1.6)) < 1e-6 && Math.abs(g[(F - 1) * 3 + 1] - 1.6) < 1e-6);
  assert.ok(Math.abs(g[0] - pos[0]) < 1e-6);
});
test('gravvert: a altura é limitada ao intervalo (fora dele não sai do espaço)', () => {
  const g = trajGravV(Float32Array.from([0, 0, 0, 0, 0, 0]), Float32Array.from([-20, 200]), 2);
  assert.ok(Math.abs(g[1] + 1.6) < 1e-6 && Math.abs(g[4] - 1.6) < 1e-6);
});
test('quebra do fio da bateria: só na troca de peça; golpes da mesma peça continuam ligados', () => {
  const pk = [null, null, 'kick', 'kick', 'kick', 'snare', 'snare', 'snare', 'snare', 'hh', 'hh', 'hh'];
  const q = pk.map((_, f) => trajQuebraPeca(pk, f));
  assert.deepStrictEqual(q, [false, true, true, false, true, true, false, false, true, true, false, false]);
  assert.strictEqual(trajQuebraPeca(['kick', 'kick', 'kick'], 1), false);   // mesma peça: segue ligado
  assert.strictEqual(trajQuebraPeca(['kick'], 0), false); assert.strictEqual(trajQuebraPeca([], 0), false);
});
test('quebra: o segmento que atravessaria bumbo → prato não é desenhado', () => {
  const pk = ['kick', 'kick', 'ride', 'ride'];   // o segmento do quadro f liga f-1, f, f+1
  [1, 2].forEach(f => assert.ok(trajQuebraPeca(pk, f)));
});

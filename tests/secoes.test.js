// seções e repetição: cortes onde a música muda de caráter, letras iguais para trechos que voltam
const test = require('node:test');
const assert = require('node:assert');
const { secoesAnalisa, secaoEm } = require('../tunel/secoes.js');

// música sintética: cada letra tem um molde de 16 tempos (23 números por quadro) que se repete; 8 quadros por tempo
function musica(plano, seed){
  let s = seed || 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const D = 23, per = 8, moldes = {};
  plano.forEach(([l]) => { if(moldes[l]) return; const base = Array.from({length: D}, () => rnd());   // o caráter da seção + variação tempo a tempo
    moldes[l] = Array.from({length: 16}, () => Float32Array.from(base, v => v + 0.45 * (rnd() - 0.5))); });
  const X = [], act = [];
  plano.forEach(([l, n]) => { for(let b = 0; b < n; b++) for(let k = 0; k < per; k++){ const m = moldes[l][b % 16]; X.push(m.map(v => v + 0.15 * (rnd() - 0.5))); act.push(1); } });
  return {parts: [{X, act: Float32Array.from(act)}], F: X.length, per};
}

const plano = [['A', 32], ['B', 32], ['A', 32], ['C', 16], ['A', 32], ['B', 32]];

test('acha os cortes entre as seções', () => {
  const {parts, F, per} = musica(plano);
  const r = secoesAnalisa(parts, F, {per, bpb: 4});
  const cortes = r.seg.slice(1).map(s => s.a / per), certo = [32, 64, 96, 112, 144];
  assert.strictEqual(cortes.length, certo.length, `cortes ${cortes}`);
  cortes.forEach((c, i) => assert.ok(Math.abs(c - certo[i]) <= 2, `corte ${c} ≠ ${certo[i]}`));
});

test('trechos que voltam ganham a mesma letra e apontam para a vez anterior', () => {
  const {parts, F, per} = musica(plano);
  const r = secoesAnalisa(parts, F, {per, bpb: 4});
  assert.deepStrictEqual(r.seg.map(s => s.lab), [0, 1, 0, 2, 0, 1]);
  assert.deepStrictEqual(r.seg.map(s => s.prev), [-1, -1, 0, -1, 2, 1]);
});

test('o corte encosta no compasso quando a grade é dada', () => {
  const {parts, F, per} = musica([['A', 30], ['B', 34], ['A', 30]], 11);
  const r = secoesAnalisa(parts, F, {per, bpb: 4, bars: Array.from({length: 30}, (_, k) => 2 + 4 * k)});
  r.seg.slice(1).forEach(s => assert.strictEqual(((s.a / per) - 2) % 4, 0, `corte ${s.a / per} fora do compasso`));
});

test('secaoEm: o quadro de agora e o quadro equivalente da vez anterior', () => {
  const r = {seg: [{a: 0, b: 100, lab: 0, prev: -1}, {a: 100, b: 180, lab: 1, prev: -1}, {a: 180, b: 300, lab: 0, prev: 0}]};
  assert.deepStrictEqual(secaoEm(r, 50), {k: 0, lab: 0, j: -1, t: 50 / 100});
  assert.deepStrictEqual(secaoEm(r, 200), {k: 2, lab: 0, j: 20, t: 20 / 120});
  assert.strictEqual(secaoEm(r, 290).j, 99);   // a vez anterior era mais curta: fica no fim dela
});

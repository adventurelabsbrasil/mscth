// laços: o fio de cada instrumento até a nota do acorde que ele toca, e o quanto o acorde está "fechado"
const test = require('node:test');
const assert = require('node:assert');
const { lacosEm } = require('../tunel/lacos.js');
const C = {root: 0, suf: '', q: 'maj'}, C5 = {root: 0, suf: '5', q: 'pow'};
const n = (m, s, d, papel, parte) => [m, s, d, papel, 0.8, parte];
const S = 0.5;   // segundos por tempo (120 bpm)

test('baixo, harmonia e melodia no acorde: um fio por nota, e o acorde fecha', () => {
  const r = lacosEm([n(36, 0, 4, 'baixo', 0), n(52, 0, 4, 'acorde', 1), n(55, 0, 4, 'acorde', 1), n(76, 0, 4, 'melodia', 2)], C, 1, S);
  assert.deepStrictEqual(r.fios.map(f => [f.parte, f.pc]).sort(), [[0, 0], [1, 4], [1, 7], [2, 4]]);
  assert.ok(r.fecha > 0.95);
});

test('nota fora do acorde não ganha fio; sem acorde não há laço', () => {
  const r = lacosEm([n(36, 0, 4, 'baixo', 0), n(77, 0, 4, 'melodia', 2)], C, 1, S);
  assert.deepStrictEqual(r.fios.map(f => f.pc), [0]);
  assert.deepStrictEqual(lacosEm([n(36, 0, 4, 'baixo', 0)], null, 1, S), {fios: [], fecha: 0});
});

test('melodia sozinha, ou só duas notas do acorde, não fecha; a quinta (power chord) fecha com duas', () => {
  const duas = [n(48, 0, 4, 'baixo', 0), n(67, 0, 4, 'melodia', 1)];
  assert.strictEqual(lacosEm(duas.slice(1), C, 1, S).fecha, 0);
  assert.strictEqual(lacosEm(duas, C, 1, S).fecha, 0);
  assert.ok(lacosEm(duas, C5, 1, S).fecha > 0.95);
});

test('arpejo: os fios se somam e o acorde fecha na terceira nota; depois do silêncio solta', () => {
  const arp = [n(48, 0, 0.25, 'baixo', 0), n(52, 0.25, 0.25, 'acorde', 0), n(55, 0.5, 0.25, 'acorde', 0)];
  assert.strictEqual(lacosEm(arp, C, 0.4, S).fecha, 0);
  assert.ok(lacosEm(arp, C, 0.7, S).fecha > 0.5);
  const fim = lacosEm(arp, C, 6, S); assert.deepStrictEqual(fim, {fios: [], fecha: 0});
});

test('a mesma nota repetida na mesma parte é um fio só; nota do futuro não conta; bateria fica fora', () => {
  const r = lacosEm([n(48, 0, 1, 'baixo', 0), n(60, 0.5, 1, 'baixo', 0), n(64, 2, 1, 'melodia', 1)], C, 1, S);
  assert.deepStrictEqual(r.fios.map(f => [f.parte, f.pc]), [[0, 0]]);
  assert.strictEqual(r.fios[0].s, 0.5);   // vale o ataque mais recente
});

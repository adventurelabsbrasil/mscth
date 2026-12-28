// pedras: a forma 3D do acorde nasce das próprias notas (ângulo = nota, altura = altura do som)
const test = require('node:test');
const assert = require('node:assert');
const { pedraPonto, pedraFaces, pedraNotas, pedraPasso, pedraNova } = require('../tunel/pedras.js');
const pts = ms => ms.map(m => pedraPonto(m, m));
const alt = ms => { const y = pts(ms).map(p => p[1]); return Math.max(...y) - Math.min(...y); };

test('três notas: uma lâmina (6 facetas, duas faces); quatro com sétima: um tetraedro', () => {
  const t = pedraFaces(pts([48, 52, 55])); assert.strictEqual(t.lados, 1); assert.strictEqual(t.facetas.length, 6);
  const s = pedraFaces(pts([48, 52, 55, 59])); assert.strictEqual(s.lados, 4); assert.strictEqual(s.facetas.length, 12);
  assert.strictEqual(pedraFaces(pts([48, 55])).facetas.length, 0);
});

test('nona: cinco pontas fecham um sólido com 6 lados', () => {
  assert.strictEqual(pedraFaces(pts([48, 52, 55, 59, 62])).lados, 6);
});

test('fechado ou aberto: mesmo contorno visto de cima, alturas diferentes', () => {
  const f = [48, 52, 55], a = [36, 55, 64], cima = ms => pts(ms).map(p => [p[0], p[2]].map(x => Math.round(x)).join()).sort();
  assert.deepStrictEqual(cima(f), cima(a)); assert.ok(alt(a) > 3 * alt(f));
});

test('pontas coladas (no meio do deslize) não quebram', () => {
  assert.strictEqual(pedraFaces(pts([48, 48, 52, 55])).lados, 1);
  assert.strictEqual(pedraFaces(pts([48, 48, 48])).facetas.length, 0);
});

test('as notas da pedra: a mais grave de cada nota do acorde e quando ela soa', () => {
  const seg = {t0: 4, t1: 8, ms: [45, 48, 52, 60]};
  const r = pedraNotas(seg, [[45, 4, 1, 'baixo'], [52, 4.5, 1, 'acorde'], [48, 3, 2, 'acorde']]);
  assert.deepStrictEqual(r, [{pc: 9, m: 45, s: 4}, {pc: 0, m: 48, s: 4}, {pc: 4, m: 52, s: 4.5}]);
});

test('Am → C: Dó e Mi não saem do lugar; Lá só anda para Sol quando o Sol soa', () => {
  const R = pedraNova(), am = [{pc: 9, m: 45, s: 0}, {pc: 0, m: 48, s: 0}, {pc: 4, m: 52, s: 0}], c = [{pc: 0, m: 48, s: 4}, {pc: 4, m: 52, s: 4}, {pc: 7, m: 55, s: 5}];
  let t = 0; const anda = (al, k, ate) => { while(t < ate){ t += 0.02; pedraPasso(R, al, k, t, 0.02, true); } }, P = () => R.pts.map(q => [((Math.round(q.p) % 12) + 12) % 12, Math.round(q.h)]).sort((a, b) => a[0] - b[0]);
  anda(am, 'Am', 3.9); assert.deepStrictEqual(P(), [[0, 48], [4, 52], [9, 45]]);
  anda(c, 'C', 4.9); assert.deepStrictEqual(P(), [[0, 48], [4, 52], [9, 45]], 'o Sol ainda não soou');
  anda(c, 'C', 6.5); assert.deepStrictEqual(P(), [[0, 48], [4, 52], [7, 55]]);
});

test('pulo na música ou movimento reduzido: a pedra aparece pronta', () => {
  const c = [{pc: 0, m: 48, s: 4}, {pc: 4, m: 52, s: 4}, {pc: 7, m: 55, s: 5}], R = pedraNova();
  pedraPasso(R, c, 'C', 6, 0.02, true); assert.deepStrictEqual(R.pts.map(q => q.p), [0, 4, 7]);
  const F = [{pc: 5, m: 53, s: 30}, {pc: 9, m: 57, s: 30}, {pc: 0, m: 48, s: 30}];
  pedraPasso(R, F, 'F', 31, 0.02, true); assert.deepStrictEqual(R.pts.map(q => ((q.p % 12) + 12) % 12).sort((a, b) => a - b), [0, 5, 9]);
});

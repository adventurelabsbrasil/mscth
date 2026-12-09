// tensão e resolução: quanto cada acorde "pede para voltar" e onde a música pousa na tônica
const test = require('node:test');
const assert = require('node:assert');
const { tensaoAcorde, tensaoCurva, tensaoEm } = require('../tunel/tensao.js');

// acorde no formato do chordInfo: root, q (maj/min/dom/dim/aug/sus/pow), suf, pcs (as notas que soam)
const ac = (root, q, iv, suf) => ({root, q, suf: suf || '', pcs: iv.map(x => (root + x) % 12)});
const C = ac(0, 'maj', [0, 4, 7]), F = ac(5, 'maj', [0, 4, 7]), G = ac(7, 'maj', [0, 4, 7]), G7 = ac(7, 'dom', [0, 4, 7, 10], '7');
const Bdim = ac(11, 'dim', [0, 3, 6], '°'), Am = ac(9, 'min', [0, 3, 7], 'm'), E7 = ac(4, 'dom', [0, 4, 7, 10], '7'), Ab = ac(8, 'maj', [0, 4, 7]);
const DO = {tonic: 0, mode: 'maior'}, LAm = {tonic: 9, mode: 'menor'};

test('em Dó maior: repouso no I, a tensão cresce até a dominante com sétima', () => {
  const t = x => tensaoAcorde(x, DO);
  assert.ok(t(C) < 0.1, `I ${t(C)}`);
  assert.ok(t(C) < t(F) && t(F) < t(G) && t(G) < t(G7), `I ${t(C)} IV ${t(F)} V ${t(G)} V7 ${t(G7)}`);
  assert.ok(t(G7) > 0.8 && t(Bdim) > 0.75);
  assert.ok(t(Ab) > t(F), 'acorde fora do tom pesa mais que o IV');
});

test('em Lá menor: Am é casa, E7 é a dominante', () => {
  assert.ok(tensaoAcorde(Am, LAm) < 0.1);
  assert.ok(tensaoAcorde(E7, LAm) > 0.8);
});

test('a curva sobe na dominante, solta na tônica e marca o pouso', () => {
  const TL = [{t0: 0, t1: 4, ci: C}, {t0: 4, t1: 8, ci: G7}, {t0: 8, t1: 12, ci: C}, {t0: 12, t1: 16, ci: F}];
  const K = tensaoCurva(TL, DO, 16);
  assert.ok(tensaoEm(K, 1) < 0.1);
  assert.ok(tensaoEm(K, 7.9) > 0.6, `fim do V7 ${tensaoEm(K, 7.9)}`);
  assert.ok(tensaoEm(K, 11.9) < 0.15, `fim do I ${tensaoEm(K, 11.9)}`);
  assert.deepStrictEqual(K.pousos.map(p => p.t), [8]);
  assert.ok(K.pousos[0].forca > 0.6);
});

test('sem dominante antes, chegar na tônica não é pouso', () => {
  const K = tensaoCurva([{t0: 0, t1: 4, ci: F}, {t0: 4, t1: 8, ci: C}], DO, 8);
  assert.deepStrictEqual(K.pousos, []);
});

test('tensaoEm repete a cada volta da música', () => {
  const K = tensaoCurva([{t0: 0, t1: 4, ci: C}, {t0: 4, t1: 8, ci: G7}], DO, 8);
  assert.strictEqual(tensaoEm(K, 7.5), tensaoEm(K, 15.5));
});

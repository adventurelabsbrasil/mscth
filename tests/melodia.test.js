// melodia sobre o acorde: cada nota encaixa, flutua ou atrita, e o atrito resolve quando chega na nota do acorde
const test = require('node:test');
const assert = require('node:assert');
const { melodiaNota, melodiaAnalisa, melodiaEm, melodiaPasso, melodiaTexto } = require('../tunel/melodia.js');

const C = {root: 0, suf: '', q: 'maj'}, C7M = {root: 0, suf: '7M', q: 'maj'}, Am = {root: 9, suf: 'm', q: 'min'}, F = {root: 5, suf: '', q: 'maj'}, G7 = {root: 7, suf: '7', q: 'dom'};
const DO = {tonic: 0, mode: 'maior'}, LAm = {tonic: 9, mode: 'menor'};
const mel = (m, s, d) => [m, s, d, 'melodia', 0.8];

test('sobre C: Mi encaixa, Lá e Ré flutuam, Fá atrita e pede Mi', () => {
  assert.deepStrictEqual(melodiaNota(4, C, DO), {tipo: 'acorde', alvo: null});
  assert.strictEqual(melodiaNota(9, C, DO).tipo, 'extensao');
  assert.strictEqual(melodiaNota(2, C, DO).tipo, 'extensao');
  assert.deepStrictEqual(melodiaNota(5, C7M, DO), {tipo: 'atrito', alvo: 4});
});

test('a mesma nota muda de papel com o acorde: Fá atrita no C, encaixa no F e no G7', () => {
  assert.deepStrictEqual([C, F, G7].map(c => melodiaNota(5, c, DO).tipo), ['atrito', 'acorde', 'acorde']);
});

test('cromática vinda de baixo (Für Elise): Ré♯ sobre Am atrita e pede Mi; a sensível do tom não é cromática', () => {
  assert.deepStrictEqual(melodiaNota(3, Am, LAm), {tipo: 'atrito', alvo: 4});
  assert.strictEqual(melodiaNota(11, C, DO).tipo, 'extensao');   // Si sobre C é a sétima maior
});

test('Fá → Mi sobre C resolve; Fá → Lá não', () => {
  const TL = [{t0: 0, t1: 4, ci: C}];
  const a = melodiaAnalisa([mel(77, 0, 1), mel(76, 1, 1)], TL, DO);
  assert.deepStrictEqual(a.seg.map(s => s.tipo), ['atrito', 'acorde']);
  assert.deepStrictEqual(a.res, [{t: 1, de: 5, para: 4}]);
  assert.deepStrictEqual(melodiaAnalisa([mel(77, 0, 1), mel(81, 1, 1)], TL, DO).res, []);
  assert.deepStrictEqual(melodiaAnalisa([mel(77, 0, 1), mel(76, 3, 1)], TL, DO).res, [], 'depois de um silêncio longo não é resolução');
});

test('nota segurada na troca de acorde vira dois trechos, e o acorde pode resolver por baixo dela', () => {
  const a = melodiaAnalisa([mel(77, 0, 4)], [{t0: 0, t1: 2, ci: C}, {t0: 2, t1: 4, ci: F}], DO);
  assert.deepStrictEqual(a.seg.map(s => [s.t0, s.t1, s.tipo]), [[0, 2, 'atrito'], [2, 4, 'acorde']]);
  assert.deepStrictEqual(a.res, [{t: 2, de: 5, para: 5}]);
});

test('só a voz de cima da melodia; acompanhamento fica fora; sem acorde a nota fica solta', () => {
  const a = melodiaAnalisa([mel(72, 0, 1), mel(76, 0, 1), [48, 0, 1, 'baixo', 0.8], mel(74, 5, 1)], [{t0: 0, t1: 4, ci: C}], DO);
  assert.deepStrictEqual(a.seg.map(s => [s.m, s.tipo]), [[76, 'acorde'], [74, 'solta']]);
  assert.deepStrictEqual(melodiaAnalisa([], [], DO), {seg: [], res: []});
});

test('melodiaEm acha o trecho que soa, e null no silêncio', () => {
  const a = melodiaAnalisa([mel(77, 1, 1), mel(76, 3, 1)], [{t0: 0, t1: 4, ci: C}], DO);
  assert.strictEqual(melodiaEm(a, 0.5), null);
  assert.strictEqual(melodiaEm(a, 1).m, 77);
  assert.strictEqual(melodiaEm(a, 2.5), null);
  assert.strictEqual(melodiaEm(a, 3.9).m, 76);
});

test('o corpo anda pelo caminho curto da roda (Si → Dó passa pelo topo) e vai direto no movimento reduzido', () => {
  const R = {p: null, fora: 0, a: 0}, si = {pc: 11, tipo: 'acorde'}, dó = {pc: 0, tipo: 'acorde'};
  melodiaPasso(R, si, 1 / 60, true); assert.strictEqual(R.p, 11);   // nasce na nota, não vem de longe
  for(let i = 0; i < 60; i++){ melodiaPasso(R, dó, 1 / 60, true); assert.ok(R.p >= 11 && R.p <= 12.001); }
  assert.ok(Math.abs(R.p - 12) < 0.01);
  melodiaPasso(R, {pc: 2, tipo: 'extensao'}, 1 / 60, false); assert.strictEqual(R.p, 14); assert.strictEqual(R.fora, 1);
  for(let i = 0; i < 120; i++) melodiaPasso(R, null, 1 / 60, true); assert.ok(R.a < 0.01);
});

test('texto do cartão diz o papel da nota em português', () => {
  const nm = pc => ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][pc];
  assert.strictEqual(melodiaTexto({pc: 5, tipo: 'atrito', alvo: 4, ci: C}, nm), 'F atrita, pede E');
  assert.strictEqual(melodiaTexto({pc: 9, tipo: 'extensao', alvo: null, ci: C}, nm), 'A flutua (13)');
  assert.strictEqual(melodiaTexto({pc: 4, tipo: 'acorde', alvo: null, ci: C}, nm), 'E encaixa no acorde');
  assert.strictEqual(melodiaTexto(null, nm), '');
});

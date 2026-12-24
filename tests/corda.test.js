// corda com traste: posição dos trastes, nota pressionada, bend, palhetada e tapping
const test = require('node:test');
const assert = require('node:assert');
const C = require('../cordas/corda.js');

const corda = {x0: 100, x1: 1100, y: 300, dir: 1};   // L = 1000 px
const op = {nTrastes: 19, raio: 12, raioBend: 60, bendSemis: 2, livre: false, antes: null};
const perto = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('traste 12 no meio da corda, traste 0 na pestana, cada traste encolhe a parte que vibra em 2^(-1/12)', () => {
  assert.ok(perto(C.trasteX(12, 1000), 500));
  assert.strictEqual(C.trasteX(0, 1000), 0);
  for(let n = 1; n < 20; n++) assert.ok(perto((1000 - C.trasteX(n, 1000)) / (1000 - C.trasteX(n - 1, 1000)), Math.pow(2, -1 / 12)));
});

test('o dedo atrás do traste n faz soar o traste n; antes da pestana é corda solta', () => {
  assert.strictEqual(C.trasteDe(-5, 1000, 19), 0);
  assert.strictEqual(C.trasteDe(10, 1000, 19), 1);                     // entre a pestana e o 1
  assert.strictEqual(C.trasteDe(C.trasteX(5, 1000) - 3, 1000, 19), 5); // logo atrás do 5
  assert.strictEqual(C.trasteDe(C.trasteX(5, 1000) + 3, 1000, 19), 6); // passou o 5 → soa o 6
  assert.strictEqual(C.trasteDe(990, 1000, 19), 19);                   // além do último: o último
});

test('fretless: no meio da corda soa a oitava (12 semitons)', () => {
  assert.ok(perto(C.semitonsLivre(500, 1000), 12));
});

test('bend: zona morta, depois sobe até o máximo e para', () => {
  assert.strictEqual(C.bendDe(8, 12, 60, 2), 0);
  assert.ok(perto(C.bendDe(36, 12, 60, 2), 1));
  assert.ok(perto(C.bendDe(-36, 12, 60, 2), 1));   // puxar pro outro lado também sobe
  assert.strictEqual(C.bendDe(200, 12, 60, 2), 2);
});

test('braço: vários dedos na corda, vale o mais perto do cavalete', () => {
  const x3 = corda.x0 + C.trasteX(3, 1000) - 4, x7 = corda.x0 + C.trasteX(7, 1000) - 4;
  const r = C.leBraco([{x: x3, y: 302}, {x: x7, y: 298}], corda, op);
  assert.strictEqual(r.traste, 7);
  assert.strictEqual(r.dedo, 1);
  assert.strictEqual(r.bend, 0);
});

test('braço: dedo longe da linha não pressiona; com histerese segura um pouco mais', () => {
  const x = corda.x0 + 50;
  assert.strictEqual(C.leBraco([{x, y: 365}], corda, op), null);
  const antes = C.leBraco([{x, y: 300}], corda, op);
  assert.ok(C.leBraco([{x, y: 365}], corda, {...op, antes}));
});

test('braço: dedo afastado da linha dentro da faixa dá bend somado ao traste', () => {
  const x = corda.x0 + C.trasteX(5, 1000) - 4;
  const r = C.leBraco([{x, y: 300 + 36}], corda, op);
  assert.strictEqual(r.traste, 5);
  assert.ok(perto(r.semis, 6));
});

test('braço: dedo na zona da palhetada não pressiona', () => {
  assert.strictEqual(C.leBraco([{x: corda.x0 + 900, y: 300}], corda, op), null);
});

test('canhoto: pestana à direita, a conta vira', () => {
  const c = {x0: 1100, x1: 100, y: 300, dir: -1};
  const r = C.leBraco([{x: 1100 - C.trasteX(12, 1000) + 4, y: 300}], c, op);
  assert.strictEqual(r.traste, 12);
  assert.ok(C.naPalhetada(c, 19, 150));
  assert.ok(!C.naPalhetada(c, 19, 1000));
});

const opP = {nTrastes: 19, margem: 8, intervaloMin: 40, vMin: 150, vMax: 2500};
const xP = corda.x0 + 900;   // dentro da zona da palhetada

test('palhetada: atravessar a corda toca; a força vem da velocidade', () => {
  const P = C.novaPalheta();
  assert.strictEqual(C.palhetaPasso(P, xP, 260, 0, corda, opP), null);    // em cima: só marca o lado
  const r = C.palhetaPasso(P, xP, 340, 50, corda, opP);                     // 80 px em 50 ms = 1600 px/s
  assert.ok(r);
  assert.strictEqual(r.dir, 1);
  assert.ok(r.vel > 0.5 && r.vel < 0.7);
  const s = C.palhetaPasso(P, xP, 260, 150, corda, opP);                    // volta subindo: toca de novo
  assert.strictEqual(s.dir, -1);
});

test('palhetada: tremor em cima da linha não toca; entrar na zona já do outro lado não toca', () => {
  const P = C.novaPalheta();
  C.palhetaPasso(P, xP, 290, 0, corda, opP);
  for(let i = 1; i < 10; i++) assert.strictEqual(C.palhetaPasso(P, xP, 300 + (i % 2 ? 6 : -6), i * 16, corda, opP), null);
  const Q = C.novaPalheta();
  C.palhetaPasso(Q, corda.x0 + 300, 260, 0, corda, opP);                    // em cima, mas no braço
  assert.strictEqual(C.palhetaPasso(Q, xP, 340, 30, corda, opP), null);     // entrou embaixo: não toca
});

test('palhetada: duas travessias em menos de 40 ms contam uma', () => {
  const P = C.novaPalheta();
  C.palhetaPasso(P, xP, 260, 0, corda, opP);
  assert.ok(C.palhetaPasso(P, xP, 340, 20, corda, opP));
  assert.strictEqual(C.palhetaPasso(P, xP, 260, 40, corda, opP), null);
});

test('tapping: só o dedo que chega na corda parada toca', () => {
  assert.strictEqual(C.martela(null, {traste: 5}, 0.001, 0.01), true);
  assert.strictEqual(C.martela(null, {traste: 5}, 0.2, 0.01), false);          // soando: legato
  assert.strictEqual(C.martela({traste: 3}, {traste: 5}, 0.001, 0.01), false); // deslizando: não metralha
  assert.strictEqual(C.martela({traste: 3}, null, 0.001, 0.01), false);
});

test('One Euro: parado fica parado, tremor diminui, salto grande é seguido', () => {
  const f = C.umEuro();
  let t = 0, amp = 0;
  for(let i = 0; i < 60; i++){ t += 16; const y = f(100 + (i % 2 ? 3 : -3), t); if(i > 20) amp = Math.max(amp, Math.abs(y - 100)); }
  assert.ok(amp < 1.5, 'tremor de ±3 px vira menos de 1.5');
  let y; for(let i = 0; i < 10; i++){ t += 16; y = f(400, t); }
  assert.ok(y > 380, 'salto de 300 px chega em ~160 ms');
});

test('nome e frequência das notas', () => {
  assert.strictEqual(C.nomeMidi(40), 'E2');
  assert.strictEqual(C.nomeMidi(61), 'C♯4');
  assert.ok(perto(C.midiFreq(45), 110));
});

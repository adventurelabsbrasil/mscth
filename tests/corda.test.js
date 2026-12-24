// corda com traste: posição dos trastes, nota pressionada, bend, palhetada, tapping,
// corda inclinada, guitarra presa ao corpo e calibração
const test = require('node:test');
const assert = require('node:assert');
const C = require('../cordas/corda.js');

const corda = C.deitada(100, 1100, 300);   // L = 1000 px, pestana à esquerda
const op = {nTrastes: 19, raio: 12, raioBend: 60, bendSemis: 2, livre: false, antes: null};
const perto = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('traste 12 no meio da corda, traste 0 na pestana, cada traste encolhe a parte que vibra em 2^(-1/12)', () => {
  assert.ok(perto(C.trasteX(12, 1000), 500));
  assert.strictEqual(C.trasteX(0, 1000), 0);
  for(let n = 1; n < 20; n++) assert.ok(perto((1000 - C.trasteX(n, 1000)) / (1000 - C.trasteX(n - 1, 1000)), Math.pow(2, -1 / 12)));
});

test('o dedo atrás do traste n faz soar o traste n; antes da pestana é corda solta', () => {
  assert.strictEqual(C.trasteDe(-5, 1000, 19), 0);
  assert.strictEqual(C.trasteDe(10, 1000, 19), 1);
  assert.strictEqual(C.trasteDe(C.trasteX(5, 1000) - 3, 1000, 19), 5);
  assert.strictEqual(C.trasteDe(C.trasteX(5, 1000) + 3, 1000, 19), 6);
  assert.strictEqual(C.trasteDe(990, 1000, 19), 19);
});

test('fretless: no meio da corda soa a oitava (12 semitons)', () => {
  assert.ok(perto(C.semitonsLivre(500, 1000), 12));
});

test('bend: zona morta, depois sobe até o máximo e para', () => {
  assert.strictEqual(C.bendDe(8, 12, 60, 2), 0);
  assert.ok(perto(C.bendDe(36, 12, 60, 2), 1));
  assert.ok(perto(C.bendDe(-36, 12, 60, 2), 1));
  assert.strictEqual(C.bendDe(200, 12, 60, 2), 2);
});

test('braço: vários dedos na corda, vale o mais perto do cavalete', () => {
  const x3 = 100 + C.trasteX(3, 1000) - 4, x7 = 100 + C.trasteX(7, 1000) - 4;
  const r = C.leBraco([{x: x3, y: 302}, {x: x7, y: 298}], corda, op);
  assert.strictEqual(r.traste, 7);
  assert.strictEqual(r.dedo, 1);
  assert.strictEqual(r.bend, 0);
});

test('braço: dedo longe da linha não pressiona; com histerese segura um pouco mais', () => {
  assert.strictEqual(C.leBraco([{x: 150, y: 365}], corda, op), null);
  const antes = C.leBraco([{x: 150, y: 300}], corda, op);
  assert.ok(C.leBraco([{x: 150, y: 365}], corda, {...op, antes}));
});

test('braço: dedo afastado da linha dentro da faixa dá bend somado ao traste', () => {
  const r = C.leBraco([{x: 100 + C.trasteX(5, 1000) - 4, y: 336}], corda, op);
  assert.strictEqual(r.traste, 5);
  assert.ok(perto(r.semis, 6));
});

test('braço: dedo na zona da palhetada não pressiona', () => {
  assert.strictEqual(C.leBraco([{x: 1000, y: 300}], corda, op), null);
});

test('canhoto: pestana à direita, a conta vira', () => {
  const c = C.deitada(1100, 100, 300);
  const r = C.leBraco([{x: 1100 - C.trasteX(12, 1000) + 4, y: 300}], c, op);
  assert.strictEqual(r.traste, 12);
  assert.ok(C.naPalhetada(c, 19, {x: 150, y: 300}));
  assert.ok(!C.naPalhetada(c, 19, {x: 1000, y: 300}));
});

test('corda inclinada: o traste vale ao longo da corda, o bend de lado', () => {
  const a = 30 * Math.PI / 180, c = {x0: 200, y0: 600, x1: 200 + 1000 * Math.cos(a), y1: 600 - 1000 * Math.sin(a)};
  assert.ok(perto(C.compr(c), 1000));
  const p5 = C.pontoEm(c, C.trasteX(5, 1000) - 4);
  assert.strictEqual(C.leBraco([p5], c, op).traste, 5);
  // 36 px na perpendicular = 1 semitom de bend
  const n = {x: -Math.sin(a), y: -Math.cos(a)};
  const r = C.leBraco([{x: p5.x + 36 * n.x, y: p5.y + 36 * n.y}], c, op);
  assert.strictEqual(r.traste, 5);
  assert.ok(Math.abs(r.bend - 1) < 1e-6);
});

const opP = {nTrastes: 19, margem: 8, intervaloMin: 40, vMin: 150, vMax: 2500};
const xP = 1000;   // dentro da zona da palhetada

test('palhetada: atravessar a corda toca; a força vem da velocidade', () => {
  const P = C.novaPalheta();
  assert.strictEqual(C.palhetaPasso(P, {x: xP, y: 260}, 0, corda, opP), null);
  const r = C.palhetaPasso(P, {x: xP, y: 340}, 50, corda, opP);   // 80 px em 50 ms = 1600 px/s
  assert.ok(r);
  assert.strictEqual(r.dir, 1);
  assert.ok(perto(r.v, 1600, 1e-6));
  assert.ok(r.vel > 0.5 && r.vel < 0.7);
  assert.strictEqual(C.palhetaPasso(P, {x: xP, y: 260}, 150, corda, opP).dir, -1);
});

test('palhetada: tremor em cima da linha não toca; entrar na zona já do outro lado não toca', () => {
  const P = C.novaPalheta();
  C.palhetaPasso(P, {x: xP, y: 290}, 0, corda, opP);
  for(let i = 1; i < 10; i++) assert.strictEqual(C.palhetaPasso(P, {x: xP, y: 300 + (i % 2 ? 6 : -6)}, i * 16, corda, opP), null);
  const Q = C.novaPalheta();
  C.palhetaPasso(Q, {x: 400, y: 260}, 0, corda, opP);
  assert.strictEqual(C.palhetaPasso(Q, {x: xP, y: 340}, 30, corda, opP), null);
});

test('palhetada: duas travessias em menos de 40 ms contam uma', () => {
  const P = C.novaPalheta();
  C.palhetaPasso(P, {x: xP, y: 260}, 0, corda, opP);
  assert.ok(C.palhetaPasso(P, {x: xP, y: 340}, 20, corda, opP));
  assert.strictEqual(C.palhetaPasso(P, {x: xP, y: 260}, 40, corda, opP), null);
});

test('tapping: só o dedo que chega na corda parada toca', () => {
  assert.strictEqual(C.martela(null, {traste: 5}, 0.001, 0.01), true);
  assert.strictEqual(C.martela(null, {traste: 5}, 0.2, 0.01), false);
  assert.strictEqual(C.martela({traste: 3}, {traste: 5}, 0.001, 0.01), false);
  assert.strictEqual(C.martela({traste: 3}, null, 0.001, 0.01), false);
});

test('corpo: ida e volta pelo quadro dos ombros; a guitarra acompanha quem anda e inclina', () => {
  const Q = C.quadroCorpo({x: 400, y: 300}, {x: 600, y: 300});
  assert.strictEqual(Q.s, 200);
  const b = C.paraCorpo(Q, {x: 350, y: 500});
  assert.ok(perto(b.x, -0.75) && perto(b.y, 1));
  const v = C.doCorpo(Q, b);
  assert.ok(perto(v.x, 350) && perto(v.y, 500));
  // a pessoa anda 100 px pra direita e inclina 90°: o ponto vai junto
  const Q2 = C.quadroCorpo({x: 600, y: 200}, {x: 600, y: 400});
  const v2 = C.doCorpo(Q2, b);
  assert.ok(perto(v2.x, 400) && perto(v2.y, 150));
});

test('montagem: a pinça fica dentro da zona da palhetada e o indicador na pestana', () => {
  const c = C.montaGuitarra({x: 200, y: 500}, {x: 880, y: 400});
  assert.ok(perto(c.x0, 200) && perto(c.y0, 500));
  assert.ok(C.naPalhetada(c, 19, {x: 880, y: 400}));
  assert.ok(C.naPalhetada(c, 22, {x: 880, y: 400}));
});

test('inclinação: gira em torno do cavalete na direção do punho, com limite', () => {
  const c = C.deitada(100, 1100, 300);
  const a = C.inclina(c, {x: 100, y: 300 - Math.tan(10 * Math.PI / 180) * 1000}, 25);
  assert.ok(perto(a.x1, 1100) && perto(a.y1, 300));
  assert.ok(perto(C.compr(a), 1000));
  assert.ok(perto(Math.atan2(300 - a.y0, 1100 - a.x0) * 180 / Math.PI, 10, 1e-6));
  const b = C.inclina(c, {x: 1100, y: -2000}, 25);   // punho lá em cima: para em 25°
  assert.ok(perto(Math.atan2(300 - b.y0, 1100 - b.x0) * 180 / Math.PI, 25, 1e-6));
});

test('calibração: parado, raio, bend máximo, velocidades e margem', () => {
  assert.ok(C.parado([{x: 0, y: 0}, {x: 3, y: 2}, {x: -2, y: 1}], 5));
  assert.ok(!C.parado([{x: 0, y: 0}, {x: 30, y: 0}], 5));
  // dedo "na corda" 10 px abaixo da linha, tremendo ±2 px, corda de 1000 px
  const dys = Array.from({length: 40}, (_, i) => 10 + (i % 2 ? 2 : -2));
  const r = C.raioDe(dys, 1000);
  assert.ok(perto(r, (10 + 6 + 10) / 1000));
  assert.strictEqual(C.raioDe([0, 0, 0], 1000), 0.02);          // mínimo
  assert.strictEqual(C.raioDe([300, 300], 1000), 0.08);          // máximo
  assert.ok(perto(C.raioBendDe([-90, -110], 1000, r), 0.1));
  assert.ok(perto(C.raioBendDe([20, 20], 1000, r), 2 * r));      // bend curto demais: 2× o raio
  const v = C.velsDe([600, 900, 2400, 2600], 1000);
  assert.ok(perto(v.vMin, 0.42) && perto(v.vMax, 2.86));
  assert.strictEqual(C.margemDe([0, 0], 1000), 0.01);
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

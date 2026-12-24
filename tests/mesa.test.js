// piano sobre a mesa (desenho/mesa.js)
const test = require('node:test');
const assert = require('node:assert');
const M = require('../desenho/mesa.js');

test('teclado: 2 oitavas de dó = 15 brancas e 10 pretas; preta entre as vizinhas', () => {
  const kb = M.tecladoMesa(60, 2);
  assert.strictEqual(kb.brancas.length, 15);
  assert.strictEqual(kb.pretas.length, 10);
  assert.strictEqual(M.teclaEm(kb, 0.01, false), 60);
  assert.strictEqual(M.teclaEm(kb, kb.w * 1.0, true), 61);    // fronteira C|D na zona das pretas = C♯
  assert.strictEqual(M.teclaEm(kb, kb.w * 1.0, false), 62);   // a mesma largura fora da zona = D
  assert.strictEqual(M.teclaEm(kb, kb.w * 2.5, true), 64);    // meio do E: não tem preta em cima, fica o E
  assert.strictEqual(M.teclaEm(kb, 0.9999, false), 84);
  assert.strictEqual(M.teclaEm(kb, 1.2, false), null);
});

test('dedo: descida rápida e funda toca uma vez; voltar solta', () => {
  const f = M.dedo();
  let t = 0, toques = 0, soltas = 0;
  const passo = prof => { t += 16; const r = f(prof, t); if(r.toque) toques++; if(r.solta) soltas++; return r; };
  for(let i = 0; i < 30; i++) passo(0.5);                 // repouso
  for(const p of [0.56, 0.62, 0.68, 0.7, 0.7, 0.7]) passo(p);   // desce ~0,2 em 64 ms
  for(let i = 0; i < 10; i++) passo(0.7);                 // segura
  for(const p of [0.62, 0.55, 0.5]) passo(p);             // volta
  assert.strictEqual(toques, 1);
  assert.strictEqual(soltas, 1);
});

test('dedo: mudança lenta de postura não toca (o repouso acompanha)', () => {
  const f = M.dedo();
  let t = 0, toques = 0;
  for(let i = 0; i < 300; i++){ t += 16; if(f(0.5 + i * 0.001, t).toque) toques++; }   // +0,3 em 5 s
  assert.strictEqual(toques, 0);
});

test('dedo: tremor pequeno não toca', () => {
  const f = M.dedo();
  let t = 0, toques = 0;
  for(let i = 0; i < 200; i++){ t += 16; if(f(0.5 + (i % 2 ? 0.03 : -0.03), t).toque) toques++; }
  assert.strictEqual(toques, 0);
});

test('arrasto: vizinho que desce pouco junto é descartado; acorde passa', () => {
  assert.deepStrictEqual(M.filtraArrasto([{i: 2, d: 0.25}, {i: 3, d: 0.12}]).map(t => t.i), [2]);
  assert.deepStrictEqual(M.filtraArrasto([{i: 1, d: 0.24}, {i: 3, d: 0.22}, {i: 4, d: 0.2}]).map(t => t.i), [1, 3, 4]);
});

test('pedal: baixar a cabeça liga, levantar solta, com histerese', () => {
  const p = M.pedalCabeca();
  let t = 0; const r = v => { t += 33; return p(v, t).on; };
  for(let i = 0; i < 20; i++) r(0.6);
  assert.strictEqual(r(0.68), false);   // +0,08: ainda não
  assert.strictEqual(r(0.72), true);    // +0,12: liga
  assert.strictEqual(r(0.67), true);    // +0,07: segura (histerese)
  assert.strictEqual(r(0.63), false);   // +0,03: solta
});

test('razão da cabeça cresce quando o nariz desce em relação aos olhos', () => {
  const olhoE = {x: 100, y: 100}, olhoD = {x: 160, y: 100};
  assert.ok(M.razaoCabeca({x: 130, y: 145}, olhoE, olhoD) > M.razaoCabeca({x: 130, y: 135}, olhoE, olhoD));
});

test('calibração: teclado cobre as pontas com folga e acha a linha da mesa', () => {
  const mao = (x0) => { const pts = Array.from({length: 21}, () => ({x: x0, y: 400})); pts[0] = {x: x0, y: 300}; pts[9] = {x: x0, y: 360};
    M.PONTAS.forEach((p, k) => { pts[p] = {x: x0 + k * 30, y: 420}; }); return pts; };
  const c = M.calibra([[mao(200), mao(700)], [mao(202), mao(701)]]);
  assert.ok(c.x0 < 200 && c.x1 > 821, c.x0 + '..' + c.x1);
  assert.strictEqual(c.linha, 420);
  assert.ok(Math.abs(c.mao - 60) < 1);
});

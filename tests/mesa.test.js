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

// mão com a palma em (x, y) e tamanho t (pulso → nó do médio)
const maoEm = (x, y, t) => Array.from({length: 21}, (_, i) => ({x: x + (i % 5) * 4, y: i === 0 ? y + t / 2 : (i === 9 ? y - t / 2 : y)}));

test('mão no ar: palma calibrada apoiada; erguer conta, ir pra frente não', () => {
  const ref = M.calibraPalma([maoEm(300, 400, 100), maoEm(302, 401, 100), maoEm(301, 399, 100), maoEm(300, 400, 100)]);
  assert.ok(ref && Math.abs(ref.y - 400) < 2 && Math.abs(ref.tam - 100) < 3);
  assert.ok(M.altura(M.palma(maoEm(300, 400, 100)), ref, 'frente') < 0.05);   // apoiada
  assert.ok(M.altura(M.palma(maoEm(300, 340, 100)), ref, 'frente') > 0.5);    // 60 px acima = 0,6 mão
  assert.strictEqual(M.altura(M.palma(maoEm(300, 450, 100)), ref, 'frente'), 0);   // pra frente (pretas): não é erguer
  assert.ok(M.altura(M.palma(maoEm(300, 400, 130)), ref, 'cima') > 0.5);      // por cima: a mão cresce ao subir
  assert.strictEqual(M.altura(M.palma(maoEm(300, 400, 100)), null, 'frente'), 0);   // sem calibração: filtro desligado
  assert.strictEqual(M.calibraPalma([maoEm(0, 0, 10)]), null);
});

test('vizinho atrasado: arrasto de um quadro depois é ignorado; acorde e dedo longe passam', () => {
  const f = M.vizinhoNoTempo({janela: 150, razao: 0.6});
  assert.strictEqual(f([{i: 1, d: 0.3, forca: 0.7}], 1000).length, 1);      // indicador toca
  assert.strictEqual(f([{i: 2, d: 0.13, forca: 0.3}], 1033).length, 0);     // médio arrastado 2 quadros depois: fora
  assert.strictEqual(f([{i: 3, d: 0.12, forca: 0.3}], 1040).length, 1);     // anelar não é vizinho do indicador: passa
  assert.strictEqual(f([{i: 0, d: 0.28, forca: 0.6}], 1050).length, 1);     // polegar fundo (acorde escalonado): passa
  assert.strictEqual(f([{i: 2, d: 0.12, forca: 0.3}], 1400).length, 1);     // fora da janela: toque novo
});

test('pedal: cabeça acima do neutro reaprende e o pedal volta a ligar', () => {
  const p = M.pedalCabeca({liga: 0.1, solta: 0.05, aprende: 2500});
  let t = 0; p(0.3, t);
  for(let i = 0; i < 200; i++){ t += 33; p(0.0, t); }     // endireitou: 0,3 acima do neutro antigo
  let on = false; for(let i = 0; i < 5; i++){ t += 33; on = p(0.15, t).on; }   // baixa a cabeça a partir da nova postura
  assert.ok(on);
});

test('pontas fora da imagem', () => {
  const lm = Array.from({length: 21}, () => ({x: 0.5, y: 0.5}));
  assert.strictEqual(M.pontasFora(lm), false);
  lm[12] = {x: 0.5, y: 1.04}; assert.strictEqual(M.pontasFora(lm), true);
});

test('pretas pelo avanço da palma, com folga', () => {
  const ref = {y: 400, tam: 100};
  assert.ok(Math.abs(M.avanco({y: 430, tam: 100}, ref, 'frente') - 0.3) < 1e-9);
  assert.ok(M.avanco({y: 370, tam: 100}, ref, 'cima') > 0.29);
  assert.strictEqual(M.avanco({y: 430, tam: 100}, null, 'frente'), 0);
  const f = M.fileiraPretas({liga: 0.3, solta: 0.6});
  assert.deepStrictEqual([0.1, 0.35, 0.25, 0.2, 0.17, 0.31].map(f), [false, true, true, true, false, true]);
});

test('movimento: mão andando não está parada; quadro com salto é falha', () => {
  const f = M.movimento({vMax: 0.8});
  let t = 0, r;
  for(let i = 0; i < 20; i++){ t += 33; r = f({x: 100, y: 100, tam: 100}, t); }
  assert.ok(r.parado > 500 && !r.falha);
  for(let i = 0; i < 10; i++){ t += 33; r = f({x: 100 + i * 8, y: 100, tam: 100}, t); }   // anda 2,4 mãos/s
  assert.ok(r.v > 0.8 && r.parado < 50);
  for(let i = 0; i < 8; i++){ t += 33; r = f({x: 172, y: 100, tam: 100}, t); }
  assert.ok(r.parado > 0 && r.parado < 300);   // acabou de parar
  t += 33; r = f({x: 172, y: 100, tam: 160}, t); assert.ok(r.falha);   // "cresceu" 60% num quadro
  t += 33; r = f({x: 260, y: 100, tam: 100}, t); assert.ok(r.falha);   // palma saltou quase uma mão
});

test('movimento: mão que mudou de lugar de verdade é aceita depois de 3 quadros', () => {
  const f = M.movimento();
  let t = 0, r;
  for(let i = 0; i < 10; i++){ t += 33; r = f({x: 100, y: 100, tam: 100}, t); }
  const rs = []; for(let i = 0; i < 6; i++){ t += 33; rs.push(f({x: 300, y: 100, tam: 100}, t).falha); }
  assert.deepStrictEqual(rs, [true, true, false, false, false, false]);
});

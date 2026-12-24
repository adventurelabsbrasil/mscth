// etapa 1 · criar corda: pinça com histerese, comprimento → nota, esticar e prender
const test = require('node:test');
const assert = require('node:assert');
const K = require('../cordas/criar.js');

// mão sintética: punho em (0,0), base do médio a 100 px (tamanho 100); polegar e indicador a `d` px um do outro
function mao(d, cx = 500, cy = 300){
  const pts = Array.from({length: 21}, () => ({x: cx, y: cy}));
  pts[0] = {x: cx, y: cy + 100}; pts[9] = {x: cx, y: cy};
  pts[4] = {x: cx - d / 2, y: cy - 50}; pts[8] = {x: cx + d / 2, y: cy - 50};
  return pts;
}

test('pinça: fecha só depois de 3 quadros fechada; um quadro solto não dispara', () => {
  const P = K.novaPinca();
  assert.strictEqual(K.pincaPasso(P, mao(20)), null);
  assert.strictEqual(K.pincaPasso(P, mao(90)), null);   // abriu no meio: zera a contagem
  assert.strictEqual(K.pincaPasso(P, mao(20)), null);
  assert.strictEqual(K.pincaPasso(P, mao(20)), null);
  assert.strictEqual(K.pincaPasso(P, mao(20)), 'fechou');
  assert.strictEqual(P.fechada, true);
});

test('pinça: histerese — entre 0.35 e 0.55 da mão fica como estava', () => {
  const P = K.novaPinca();
  for(let i = 0; i < 3; i++) K.pincaPasso(P, mao(45));   // 0.45: não fecha
  assert.strictEqual(P.fechada, false);
  for(let i = 0; i < 3; i++) K.pincaPasso(P, mao(20));
  assert.strictEqual(P.fechada, true);
  for(let i = 0; i < 5; i++) K.pincaPasso(P, mao(45));   // 0.45: continua fechada
  assert.strictEqual(P.fechada, true);
  let ev = null; for(let i = 0; i < 3; i++) ev = K.pincaPasso(P, mao(70)) || ev;
  assert.strictEqual(ev, 'abriu');
});

test('pinça: vale para mão perto ou longe da câmera (proporção da mão)', () => {
  const longe = mao(10).map(p => ({x: p.x * 0.4, y: p.y * 0.4}));   // a mesma mão, 40% do tamanho
  const P = K.novaPinca();
  for(let i = 0; i < 3; i++) K.pincaPasso(P, longe);
  assert.strictEqual(P.fechada, true);
});

test('comprimento → nota: metade do comprimento = oitava acima; encaixe e cents', () => {
  assert.strictEqual(K.notaDoComprimento(700, 700, 45), 45);
  assert.ok(Math.abs(K.notaDoComprimento(350, 700, 45) - 57) < 1e-9);
  assert.ok(Math.abs(K.notaDoComprimento(1400, 700, 45) - 33) < 1e-9);
  const n = K.notaCorda(700 * Math.pow(2, -0.3 / 12), 700, 45, true);   // 30 cents acima de A2
  assert.deepStrictEqual(n, {midi: 45, cents: 30});
  assert.ok(Math.abs(K.notaCorda(700 * Math.pow(2, -0.3 / 12), 700, 45, false).midi - 45.3) < 1e-9);
});

test('criar: as duas pinças fecham → estica; abrir uma → prende a corda', () => {
  const E = K.novoCriar();
  const A = (fechada, x, y) => ({fechada, p: {x, y}});
  assert.strictEqual(K.criarPasso(E, A(true, 100, 300), A(false, 600, 300), 80).estado, 'livre');
  let r = K.criarPasso(E, A(true, 100, 300), A(true, 600, 300), 80);
  assert.strictEqual(r.estado, 'esticando');
  r = K.criarPasso(E, A(true, 100, 300), A(true, 800, 250), 80);
  assert.deepStrictEqual(r.viva, {x0: 100, y0: 300, x1: 800, y1: 250, esp: 0});
  r = K.criarPasso(E, A(true, 100, 300), A(false, 810, 250), 80);
  assert.deepStrictEqual(r.criou, {x0: 100, y0: 300, x1: 800, y1: 250, esp: 0});   // prende onde estava esticada
  assert.strictEqual(r.estado, 'espera');
});

test('criar: não emenda outra corda enquanto a outra pinça segue fechada; corda curta é cancelada', () => {
  const E = K.novoCriar(), A = (fechada, x) => ({fechada, p: {x, y: 300}});
  K.criarPasso(E, A(true, 100), A(true, 600), 80);
  K.criarPasso(E, A(true, 100), A(false, 600), 80);
  assert.strictEqual(K.criarPasso(E, A(true, 100), A(true, 600), 80).estado, 'espera');   // fechou de novo sem abrir as duas
  assert.strictEqual(K.criarPasso(E, A(false, 100), A(false, 600), 80).estado, 'livre');
  K.criarPasso(E, A(true, 300), A(true, 340), 80);
  assert.strictEqual(K.criarPasso(E, A(true, 300), A(false, 340), 80).cancelou, true);
});

test('criar: mão que some no meio prende a corda; sem mãos volta a livre', () => {
  const E = K.novoCriar(), A = (fechada, x) => ({fechada, p: {x, y: 300}});
  K.criarPasso(E, A(true, 100), A(true, 600), 80);
  assert.ok(K.criarPasso(E, A(true, 100), null, 80).criou);
  assert.strictEqual(K.criarPasso(E, null, null, 80).estado, 'livre');
});

test('distância até a corda', () => {
  const c = {x0: 0, y0: 0, x1: 100, y1: 0};
  assert.strictEqual(K.distSegmento(c, {x: 50, y: 7}), 7);
  assert.strictEqual(K.distSegmento(c, {x: 130, y: 40}), 50);
});

// etapa 2 · espessura
function punho(cx = 500, cy = 300){
  const pts = mao(80, cx, cy);
  for(const i of [8, 12, 16, 20]) pts[i] = {x: cx + 20, y: cy + 10};   // pontas dobradas perto da palma (~0.95 da mão até o punho)
  pts[4] = {x: cx + 30, y: cy + 20};
  return pts;
}
function aberta(cx = 500, cy = 300){
  const pts = mao(80, cx, cy);
  for(const i of [8, 12, 16, 20]) pts[i] = {x: cx + (i - 14) * 6, y: cy - 90};   // dedos esticados (~1.9 da mão)
  pts[4] = {x: cx - 70, y: cy + 10};                                            // polegar aberto, longe do indicador
  return pts;
}

test('punho: dedos dobrados = punho; mão aberta não', () => {
  assert.ok(K.abertura(punho()) < 1.2);
  assert.ok(K.abertura(aberta()) > 1.6);
});

test('pegada: punho fecha a pegada (sem pinça) e marca punho; abrir a mão solta', () => {
  const G = K.novaPegada();
  let ev = null; for(let i = 0; i < 3; i++) ev = K.pegadaPasso(G, punho()) || ev;
  assert.strictEqual(ev, 'fechou'); assert.strictEqual(G.punho, true);
  ev = null; for(let i = 0; i < 3; i++) ev = K.pegadaPasso(G, aberta()) || ev;
  assert.strictEqual(ev, 'abriu'); assert.strictEqual(G.punho, false);
});

test('pegada: trocar de pinça pra punho não solta a corda (segue fechada)', () => {
  const G = K.novaPegada();
  for(let i = 0; i < 3; i++) K.pegadaPasso(G, mao(20));
  assert.strictEqual(G.fechada, true); assert.strictEqual(G.punho, false);
  for(let i = 0; i < 3; i++) assert.strictEqual(K.pegadaPasso(G, punho()), null);
  assert.strictEqual(G.fechada, true); assert.strictEqual(G.punho, true);
});

test('pegada: pinça com os outros dedos dobrados continua pinça (fina), não punho', () => {
  const pts = mao(20);   // médio, anelar e mínimo encolhidos no centro da mão; indicador lá na frente
  for(const i of [12, 16, 20]) pts[i] = {x: 505, y: 310};
  const G = K.novaPegada();
  for(let i = 0; i < 5; i++) K.pegadaPasso(G, pts);
  assert.strictEqual(G.fechada, true); assert.strictEqual(G.punho, false);
});

test('espessura: pinça/pinça fina, punho/pinça média, punho/punho grossa', () => {
  assert.strictEqual(K.espessuraDe(false, false), 0);
  assert.strictEqual(K.espessuraDe(true, false), 1);
  assert.strictEqual(K.espessuraDe(false, true), 1);
  assert.strictEqual(K.espessuraDe(true, true), 2);
});

test('Mersenne: mesmo comprimento, o dobro da espessura = oitava abaixo; média = meia oitava (trítono)', () => {
  assert.ok(Math.abs(K.notaDoComprimento(700, 700, 45, 2) - 33) < 1e-9);
  assert.ok(Math.abs(K.notaDoComprimento(700, 700, 45, Math.SQRT2) - 39) < 1e-9);
  // grossa e com metade do comprimento: volta pra mesma nota da fina inteira
  assert.ok(Math.abs(K.notaDoComprimento(350, 700, 45, 2) - 45) < 1e-9);
  assert.strictEqual(K.notaCorda(700, 700, 45, true, 2).midi, 33);
});

test('criar: a corda guarda a espessura da pegada; trocar a pegada esticando muda ao vivo', () => {
  const E = K.novoCriar(), A = (fechada, x, punho) => ({fechada, punho, p: {x, y: 300}});
  let r = K.criarPasso(E, A(true, 100, false), A(true, 600, false), 80);
  assert.strictEqual(r.viva.esp, 0);
  r = K.criarPasso(E, A(true, 100, true), A(true, 600, true), 80);
  assert.strictEqual(r.viva.esp, 2);
  r = K.criarPasso(E, A(true, 100, true), A(false, 600, false), 80);   // abriu: guarda a do último instante fechado
  assert.strictEqual(r.criou.esp, 2);
});

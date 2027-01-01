const test = require('node:test'), assert = require('node:assert/strict');
const Geo = require('../violao-camera/geometria.js');

const W = 1280, H = 720, perto = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≉ ${b} (±${e})`);
// um braço visto de lado e um pouco em perspectiva: pestana à esquerda, corda grave em cima
const CANTOS = [{x: 210, y: 260}, {x: 205, y: 390}, {x: 1010, y: 430}, {x: 1020, y: 230}];
const girar = (cs, k) => cs.map(p => { let x = p.x - W / 2, y = p.y - H / 2; for(let i = 0; i < k; i++) [x, y] = [-y, x]; return {x: W / 2 + x * (k % 2 ? 0.8 : 1), y: H / 2 + y * (k % 2 ? 0.8 : 1)}; });

test('homografia: ida e volta do plano para a tela', () => {
  const G = Geo.criaGeometria(CANTOS); assert.equal(G.erro, undefined);
  for(const [s, t] of [[0, -18], [50, 0], [120, 9], [200, -20]]){ const p = G.paraTela(s, t), q = G.paraPlano(p.x, p.y); perto(q.s, s, 1e-6, 's'); perto(q.t, t, 1e-6, 't'); }
  // os 4 cantos caem onde foram clicados
  const p0 = G.paraTela(0, -Geo.larg(0) / 2); perto(p0.x, CANTOS[0].x, 1e-6); perto(p0.y, CANTOS[0].y, 1e-6);
  const s7 = Geo.pos(7), p2 = G.paraTela(s7, Geo.larg(s7) / 2); perto(p2.x, CANTOS[2].x, 1e-6); perto(p2.y, CANTOS[2].y, 1e-6);
});
test('as casas têm a proporção de um violão de 650 mm', () => {
  perto(Geo.pos(12), 325, 1e-9); perto(Geo.pos(1), 36.48, 0.05); perto(Geo.casaDe(Geo.pos(5)), 5, 1e-9);
  assert.ok(Geo.pos(2) - Geo.pos(1) < Geo.pos(1));   // casas vão encurtando
});
test('perspectiva: a casa 7 é menor na tela que a pestana e mesmo assim cai na casa certa', () => {
  const G = Geo.criaGeometria(CANTOS);
  for(const corda of [1, 2, 3, 4, 5, 6]) for(const casa of [1, 2, 3, 5, 7, 9]){
    const p = G.tela(6 - corda, casa - 0.5), k = G.toque(p.x, p.y); assert.equal(k.corda, corda); assert.equal(k.casa, casa); assert.ok(k.dentro); }
});
test('dedo → corda/casa: um pouco para os lados ainda cai na mesma célula, além da meia casa muda', () => {
  const G = Geo.criaGeometria(CANTOS), p = G.tela(3, 2.5);   // 3ª corda (idx 3), casa 3
  const q = G.tela(3.3, 2.5), r = G.tela(3.7, 2.5), a = G.tela(3, 2.1), b = G.tela(3, 1.6);
  assert.equal(G.toque(q.x, q.y).corda, 3); assert.equal(G.toque(r.x, r.y).corda, 2); assert.equal(G.toque(a.x, a.y).casa, 3); assert.equal(G.toque(b.x, b.y).casa, 2);
  assert.equal(G.toque(p.x, p.y).casa, 3);
});
test('fora do braço: antes da pestana e além da borda não contam', () => {
  const G = Geo.criaGeometria(CANTOS); const a = G.paraTela(-15, 0), b = G.paraTela(100, 40);
  assert.equal(G.celula(a.x, a.y).dentro, false); assert.equal(G.celula(b.x, b.y).dentro, false);
});
// rótulos físicos: girar 0/90/180/270 não inverte as cordas
test('girando o braço 0/90/180/270 graus cada dedo continua na mesma corda e casa', () => {
  for(let k = 0; k < 4; k++){ const G = Geo.criaGeometria(girar(CANTOS, k)); assert.equal(G.erro, undefined, 'rot ' + k);
    for(const [corda, casa] of [[6, 1], [5, 3], [3, 2], [1, 5], [1, 1], [6, 7]]){ const p = G.tela(6 - corda, casa - 0.5), t = G.toque(p.x, p.y); assert.deepEqual([t.corda, t.casa], [corda, casa], `rot ${k}`); } }
});
test('espelhar a imagem: os rótulos acompanham os pontos, as cordas não se invertem', () => {
  const G = Geo.criaGeometria(CANTOS), E = G.espelhado(W), E2 = Geo.criaGeometria(CANTOS.map(p => ({x: W - p.x, y: p.y})));
  for(const [corda, casa] of [[6, 1], [1, 1], [4, 3], [2, 6]]){
    const p = G.tela(6 - corda, casa - 0.5), pe = {x: W - p.x, y: p.y}, t = E.toque(pe.x, pe.y); assert.deepEqual([t.corda, t.casa], [corda, casa]);
    const t2 = E2.toque(pe.x, pe.y); assert.deepEqual([t2.corda, t2.casa], [corda, casa]); }
  // espelhar duas vezes volta ao mesmo
  const EE = E.espelhado(W), p = G.tela(2, 3.5), t = EE.toque(p.x, p.y); assert.deepEqual([t.corda, t.casa], [4, 4]);
});
test('canhoto: o braço aparece do outro lado (pestana à direita, graves embaixo); com os cantos rotulados nada muda', () => {
  // violão de canhoto visto de frente = imagem espelhada do de destro
  const canhoto = CANTOS.map(p => ({x: W - p.x, y: p.y})), G = Geo.criaGeometria(canhoto);
  assert.ok(G.cantos[0].x > W / 2);   // pestana à direita
  const destro = Geo.criaGeometria(CANTOS);
  for(const [corda, casa] of [[6, 2], [1, 2], [3, 4], [5, 1]]){ const pd = destro.tela(6 - corda, casa - 0.5), pc = G.tela(6 - corda, casa - 0.5); perto(pc.x, W - pd.x, 1e-6); perto(pc.y, pd.y, 1e-6);
    const t = G.toque(pc.x, pc.y); assert.deepEqual([t.corda, t.casa], [corda, casa]); }
});
test('trocar o lado das cordas inverte graves e agudas sem mexer nas casas', () => {
  const G = Geo.criaGeometria(CANTOS), T = G.trocaLado(), p = G.tela(0, 2.5), t = T.toque(p.x, p.y);
  assert.equal(t.corda, 1); assert.equal(t.casa, 3); assert.equal(T.trocaLado().toque(p.x, p.y).corda, 6);
});
test('valida os cantos: cruzados, juntos, em linha', () => {
  assert.equal(Geo.validaCantos(CANTOS).ok, true);
  assert.equal(Geo.validaCantos([CANTOS[0], CANTOS[2], CANTOS[1], CANTOS[3]]).ok, false);   // ordem cruzada
  assert.equal(Geo.validaCantos([CANTOS[0], {x: CANTOS[0].x + 2, y: CANTOS[0].y}, CANTOS[2], CANTOS[3]]).ok, false);
  assert.equal(Geo.validaCantos([{x: 0, y: 0}, {x: 100, y: 0}, {x: 200, y: 0}, {x: 300, y: 0}]).ok, false);
  assert.equal(Geo.validaCantos(CANTOS.slice(0, 3)).ok, false);
  assert.ok(Geo.criaGeometria([CANTOS[0], CANTOS[2], CANTOS[1], CANTOS[3]]).erro);
});
test('mover, girar e escalar o conjunto de cantos', () => {
  const m = Geo.moveCantos(CANTOS, {dx: 10, dy: -5}); perto(m[0].x, CANTOS[0].x + 10, 1e-9); perto(m[0].y, CANTOS[0].y - 5, 1e-9);
  const g = Geo.moveCantos(CANTOS, {giro: Math.PI}), c = CANTOS.reduce((a, p) => a + p.x, 0) / 4; perto(g[0].x, 2 * c - CANTOS[0].x, 1e-9);
  const e = Geo.moveCantos(CANTOS, {escala: 2}); perto(Math.hypot(e[0].x - e[1].x, e[0].y - e[1].y), 2 * Math.hypot(CANTOS[0].x - CANTOS[1].x, CANTOS[0].y - CANTOS[1].y), 1e-9);
});
test('cantos padrão são válidos em qualquer tela', () => { for(const [w, h] of [[1280, 720], [640, 480], [1920, 1080], [400, 700]]) assert.equal(Geo.validaCantos(Geo.cantosPadrao(w, h)).ok, true); });

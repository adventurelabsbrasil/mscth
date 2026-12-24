// coreografia: da música para os gestos (desenho/coreografia.js)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const C = require('../desenho/coreografia.js');
const { parseMidi } = require('../tunel/midi-parse.js');
const { tensaoAcorde } = require('../tunel/tensao.js');

function musica(arq, chave){
  const w = {}; new Function('window', fs.readFileSync(path.join(__dirname, '..', arq), 'utf8'))(w);
  return parseMidi(new Uint8Array(Buffer.from(w[chave].b64, 'base64')));
}
const JB = musica('tunel/jingle-bells.js', 'JINGLE_BELLS');
const FE = musica('tunel/fur-elise.js', 'FUR_ELISE');
const DO = {tonic: 0, mode: 'maior'}, LA_M = {tonic: 9, mode: 'menor'};

test('Jingle Bells: acordes da trilha de acordes (C, F, G7)', () => {
  const lin = C.acordes(JB.notes.filter(n => n.tr >= 1), JB.notes.filter(n => n.tr === 0), DO, JB.length);
  const nomes = new Set(lin.map(a => a.nome));
  for(const n of ['C', 'F', 'G']) assert.ok([...nomes].some(x => x === n || x === n + '7'), 'faltou ' + n + ' em ' + [...nomes]);
  assert.strictEqual(lin[0].nome, 'C');
});

test('Für Elise: abre em Lá menor e vai pra Mi (a dominante)', () => {
  const lin = C.acordes(FE.notes.filter(n => n.tr === 2), FE.notes.filter(n => n.tr === 1), LA_M, 30);
  const primeiros = lin.slice(0, 4).map(a => a.nome);
  assert.strictEqual(primeiros[0], 'Am');
  assert.ok(primeiros.includes('E') || primeiros.includes('E7'), primeiros.join(' '));
});

test('leque: tônica no centro, dominante à direita, subdominante à esquerda', () => {
  const ang = (root, q, key) => C.anguloCabeca({root, q, pcs: []}, key, tensaoAcorde);
  assert.strictEqual(ang(0, 'maj', DO), 0);
  assert.ok(ang(7, 'dom', DO) > 12, 'G7 bem à direita');
  assert.ok(ang(5, 'maj', DO) < -4, 'F à esquerda');
  assert.ok(ang(7, 'dom', DO) > ang(7, 'maj', DO), 'G7 mais longe que G');
  assert.ok(Math.abs(ang(9, 'min', DO)) < Math.abs(ang(5, 'maj', DO)), 'Am perto de casa');
  assert.strictEqual(ang(9, 'min', LA_M), 0);
  assert.ok(ang(4, 'maj', LA_M) > 0, 'E em lá menor à direita');
});

test('cabeça chega no acorde antes da batida, sem salto', () => {
  const rot = [{t: 0, ang: 0}, {t: 2, ang: 20}];
  assert.strictEqual(C.cabecaEm(rot, 1.5, 0.35), 0);
  const meio = C.cabecaEm(rot, 2 - 0.175, 0.35);
  assert.ok(meio > 5 && meio < 15, 'meio do caminho: ' + meio);
  assert.strictEqual(C.cabecaEm(rot, 2, 0.35), 20);
});

test('teclado: brancas lado a lado, pretas entre elas e mais acima', () => {
  const tk = C.teclado(60, 72);
  const c = tk.pos(60), cs = tk.pos(61), d = tk.pos(62);
  assert.ok(cs.preta && !c.preta);
  assert.ok(cs.x > c.x && cs.x < d.x);
  assert.ok(cs.y < c.y, 'preta mais alta na tela');
  assert.strictEqual(tk.teclas.filter(t => !t.preta).length, 8);
});

test('trilo rápido: as duas mãos se revezam (como baqueta)', () => {
  const tk = C.teclado(60, 84), nts = [];
  for(let i = 0; i < 24; i++){ const p = tk.pos(i % 2 ? 75 : 76); nts.push({t: i * 0.104, x: p.x, y: p.y}); }   // E–D♯ em semicolcheias a 144
  const maos = C.distribuiMaos(nts);
  const m = C.metricas(nts, maos);
  assert.ok(m.E.notas > 4 && m.D.notas > 4, 'as duas tocam: ' + m.E.notas + '/' + m.D.notas);
  assert.ok(Math.max(m.E.golpesMax, m.D.golpesMax) <= 7, 'golpes/s por mão ' + m.E.golpesMax + '/' + m.D.golpesMax);
});

test('melodia lenta e estreita: sem cruzar as mãos', () => {
  const tk = C.teclado(48, 84), nts = [];
  [60, 64, 67, 72, 67, 64, 60, 55, 52, 48].forEach((mm, i) => { const p = tk.pos(mm); nts.push({t: i * 0.6, x: p.x, y: p.y}); });
  const maos = C.distribuiMaos(nts);
  assert.strictEqual(C.metricas(nts, maos).cruzamentos, 0);
});

test('golpe: mergulho máximo na hora da nota e zero longe dela', () => {
  const seq = [{t: 1, x: 0.2, y: 0.7}, {t: 2, x: 0.5, y: 0.7}];
  assert.strictEqual(C.maoEm(seq, 1).mergulho, 1);
  assert.strictEqual(C.maoEm(seq, 1.5).mergulho, 0);
  assert.ok(Math.abs(C.maoEm(seq, 1.5).x - 0.35) < 0.15);
});

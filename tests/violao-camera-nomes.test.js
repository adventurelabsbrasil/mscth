const test = require('node:test'), assert = require('node:assert/strict');
const {nomeia} = require('../violao-camera/nomes.js');
const {FORMAS, AFINACAO} = require('../violao-camera/formas.js');

test('uma nota', () => { const n = nomeia([59]); assert.equal(n.tipo, 'nota'); assert.equal(n.titulo, 'Si'); assert.equal(nomeia([64, 52]).tipo, 'nota'); });
test('duas notas: o nome do intervalo, de baixo para cima', () => {
  const casos = [[[48, 51], 'Terça menor', 3], [[48, 52], 'Terça maior', 4], [[48, 55], 'Quinta justa', 7], [[48, 53], 'Quarta justa', 5], [[48, 54], 'Trítono (quarta aumentada)', 6], [[48, 50], 'Segunda maior', 2], [[48, 58], 'Sétima menor', 10], [[48, 56], 'Sexta menor', 8], [[55, 60], 'Quarta justa', 5]];
  for(const [m, nome, st] of casos){ const n = nomeia(m); assert.equal(n.tipo, 'intervalo'); assert.equal(n.titulo, nome); assert.equal(n.semitons, st); }
  assert.equal(nomeia([48, 55]).potencia, true);
});
test('três notas ou mais: acorde por extenso e cifra', () => {
  const casos = [[[48, 52, 55], 'C', 'Dó maior'], [[45, 52, 57, 60, 64], 'Am', 'Lá menor'], [[50, 57, 62, 66], 'D', 'Ré maior'], [[43, 47, 50, 53], 'G7', 'Sol maior com sétima menor'],
    [[40, 47, 52, 56, 59, 64], 'E', 'Mi maior'], [[45, 52, 55, 60, 64], 'Am7', 'Lá menor com sétima menor'], [[41, 45, 48, 52], 'F7M', 'Fá maior com sétima maior'], [[46, 50, 53], 'B♭', 'Si bemol maior']];
  for(const [m, cifra, titulo] of casos){ const n = nomeia(m); assert.equal(n.tipo, 'acorde', cifra); assert.equal(n.cifra, cifra); assert.equal(n.titulo, titulo); }
});
test('grafia pelo grau: C7 tem si bemol, Gm tem si bemol, C#m tem sustenidos', () => {
  assert.deepEqual(nomeia([48, 52, 55, 58]).notas, ['C', 'E', 'G', 'B♭']);
  assert.deepEqual(nomeia([43, 46, 50]).notas, ['G', 'B♭', 'D']);
  assert.deepEqual(nomeia([49, 52, 56]).notas, ['C♯', 'E', 'G♯']);
  assert.equal(nomeia([49, 52, 56]).cifra, 'C♯m');
});
test('inversões: terça, quinta e sétima no baixo', () => {
  const a = nomeia([52, 55, 60]); assert.equal(a.cifra, 'C/E'); assert.equal(a.inversao, 1); assert.match(a.inversaoTxt, /1ª inversão/); assert.match(a.extenso, /com mi no baixo/);
  const b = nomeia([55, 60, 64]); assert.equal(b.cifra, 'C/G'); assert.equal(b.inversao, 2);
  const c = nomeia([58, 60, 64, 67]); assert.equal(c.cifra, 'C7/B♭'); assert.equal(c.inversao, 3);
  assert.equal(nomeia([48, 52, 55]).inversao, 0);
});
test('sem quinta ainda é acorde (C7 de violão: dó mi si♭)', () => { const n = nomeia([48, 52, 58]); assert.equal(n.tipo, 'acorde'); assert.equal(n.cifra, 'C7'); assert.equal(n.semQuinta, true); });
test('conjunto sem nome vira lista de notas', () => { const n = nomeia([48, 49, 50, 51]); assert.equal(n.tipo, 'notas'); assert.ok(n.notas.length === 4); });
test('as formas do dicionário ganham o nome esperado, pelas notas', () => {
  const esp = {'x32010': 'C', 'x02220': 'A', '320003': 'G', 'xx0232': 'D', '022100': 'E', 'x02210': 'Am', '022000': 'Em', 'xx0231': 'Dm', '320001': 'G7', '020100': 'E7', 'x02010': 'Am7', 'x32000': 'C7M', 'E@1': 'F', 'Am@2': 'Bm', 'A@3': 'C'};
  for(const [id, cifra] of Object.entries(esp)){ const f = FORMAS.find(x => x.id === id); assert.ok(f, id); assert.equal(f.rotulo, cifra, id); }
  assert.ok(FORMAS.length > 120);
  // C aberto: baixo é o dó da 5ª corda, as cordas soltas são as da 3ª e 1ª, a 6ª é abafada
  const c = FORMAS.find(x => x.id === 'x32010'); assert.deepEqual(c.soltas, [3, 5]); assert.deepEqual(c.abafadas, [0]); assert.equal(AFINACAO[1] + 3, c.notas[0]);
});
test('pestana: forma de Mi em casa 3 faz a pestana em todas as cordas', () => { const f = FORMAS.find(x => x.id === 'E@3'); assert.deepEqual(f.pestana, {casa: 3, de: 0, ate: 5}); assert.equal(f.rotulo, 'G'); });

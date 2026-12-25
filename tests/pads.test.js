const test = require('node:test');
const assert = require('node:assert');
const P = require('../desenho/pads.js');

test('faixa: escolhe a faixa e só troca passando da folga', () => {
  assert.strictEqual(P.faixa(0.05, 8), 0);
  assert.strictEqual(P.faixa(0.99, 8), 7);
  assert.strictEqual(P.faixa(1.2, 8), null);
  // na faixa 2 (0,25–0,375): encostar na borda de cima não troca; entrar um quinto da faixa troca
  assert.strictEqual(P.faixa(0.38, 8, 2, 0.2), 2);
  assert.strictEqual(P.faixa(0.41, 8, 2, 0.2), 3);
  assert.strictEqual(P.faixa(0.245, 8, 2, 0.2), 2);
  assert.strictEqual(P.faixa(0.2, 8, 2, 0.2), 1);
});

test('melodia e acordes de Dó maior', () => {
  assert.deepStrictEqual(P.melodia(60), [60, 62, 64, 65, 67, 69, 71, 72]);
  const a = P.acordes(60);
  assert.deepStrictEqual(a.map(x => x.nome), ['C', 'F', 'G', 'Am']);
  assert.deepStrictEqual(a[0].notas, [36, 48, 52, 55]);
  assert.deepStrictEqual(a[3].notas.map(n => n % 12), [9, 9, 0, 4]);   // lá, lá, dó, mi
  assert.deepStrictEqual(P.acordes(67).map(x => x.nome), ['G', 'C', 'D', 'Em']);
});

test('pinça: polegar no indicador fecha', () => {
  const lm = Array.from({length: 21}, () => ({x: 0, y: 0}));
  lm[0] = {x: 0, y: 1}; lm[9] = {x: 0, y: 0};
  lm[4] = {x: 0.1, y: 0}; lm[8] = {x: 0.2, y: 0};
  assert.ok(Math.abs(P.razaoPinca(lm) - 0.1) < 1e-9);
});

test('roll: Ode à Alegria cabe toda nas 8 faixas', () => {
  const mel = P.melodia(60), ode = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62];
  const r = P.rollDeNotas(ode, mel);
  assert.ok(r.every(n => n.faixa >= 0));
  assert.deepStrictEqual(r.slice(0, 4).map(n => n.faixa), [2, 2, 3, 4]);
});

test('pinça adaptável: mão relaxada em 0,35–0,5 conta como aberta', () => {
  const f = P.pincaAdapt();
  // padrão de quem toca: fecha em ~0,08, relaxa em ~0,4
  const seq = []; for(let k = 0; k < 12; k++){ for(let i = 0; i < 8; i++) seq.push(0.07 + (i % 3) * 0.02); for(let i = 0; i < 14; i++) seq.push(0.36 + (i % 4) * 0.04); }
  seq.forEach(f);
  const l = f.limiares();
  assert.ok(l.abre < 0.36 && l.fecha < l.abre && l.fecha >= 0.1, JSON.stringify(l));
  assert.strictEqual(f(0.08), true);
  assert.strictEqual(f(0.25), true);    // no meio do caminho: continua fechada (folga)
  assert.strictEqual(f(0.38), false);   // relaxou: abriu
});

test('leque: ângulo, pivô do cotovelo, fatias e acordes por gravitação', () => {
  const piv = {x: 500, y: 1000};
  assert.ok(Math.abs(P.angulo({x: 500, y: 600}, piv)) < 1e-9);
  assert.ok(Math.abs(P.angulo({x: 900, y: 600}, piv) - 45) < 1e-9);
  assert.ok(Math.abs(P.angulo({x: 100, y: 600}, piv) + 45) < 1e-9);
  // mão em pé: pulso em (500, 700), nó do médio em (500, 600) → cotovelo 3,3 mãos abaixo do pulso
  const pv = P.pivoDaMao({x: 500, y: 700}, {x: 500, y: 600});
  assert.ok(Math.abs(pv.x - 500) < 1e-9 && Math.abs(pv.y - 1030) < 1e-9);
  // 8 fatias em 96°: -48..48
  assert.strictEqual(P.setor(-47, 0, 96, 8), 0);
  assert.strictEqual(P.setor(1, 0, 96, 8), 4);
  assert.strictEqual(P.setor(60, 0, 96, 8), null);
  assert.deepStrictEqual(P.acordesLeque(60).map(a => a.grau + ':' + a.nome), ['ii:Dm', 'IV:F', 'I:C', 'V:G', 'vi:Am']);
});

test('arco: ajusta o círculo da varredura e acha as pontas (grave perto do centro da tela)', () => {
  const c = {x: 1200, y: 530}, P = [];
  for(let a = -110; a <= 35; a += 2){ const r = 255 + (a % 7); P.push({x: c.x + r * Math.sin(a * Math.PI / 180), y: c.y - r * Math.cos(a * Math.PI / 180)}); }
  const A = require('../desenho/pads.js').ajustaArco(P, {x: 855, y: 390});
  assert.ok(Math.abs(A.pivo.x - 1200) < 8 && Math.abs(A.pivo.y - 530) < 8, JSON.stringify(A.pivo));
  assert.ok(Math.abs(A.raio - 258) < 6);
  assert.ok(A.ini < -95 && A.fim > 20, A.ini + ' ' + A.fim);   // grave na ponta de baixo (perto do centro)
  const q = P[0], na = require('../desenho/pads.js').noArco(q, A);
  assert.ok(na.u < 0.05);
});

test('pretas na divisa das brancas; nada entre Mi–Fá e Si–Dó', () => {
  const mel = P.melodia(60);
  assert.strictEqual(P.pretaEm(1 / 8, mel), 1);          // divisa Dó|Ré → Dó♯ (índice b=1)
  assert.strictEqual(P.pretaEm(3 / 8, mel), null);       // Mi|Fá
  assert.strictEqual(P.pretaEm(7 / 8, mel), null);       // Si|Dó
  assert.strictEqual(P.pretaEm(4 / 8 + 0.02, mel), 4);   // Fá|Sol → Fá♯
  assert.strictEqual(P.pretaEm(4.5 / 8, mel), null);     // meio da fatia: longe da divisa
});

test('mão espalmada × relaxada', () => {
  const mao = ext => { const lm = Array.from({length: 21}, () => ({x: 0, y: 0})); lm[0] = {x: 0, y: 1};
    [[5, 8], [9, 12], [13, 16], [17, 20]].forEach(([b, p], k) => { lm[b] = {x: k * 0.1, y: 0.6}; lm[p] = {x: k * 0.1, y: 0.6 - ext}; }); return lm; };
  assert.strictEqual(P.espalmada(mao(0.45)), true);
  assert.strictEqual(P.espalmada(mao(0.1)), false);
});

test('os 7 acordes do campo na ordem da gravitação', () => {
  assert.deepStrictEqual(P.acordesCampo(60).map(a => a.nome), ['Dm', 'F', 'Am', 'C', 'Em', 'G', 'B°']);
  assert.deepStrictEqual(P.acordesCampo(60)[6].notas.map(n => n % 12), [11, 11, 2, 5]);   // si, si, ré, fá
});

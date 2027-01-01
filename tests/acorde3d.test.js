// acorde em 3D: proporções, desvio do piano, inversões e a escada de Fibonacci (tunel/acorde3d.js)
const test = require('node:test');
const assert = require('node:assert');
const A = require('../tunel/acorde3d.js');
const { acordeDef } = require('../tunel/acorde.js');
const perto = (a, b, e) => assert.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);
const p = suf => A.proporcao(acordeDef(suf)[1]).join(':');
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const V = 2 * Math.PI;

test('uma regra só dá as proporções conhecidas', () => {
  assert.deepStrictEqual(['', 'm', '°', '+', 'sus4', 'sus2'].map(p), ['4:5:6', '10:12:15', '5:6:7', '12:15:19', '6:8:9', '8:9:12']);
  assert.deepStrictEqual(['7M', '7', 'm7', 'm7(♭5)'].map(p), ['8:10:12:15', '20:25:30:36', '10:12:15:18', '5:6:7:9']);
});
test('inversões do maior: 5:6:8 e 3:4:5', () => {
  const inv = k => A.proporcao(A.inverte([0, 4, 7], k).map(x => x[0])).join(':');
  assert.strictEqual(inv(1), '5:6:8'); assert.strictEqual(inv(2), '3:4:5');
});
test('toda combinação de 3 e 4 notas em 2 oitavas: até 20 cents do piano e sem duas notas no mesmo número', () => {
  const ve = m => { const q = A.proporcao(m); assert.ok(q[0] <= 43); assert.strictEqual(new Set(q).size, m.length);
    q.forEach((x, i) => assert.ok(Math.abs(1200 * Math.log2(x / q[0]) - 100 * m[i]) <= A.TOLERANCIA + 1e-9)); };
  for(let a = 1; a < 24; a++) for(let b = a + 1; b < 24; b++){ ve([0, a, b]); for(let c = b + 1; c < 24; c++) ve([0, a, b, c]); }
});
test('na razão exata a forma fica parada; no temperamento a terça maior a empurra 2,6 Hz', () => {
  A.porRazao([60, 64, 67], 261.63).desvio.forEach(d => perto(d, 0, 1e-9));
  const t = A.porFrequencias([60, 64, 67], [0, 4, 7].map(s => 261.63 * Math.pow(2, s / 12)));
  perto(t.desvio[1], 2.59, .01); perto(t.desvio[2], -.44, .01);
});
test('a curva fecha em uma volta e nunca antes', () => {
  ['', 'm', '°', '+', 'sus4', '7M', '7', 'm7', '°7'].forEach(suf => {
    const q = A.proporcao(acordeDef(suf)[1]), em = u => A.ponto(q, u);
    perto(dist(em(.37), em(.37 + V)), 0, 1e-9);
    for(let k = 2; k <= q[q.length - 1]; k++) assert.ok([.37, 1.1, 2.3].some(u => dist(em(u), em(u + V / k)) > .02), suf + ' fecha em 1/' + k);
  });
});
test('fibonacci: os dois primeiros são o acorde maior; dali em diante sai das teclas', () => {
  const midi = k => A.fibonacci(k, 440 * Math.pow(2, -9 / 12)).f.map(f => 69 + 12 * Math.log2(f / 440)), fora = k => Math.max(...midi(k).map(m => Math.abs(m - Math.round(m)) * 100));
  assert.deepStrictEqual(midi(0).map(Math.round), [60, 67, 76]); assert.deepStrictEqual(midi(1).map(Math.round), [55, 64, 72]);
  assert.ok(fora(0) < 20 && fora(1) < 20); [2, 3, 4].forEach(k => assert.ok(fora(k) > 30));
});
test('fibonacci: todos moram na mesma superfície, e o de ouro não fecha em nenhuma das 34 voltas', () => {
  const resto = ([x, y, z]) => Math.pow(z * z + 2 * x * x * y * y - x * x - y * y, 2) - 4 * x * x * y * y * (1 - x * x) * (1 - y * y);
  A.FIBONACCI.forEach(F => { perto(F.p[0] + F.p[1], F.p[2], 1e-12); for(let u = 0; u < 60; u += .07) perto(resto(A.ponto(F.p, u)), 0, 1e-9); });
  assert.ok([.3, .7, 1.9].some(u => Math.abs(resto(A.ponto([4, 5, 6], u))) > .01)); // o maior fechado mora em outra
  const o = A.FIBONACCI[4]; for(let n = 1; n <= o.voltas; n++) assert.ok([.37, 1.1, 2.3].some(u => dist(A.ponto(o.p, u), A.ponto(o.p, u + n * V)) > .01), 'fecha em ' + n);
});
test('o instante do painel é o mesmo ponto da curva, e a volta dura o que o som dura', () => {
  const ac = A.porRazao([60, 64, 67], 261.63), q = A.instante(ac, 1.3, false);
  perto(dist(A.soma(A.empurra(q, q.u)), A.ponto(ac.p, q.u)), 0, 1e-12);
  perto(q.voltaMs, 1000 * 4 / 261.63, 1e-9); perto(q.ms, 1000 * 1.3 / A.LENTO, 1e-9);
  // com temperamento, cada nota segue a frequência dela de verdade, mesmo depois de muitas voltas
  const t = A.porFrequencias([60, 64, 67], [0, 4, 7].map(s => 261.63 * Math.pow(2, s / 12))), r = A.instante(t, 47.9, false), v = A.empurra(r, r.u);
  t.f.forEach((f, i) => perto(v[i], Math.sin(V * f * 47.9 / A.LENTO), 1e-6));
});

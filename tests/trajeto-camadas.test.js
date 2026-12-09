// constelação: camadas de protótipo (agudo em cima, fluidez, partículas de ataque) — lógica pura
const test = require('node:test');
const assert = require('node:assert');
const T = require('../tunel/trajeto.js');
const { trajPesos, trajFrames, trajOrienta, trajGira, trajGravV, trajSuave, partTipo, partNasce, partEstado, partPool, partPoda, partAdd, partEventos, PART_VIDA_MAX, PART_TIPOS, PART_PECA, PART_ORC } = T;

const det = M => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
const mulv = (R, v) => R.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);

// ---- B · fluidez
test('fluidez desligada: os pesos são exatamente os de sempre', () => {
  assert.deepStrictEqual(trajPesos(false), {quinta: 0.3, terca: 0.15, vol: 0.6, perc: 0.35, decai: 1.1, piso: 0.15, a: 0.35});
  assert.deepStrictEqual(trajPesos(undefined), trajPesos(false));
});
test('sem opção, os quadros são idênticos aos de fluido:false', () => {
  const notes = []; for(let b = 0; b < 24; b++) notes.push([48 + (b * 5) % 24, b * 0.5, 0.6, 'melodia', 0.5 + (b % 3) / 6, 0]);
  const a = trajFrames(notes, [], ['piano'], 12, null), b = trajFrames(notes, [], ['piano'], 12, null, {fluido: false});
  assert.strictEqual(a.F, b.F); assert.deepStrictEqual(Array.from(a.X.map(x => Array.from(x)).flat()), Array.from(b.X.map(x => Array.from(x)).flat()));
});
test('fluidez: volume, percussão e harmônicos pesam menos; o número de quadros não muda', () => {
  const w0 = trajPesos(false), w1 = trajPesos(true);
  ['quinta', 'terca', 'vol', 'perc'].forEach(k => assert.ok(w1[k] < w0[k], k));
  assert.ok(w1.a < w0.a);   // mais suavização no tempo
  const notes = []; for(let b = 0; b < 32; b++) notes.push([40 + (b * 7) % 30, b * 0.5, 0.3, 'melodia', b % 2 ? 0.9 : 0.4, 0]);
  const a = trajFrames(notes, [], ['corda'], 16, null), f = trajFrames(notes, [], ['corda'], 16, null, {fluido: true});
  assert.strictEqual(a.F, f.F);
  const tv = (fr, i) => { let s = 0; for(let q = 1; q < fr.F; q++) s += Math.abs(fr.X[q][i] - fr.X[q - 1][i]); return s; };
  assert.ok(tv(f, 21) < tv(a, 21) * 0.5); assert.ok(tv(f, 22) <= tv(a, 22));
  const passo = fr => { let s = 0; for(let q = 1; q < fr.F; q++) for(let i = 0; i < fr.D; i++) s += (fr.X[q][i] - fr.X[q - 1][i]) ** 2; return s; };
  assert.ok(passo(f) < passo(a));   // o caminho no espaço de features anda menos aos trancos
});
test('trajSuave mantém o número de pontos e só mistura vizinhos', () => {
  const pts = [[0, 0, 0, 1], [10, 0, 0, 1], [0, 0, 0, 1], [10, 0, 0, 1]], s = trajSuave(f => pts[f], 4);
  assert.deepStrictEqual(s(1).slice(0, 2), [0.25 * 0 + 0.5 * 10 + 0.25 * 0, 0]);
  assert.strictEqual(s(1), s(1));   // memoizado
  const nan = trajSuave(f => f === 1 ? [NaN, NaN, 0, 0] : [1, 1, 0, 1], 3);
  assert.ok(Number.isNaN(nan(1)[0]));   // ponto inválido passa adiante, como antes
  assert.ok(Number.isNaN(nan(0)[0]) || nan(0)[0] === 1);   // o vizinho não vira um número inventado
});

// ---- A · agudo em cima
function amostras(dir, ruido, n){   // altura = projeção em dir (+ ruído determinístico) · x,y,z espalhados
  const out = []; for(let k = 0; k < n; k++){ const p = [Math.sin(k * 1.7) * 2, Math.cos(k * 2.3) * 1.5, Math.sin(k * 0.9 + 1) * 1]; const h = 60 + 8 * (p[0] * dir[0] + p[1] * dir[1] + p[2] * dir[2]) + ruido * Math.sin(k * 5.1); out.push([p[0], p[1], p[2], h]); }
  return out;
}
test('trajOrienta: a direção da altura vira +y, em qualquer orientação da PCA (determinístico)', () => {
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.6, -0.6, 0.529], [-0.3, -0.8, -0.52]];
  dirs.forEach(d => { const l = Math.hypot(...d), u = d.map(x => x / l), am = amostras(u, 0.05, 400), R = trajOrienta(am);
    assert.ok(Math.abs(det(R) - 1) < 1e-9, 'rotação, não reflexão');
    const g = mulv(R, u); assert.ok(g[1] > 0.97, 'u → +y: ' + g.map(x => x.toFixed(2)));
    const R2 = trajOrienta(am); assert.deepStrictEqual(R, R2);
    // depois de girar, y' correlaciona positivo com a altura
    const y = am.map(s => mulv(R, s)[1]), h = am.map(s => s[3]), my = y.reduce((a, b) => a + b) / y.length, mh = h.reduce((a, b) => a + b) / h.length;
    let c = 0; for(let k = 0; k < y.length; k++) c += (y[k] - my) * (h[k] - mh); assert.ok(c > 0);
  });
});
test('trajOrienta: sem relação com a altura (ou poucos dados) fica a identidade', () => {
  assert.deepStrictEqual(trajOrienta([]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
  const am = amostras([0, 1, 0], 0, 50).map(s => [s[0], s[1], s[2], 60]);
  assert.deepStrictEqual(trajOrienta(am), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
});
test('trajGira preserva distâncias', () => {
  const R = trajOrienta(amostras([0.5, -0.7, 0.5], 0.1, 300)), pos = Float32Array.from([1, 2, 3, -2, 0.5, 4]), o = trajGira(pos, R);
  assert.ok(Math.abs(Math.hypot(1, 2, 3) - Math.hypot(o[0], o[1], o[2])) < 1e-5); assert.ok(Math.abs(Math.hypot(-2, 0.5, 4) - Math.hypot(o[3], o[4], o[5])) < 1e-5);
});
test('gravidade com altura na vertical: y cresce com a altura e a PCA só dá o plano horizontal', () => {
  const F = 30, pos = new Float32Array(F * 3), h = new Float32Array(F);
  for(let f = 0; f < F; f++){ pos[f * 3] = 1 + Math.sin(f / 4); pos[f * 3 + 1] = (f % 2 ? 5 : -5); pos[f * 3 + 2] = -1; h[f] = 28 + (96 - 28) * f / (F - 1); }   // a coordenada y da PCA é ignorada
  const g = trajGravV(pos, h, 2);
  for(let f = 1; f < F; f++) assert.ok(g[f * 3 + 1] > g[(f - 1) * 3 + 1]);
  assert.ok(Math.abs(g[1] - (-1.6)) < 1e-6 && Math.abs(g[(F - 1) * 3 + 1] - 1.6) < 1e-6);
  assert.ok(Math.abs(g[0] - pos[0]) < 1e-6);
});

// ---- C · partículas
const FAMS = ['piano', 'corda', 'quente', 'distorcida', 'baixo', 'contrabaixo', 'arco', 'sopro', 'tubo', 'voz', 'liso'];
test('toda família e toda peça tem efeito; o mapa pedido', () => {
  FAMS.forEach(f => assert.ok(PART_TIPOS[f], f));
  const esp = {piano: 'faisca', corda: 'po', quente: 'po', distorcida: 'estalo', baixo: 'onda', contrabaixo: 'onda', arco: 'seda', sopro: 'fumaca', tubo: 'nevoa', voz: 'halo'};
  Object.entries(esp).forEach(([f, t]) => assert.strictEqual(partTipo(f), t));
  assert.strictEqual(partTipo('bateria', 'kick'), 'anel'); assert.strictEqual(partTipo('bateria', 'snare'), 'estilhaco');
  ['hh', 'ride', 'crash', 'splash', 'china'].forEach(p => assert.strictEqual(partTipo('bateria', p), 'glitter'));
  assert.strictEqual(partTipo('bateria', undefined), 'estilhaco'); assert.strictEqual(partTipo('inexistente'), 'faisca');
});
test('vida ≤ 0,5 s em todo tipo, opacidade zera no fim e a distorcida é um estalo só', () => {
  const tipos = new Set([...Object.values(PART_TIPOS), ...Object.values(PART_PECA)]);
  tipos.forEach(t => { const sp = partNasce(t, 0.8, 3); assert.ok(sp.vida <= PART_VIDA_MAX + 1e-12, t); assert.ok(sp.vida > 0.1);
    assert.strictEqual(partEstado(sp, sp.vida), null); assert.strictEqual(partEstado(sp, 1), null); assert.strictEqual(partEstado(sp, -0.1), null);
    const e0 = partEstado(sp, 0), e1 = partEstado(sp, sp.vida * 0.9); assert.ok(e0.a > e1.a && e1.a >= 0); });
  assert.strictEqual(partNasce('estalo', 1, 1).n, 1);
});
test('tamanho pelo volume do ataque; determinístico', () => {
  assert.ok(partNasce('anel', 1, 1).tam > partNasce('anel', 0.2, 1).tam);
  assert.deepStrictEqual(partNasce('po', 0.7, 9), partNasce('po', 0.7, 9));
});
test('reduced-motion: um flash estático e curto', () => {
  const sp = partNasce('po', 0.9, 4, true); assert.strictEqual(sp.tipo, 'flash'); assert.strictEqual(sp.n, 1); assert.ok(sp.vida <= 0.2);
});
test('orçamento: a piscina nunca passa do teto e descarta as mais velhas', () => {
  const pool = partPool(40); for(let k = 0; k < 100; k++){ partAdd(pool, {spec: partNasce('po', 0.8, k), t0: k * 0.01}); assert.ok(pool.custo <= 40); }
  assert.strictEqual(pool.list.reduce((a, p) => a + p.spec.n, 0), pool.custo);
  assert.ok(pool.list[pool.list.length - 1].t0 > pool.list[0].t0);   // sobrou a mais nova
  partPoda(pool, 5); assert.strictEqual(pool.list.length, 0); assert.strictEqual(pool.custo, 0);
  assert.ok(PART_ORC > 0);
});
test('ataques novos: só os do intervalo; salto, volta e início não disparam nada', () => {
  const on = [3, 5, 6, 12, 20, 21].map(f => ({f}));
  assert.deepStrictEqual(partEventos(on, 4, 6).map(o => o.f), [5, 6]);
  assert.deepStrictEqual(partEventos(on, 6, 6), []);
  assert.deepStrictEqual(partEventos(on, 2, 12, 12).map(o => o.f), [3, 5, 6, 12]);
  assert.deepStrictEqual(partEventos(on, 0, 40), []);   // salto (seek)
  assert.deepStrictEqual(partEventos(on, 20, 5), []);   // voltou (loop)
  assert.deepStrictEqual(partEventos(on, null, 5), []); assert.deepStrictEqual(partEventos([], 1, 3), []);
});

// técnicas de guitarra: bend, vibrato, slide (pela curva de bend) e abafada (palm mute, por heurística)
const test = require('node:test');
const assert = require('node:assert');
const { tecClassifica, tecValor, tecAbafadas } = require('../tunel/tecnicas.js');

const rampa = (de, ate, t0, t1, n) => Array.from({length: n + 1}, (_, i) => [t0 + (t1 - t0) * i / n, de + (ate - de) * i / n]);

test('bend: sobe um tom e segura', () => {
  assert.strictEqual(tecClassifica([[0, 0], ...rampa(0, 2, 0.1, 0.4, 6), [1.5, 2]], 2), 'bend');
  assert.strictEqual(tecClassifica([[0, 0.5], [0.3, 0.5]], 1), 'bend', 'meio tom parado (pré-bend)');
});

test('vibrato: oscila em volta da nota', () => {
  const v = []; for(let i = 0; i <= 40; i++) v.push([i * 0.05, 0.3 * Math.sin(i * 0.05 * 2 * Math.PI * 3)]);
  assert.strictEqual(tecClassifica(v, 2), 'vibrato');
});

test('slide: rampa grande para baixo, ou mais de um tom e meio para cima', () => {
  assert.strictEqual(tecClassifica(rampa(0, -3, 0.5, 1, 8), 1), 'slide');
  assert.strictEqual(tecClassifica(rampa(0, 5, 0.2, 0.6, 8), 1), 'slide');
});

test('quase nada de bend não é técnica', () => {
  assert.strictEqual(tecClassifica([[0, 0], [0.5, 0.05]], 1), null);
  assert.strictEqual(tecClassifica(undefined, 1), null);
});

test('tecValor interpola a curva e segura nas pontas', () => {
  const c = [[0, 0], [1, 2]];
  assert.strictEqual(tecValor(c, 0.5), 1);
  assert.strictEqual(tecValor(c, 3), 2);
  assert.strictEqual(tecValor(c, -1), 0);
});

test('abafadas: guitarra "muted" inteira; na distorcida, notas graves curtas repetidas', () => {
  const muted = [[40, 0, 0.25], [40, 0.5, 0.25]];
  assert.deepStrictEqual([...tecAbafadas(muted, 28)], [0, 1]);
  // distorcida: E grave em colcheias curtas (abafado) e depois um acorde longo (aberto)
  const dist = [[40, 0, 0.2], [40, 0.5, 0.2], [40, 1, 0.2], [40, 1.5, 0.2], [52, 2, 2], [40, 4, 2]];
  assert.deepStrictEqual([...tecAbafadas(dist, 30)], [0, 1, 2, 3]);
  // limpa (violão): nada abafado
  assert.deepStrictEqual([...tecAbafadas(dist, 25)], []);
});

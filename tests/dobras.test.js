// uníssono e dobras: duas partes tocando a mesma linha (mesma nota ou oitava), ao mesmo tempo
const test = require('node:test');
const assert = require('node:assert');
const { dobrasAnalisa } = require('../tunel/dobras.js');

// riff de 8 colcheias por compasso (E G A B …), 4 tempos por compasso; nota = [m, s, d, papel, v, parte]
const RIFF = [40, 43, 45, 40, 47, 45, 43, 40];
const riff = (parte, desloc, c0, c1, papel) => { const out = []; for(let c = c0; c < c1; c++) RIFF.forEach((m, k) => out.push([m + desloc, c * 4 + k * 0.5, 0.4, papel, 0.8, parte])); return out; };
const ordena = n => n.sort((a, b) => a[1] - b[1] || a[0] - b[0]);

test('baixo dobrando o riff da guitarra uma oitava abaixo', () => {
  const notas = ordena([...riff(0, 12, 0, 8, 'acorde'), ...riff(1, 0, 2, 6, 'baixo')]);
  const r = dobrasAnalisa(notas, {bpb: 4});
  assert.strictEqual(r.runs.length, 1);
  const d = r.runs[0];
  assert.deepStrictEqual([d.a, d.b, d.t0, d.t1, d.tipo], [0, 1, 8, 24, 'oitava']);
  assert.strictEqual(r.pares.length, 32);
});

test('mesma nota: uníssono', () => {
  const r = dobrasAnalisa(ordena([...riff(0, 0, 0, 4, 'acorde'), ...riff(2, 0, 0, 4, 'acorde')]), {bpb: 4});
  assert.strictEqual(r.runs.length, 1); assert.strictEqual(r.runs[0].tipo, 'unissono');
});

test('mesmo ritmo em terças não é dobra; 1 compasso só também não', () => {
  assert.strictEqual(dobrasAnalisa(ordena([...riff(0, 0, 0, 4, 'acorde'), ...riff(1, 4, 0, 4, 'acorde')]), {bpb: 4}).runs.length, 0);
  assert.strictEqual(dobrasAnalisa(ordena([...riff(0, 0, 0, 4, 'acorde'), ...riff(1, 0, 2, 3, 'acorde')]), {bpb: 4}).runs.length, 0);
});

test('a guitarra pode tocar notas a mais (o baixo segue só o essencial)', () => {
  const g = riff(0, 12, 0, 4, 'acorde'), b = riff(1, 0, 0, 4, 'baixo').filter((_, k) => k % 2 === 0);
  const r = dobrasAnalisa(ordena([...g, ...b]), {bpb: 4});
  assert.strictEqual(r.runs.length, 1);
});

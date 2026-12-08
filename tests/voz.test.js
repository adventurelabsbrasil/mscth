// voz gravada: em que ponto da gravação a voz deve estar para cada instante da música
const test = require('node:test');
const assert = require('node:assert');
const { vozAlvo } = require('../tunel/voz.js');

test('tempo da música em segundos pelo bpm do arquivo', () => {
  assert.strictEqual(vozAlvo(0, 400, 120), 0);
  assert.strictEqual(vozAlvo(8, 400, 120), 4);          // 8 tempos a 120 bpm = 4 s
  assert.ok(Math.abs(vozAlvo(146, 600, 123) - 71.22) < 0.01);   // Metallica: 1ª estrofe perto de 71 s
});

test('quando o túnel repete a música, a voz volta junto', () => {
  assert.strictEqual(vozAlvo(410, 400, 120), 5);
  assert.strictEqual(vozAlvo(-2, 400, 120), 199);
});

const test = require('node:test'), assert = require('node:assert');
const nota = (midi, t0 = 0, t1 = 20) => ({midi, vel: 0.6, t0, t1});
test('talha só tira matéria, e silêncio deixa o bloco intacto', async () => {
  const {talha, bloco, FILAS, COLS} = await import('../tocando/talha.js'), R = talha([nota(60, 0, 5)], 20);
  for(let i = 0; i < FILAS; i++) for(let j = 0; j < COLS; j += 7) assert.ok(R[i * COLS + j] <= bloco(j / COLS * Math.PI * 2) + 1e-6);
  const j = 52; assert.ok(Math.abs(R[(FILAS - 5) * COLS + j] - bloco(j / COLS * Math.PI * 2)) < 1e-4);
});
test('acorde afinado alinha as voltas; notas sem fundamental comum desencontram', async () => {
  const {talha, desencontro} = await import('../tocando/talha.js'), f = ms => desencontro(talha(ms.map(m => nota(m)), 20));
  let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647, maior = f([60, 64, 67]);
  for(let i = 0; i < 40; i++) assert.ok(maior < f([0, 0, 0, 0].map(() => 55 + r() * 20)));
});

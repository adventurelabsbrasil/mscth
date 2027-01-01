const test = require('node:test'), assert = require('node:assert');
test('vaso: gargalo liso, parede sem buraco e mais torção onde as notas não se encaixam', async () => {
  const {vaso, COLS, N} = await import('../tocando/vaso.js'), f = ms => vaso(ms.map(midi => ({midi, vel: 0.6, t0: 0, t1: 20})), 20), V = f([60, 64, 67]);
  const faixa = i => { let a = 9, b = 0; for(let j = 0; j < COLS; j++){ const r = V.raio[i * COLS + j]; assert.ok(Number.isFinite(r)); a = Math.min(a, r); b = Math.max(b, r); } assert.ok(a > 0.05); return b - a; };
  let corpo = 0; for(let i = 0; i < N; i++){ const d = faixa(i); if(i > N - 25) assert.ok(d < 1e-3); else corpo = Math.max(corpo, d); } assert.ok(corpo > 0.05);
  assert.ok(f([60, 61.4, 63.3, 66.6]).torcao.at(-1) > V.torcao.at(-1));
});

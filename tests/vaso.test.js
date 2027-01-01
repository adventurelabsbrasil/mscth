const test = require('node:test'), assert = require('node:assert');
test('vaso: boca lisa, parede sem buraco e mais torção onde as notas não se encaixam', async () => {
  const {vaso, COLS, N} = await import('../tocando/vaso.js'), f = ms => vaso(ms.map(midi => ({midi, vel: 0.6, t0: 0, t1: 20})), 20), V = f([60, 64, 67]);
  const faixa = i => { let a = 9, b = 0; for(let j = 0; j < COLS; j++){ const r = V.raio[i * COLS + j]; assert.ok(Number.isFinite(r)); a = Math.min(a, r); b = Math.max(b, r); } assert.ok(a > 0.05); return b - a; };
  let corpo = 0; for(let i = 0; i < N; i++){ const d = faixa(i); if(i > N - 3) assert.ok(d < 0.01); else corpo = Math.max(corpo, d); } assert.ok(corpo > 0.05);
  assert.ok(f([60, 61.4, 63.3, 66.6]).torcao.at(-1) > V.torcao.at(-1));
});
test('gota: nasce da nota que surpreende, não do agudo que se repete no arpejo', async () => {
  const {vaso, saltos, COLS} = await import('../tocando/vaso.js'), n = (midi, t0) => ({midi, vel: 0.6, t0, t1: t0 + 0.25});
  const arpejo = Array.from({length: 80}, (_, i) => n([60, 64, 67, 76][i % 4], i * 0.25)); assert.equal(saltos(arpejo).length, 0);
  const base = Array.from({length: 80}, (_, i) => n(60 + i % 5, i * 0.25)), V = vaso([...base, n(88, 10)], 20.3), liso = vaso(base, 20.3); assert.equal(liso.gotas.length, 0); assert.equal(V.gotas.length, 1);
  const g = V.gotas[0]; assert.ok(V.pingo[g.i * COLS + g.j] > 0.9);
});

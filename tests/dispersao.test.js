// dispersão (protótipo da constelação): só posição; "original" é a identidade
const test = require('node:test');
const assert = require('node:assert');
const { trajDisp } = require('../tunel/trajeto.js');

const mk = (n, esc, c) => { const pos = new Float32Array(n * 3), act = new Float32Array(n).fill(1);
  for(let f = 0; f < n; f++) for(let a = 0; a < 3; a++) pos[f * 3 + a] = c[a] + esc * Math.sin(f * 1.3 + a * 2.1);
  return {pos, act}; };
const dispMk = () => [mk(200, 2, [0.5, 0, 0]), mk(200, 0.2, [0.1, 0.1, 0])];   // grande (bateria) e pequeno (baixo)
const cen = p => { const n = p.length / 3, c = [0, 0, 0]; for(let f = 0; f < n; f++) for(let a = 0; a < 3; a++) c[a] += p[f * 3 + a] / n; return c; };
const rms = (p, c) => { let v = 0; const n = p.length / 3; for(let f = 0; f < n; f++) for(let a = 0; a < 3; a++) v += (p[f * 3 + a] - c[a]) ** 2; return Math.sqrt(v / n); };
const rad = (p, f) => Math.hypot(p[f * 3], p[f * 3 + 1], p[f * 3 + 2]);

test('dispersão original é a identidade (mesmos arrays)', () => {
  const L = dispMk(), o = trajDisp(L, 'original', 0.9);
  o.forEach((p, i) => assert.strictEqual(p, L[i].pos));
});

test('lente: monotônica, preserva o raio máximo, abre o miolo e mantém a direção', () => {
  const L = dispMk(), o = trajDisp(L, 'lente', 1), n = 200, pts = [];
  let Ro = 0, Rn = 0;
  L.forEach((q, i) => { for(let f = 0; f < n; f++){ const r0 = rad(q.pos, f), r1 = rad(o[i], f); Ro = Math.max(Ro, r0); Rn = Math.max(Rn, r1); pts.push([r0, r1]);
    assert.ok(r1 >= r0 - 1e-5, 'nunca encolhe');
    if(r0 > 1e-3){ const d = q.pos[f * 3] * o[i][f * 3 + 1] - q.pos[f * 3 + 1] * o[i][f * 3]; assert.ok(Math.abs(d) < 1e-4, 'mesma direção'); } } });
  assert.ok(Math.abs(Ro - Rn) < 1e-4, 'raio máximo igual');
  pts.sort((a, b) => a[0] - b[0]);
  for(let j = 1; j < pts.length; j++) assert.ok(pts[j][1] >= pts[j - 1][1] - 1e-5, 'monotônica');
  const o0 = trajDisp(L, 'lente', 0);
  L.forEach((q, i) => assert.ok(Math.abs(rad(o0[i], 5) - rad(q.pos, 5)) < 1e-5, 'força 0 = identidade'));
});

test('zoom: amplia o instrumento pequeno, respeita o fator máximo, não mexe no maior', () => {
  const L = dispMk(), c0 = cen(L[1].pos);
  for(const k of [0.3, 1]){ const o = trajDisp(L, 'zoom', k), fmax = 1 + 2 * k;
    const r0 = rms(L[1].pos, c0), r1 = rms(o[1], c0);
    assert.ok(r1 > r0 * 1.2 && r1 <= r0 * fmax + 1e-4, 'fator até ' + fmax + ': ' + r1 / r0);
    assert.strictEqual(o[0], L[0].pos, 'o mais espalhado fica igual');
    cen(o[1]).forEach((v, a) => assert.ok(Math.abs(v - c0[a]) < 1e-4, 'centróide fixo')); }
});

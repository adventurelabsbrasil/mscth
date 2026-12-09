// trajeto: a mesma nota em contextos diferentes cai em pontos diferentes; o caminho é contínuo
const test = require('node:test');
const assert = require('node:assert');
const { trajFrames, trajHold, trajVazio, trajGrav, pcaN, TRJ_HOP } = require('../tunel/trajeto.js');

test('a mesma nota com acompanhamentos diferentes vira quadros diferentes', () => {
  // E4 sozinho no tempo 0; E4 com C e G no tempo 8 (acorde de C); E4 com A e C# no tempo 16 (acorde de A)
  const notes = [[64, 0, 2, 'melodia', 0.8, 0], [64, 8, 2, 'melodia', 0.8, 0], [48, 8, 2, 'acorde', 0.8, 0], [55, 8, 2, 'acorde', 0.8, 0],
                 [64, 16, 2, 'melodia', 0.8, 0], [45, 16, 2, 'acorde', 0.8, 0], [61, 16, 2, 'acorde', 0.8, 0]];
  const fr = trajFrames(notes, [], ['piano'], 20, null);
  const at = b => fr.X[Math.round((b + 0.5) / TRJ_HOP)];
  const dist = (a, b) => Math.hypot(...Array.from(a).map((x, i) => x - b[i]));
  assert.ok(dist(at(0), at(8)) > 0.1);
  assert.ok(dist(at(8), at(16)) > 0.1);
});

test('o caminho não pula: quadros vizinhos ficam perto', () => {
  const notes = []; for(let b = 0; b < 16; b++) notes.push([60 + (b % 5) * 2, b, 1, 'melodia', 0.8, 0]);
  const fr = trajFrames(notes, [], ['piano'], 16, null), D = fr.D;
  let maxStep = 0; for(let f = 1; f < fr.F; f++){ let s = 0; for(let i = 0; i < D; i++) s += (fr.X[f][i] - fr.X[f - 1][i]) ** 2; maxStep = Math.max(maxStep, Math.sqrt(s)); }
  assert.ok(maxStep < 0.5, 'passo máximo ' + maxStep);
  const p = pcaN(Array.from(fr.X), D); assert.strictEqual(p.vecs.length, 3);
});

test('silêncio: a cabeça some em meio tempo; a bateria segura entre batidas', () => {
  const F = 20, vol = new Float32Array(F); for(let f = 0; f < 6; f++) vol[f] = 1;
  const mk = () => ({F, vol, vmax: 1, X: Array.from({length: F}, () => new Float32Array(3))});
  const mel = trajHold(mk(), 0.72), bat = trajHold(mk(), 0.88);
  assert.ok(mel[9] < 0.3, 'melodia: traço quebra em ~4 quadros');
  assert.ok(mel[13] < 0.1, 'melodia: some em ~7 quadros');
  assert.ok(bat[9] > 0.5, 'bateria: ainda acesa 4 quadros depois');
});

test('parada seca: vazio só quando a banda inteira cala', () => {
  const q = a => ({fr: {F: a.length}, act: Float32Array.from(a)});
  const v = trajVazio([q([1, 1, 0, 0, 0, 0, 1]), q([1, 0, 0, 0, 0, 0, 0])]);
  assert.strictEqual(v[1], 0);
  assert.ok(v[2] > 0 && v[4] === 1);
  assert.strictEqual(v[6], 0);
});

test('gravidade: grave perto do centro, agudo longe; bateria pela peça', () => {
  const hz = m => 440 * Math.pow(2, (m - 69) / 12), dist = (g, f) => Math.hypot(g[f * 3], g[f * 3 + 1], g[f * 3 + 2]);
  const pos = Float32Array.from([1, 0, 0, 1, 0, 0]);
  const baixo = trajGrav({fr: {F: 2, cen: [hz(36), hz(36)]}, pos}, 2), guit = trajGrav({fr: {F: 2, cen: [hz(76), hz(76)]}, pos}, 2);
  assert.ok(dist(guit, 1) > 2 * dist(baixo, 1));
  const bat = trajGrav({drums: true, fr: {F: 2, cen: [0, 0]}, pos, on: [{f: 0, hz: 28, cym: false}, {f: 1, hz: 60, cym: true}]}, 2);
  assert.ok(dist(bat, 1) > 2 * dist(bat, 0), 'prato na borda, bumbo no miolo');
});

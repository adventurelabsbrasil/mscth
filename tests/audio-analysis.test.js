// node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeSignal, analyzeAudio, AUD_HOP } = require('../tunel/audio-analysis.js');

const SR = 44100;
const tone = (hz, sec, env = () => 0.4) => { const n = Math.round(sec * SR), x = new Float32Array(n);
  for(let i = 0; i < n; i++){ const t = i / SR; x[i] = env(t) * Math.sin(2 * Math.PI * hz * t); } return x; };

test('lá 440 Hz: a nota dominante é A (classe 9)', () => {
  const A = analyzeSignal(tone(440, 2), SR);
  const voiced = Array.from(A.pc).filter(p => p >= 0);
  assert.ok(voiced.length > 0);
  const share = voiced.filter(p => p === 9).length / voiced.length;
  assert.ok(share > 0.9, `só ${Math.round(share * 100)}% dos quadros em A`);
});

test('ataques: 4 notas batidas viram ~4 ataques', () => {
  const env = t => Math.exp(-(t % 0.5) * 8) * 0.5;
  const A = analyzeSignal(tone(330, 2, env), SR);
  assert.ok(A.on.length >= 3 && A.on.length <= 5, `${A.on.length} ataques`);
});

test('formato da saída: quadros, PCA em 3 eixos, duração', () => {
  const x = tone(262, 3), A = analyzeSignal(x, SR);
  assert.equal(A.F, Math.floor((x.length - 4096) / AUD_HOP) + 1);
  assert.equal(A.pca.length, A.F * 3);
  assert.equal(A.mic.length, A.F * 36);
  assert.ok(Math.abs(A.dur - 3) < 1e-6);
  assert.ok(A.explained.every(e => e >= 0 && e <= 1.0001));
  assert.ok(Array.from(A.pca).every(Number.isFinite));
});

test('sinal mais curto que uma janela não quebra', () => {
  const A = analyzeSignal(new Float32Array(1000), SR);
  assert.equal(A.F, 1);
  assert.ok(Array.from(A.pca).every(Number.isFinite));
});

test('progresso cresce e fica entre 0 e 1', () => {
  const ps = []; analyzeSignal(tone(440, 20), SR, p => ps.push(p));
  assert.ok(ps.length > 1);
  assert.ok(ps.every((p, i) => p >= 0 && p <= 1 && (i === 0 || p >= ps[i - 1])));
});

test('analyzeAudio (AudioBuffer) mistura os canais e dá o mesmo que o sinal mono', () => {
  const L = tone(440, 1), R = tone(440, 1);
  const buf = { sampleRate: SR, length: L.length, numberOfChannels: 2, getChannelData: c => c ? R : L };
  const a = analyzeAudio(buf), b = analyzeSignal(L, SR);
  assert.deepEqual(Array.from(a.pc), Array.from(b.pc));
});
